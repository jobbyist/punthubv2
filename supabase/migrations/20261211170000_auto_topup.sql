-- A6 PAYG auto top-up (owner, 5 and 11 December 2026). Opt-in, card only, PayFast tokenisation (subscription_type 2)
-- plus an ad hoc charge. Everything stays OFF until app_settings.auto_topup_enabled = 'true', which the owner sets
-- only after enabling ad hoc payments in PayFast and a passing sandbox test.
insert into public.app_settings (key, value) values ('auto_topup_enabled', 'false') on conflict (key) do nothing;

create or replace function public.auto_topup_available()
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select public.payments_enabled()
     and coalesce((select value = 'true' from public.app_settings where key = 'auto_topup_enabled'), false);
$$;
grant execute on function public.auto_topup_available() to anon, authenticated, service_role;

alter table public.payment_orders add column if not exists auto_topup boolean not null default false;
alter table public.payment_orders add column if not exists topup_setup boolean not null default false;

create table if not exists public.auto_topup_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'active', 'paused', 'cancelled')),
  pack text not null check (pack in ('starter', 'matchday', 'season')),
  threshold_credits integer not null check (threshold_credits between 5 and 100),
  monthly_cap_cents integer not null check (monthly_cap_cents between 2500 and 50000),
  pf_token text,
  failures integer not null default 0,
  pause_reason text,
  charge_locked_at timestamptz,
  last_charge_at timestamptz,
  consented_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.auto_topup_settings enable row level security;
revoke all on public.auto_topup_settings from anon, authenticated;
-- The PayFast token never reaches the browser: members may read every column except pf_token and the lock.
grant select (user_id, status, pack, threshold_credits, monthly_cap_cents, failures, pause_reason, last_charge_at, consented_at, created_at, updated_at)
  on public.auto_topup_settings to authenticated;
grant select, insert, update on public.auto_topup_settings to service_role;
drop policy if exists auto_topup_own_select on public.auto_topup_settings;
create policy auto_topup_own_select on public.auto_topup_settings for select to authenticated using (user_id = auth.uid());

-- Why a member cannot be charged right now (null = allowed). Breaks, self-exclusion and any restriction stop charges.
create or replace function public.auto_topup_block_reason(p_user uuid)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_profile public.profiles; v_problem text;
begin
  select * into v_profile from public.profiles where id = p_user;
  if not found then return 'no_member'; end if;
  v_problem := public.member_can_transact(v_profile);
  if v_problem is not null then return v_problem; end if;
  if exists (select 1 from public.responsible_play_restrictions
              where user_id = p_user and status in ('active', 'reinstatement_requested')) then
    return 'break';
  end if;
  if coalesce(v_profile.responsible_play_locked, false) then return 'break'; end if;
  return null;
end $$;

-- Members who might need a top-up now. The charge itself is decided again, under a lock, by auto_topup_claim().
create or replace function public.auto_topup_candidates(p_limit integer default 25)
returns table (user_id uuid) language sql stable security definer set search_path = public, pg_temp as $$
  select s.user_id from public.auto_topup_settings s
  where public.auto_topup_available() and s.status = 'active' and s.pf_token is not null and s.failures < 2
    and public.credit_balance(s.user_id) < s.threshold_credits
  order by s.last_charge_at nulls first limit p_limit;
$$;

-- Decides and records one charge. Returns {status:'ok', order, token, amountCents, credits} or {status:'skip', reason}.
-- Idempotent per attempt: the charge lock stops a second charge while one is in flight (10 minutes).
create or replace function public.auto_topup_claim(p_user uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s public.auto_topup_settings;
  v_pack record;
  v_spent integer;
  v_order uuid;
  v_reason text;
begin
  if not public.auto_topup_available() then return jsonb_build_object('status', 'skip', 'reason', 'off'); end if;
  perform pg_advisory_xact_lock(hashtext('credits:' || p_user::text));
  select * into s from public.auto_topup_settings where user_id = p_user for update;
  if not found or s.status <> 'active' or s.pf_token is null then
    return jsonb_build_object('status', 'skip', 'reason', 'not_active');
  end if;
  v_reason := public.auto_topup_block_reason(p_user);
  if v_reason is not null then
    update public.auto_topup_settings set status = 'paused', pause_reason = v_reason, updated_at = now() where user_id = p_user;
    return jsonb_build_object('status', 'skip', 'reason', v_reason);
  end if;
  if s.failures >= 2 then return jsonb_build_object('status', 'skip', 'reason', 'failures'); end if;
  if s.charge_locked_at is not null and s.charge_locked_at > now() - interval '10 minutes' then
    return jsonb_build_object('status', 'skip', 'reason', 'locked');
  end if;
  if exists (select 1 from public.payment_orders where user_id = p_user and status = 'pending'
              and auto_topup and created_at > now() - interval '30 minutes') then
    return jsonb_build_object('status', 'skip', 'reason', 'pending');
  end if;
  if public.credit_balance(p_user) >= s.threshold_credits then
    return jsonb_build_object('status', 'skip', 'reason', 'above_threshold');
  end if;
  select case s.pack when 'starter' then 2500 when 'matchday' then 6000 else 12000 end as cents,
         case s.pack when 'starter' then 25 when 'matchday' then 65 else 140 end as credits into v_pack;
  -- Monthly cap, counted per South African calendar month, on paid and in-flight automatic charges.
  select coalesce(sum(amount_cents), 0) into v_spent from public.payment_orders
   where user_id = p_user and auto_topup and status in ('paid', 'pending')
     and created_at >= date_trunc('month', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
  if v_spent + v_pack.cents > s.monthly_cap_cents then
    return jsonb_build_object('status', 'skip', 'reason', 'cap');
  end if;
  insert into public.payment_orders (user_id, pack, credits, amount_cents, auto_topup)
  values (p_user, s.pack, v_pack.credits, v_pack.cents, true) returning id into v_order;
  update public.auto_topup_settings set charge_locked_at = now(), updated_at = now() where user_id = p_user;
  return jsonb_build_object('status', 'ok', 'order', v_order, 'token', s.pf_token,
                            'amountCents', v_pack.cents, 'credits', v_pack.credits);
end $$;

-- Called when PayFast confirms the set-up payment: stores the token and switches the member's auto top-up on.
create or replace function public.auto_topup_store_token(p_order uuid, p_token text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid;
begin
  if coalesce(p_token, '') = '' then return 'no_token'; end if;
  select user_id into v_user from public.payment_orders where id = p_order and topup_setup;
  if v_user is null then return 'not_found'; end if;
  update public.auto_topup_settings
     set pf_token = p_token, status = 'active', failures = 0, pause_reason = null, consented_at = coalesce(consented_at, now()), updated_at = now()
   where user_id = v_user and status in ('pending', 'paused', 'cancelled', 'active');
  return 'stored';
end $$;

-- Outcome of an automatic charge: a paid one clears failures; a second failure in a row pauses it. Every charge and
-- every pause tells the member (bell and push through the personalised notification engine).
create or replace function public.auto_topup_after_order()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.auto_topup_settings;
begin
  if not new.auto_topup or new.status = old.status then return new; end if;
  begin
    if new.status = 'paid' then
      update public.auto_topup_settings set failures = 0, charge_locked_at = null, last_charge_at = now(), updated_at = now()
       where user_id = new.user_id;
      perform public.enqueue_personalized_notification(new.user_id, 'auto_topup:' || new.id, 'auto_topup', 'account',
        'Auto top-up charged',
        'Auto top-up added ' || new.credits || ' credits and charged R' || to_char(new.amount_cents / 100.0, 'FM999990.00') ||
        ' to your saved card. You can change or cancel it in your Wallet.', '/wallet');
    elsif new.status in ('failed', 'cancelled') then
      update public.auto_topup_settings set failures = failures + 1, charge_locked_at = null, updated_at = now()
       where user_id = new.user_id returning * into s;
      if s.failures >= 2 then
        update public.auto_topup_settings set status = 'paused', pause_reason = 'failures', updated_at = now() where user_id = new.user_id;
        perform public.enqueue_personalized_notification(new.user_id, 'auto_topup_paused:' || new.id, 'auto_topup', 'account',
          'Auto top-up paused',
          'We could not take your last two automatic top-ups, so auto top-up is paused. Nothing more will be charged until you switch it on again in your Wallet.', '/wallet');
      end if;
    end if;
  exception when others then
    raise warning 'auto top-up follow-up failed for order %: %', new.id, sqlerrm;
  end;
  return new;
end $$;
drop trigger if exists payment_orders_auto_topup on public.payment_orders;
create trigger payment_orders_auto_topup after update of status on public.payment_orders
  for each row execute function public.auto_topup_after_order();

revoke all on function public.auto_topup_block_reason(uuid), public.auto_topup_candidates(integer),
  public.auto_topup_claim(uuid), public.auto_topup_store_token(uuid, text), public.auto_topup_after_order() from public, anon, authenticated;
grant execute on function public.auto_topup_block_reason(uuid), public.auto_topup_candidates(integer),
  public.auto_topup_claim(uuid), public.auto_topup_store_token(uuid, text) to service_role;

-- Charge check every 10 minutes between 06:00 and 21:59 SAST. It does nothing while auto_topup_enabled is false.
select cron.unschedule('auto-topup') where exists (select 1 from cron.job where jobname = 'auto-topup');
select cron.schedule('auto-topup', '*/10 4-19 * * *', $$select public.invoke_cron('/api/cron/auto-topup')$$);

-- Platform Updates (source of truth): A6 is built and waiting for the switch-on check; stale rows reconciled.
update public.platform_implementation_tasks
   set status = 'in_progress', progress = 80,
       description = 'Built 11 Dec: opt-in auto top-up (PayFast tokenisation, level, monthly cap, cancel, pause after two failures and during breaks), cron every 10 minutes, Wallet panel. OFF until the owner enables ad hoc payments in PayFast and a sandbox test passes; switch-on check 18 Dec 11:00 SAST (app_settings.auto_topup_enabled). Legal wording is drafted in docs/legal-changelog.md and publishes with the switch-on. Steps in docs/payments.md.',
       updated_at = now()
 where title = 'A6 PAYG auto top-up (PayFast tokenisation)';
update public.platform_implementation_tasks
   set status = 'completed', progress = 100, completed_at = coalesce(completed_at, now()), updated_at = now(),
       description = 'Betslip Builder with PUNT AI slip analysis launched 7 Dec 2026 (see the completed Betslip Builder tasks).'
 where title = 'B1 Betslip Builder with PUNT AI slip analysis' and status <> 'completed';
update public.platform_implementation_tasks
   set status = 'completed', progress = 100, completed_at = coalesce(completed_at, now()), updated_at = now(),
       description = 'Welcome and rewards onboarding emails approved by the owner on 5 Dec and live; welcome sending resumed.'
 where title = 'New welcome email and rewards onboarding email' and status <> 'completed';
