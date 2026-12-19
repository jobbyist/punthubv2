-- "Refer 3 friends" Festive League offer (owner, 19 Dec 2026).
-- Invited members get a personal Festive League link. A friend counts when they join the Festive League through that
-- link, or sign up through the member's referral link and then join, between the offer's start and end. At 3 friends
-- the member picks a R50 voucher (OTT, Takealot or Mr D). On 24 Dec every member who qualifies gets 3 months of Puntr
-- Pro automatically; an admin verifies the friends and sends the voucher code from Admin > Rewards.

-- 1. Who brought a member into a league (the member whose personal link was used). Owner stays in inviter_id.
alter table public.league_join_events add column if not exists referrer_id uuid references public.profiles(id) on delete set null;
create index if not exists league_join_events_referrer_idx on public.league_join_events(referrer_id) where referrer_id is not null;

-- 2. Offers, who was invited, and each member's claim.
create table if not exists public.referral_offers (
  key text primary key,
  title text not null,
  league_id uuid not null references public.leagues(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reward_at timestamptz not null,
  target integer not null default 3 check (target between 1 and 50),
  pro_months integer not null default 3 check (pro_months between 0 and 12),
  voucher_options text[] not null default array['ott','takealot','mrd'],
  voucher_value_cents integer not null default 5000,
  announce_requested_at timestamptz,
  announced_at timestamptz,
  push_sent_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at and reward_at >= ends_at)
);
alter table public.referral_offers enable row level security;
revoke all on public.referral_offers from anon, authenticated;
grant all on public.referral_offers to service_role;

create table if not exists public.referral_offer_audience (
  offer_key text not null references public.referral_offers(key) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  added_by uuid references public.profiles(id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (offer_key, user_id)
);
alter table public.referral_offer_audience enable row level security;
revoke all on public.referral_offer_audience from anon, authenticated;
grant all on public.referral_offer_audience to service_role;

create table if not exists public.referral_offer_claims (
  offer_key text not null references public.referral_offers(key) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  voucher_choice text,
  chosen_at timestamptz,
  verified_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  rejected_at timestamptz,
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 300),
  pro_granted_at timestamptz,
  pro_entitlement_id uuid references public.user_entitlements(id) on delete set null,
  voucher_code text check (voucher_code is null or char_length(voucher_code) between 4 and 120),
  voucher_sent_at timestamptz,
  voucher_sent_by uuid references public.profiles(id) on delete set null,
  primary key (offer_key, user_id)
);
alter table public.referral_offer_claims enable row level security;
drop policy if exists referral_offer_claims_select_own on public.referral_offer_claims;
create policy referral_offer_claims_select_own on public.referral_offer_claims
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke all on public.referral_offer_claims from anon, authenticated;
grant select on public.referral_offer_claims to authenticated;
grant all on public.referral_offer_claims to service_role;

-- 3. The offer itself and the four members the owner invited.
insert into public.referral_offers (key, title, league_id, starts_at, ends_at, reward_at)
select 'festive-2026-refer3', 'Refer 3 friends to the Festive League', l.id,
  timestamptz '2026-12-19 00:00:00+02', timestamptz '2026-12-21 23:59:59+02', timestamptz '2026-12-24 08:00:00+02'
from public.leagues l where l.season_key = 'festive-2026' and l.archived_at is null
order by l.created_at limit 1
on conflict (key) do nothing;

insert into public.referral_offer_audience (offer_key, user_id)
select 'festive-2026-refer3', p.id from public.profiles p
where p.username::text in ('1teensomething', 'majorbagguete', 'sici_s86', 'queenofboom')
  and exists (select 1 from public.referral_offers where key = 'festive-2026-refer3')
on conflict do nothing;

-- 4. join_league remembers whose personal link brought the member in (p_ref is that member's referral code).
drop function if exists public.join_league(text, jsonb);
create or replace function public.join_league(p_code text, p_utm jsonb default null, p_ref text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare me profiles; l leagues; v_ref uuid;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'Sign in first'; end if;
  if not coalesce(me.is_18_attested,false) then raise exception 'Confirm you are 18+ first'; end if;
  if coalesce(me.responsible_play_locked,false) then raise exception 'Your account is on a break'; end if;
  select * into l from leagues where invite_code = upper(trim(p_code)) and archived_at is null;
  if l.id is null then raise exception 'Invite not found'; end if;
  if exists (select 1 from league_members where league_id=l.id and user_id=me.id and left_at is null) then
    return l.id;
  end if;
  if (select count(*) from league_members where league_id=l.id and left_at is null) >= l.max_members then
    raise exception 'This league is full';
  end if;
  if p_ref is not null and length(trim(p_ref)) between 4 and 32 then
    select id into v_ref from profiles where referral_code = trim(p_ref) and id <> me.id and not is_banned;
  end if;
  insert into league_members(league_id, user_id) values (l.id, me.id)
    on conflict (league_id, user_id) do update set left_at = null, joined_at = now();
  insert into league_join_events(league_id, user_id, inviter_id, invite_code, utm, referrer_id)
    values (l.id, me.id, l.owner_id, l.invite_code, p_utm, v_ref);
  return l.id;
end $$;
revoke all on function public.join_league(text, jsonb, text) from public, anon;
grant execute on function public.join_league(text, jsonb, text) to authenticated;

-- 5. A member's qualifying friends: a real, 18+, email-confirmed member who first joined the offer's league inside
-- the offer window and is still in it, credited through the member's personal link or the member's referral sign-up.
create or replace function public.referral_offer_friends(p_offer text, p_user uuid)
returns table(friend_id uuid, username text, joined_at timestamptz, via text)
language sql stable security definer set search_path = public, auth, pg_temp as $$
  with o as (select * from public.referral_offers where key = p_offer),
  first_join as (
    select distinct on (e.user_id) e.user_id, e.joined_at, e.referrer_id
    from public.league_join_events e join o on e.league_id = o.league_id
    order by e.user_id, e.joined_at asc
  ),
  credited as (
    select f.user_id, f.joined_at,
      coalesce(f.referrer_id, case when p.created_at >= o.starts_at then p.referred_by end) as referrer,
      case when f.referrer_id is not null then 'link' else 'signup' end as via
    from first_join f
    join public.profiles p on p.id = f.user_id
    cross join o
    where f.joined_at >= o.starts_at and f.joined_at <= o.ends_at
  )
  select c.user_id, p.username::text, c.joined_at, c.via
  from credited c
  cross join o
  join public.profiles p on p.id = c.user_id
  join auth.users u on u.id = c.user_id
  join public.league_members m on m.league_id = o.league_id and m.user_id = c.user_id and m.left_at is null
  where c.referrer = p_user and c.user_id <> p_user
    and not p.is_banned and coalesce(p.is_ai_participant, false) = false and coalesce(p.role, '') <> 'admin'
    and coalesce(p.is_18_attested, false) and u.email_confirmed_at is not null
  order by c.joined_at;
$$;
revoke all on function public.referral_offer_friends(text, uuid) from public, anon, authenticated;
grant execute on function public.referral_offer_friends(text, uuid) to service_role;

create or replace function public.referral_offer_count(p_offer text, p_user uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from public.referral_offer_friends(p_offer, p_user);
$$;
revoke all on function public.referral_offer_count(text, uuid) from public, anon, authenticated;
grant execute on function public.referral_offer_count(text, uuid) to service_role;

create or replace function public.referral_offer_voucher_label(p_choice text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select case p_choice when 'ott' then 'OTT' when 'takealot' then 'Takealot' when 'mrd' then 'Mr D' else p_choice end;
$$;

-- 6. Member view. Nothing shows until the offer is announced, and only to invited members.
create or replace function public.my_referral_offer(p_offer text default 'festive-2026-refer3')
returns jsonb language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  o public.referral_offers;
  c public.referral_offer_claims;
  v_count integer;
  v_friends jsonb;
  v_code text;
  v_league_code text;
  v_status text;
  v_pro_until timestamptz;
begin
  if v_uid is null then return jsonb_build_object('status', 'none'); end if;
  select * into o from public.referral_offers where key = p_offer;
  if o.key is null or o.announced_at is null
     or not exists (select 1 from public.referral_offer_audience a where a.offer_key = o.key and a.user_id = v_uid) then
    return jsonb_build_object('status', 'none');
  end if;
  select * into c from public.referral_offer_claims where offer_key = o.key and user_id = v_uid;
  select coalesce(jsonb_agg(jsonb_build_object('username', f.username, 'joined_at', f.joined_at) order by f.joined_at), '[]'::jsonb),
         count(*)::integer
    into v_friends, v_count
    from public.referral_offer_friends(o.key, v_uid) f;
  select referral_code into v_code from public.profiles where id = v_uid;
  select invite_code into v_league_code from public.leagues where id = o.league_id;
  select expires_at into v_pro_until from public.user_entitlements where id = c.pro_entitlement_id;
  v_status := case
    when c.rejected_at is not null then 'rejected'
    when c.voucher_sent_at is not null then 'sent'
    when c.user_id is not null or v_count >= o.target then 'unlocked'
    when now() > o.ends_at then 'closed'
    else 'open' end;
  return jsonb_build_object(
    'status', v_status,
    'key', o.key,
    'count', v_count,
    'target', o.target,
    'starts_at', o.starts_at,
    'ends_at', o.ends_at,
    'reward_at', o.reward_at,
    'pro_months', o.pro_months,
    'voucher_value_cents', o.voucher_value_cents,
    'voucher_options', to_jsonb(o.voucher_options),
    'league_id', o.league_id,
    'league_code', v_league_code,
    'ref_code', v_code,
    'friends', v_friends,
    'choice', c.voucher_choice,
    'verified', c.verified_at is not null,
    'pro_granted_at', c.pro_granted_at,
    'pro_until', v_pro_until,
    'voucher_code', case when c.voucher_sent_at is not null then c.voucher_code end);
end;
$$;
revoke all on function public.my_referral_offer(text) from public, anon;
grant execute on function public.my_referral_offer(text) to authenticated;

-- 7. The member picks a voucher once they have reached the target (before the voucher is sent).
create or replace function public.choose_referral_offer_voucher(p_offer text, p_choice text)
returns jsonb language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  o public.referral_offers;
  c public.referral_offer_claims;
  v_first boolean;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into o from public.referral_offers where key = p_offer;
  if o.key is null or o.announced_at is null
     or not exists (select 1 from public.referral_offer_audience a where a.offer_key = o.key and a.user_id = v_uid) then
    return jsonb_build_object('status', 'not_eligible');
  end if;
  if not (p_choice = any(o.voucher_options)) then return jsonb_build_object('status', 'invalid'); end if;
  select * into c from public.referral_offer_claims where offer_key = o.key and user_id = v_uid;
  if c.user_id is null and public.referral_offer_count(o.key, v_uid) < o.target then
    return jsonb_build_object('status', 'locked');
  end if;
  if c.rejected_at is not null then return jsonb_build_object('status', 'rejected'); end if;
  if c.voucher_sent_at is not null then return jsonb_build_object('status', 'sent'); end if;
  v_first := c.voucher_choice is null;
  insert into public.referral_offer_claims (offer_key, user_id, voucher_choice, chosen_at)
  values (o.key, v_uid, p_choice, now())
  on conflict (offer_key, user_id) do update set voucher_choice = excluded.voucher_choice, chosen_at = now();
  if v_first then
    insert into public.admin_notifications (kind, dedupe_key, title, body, severity, target_tab)
    values ('referral_offer', 'referral-offer-choice:' || o.key || ':' || v_uid,
      'Referral offer: voucher picked',
      format('@%s picked a %s voucher. Check their friends and send the code in Admin > Rewards.',
        (select username::text from public.profiles where id = v_uid), public.referral_offer_voucher_label(p_choice)),
      'info', 'rewards')
    on conflict do nothing;
  end if;
  return jsonb_build_object('status', 'saved', 'choice', p_choice);
exception when unique_violation then
  return jsonb_build_object('status', 'saved', 'choice', p_choice);
end;
$$;
revoke all on function public.choose_referral_offer_voucher(text, text) from public, anon;
grant execute on function public.choose_referral_offer_voucher(text, text) to authenticated;

-- 8. Instant unlock: the moment a join brings an invited member to the target, they get an alert to pick a voucher.
create or replace function public.referral_offer_on_join()
returns trigger language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare
  o public.referral_offers;
  v_ref uuid;
begin
  for o in select * from public.referral_offers
           where league_id = new.league_id and announced_at is not null and now() between starts_at and ends_at loop
    for v_ref in select distinct x from unnest(array[new.referrer_id,
                   (select referred_by from public.profiles where id = new.user_id)]) as x where x is not null loop
      if exists (select 1 from public.referral_offer_audience a where a.offer_key = o.key and a.user_id = v_ref)
         and not exists (select 1 from public.referral_offer_claims c where c.offer_key = o.key and c.user_id = v_ref)
         and public.referral_offer_count(o.key, v_ref) >= o.target then
        insert into public.referral_offer_claims (offer_key, user_id) values (o.key, v_ref) on conflict do nothing;
        perform public.enqueue_personalized_notification(
          v_ref, 'referral-offer-unlocked:' || o.key, 'referral_offer_unlocked', 'account',
          'You''ve unlocked your Festive League rewards',
          format('%s friends joined through your link. Pick your R50 voucher on the Festive League page. 3 months of Puntr Pro turns on by 24 December.', o.target),
          '/l/' || (select invite_code from public.leagues where id = o.league_id),
          jsonb_build_object('email_cta_label', 'Pick my voucher', 'source', 'referral_offer'), now(),
          'You''ve unlocked your Festive League rewards',
          concat_ws(E'\n\n',
            format('%s friends have joined the Puntr Festive League through your link. Thank you for bringing them in.', o.target),
            'Pick the R50 voucher you''d like: OTT, Takealot or Mr D. Open the Festive League page and choose yours.',
            'We check every referral before we send the voucher. Your voucher code and 3 months of Puntr Pro arrive on or before 24 December 2026.',
            'Vouchers and Puntr Pro have no cash value. Puntr never takes bets.'));
      end if;
    end loop;
  end loop;
  return null;
exception when others then
  raise warning 'referral offer unlock check failed: %', sqlerrm;
  return null;
end;
$$;
drop trigger if exists league_join_events_referral_offer on public.league_join_events;
create trigger league_join_events_referral_offer after insert on public.league_join_events
  for each row execute function public.referral_offer_on_join();

-- 9. Announcement: an in-app pop-up for every invited member, and the email for members who agreed to marketing
-- email (the outbox checks consent again at send time). Push goes from /api/cron/referral-offer.
create or replace function public.referral_offer_announce(p_offer text)
returns integer language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare
  o public.referral_offers;
  v_code text;
  v_campaign uuid;
  v_n integer := 0;
  r record;
  v_body text;
begin
  select * into o from public.referral_offers where key = p_offer for update;
  if o.key is null or o.announce_requested_at is null or o.announced_at is not null then return 0; end if;
  select invite_code into v_code from public.leagues where id = o.league_id;
  v_body := concat_ws(E'\n\n',
    'Refer 3 or more friends to join the Puntr Festive League and unlock a R50 voucher (OTT, Takealot or Mr D) plus 3 months of Puntr Pro, free.',
    'Open the Festive League page, copy your personal invite link and share it. Friends count when they join the Festive League through your link by 23:59 on 21 December 2026. The league kicks off on 26 December.',
    'Once 3 friends have joined, pick your voucher on the same page. We check every referral, and your voucher and Puntr Pro arrive on or before 24 December 2026.',
    'One reward per member. Friends must be new to the Festive League, 18+ and still in the league when we check. Vouchers and Puntr Pro have no cash value. Puntr never takes bets.');
  insert into public.marketing_email_campaigns (name, audience, subject, preview_text, content, status, kind, provider,
    heading, cta_label, cta_url, send_by, notes)
  values ('Festive League: refer 3 friends (4 invited members)', 'selected_members',
    'Refer 3 friends and unlock festive rewards', 'A R50 voucher and 3 months of Puntr Pro for 3 friends.',
    v_body, 'sending', 'marketing', 'resend', 'Refer 3 friends and unlock festive rewards', 'Get my invite link',
    'https://puntr.co.za/l/' || v_code, o.ends_at, 'referral offer ' || o.key)
  returning id into v_campaign;
  for r in select a.user_id, p.marketing_opt_in,
             coalesce((select granted from public.consent_records c where c.user_id = a.user_id and c.purpose = 'marketing_email'
                       order by seq desc limit 1), false) as email_ok
           from public.referral_offer_audience a join public.profiles p on p.id = a.user_id
           where a.offer_key = o.key and not p.is_banned loop
    insert into public.notifications (title, message, category, target_url, recipient_id, audience, visibility,
      published_at, popup_until)
    values ('Refer 3 friends and unlock festive rewards',
      'Get 3 friends to join the Festive League through your link by 21 Dec and unlock a R50 voucher (OTT, Takealot or Mr D) plus 3 months of Puntr Pro.',
      'marketing', '/l/' || v_code, r.user_id, 'all', 'members', now(), o.ends_at);
    if r.marketing_opt_in and r.email_ok then
      insert into public.email_outbox (user_id, kind, subject, body, priority, status, not_before, event_key, campaign_id)
      values (r.user_id, 'marketing', 'Refer 3 friends and unlock festive rewards', v_body, 7, 'queued', now(),
        'referral-offer-announce:' || o.key || ':' || r.user_id, v_campaign)
      on conflict (event_key) where event_key is not null do nothing;
    end if;
    v_n := v_n + 1;
  end loop;
  update public.referral_offers set announced_at = now() where key = o.key;
  return v_n;
end;
$$;
revoke all on function public.referral_offer_announce(text) from public, anon, authenticated;
grant execute on function public.referral_offer_announce(text) to service_role;

-- 10. 24 December: Puntr Pro for every member who qualifies (and wasn't rejected), with an alert. Safe to run again.
create or replace function public.referral_offer_fulfil(p_offer text default 'festive-2026-refer3')
returns integer language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare
  o public.referral_offers;
  r record;
  c public.referral_offer_claims;
  v_ent uuid;
  v_n integer := 0;
  v_pending integer;
  v_code text;
  v_voucher_line text;
begin
  -- One run at a time, so two calls (cron plus a manual one) can never grant Pro twice.
  perform pg_advisory_xact_lock(hashtext('referral_offer_fulfil:' || p_offer));
  select * into o from public.referral_offers where key = p_offer;
  if o.key is null or o.announced_at is null or now() < o.reward_at then return 0; end if;
  select invite_code into v_code from public.leagues where id = o.league_id;
  for r in select a.user_id from public.referral_offer_audience a join public.profiles p on p.id = a.user_id
           where a.offer_key = o.key and not p.is_banned loop
    select * into c from public.referral_offer_claims where offer_key = o.key and user_id = r.user_id;
    if c.rejected_at is not null or c.pro_granted_at is not null then continue; end if;
    if public.referral_offer_count(o.key, r.user_id) < o.target then continue; end if;
    insert into public.referral_offer_claims (offer_key, user_id) values (o.key, r.user_id) on conflict do nothing;
    insert into public.user_entitlements (user_id, entitlement, note, starts_at, expires_at)
    values (r.user_id, 'pro', 'referral_offer:' || o.key, now(), now() + make_interval(months => o.pro_months))
    returning id into v_ent;
    update public.referral_offer_claims set pro_granted_at = now(), pro_entitlement_id = v_ent
     where offer_key = o.key and user_id = r.user_id;
    v_voucher_line := case
      when c.voucher_sent_at is not null then 'Your voucher code is already in your email and on the Festive League page.'
      when c.voucher_choice is not null then format('Your %s voucher is on its way.', public.referral_offer_voucher_label(c.voucher_choice))
      else 'Pick your R50 voucher on the Festive League page so we can send it.' end;
    perform public.enqueue_personalized_notification(
      r.user_id, 'referral-offer-pro:' || o.key, 'referral_offer_reward', 'account',
      format('%s months of Puntr Pro is on', o.pro_months),
      format('Thanks for bringing friends to the Festive League. Puntr Pro is on until %s. %s',
        to_char((now() + make_interval(months => o.pro_months)) at time zone 'Africa/Johannesburg', 'FMDD Mon YYYY'), v_voucher_line),
      '/l/' || v_code,
      jsonb_build_object('email_cta_label', 'Open the Festive League', 'source', 'referral_offer'), now(),
      format('Your %s months of Puntr Pro is on', o.pro_months),
      concat_ws(E'\n\n',
        'Thanks for bringing your friends to the Puntr Festive League.',
        format('Puntr Pro is now on your account until %s. There''s nothing to pay and nothing to cancel: it simply ends then.',
          to_char((now() + make_interval(months => o.pro_months)) at time zone 'Africa/Johannesburg', 'FMDD Month YYYY')),
        v_voucher_line,
        'Vouchers and Puntr Pro have no cash value. Puntr never takes bets.'));
    v_n := v_n + 1;
  end loop;
  select count(*) into v_pending from public.referral_offer_claims
   where offer_key = o.key and rejected_at is null and voucher_sent_at is null;
  if v_n > 0 or v_pending > 0 then
    insert into public.admin_notifications (kind, dedupe_key, title, body, severity, target_tab)
    values ('referral_offer', 'referral-offer-fulfil:' || o.key || ':' || to_char(now(), 'YYYYMMDD'),
      'Referral offer: rewards day',
      format('Puntr Pro turned on for %s member(s). %s voucher(s) still to send in Admin > Rewards.', v_n, v_pending),
      case when v_pending > 0 then 'warning' else 'info' end, 'rewards')
    on conflict do nothing;
  end if;
  return v_n;
end;
$$;
revoke all on function public.referral_offer_fulfil(text) from public, anon, authenticated;
grant execute on function public.referral_offer_fulfil(text) to service_role;

-- 11. Admin.
create or replace function public.admin_referral_offer(p_offer text default 'festive-2026-refer3')
returns jsonb language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
declare o public.referral_offers;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select * into o from public.referral_offers where key = p_offer;
  if o.key is null then return null; end if;
  return jsonb_build_object(
    'offer', jsonb_build_object('key', o.key, 'title', o.title, 'starts_at', o.starts_at, 'ends_at', o.ends_at,
      'reward_at', o.reward_at, 'target', o.target, 'pro_months', o.pro_months, 'announced_at', o.announced_at,
      'push_sent_at', o.push_sent_at, 'voucher_options', to_jsonb(o.voucher_options)),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', a.user_id,
        'username', p.username::text,
        'count', (select count(*) from public.referral_offer_friends(o.key, a.user_id)),
        'friends', (select coalesce(jsonb_agg(jsonb_build_object('username', f.username, 'joined_at', f.joined_at, 'via', f.via)
                      order by f.joined_at), '[]'::jsonb) from public.referral_offer_friends(o.key, a.user_id) f),
        'unlocked_at', c.unlocked_at,
        'choice', c.voucher_choice,
        'chosen_at', c.chosen_at,
        'verified_at', c.verified_at,
        'rejected_at', c.rejected_at,
        'reject_reason', c.reject_reason,
        'pro_granted_at', c.pro_granted_at,
        'voucher_sent_at', c.voucher_sent_at) order by p.username::text)
      from public.referral_offer_audience a
      join public.profiles p on p.id = a.user_id
      left join public.referral_offer_claims c on c.offer_key = a.offer_key and c.user_id = a.user_id
      where a.offer_key = o.key), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_referral_offer(text) from public, anon;
grant execute on function public.admin_referral_offer(text) to authenticated;

create or replace function public.admin_referral_offer_review(p_offer text, p_user uuid, p_ok boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public, auth, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if not exists (select 1 from public.referral_offer_audience where offer_key = p_offer and user_id = p_user) then
    raise exception 'Not in this offer';
  end if;
  insert into public.referral_offer_claims (offer_key, user_id) values (p_offer, p_user) on conflict do nothing;
  if p_ok then
    update public.referral_offer_claims set verified_at = now(), verified_by = auth.uid(), rejected_at = null, reject_reason = null
     where offer_key = p_offer and user_id = p_user and voucher_sent_at is null;
  else
    update public.referral_offer_claims set rejected_at = now(), reject_reason = left(nullif(btrim(p_reason), ''), 300),
      verified_at = null, verified_by = auth.uid()
     where offer_key = p_offer and user_id = p_user and voucher_sent_at is null;
  end if;
end;
$$;
revoke all on function public.admin_referral_offer_review(text, uuid, boolean, text) from public, anon;
grant execute on function public.admin_referral_offer_review(text, uuid, boolean, text) to authenticated;

create or replace function public.admin_referral_offer_send_voucher(p_offer text, p_user uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare
  c public.referral_offer_claims;
  v_code text := btrim(coalesce(p_code, ''));
  v_label text;
  v_league text;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select * into c from public.referral_offer_claims where offer_key = p_offer and user_id = p_user for update;
  if c.user_id is null or c.verified_at is null then return jsonb_build_object('status', 'not_verified'); end if;
  if c.voucher_choice is null then return jsonb_build_object('status', 'no_choice'); end if;
  if c.voucher_sent_at is not null then return jsonb_build_object('status', 'already_sent'); end if;
  if char_length(v_code) not between 4 and 120 then return jsonb_build_object('status', 'invalid_code'); end if;
  update public.referral_offer_claims set voucher_code = v_code, voucher_sent_at = now(), voucher_sent_by = auth.uid()
   where offer_key = p_offer and user_id = p_user;
  v_label := public.referral_offer_voucher_label(c.voucher_choice);
  select l.invite_code into v_league from public.referral_offers o join public.leagues l on l.id = o.league_id where o.key = p_offer;
  perform public.enqueue_personalized_notification(
    p_user, 'referral-offer-voucher:' || p_offer, 'referral_offer_voucher', 'account',
    format('Your R50 %s voucher is here', v_label),
    'Thanks for bringing friends to the Festive League. Your voucher code is in your email and on the Festive League page.',
    '/l/' || v_league,
    jsonb_build_object('email_cta_label', 'Open the Festive League', 'source', 'referral_offer'), now(),
    format('Your R50 %s voucher from Puntr', v_label),
    concat_ws(E'\n\n',
      'Thanks for bringing your friends to the Puntr Festive League. Here is your reward.',
      format('Your R50 %s voucher code: %s', v_label, v_code),
      format('Use it on %s''s own site or app under their voucher terms. Keep the code private: anyone with it can use it.', v_label),
      'Vouchers have no cash value from Puntr. Puntr never takes bets.'));
  return jsonb_build_object('status', 'sent');
end;
$$;
revoke all on function public.admin_referral_offer_send_voucher(text, uuid, text) from public, anon;
grant execute on function public.admin_referral_offer_send_voucher(text, uuid, text) to authenticated;

create or replace function public.admin_referral_offer_add_member(p_offer text, p_username text)
returns jsonb language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare v_id uuid;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select id into v_id from public.profiles where username::text = lower(btrim(replace(p_username, '@', ''))) and not is_banned;
  if v_id is null then return jsonb_build_object('status', 'not_found'); end if;
  insert into public.referral_offer_audience (offer_key, user_id, added_by) values (p_offer, v_id, auth.uid())
  on conflict do nothing;
  return jsonb_build_object('status', 'added');
end;
$$;
revoke all on function public.admin_referral_offer_add_member(text, text) from public, anon;
grant execute on function public.admin_referral_offer_add_member(text, text) to authenticated;

-- 12. Schedules: push for the announcement (every 10 minutes until the offer ends), Puntr Pro from 24 Dec 08:00 SAST
-- (daily retries to 31 Dec are harmless: the function skips anyone already done).
select cron.schedule('referral-offer-push', '*/10 * 19-21 12 *', $c$select public.invoke_cron('/api/cron/referral-offer')$c$);
select cron.schedule('referral-offer-fulfil', '0 6 24-31 12 *', $c$select public.referral_offer_fulfil('festive-2026-refer3')$c$);

-- 13. Legal: Terms (invites clause) and Privacy (invites row) describe the offer.
insert into public.notice_versions (kind, version, effective_at, url)
values ('terms', '2026-12-19-referral-offer', now(), '/terms'),
       ('privacy', '2026-12-19-referral-offer', now(), '/privacy')
on conflict (kind, version) do nothing;
