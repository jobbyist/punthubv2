-- Owner, 23 Dec 2026.
-- 1. A pick is void as soon as its match is confirmed postponed, cancelled or abandoned (before: a postponed match
--    waited 72 hours). Single and stacked picks follow the same rule.
-- 2. Personal alerts no longer go to AI profiles (they used about three quarters of the daily email allowance), and
--    a match reminder is never sent once the match has kicked off.
-- 3. When the day's email room for alerts is used, the alert still goes out in the app and as a push notification.
-- 4. Reward prices: 1.5 times the standard rate instead of 3 times, until the owner changes it.

-- 1. Voids -----------------------------------------------------------------------------------------------------------
create or replace function public.pending_settlements()
returns table(prediction_id uuid, sport text, market text, selection text, line numeric, odds numeric, status text, home_score integer, away_score integer)
language sql stable security definer set search_path to 'public', 'pg_temp'
as $$
  select p.id, f.sport, p.market, p.selection, p.line, st.settle_odds, f.status, f.home_score, f.away_score
  from public.predictions p
  join public.prediction_odds_state st on st.prediction_id = p.id
  join public.fixtures f on f.id = p.fixture_id
  where not exists (select 1 from public.settlement_events s where s.prediction_id = p.id)
    and f.status in ('finished', 'abandoned', 'cancelled', 'postponed')
  order by p.seq
  limit 2000;
$$;

create or replace function public.settle_pending_stacked_picks()
returns integer
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare
  v_total integer := 0;
  v_id uuid;
begin
  for v_id in
    select distinct f.id
    from public.stacked_picks sp join public.fixtures f on f.id = sp.fixture_id
    where f.status in ('finished', 'abandoned', 'cancelled', 'postponed')
      and not exists (select 1 from public.stacked_pick_settlement_events se where se.stacked_pick_id = sp.id)
  loop
    v_total := v_total + public.settle_stacked_pick_fixture(v_id);
  end loop;
  return v_total;
end;
$$;

-- Same body as before without the 72-hour wait: an exact block is taken out and every other check stays.
do $do$
declare
  v_def text := pg_get_functiondef('public.settle_stacked_pick_fixture(uuid)'::regprocedure);
  v_block text := $b$  -- Match the regular picks' 72-hour postponement window so an event that is rescheduled
  -- is not prematurely voided.
  if v_fixture.status = 'postponed'
     and v_fixture.kickoff_at > clock_timestamp() - interval '72 hours' then
    return 0;
  end if;
$b$;
  v_new text := replace(v_def, v_block, '');
begin
  if v_def !~ '72 hours' then return; end if;
  if length(v_new) <> length(v_def) - length(v_block) or v_new !~ 'v_fixture.home_score is null' then
    raise exception 'settle_stacked_pick_fixture: the 72-hour block was not found';
  end if;
  execute v_new;
end;
$do$;

-- The void message names what happened instead of printing "?-?" as the score.
create or replace function public.notify_personalized_pick_settlement()
returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare
  v_pick record;
  v_title text;
  v_message text;
  v_match text;
begin
  select p.user_id, p.id, f.home, f.away, f.home_score, f.away_score, f.status
    into v_pick
  from public.predictions p join public.fixtures f on f.id = p.fixture_id
  where p.id = new.prediction_id;
  if not found then return new; end if;
  v_match := coalesce(v_pick.home, 'Home') || ' v ' || coalesce(v_pick.away, 'Away');
  v_title := case new.result
    when 'won' then 'Your pick won'
    when 'lost' then 'Your pick settled'
    else 'Your pick was voided' end;
  if new.result = 'void' and v_pick.status in ('postponed', 'cancelled', 'abandoned') then
    v_message := v_match || ' was ' || v_pick.status || ', so your pick is void. It doesn''t count for or against your record.';
  else
    v_message := coalesce(v_pick.home, 'Home') || ' ' || coalesce(v_pick.home_score::text, '?') || '-'
      || coalesce(v_pick.away_score::text, '?') || ' ' || coalesce(v_pick.away, 'Away')
      || ': your pick ' || case new.result when 'void' then 'was void.' else new.result || '.' end;
  end if;
  perform public.enqueue_personalized_notification(
    v_pick.user_id, 'pick_settled:' || new.prediction_id::text, 'pick_settled', 'service',
    v_title, left(v_message, 400), '/predictions',
    jsonb_build_object('prediction_id', new.prediction_id, 'result', new.result),
    now(), v_title || ' on Puntr', left(v_message || E'\n\nOpen Puntr to see your pick.', 5000)
  );
  return new;
end;
$$;

-- 2. Who gets alerts, and until when --------------------------------------------------------------------------------
create or replace function private.personal_event_guard()
returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
begin
  if exists (select 1 from public.profiles where id = new.user_id and is_ai_participant) then
    return null;
  end if;
  -- Quiet hours can push a reminder past kick-off; then it is worth nothing.
  if new.category = 'matchday' and new.payload ? 'kickoff_at'
     and new.event_type in ('followed_team_matchday', 'matchday_slate')
     and new.scheduled_at >= (new.payload ->> 'kickoff_at')::timestamptz then
    return null;
  end if;
  return new;
end;
$$;
drop trigger if exists personal_event_guard on public.personalized_notification_events;
create trigger personal_event_guard before insert on public.personalized_notification_events
  for each row execute function private.personal_event_guard();

-- 3. Email room for alerts -------------------------------------------------------------------------------------------
insert into public.app_settings (key, value) values ('email_alert_daily_room', '60')
on conflict (key) do nothing;

-- Alerts share one daily allowance with sign-in, receipts and service email. Past the room set above, an alert is
-- kept as 'skipped': its in-app and push copies are separate rows and still go out.
create or replace function private.email_alert_room_guard()
returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare
  v_room integer;
  v_day timestamptz := date_trunc('day', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
begin
  if new.status is distinct from 'queued' or coalesce(new.event_key, '') not like 'personalized:%' then
    return new;
  end if;
  select coalesce((select nullif(regexp_replace(value, '\D', '', 'g'), '')::integer from public.app_settings where key = 'email_alert_daily_room'), 60)
    into v_room;
  if (select count(*) from public.email_outbox
      where event_key like 'personalized:%'
        and ((status in ('queued', 'sending') and created_at >= now() - interval '24 hours')
          or (status = 'sent' and sent_at >= v_day))) >= v_room then
    new.status := 'skipped';
    new.last_error := 'daily_alert_room_used';
  end if;
  return new;
end;
$$;
drop trigger if exists email_alert_room_guard on public.email_outbox;
create trigger email_alert_room_guard before insert on public.email_outbox
  for each row execute function private.email_alert_room_guard();

-- Runs before every claim, so an email that waited too long is dropped instead of sent.
create or replace function private.expire_stale_alerts()
returns void
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
begin
  update public.email_outbox o
  set status = 'cancelled', last_error = 'too_late_or_not_a_member'
  from public.personalized_notification_events e
  where o.status = 'queued' and o.event_key = 'personalized:' || e.id::text
    and (
      (e.payload ? 'kickoff_at' and (e.payload ->> 'kickoff_at')::timestamptz <= now()
        and e.event_type in ('followed_team_matchday', 'matchday_slate'))
      or e.scheduled_at < now() - interval '24 hours'
      or exists (select 1 from public.profiles p where p.id = e.user_id and p.is_ai_participant)
    );
  update public.notification_channel_deliveries d
  set status = 'suppressed', error_code = 'too_late', updated_at = now()
  from public.personalized_notification_events e
  where d.event_id = e.id and d.channel = 'push' and d.status = 'queued'
    and e.event_type in ('followed_team_matchday', 'matchday_slate')
    and e.payload ? 'kickoff_at' and (e.payload ->> 'kickoff_at')::timestamptz <= now();
  update public.notification_channel_deliveries d
  set status = 'suppressed', error_code = coalesce(o.last_error, 'email_not_sent'), updated_at = now()
  from public.email_outbox o
  where d.channel = 'email' and d.status = 'queued'
    and o.event_key = 'personalized:' || d.event_id::text and o.status in ('skipped', 'cancelled');
end;
$$;

-- Clear today's backlog now, so it doesn't use up the new daily room.
select private.expire_stale_alerts();

create or replace function public.email_outbox_claim(p_limit integer)
returns setof public.email_outbox
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
begin
  perform private.expire_stale_alerts();
  return query
  update public.email_outbox o set status = 'sending', attempts = o.attempts + 1, claimed_at = now()
  where o.id in (
    select q.id from public.email_outbox q
    where (q.status = 'queued' and q.not_before <= now() and q.attempts < 3)
       or (q.status = 'sending' and q.attempts < 3 and coalesce(q.claimed_at, q.created_at) <= now() - interval '30 minutes')
    order by q.priority, q.not_before
    limit least(greatest(coalesce(p_limit, 0), 0), 50)
    for update skip locked)
  returning o.*;
end;
$$;

revoke all on function private.personal_event_guard(), private.email_alert_room_guard(), private.expire_stale_alerts() from public, anon, authenticated;
revoke all on function public.pending_settlements(), public.settle_pending_stacked_picks(), public.email_outbox_claim(integer) from public, anon, authenticated;
grant execute on function public.pending_settlements(), public.email_outbox_claim(integer) to service_role;

-- 4. Reward prices ---------------------------------------------------------------------------------------------------
-- The standard (1x) price stays in base_points_cost. The 31 December job that would have put prices back to 1x is
-- removed: the owner moves the rate when the milestones in mvp.md are met. OTT R10 and the 5-credit pack keep the
-- fixed prices the owner set on 5 December.
update public.puntpoints_reward_cost_promotions
set promotional_points_cost = ceil(base_points_cost * 1.5)::integer, ends_at = timestamptz '2027-12-31 23:59:00+02'
where reverted_at is null;
update public.rewards r set points_cost = p.promotional_points_cost
from public.puntpoints_reward_cost_promotions p
where p.reward_id = r.id and p.reverted_at is null;

create or replace function public.apply_reward_cost_promo_on_insert()
returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp'
as $$
declare
  v_price integer := ceil(new.points_cost * 1.5)::integer;
begin
  if new.points_cost > 0 then
    insert into public.puntpoints_reward_cost_promotions(reward_id, base_points_cost, promotional_points_cost, starts_at, ends_at)
    values (new.id, new.points_cost, v_price, now(), timestamptz '2027-12-31 23:59:00+02')
    on conflict (reward_id) do nothing;
    update public.rewards set points_cost = v_price where id = new.id;
  end if;
  return new;
end;
$$;

select cron.unschedule(jobid) from cron.job where jobname = 'puntpoints-rewards-3x-revert';

-- 5. Stellenbosch v Mamelodi Sundowns, 20 December 2026: postponed before kick-off after a medical emergency at
--    Sundowns' training (iol.co.za, soccerladuma.co.za, idiskitimes.co.za). No reason text is stored, because a
--    reason would also block the result once the match is replayed.
update public.fixtures set status = 'postponed'
where provider_ref = 'psl:2026:stellenbosch:mamelodi-sundowns' and status = 'scheduled'
  and kickoff_at = timestamptz '2026-12-20 13:30:00+00';

-- 6. Terms: the new void rule.
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-23-void-rule', now(), '/terms')
on conflict (kind, version) do nothing;
