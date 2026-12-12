-- Owner decision, 12 December 2026: every reward redemption needs approval first.
-- 1. Redeeming never fulfils on its own; the redemption waits as 'requested' until an admin approves or declines it.
-- 2. Emails (service messages through the outbox): an alert to support, a "received" email, then an approved or declined email.

update public.rewards set requires_approval = true where not requires_approval;

create or replace function private.redeem_reward(p_reward uuid)
returns public.redemptions
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_r public.rewards;
  v_balance integer;
  v_has_codes boolean;
  v_code public.reward_codes;
  v_red public.redemptions;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not public.mfa_ok() then
    raise exception 'mfa_required' using errcode = 'P0001';
  end if;
  if not public.reward_setting('rewards_enabled') then
    raise exception 'rewards_disabled' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('puntpoints:' || v_uid::text));
  select * into v_r from public.rewards where id = p_reward and active for update;
  if not found or (v_r.kind = 'betting_voucher' and not public.reward_setting('betting_vouchers_enabled')) then
    raise exception 'reward_not_found' using errcode = 'P0001';
  end if;
  if not public.is_admin() and (now() < public.launch_at() or (v_r.available_from is not null and v_r.available_from > now())) then
    raise exception 'not_yet_available' using errcode = 'P0001';
  end if;
  if not public.member_may_redeem(v_uid) then
    raise exception 'not_eligible' using errcode = 'P0001';
  end if;
  if (select count(*) from public.redemptions
      where user_id = v_uid and status <> 'cancelled'
        and (created_at at time zone 'Africa/Johannesburg')::date = (now() at time zone 'Africa/Johannesburg')::date) >= 5 then
    raise exception 'daily_limit' using errcode = 'P0001';
  end if;
  select coalesce(sum(points), 0) into v_balance from public.puntpoints_ledger where user_id = v_uid;
  if v_balance < v_r.points_cost then
    raise exception 'insufficient_points' using errcode = 'P0001';
  end if;
  select exists (select 1 from public.reward_codes where reward_id = v_r.id) into v_has_codes;
  if v_has_codes then
    select * into v_code from public.reward_codes
    where reward_id = v_r.id and redemption_id is null
    order by created_at limit 1 for update skip locked;
    if not found then
      raise exception 'out_of_stock' using errcode = 'P0001';
    end if;
  elsif v_r.stock is not null then
    if v_r.stock <= 0 then
      raise exception 'out_of_stock' using errcode = 'P0001';
    end if;
    update public.rewards set stock = stock - 1 where id = v_r.id;
  end if;
  insert into public.redemptions (user_id, reward_id, points)
  values (v_uid, v_r.id, v_r.points_cost)
  returning * into v_red;
  insert into public.puntpoints_ledger (user_id, kind, points, ref_id, reason)
  values (v_uid, 'spend', -v_r.points_cost, v_red.id::text, v_r.code);
  if v_has_codes then
    update public.reward_codes set redemption_id = v_red.id where id = v_code.id;
  end if;
  -- Always left as 'requested': an admin approves it (admin_fulfil_redemption) or declines it and refunds the points.
  return v_red;
end;
$function$;

create or replace function private.enqueue_redemption_emails()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
  v_kind text;
  v_email text;
  v_stamp text;
  v_end text;
begin
  select title, kind into v_title, v_kind from public.rewards where id = new.reward_id;
  select email into v_email from auth.users where id = new.user_id;
  v_title := coalesce(v_title, 'a reward');
  v_end := case when v_kind = 'betting_voucher' then E'Ad. 18+ only. T&Cs apply. ' else E'18+ only. ' end
    || 'National Responsible Gambling Programme helpline: 0800 006 008.';

  if tg_op = 'INSERT' then
    v_stamp := to_char(new.created_at at time zone 'Africa/Johannesburg', 'YYYY-MM-DD HH24:MI') || ' SAST';
    insert into public.email_outbox (user_id, to_email, kind, subject, body, priority, event_key)
    values (null, 'support@puntr.co.za', 'service', 'New reward redemption to approve',
      'A member redeemed a reward. It needs approval before it is sent.' || E'\n\n' ||
      'Reward: ' || v_title || E'\n' ||
      'PuntPoints: ' || new.points::text || E'\n' ||
      'Member: ' || coalesce(v_email, '(no email)') || E'\n' ||
      'Account ID: ' || new.user_id::text || E'\n' ||
      'Requested: ' || v_stamp || E'\n\n' ||
      'Open Admin > Rewards > Redemptions to approve or decline it.',
      1, 'redemption-alert:' || new.id::text)
    on conflict (event_key) where event_key is not null do nothing;

    insert into public.email_outbox (user_id, kind, subject, body, priority, event_key)
    values (new.user_id, 'service', 'We have your Puntr reward request',
      'We have received your request for ' || v_title || '. It used ' || new.points::text || ' PuntPoints.' || E'\n\n' ||
      'Our team checks every reward before it is sent. We will email you when it is approved. If we cannot approve it, your points go back to your balance and we tell you why.' || E'\n\n' ||
      'PuntPoints are a loyalty scheme and have no cash value.' || E'\n\n' || v_end,
      3, 'redemption-received:' || new.id::text)
    on conflict (event_key) where event_key is not null do nothing;
  elsif new.status = 'fulfilled' and old.status is distinct from 'fulfilled' then
    insert into public.email_outbox (user_id, kind, subject, body, priority, event_key)
    values (new.user_id, 'service', 'Your Puntr reward is approved',
      'Your request for ' || v_title || ' has been approved.' || E'\n\n' ||
      case when new.voucher_code is not null
        then 'Your code: ' || new.voucher_code || E'\n\n' || 'You can also copy it from the Rewards page on Puntr.' || E'\n\n'
        else 'If it needs anything from you, such as delivery details, we will email you separately.' || E'\n\n' end ||
      v_end,
      3, 'redemption-approved:' || new.id::text)
    on conflict (event_key) where event_key is not null do nothing;
  elsif new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    insert into public.email_outbox (user_id, kind, subject, body, priority, event_key)
    values (new.user_id, 'service', 'We could not approve your Puntr reward request',
      'We could not approve your request for ' || v_title || '. Your ' || new.points::text || ' PuntPoints are back in your balance.' || E'\n\n' ||
      case when nullif(btrim(coalesce(new.note, '')), '') is not null then 'Reason: ' || btrim(new.note) || E'\n\n' else '' end ||
      v_end,
      3, 'redemption-declined:' || new.id::text)
    on conflict (event_key) where event_key is not null do nothing;
  end if;
  return new;
exception when others then
  -- An email problem must never block a redemption or an admin decision.
  raise warning 'Could not queue redemption email for %: %', new.id, sqlerrm;
  return new;
end;
$$;
revoke all on function private.enqueue_redemption_emails() from public, anon, authenticated;

drop trigger if exists redemptions_enqueue_emails_insert on public.redemptions;
create trigger redemptions_enqueue_emails_insert after insert on public.redemptions
  for each row execute function private.enqueue_redemption_emails();
drop trigger if exists redemptions_enqueue_emails_update on public.redemptions;
create trigger redemptions_enqueue_emails_update after update of status on public.redemptions
  for each row when (new.status is distinct from old.status) execute function private.enqueue_redemption_emails();

insert into public.notice_versions (kind, version, effective_at, url)
values ('terms', '2026-12-12-reward-approval', now(), '/terms')
on conflict (kind, version) do nothing;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Reward redemptions: approval first, with email alerts',
  'Every redemption now waits for an admin. Support gets an alert, the member gets a received email, then an approved (with code) or declined (points refunded) email. Terms updated. Left: owner approval of the four email texts.',
  'Rewards & PuntPoints', 'in_progress', 'high', 90, 947
where not exists (select 1 from public.platform_implementation_tasks where sort_order = 947);
