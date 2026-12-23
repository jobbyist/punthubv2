-- Brand Ambassador Festive League campaign (owner request, 23 Dec 2026). Reusable for every ambassador.
-- 1. Ambassadors become co-captain (a title, no extra powers) when they join the public Festive League.
-- 2. A join voucher: an admin saves the code; the email goes out once the ambassador has joined AND a code is saved.
-- 3. Campaign targets and progress on the ambassador dashboard, counted from links that carry the ambassador's code.
-- 4. A Festive League brief email, queued by an admin per ambassador.

alter table public.league_members drop constraint league_members_role_check;
alter table public.league_members add constraint league_members_role_check
  check (role in ('captain', 'co_captain', 'member'));

create table public.ambassador_vouchers (
  id uuid primary key default gen_random_uuid(),
  ambassador_id uuid not null references public.marketing_ambassadors(id) on delete cascade,
  purpose text not null default 'festive_join' check (purpose in ('festive_join')),
  retailer text not null default 'ott' check (retailer in ('ott', 'takealot', 'mrd')),
  value_zar integer not null check (value_zar between 1 and 1000),
  code text not null check (char_length(code) between 4 and 64),
  created_at timestamptz not null default now(),
  released_at timestamptz,
  unique (ambassador_id, purpose)
);
alter table public.ambassador_vouchers enable row level security;
revoke all on public.ambassador_vouchers from anon, authenticated;
grant select on public.ambassador_vouchers to authenticated;
grant all on public.ambassador_vouchers to service_role;
create policy ambassador_vouchers_admin_read on public.ambassador_vouchers
  for select to authenticated using (public.is_admin());

-- Two new message events (the rest is unchanged from 20261206000000).
create or replace function public.ambassador_enqueue(p_id uuid, p_event text, p_key text, p_data jsonb default '{}'::jsonb)
returns boolean language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare v public.marketing_ambassadors%rowtype; v_msg uuid; v_title text; v_text text;
begin
  select * into v from public.marketing_ambassadors where id = p_id;
  if not found or v.is_demo or v.status not in ('invited','trial','active') then return false; end if;
  insert into public.ambassador_messages (ambassador_id, event, dedupe_key, data)
  values (p_id, p_event, p_key, coalesce(p_data, '{}')) on conflict (dedupe_key) do nothing returning id into v_msg;
  if v_msg is null then return false; end if;
  select t, m into v_title, v_text from (values
    ('welcome', 'Welcome to the Puntr ambassador programme', 'Your dashboard, referral link, discount code and documents are ready.'),
    ('referral_registered', 'New referral registered', 'A new member joined through your referral.'),
    ('first_pro', 'First Pro conversion', 'A member you referred made a first Puntr Pro payment.'),
    ('first_commission', 'First commission recorded', 'Your first commission is recorded and pending review.'),
    ('commission_approved', 'Commission approved', 'A commission was approved. See your earnings.'),
    ('payout', 'Payout recorded', 'A payout was recorded. See your earnings for the reference.'),
    ('weekly_summary', 'Your weekly summary', 'Your figures for last week are on your dashboard.'),
    ('trial_expiring', 'Your trial ends soon', 'Check your dashboard for your trial end date.'),
    ('milestone', 'Target reached', 'You reached one of your programme targets.'),
    ('festive_brief', 'Your Festive League campaign', 'Your Festive League link, targets and graphics are on your dashboard.'),
    ('festive_voucher', 'You''re a Festive League co-captain', 'Thanks for joining. Your voucher is on its way to your email.')) e(k, t, m)
  where e.k = p_event;
  if v.user_id is not null and v_title is not null then
    insert into public.notifications (recipient_id, title, message, category, target_url)
    values (v.user_id, v_title, v_text, 'service', '/partners/dashboard');
  end if;
  return true;
end $function$;

-- Sends the voucher once: only when the ambassador is in the Festive League and a code is saved, in either order.
create or replace function private.ambassador_release_voucher(p_id uuid)
returns boolean language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare v public.ambassador_vouchers%rowtype;
begin
  select * into v from public.ambassador_vouchers
    where ambassador_id = p_id and purpose = 'festive_join' and released_at is null for update;
  if not found then return false; end if;
  if not exists (
    select 1 from public.league_members m join public.leagues l on l.id = m.league_id
      join public.marketing_ambassadors a on a.user_id = m.user_id
    where a.id = p_id and l.public_key = 'festive-2026' and m.left_at is null) then return false; end if;
  if not public.ambassador_enqueue(p_id, 'festive_voucher', 'festive_voucher:' || v.id,
    jsonb_build_object('code', v.code, 'value', v.value_zar, 'retailer', v.retailer)) then return false; end if;
  update public.ambassador_vouchers set released_at = now() where id = v.id;
  return true;
end $function$;
revoke all on function private.ambassador_release_voucher(uuid) from public, anon, authenticated;

create or replace function public.ambassador_on_league_join()
returns trigger language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare v_id uuid;
begin
  -- A programme problem must never block a member joining a league.
  begin
    if new.left_at is null and exists (select 1 from public.leagues where id = new.league_id and public_key = 'festive-2026') then
      select id into v_id from public.marketing_ambassadors
        where user_id = new.user_id and status in ('invited','trial','active') and not is_demo;
      if v_id is not null then
        update public.league_members set role = 'co_captain'
          where league_id = new.league_id and user_id = new.user_id and role = 'member';
        perform private.ambassador_release_voucher(v_id);
      end if;
    end if;
  exception when others then raise warning 'ambassador league join failed: %', sqlerrm;
  end;
  return null;
end $function$;
revoke all on function public.ambassador_on_league_join() from public, anon, authenticated;
create trigger ambassador_on_league_join after insert or update of left_at on public.league_members
  for each row execute function public.ambassador_on_league_join();

-- Links that carry an ambassador's code now credit the ambassador for joins by existing members too.
create or replace function public.join_league(p_code text, p_utm jsonb default null::jsonb, p_ref text default null::text)
returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare me profiles; l leagues; v_ref uuid;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'Sign in first'; end if;
  if not coalesce(me.is_18_attested,false) then raise exception 'Confirm you are 18+ first'; end if;
  if coalesce(me.responsible_play_locked,false) then raise exception 'Your account is on a break'; end if;
  select * into l from leagues where invite_code = upper(trim(p_code)) and archived_at is null for update;
  if l.id is null then raise exception 'Invite not found'; end if;
  if exists (select 1 from league_members where league_id=l.id and user_id=me.id and left_at is null) then
    return l.id;
  end if;
  if (select count(*) from league_members where league_id=l.id and left_at is null) >= l.max_members then
    raise exception 'league_full';
  end if;
  if l.public_key is null then
    perform pg_advisory_xact_lock(hashtext('league_slots:' || me.id::text));
    if private.league_slots_used(me.id) >= public.setting_int('league_max_memberships', 10) then
      raise exception 'limit_memberships';
    end if;
    if (select count(*) from league_join_events e
        where e.user_id = me.id and e.joined_at > now() - interval '24 hours') >= 20 then
      raise exception 'limit_daily_join';
    end if;
  end if;
  if p_ref is not null and length(trim(p_ref)) between 3 and 32 then
    select id into v_ref from profiles where referral_code = trim(p_ref) and id <> me.id and not is_banned;
    if v_ref is null then
      select a.user_id into v_ref from marketing_ambassadors a
        where upper(a.referral_code) = upper(trim(p_ref)) and a.status in ('invited','trial','active')
          and not a.is_demo and a.user_id <> me.id;
    end if;
  end if;
  insert into league_members(league_id, user_id) values (l.id, me.id)
    on conflict (league_id, user_id) do update set left_at = null, joined_at = now();
  insert into league_join_events(league_id, user_id, via, inviter_id, invite_code, utm, referrer_id)
    values (l.id, me.id, case when l.moved_at is not null then 'pool_move' else 'invite_link' end,
            l.owner_id, l.invite_code, p_utm, v_ref);
  return l.id;
end $function$;

-- Counts only (never who): null until an admin starts the campaign for this ambassador.
create or replace function private.ambassador_festive_progress(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $function$
declare a public.marketing_ambassadors%rowtype; v_league public.leagues%rowtype; v_from date; v_to date;
  v_start timestamptz; v_end timestamptz; v_joins integer; v_active integer; v_private integer; v_private_code text;
begin
  select * into a from public.marketing_ambassadors where id = p_id;
  if not found or not (a.goals ? 'festive_from') then return null; end if;
  v_from := (a.goals ->> 'festive_from')::date; v_to := (a.goals ->> 'festive_to')::date;
  v_start := v_from::timestamp at time zone 'Africa/Johannesburg';
  v_end := (v_to + 1)::timestamp at time zone 'Africa/Johannesburg';
  select * into v_league from public.leagues where public_key = 'festive-2026';
  with mine as (
    select referred_user_id as uid from public.ambassador_referrals where ambassador_id = p_id
    union select e.user_id from public.league_join_events e where a.user_id is not null and e.referrer_id = a.user_id
  ), members as (
    select m.user_id as uid, m.league_id, m.joined_at from public.league_members m
      join public.leagues l on l.id = m.league_id join public.profiles p on p.id = m.user_id
    where m.left_at is null and m.user_id is distinct from a.user_id
      and p.role is distinct from 'admin' and not coalesce(p.is_ai_participant, false)
      -- Only the campaign's own leagues count. The Festive League still counts if it is archived after it ends.
      and ((l.id = v_league.id and m.user_id in (select uid from mine))
        or (l.owner_id = a.user_id and l.public_key is null and l.archived_at is null))
  )
  select
    (select count(*) from members where league_id = v_league.id and joined_at >= v_start and joined_at < v_end),
    (select count(*) from (select distinct uid from members) u where exists (
      select 1 from public.predictions x where x.user_id = u.uid and x.created_at >= v_start and x.created_at < v_end
      group by date_trunc('week', x.created_at at time zone 'Africa/Johannesburg') having count(*) >= 3))
  into v_joins, v_active;
  select count(m.user_id), l.invite_code into v_private, v_private_code
    from public.leagues l join public.league_members m on m.league_id = l.id and m.left_at is null
    where l.owner_id = a.user_id and l.public_key is null and l.archived_at is null
    group by l.id order by count(m.user_id) desc, l.created_at limit 1;
  return jsonb_build_object('from', v_from, 'to', v_to, 'inviteCode', case when v_league.archived_at is null then v_league.invite_code end,
    'privateInviteCode', v_private_code,
    'joined', exists (select 1 from public.league_members where league_id = v_league.id and user_id = a.user_id and left_at is null),
    'joins', v_joins, 'active', v_active, 'privateMembers', coalesce(v_private, 0),
    'targets', jsonb_build_object('joins', a.goals -> 'festive_joins', 'active', a.goals -> 'festive_active',
      'privateMembers', a.goals -> 'festive_private_members', 'posts', a.goals -> 'posts_per_month'));
end $function$;
revoke all on function private.ambassador_festive_progress(uuid) from public, anon, authenticated;

create or replace function public.ambassador_dashboard_extra(p_id uuid)
returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp' as $function$
  select jsonb_build_object(
    'payoutSchedule', (select nullif(value, '') from public.app_settings where key = 'ambassador_payout_schedule'),
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('amount', amount, 'reference', reference, 'createdAt', created_at) order by created_at desc)
      from public.ambassador_payouts where ambassador_id = p_id), '[]'::jsonb),
    'festive', private.ambassador_festive_progress(p_id))
$function$;

-- Starts the campaign for one ambassador: targets, trial and discount dates to the end date, and the brief email.
create or replace function private.start_ambassador_festive(p_id uuid, p_from date, p_to date, p_voucher integer default null)
returns text language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare a public.marketing_ambassadors%rowtype; v_google boolean;
begin
  select * into a from public.marketing_ambassadors where id = p_id for update;
  if not found or a.is_demo or a.user_id is null or a.referral_code is null or a.status not in ('invited','trial','active') then
    return 'steps_missing';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to > p_from + 90 then return 'invalid_dates'; end if;
  if exists (select 1 from public.ambassador_messages where dedupe_key = 'festive_brief:' || p_id) then return 'already_started'; end if;
  update public.marketing_ambassadors set
    goals = jsonb_build_object('festive_joins', 25, 'festive_active', 15, 'festive_private_members', 10) || goals
      || jsonb_build_object('festive_from', p_from, 'festive_to', p_to),
    trial_started_at = coalesce(trial_started_at, p_from),
    trial_ends_at = greatest(coalesce(trial_ends_at, p_to), p_to),
    discount_expires_at = case when discount_expires_at is null then null else greatest(discount_expires_at, p_to) end
  where id = p_id;
  select coalesce(raw_app_meta_data -> 'providers' ? 'google', false) into v_google from auth.users where id = a.user_id;
  perform public.ambassador_enqueue(p_id, 'festive_brief', 'festive_brief:' || p_id,
    jsonb_build_object('google', v_google, 'voucher', p_voucher) || private.ambassador_festive_progress(p_id));
  -- An ambassador who joined before they were approved gets the title, and any saved voucher, now.
  update public.league_members m set role = 'co_captain' from public.leagues l
    where l.id = m.league_id and l.public_key = 'festive-2026' and m.user_id = a.user_id and m.left_at is null and m.role = 'member';
  perform private.ambassador_release_voucher(p_id);
  return 'queued';
end $function$;
revoke all on function private.start_ambassador_festive(uuid, date, date, integer) from public, anon, authenticated;

create or replace function public.admin_start_ambassador_festive(p_id uuid, p_from date, p_to date, p_voucher integer default null)
returns text language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Administrators only'; end if;
  return private.start_ambassador_festive(p_id, p_from, p_to, p_voucher);
end $function$;

create or replace function public.admin_set_ambassador_voucher(p_id uuid, p_code text, p_value integer, p_retailer text default 'ott')
returns text language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Administrators only'; end if;
  if not exists (select 1 from public.marketing_ambassadors where id = p_id and not is_demo) then return 'demo'; end if;
  if char_length(trim(coalesce(p_code, ''))) not between 4 and 64 then return 'invalid_code'; end if;
  if exists (select 1 from public.ambassador_vouchers where ambassador_id = p_id and purpose = 'festive_join' and released_at is not null) then
    return 'already_sent';
  end if;
  insert into public.ambassador_vouchers (ambassador_id, retailer, value_zar, code) values (p_id, p_retailer, p_value, trim(p_code))
    on conflict (ambassador_id, purpose) do update set retailer = excluded.retailer, value_zar = excluded.value_zar, code = excluded.code;
  -- The code itself never goes into the audit log.
  insert into public.ambassador_audit_log (ambassador_id, actor, action, detail)
    values (p_id, auth.uid(), 'voucher:saved', jsonb_build_object('retailer', p_retailer, 'value_zar', p_value));
  perform private.ambassador_release_voucher(p_id);
  return 'ok';
end $function$;
revoke all on function public.admin_start_ambassador_festive(uuid, date, date, integer) from public, anon;
revoke all on function public.admin_set_ambassador_voucher(uuid, text, integer, text) from public, anon;
grant execute on function public.admin_start_ambassador_festive(uuid, date, date, integer) to authenticated;
grant execute on function public.admin_set_ambassador_voucher(uuid, text, integer, text) to authenticated;

-- Recruiting: R50, once, when an ambassador someone introduced has brought in 5 active players (owner delegated the
-- amount, 23 Dec 2026). It starts as pending and is approved and paid like every other commission.
alter table public.marketing_ambassadors add column recruited_by uuid references public.marketing_ambassadors(id) on delete set null;
alter table public.marketing_ambassadors add constraint marketing_ambassadors_recruiter_check check (recruited_by is distinct from id);
alter table public.marketing_ambassador_commissions drop constraint marketing_ambassador_commissions_commission_type_check;
alter table public.marketing_ambassador_commissions add constraint marketing_ambassador_commissions_commission_type_check
  check (commission_type in ('pro_recurring', 'payg_credit', 'ambassador_referral', 'adjustment'));

create or replace function private.accrue_ambassador_recruits()
returns void language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare r record; v_day date := (now() at time zone 'Africa/Johannesburg')::date;
begin
  for r in
    select n.id, n.recruited_by from public.marketing_ambassadors n join public.marketing_ambassadors b on b.id = n.recruited_by
    where n.status in ('invited','trial','active') and b.status in ('invited','trial','active') and not n.is_demo and not b.is_demo
      and n.goals ? 'festive_from'
      and not exists (select 1 from public.marketing_ambassador_commissions c where c.source = 'ambassador_referral' and c.transaction_id = n.id::text)
  loop
    if coalesce((private.ambassador_festive_progress(r.id) ->> 'active')::integer, 0) >= 5 then
      insert into public.marketing_ambassador_commissions (ambassador_id, commission_type, period_start, period_end,
        qualifying_revenue, commission_rate, commission_amount, currency, status, source, transaction_id, notes)
      values (r.recruited_by, 'ambassador_referral', v_day, v_day, 0, 0, 50, 'ZAR', 'pending', 'ambassador_referral', r.id::text,
        'Introduced an ambassador who has brought in 5 active players')
      on conflict (source, transaction_id) where transaction_id is not null do nothing;
    end if;
  end loop;
end $function$;
revoke all on function private.accrue_ambassador_recruits() from public, anon, authenticated;
select cron.schedule('ambassador-recruits', '20 4 * * *', $$select private.accrue_ambassador_recruits()$$);

create or replace function public.admin_set_ambassador_recruiter(p_id uuid, p_username text)
returns text language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare v_by uuid;
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Administrators only'; end if;
  select a.id into v_by from public.marketing_ambassadors a join public.profiles p on p.id = a.user_id
    where lower(p.username::text) = lower(ltrim(trim(coalesce(p_username, '')), '@')) and not a.is_demo;
  if v_by is null or v_by = p_id then return 'recruiter_not_found'; end if;
  if exists (select 1 from public.marketing_ambassador_commissions where source = 'ambassador_referral' and transaction_id = p_id::text) then
    return 'recruit_recorded';
  end if;
  update public.marketing_ambassadors set recruited_by = v_by where id = p_id;
  return 'ok';
end $function$;
revoke all on function public.admin_set_ambassador_recruiter(uuid, text) from public, anon;
grant execute on function public.admin_set_ambassador_recruiter(uuid, text) to authenticated;

-- Ready-made Festive League creatives already served by puntr.co.za, shared with every ambassador.
insert into public.marketing_assets (name, asset_type, channel, external_url, mime_type, usage_instructions, ambassador_visible)
select v.name, 'creative', 'all', v.url, v.mime, v.how, true from (values
  ('Festive League: group chat (1080 x 1350)', 'https://puntr.co.za/ads/puntr-meta-01-group-chat-feed-4x5.png', 'image/png',
   'Instagram and Facebook feed. Add your Festive League link and label the post Ad.'),
  ('Festive League: 50+ games reel, with music (14 s)', 'https://puntr.co.za/ads/puntr-meta-reel-B-50-games-music.mp4', 'video/mp4',
   'Reels, TikTok and WhatsApp Status. Add your Festive League link and label the post Ad.')) v(name, url, mime, how)
where not exists (select 1 from public.marketing_assets m where m.external_url = v.url);

-- Emails keep going out until 23:45 SAST (was 19:45), so a join in the evening is answered the same evening.
select cron.schedule('ambassador-messages', '*/15 5-21 * * *', $$select public.invoke_cron('/api/cron/ambassador-messages')$$);

insert into public.notice_versions (kind, version, effective_at, url)
select k, '2026-12-23-ambassador-festive', now(), u from (values ('privacy', '/privacy'), ('terms', '/terms')) v(k, u)
where not exists (select 1 from public.notice_versions n where n.kind = v.k and n.version = '2026-12-23-ambassador-festive');

notify pgrst, 'reload schema';
