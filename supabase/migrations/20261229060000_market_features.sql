-- Market Moves, Beat the market and Puntr v the market (owner approved the plan and screens, 26 Dec 2026).
-- All three read the Polymarket prices Puntr already collects: no new data source, no paid service, no trading.
--
-- SHIPS SWITCHED OFF: each `*_state` is 'off'. 'admins' lets admins try it, 'on' is every member.
-- Light on disk: a price is stored only when it has moved half a point and held for two checks in a row.
-- See docs/MARKET_FEATURES.md.

insert into public.app_settings (key, value) values
  ('market_moves_state', 'off'),
  ('beat_market_state', 'off'),
  ('market_week_state', 'off'),
  -- Alerts and the Beat the market breakdown are free. Making them Pro is a separate decision.
  ('market_pro_required', 'false'),
  -- Name of the weekly series' sponsor. Empty: no sponsor line anywhere.
  ('market_week_sponsor', '')
on conflict (key) do nothing;

-- 1. Tables --------------------------------------------------------------------------------------------------------
-- Home, draw and away chances in percent. The first row of a match is where its prices opened.
create table if not exists public.market_price_points (
  fixture_id uuid not null references public.fixtures (id) on delete cascade,
  at timestamptz not null default now(),
  home numeric(4, 1) not null,
  draw numeric(4, 1) not null,
  away numeric(4, 1) not null,
  primary key (fixture_id, at)
);
-- One row per pick that can be compared with the market: the chance when it was locked and at kick-off.
create table if not exists public.market_calls (
  prediction_id uuid primary key references public.predictions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  fixture_id uuid not null references public.fixtures (id) on delete cascade,
  month date not null,
  locked_at timestamptz not null,
  kickoff_at timestamptz not null,
  pick_chance numeric(4, 1) not null,
  close_chance numeric(4, 1) not null,
  points numeric(4, 1) generated always as (close_chance - pick_chance) stored
);
create index if not exists market_calls_month_idx on public.market_calls (month, user_id);
create index if not exists market_calls_user_idx on public.market_calls (user_id, kickoff_at desc);
create table if not exists public.market_alert_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  enabled boolean not null default true,
  points smallint not null default 3 check (points in (2, 3, 5)),
  scope text not null default 'followed' check (scope in ('followed', 'all')),
  enabled_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.market_alerts_sent (
  user_id uuid not null references public.profiles (id) on delete cascade,
  fixture_id uuid not null references public.fixtures (id) on delete cascade,
  sent_at timestamptz not null default clock_timestamp(),
  selection text not null,
  was numeric(4, 1) not null,
  now numeric(4, 1) not null,
  primary key (user_id, fixture_id, sent_at)
);
-- One finished week of Puntr v the market, frozen when it is published.
create table if not exists public.market_weeks (
  week_start date primary key,
  data jsonb not null,
  article_id uuid references public.newsroom_articles (id) on delete set null,
  created_at timestamptz not null default now()
);
do $$
declare t text;
begin
  foreach t in array array['market_price_points', 'market_calls', 'market_alert_settings', 'market_alerts_sent', 'market_weeks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

-- 2. Who may see what ------------------------------------------------------------------------------------------------
create or replace function private.market_open(p_feature text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select case (select value from public.app_settings where key = p_feature || '_state')
           when 'on' then true when 'admins' then public.is_admin() else false end;
$$;
create or replace function private.market_pro_ok(p_user uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select not public.setting_bool('market_pro_required', false)
      or public.has_entitlement(p_user, 'pro')
      or exists (select 1 from public.profiles where id = p_user and account_type = 'pro');
$$;
-- `open` is for this visitor (admins see features being tried out); `everyone` is what public pages may mention.
create or replace function public.market_features()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'open', (select coalesce(jsonb_agg(k), '[]') from unnest(array['market_moves', 'beat_market', 'market_week']) k where private.market_open(k)),
    'everyone', (select coalesce(jsonb_agg(replace(key, '_state', '')), '[]') from public.app_settings
                  where key in ('market_moves_state', 'beat_market_state', 'market_week_state') and value = 'on'),
    'pro_required', public.setting_bool('market_pro_required', false),
    'pro', coalesce(private.market_pro_ok(auth.uid()), false),
    'sponsor', nullif(btrim((select value from public.app_settings where key = 'market_week_sponsor')), ''));
$$;

-- 3. Every 15 minutes, after the prices are written --------------------------------------------------------------------
create or replace function private.market_chance(p_prices jsonb, p_key text)
returns numeric language sql immutable set search_path = pg_temp as $$
  select round(100 / nullif((p_prices ->> p_key)::numeric, 0), 1);
$$;

/* p_rows: [{"id", "now": [home, draw, away], "before": [home, draw, away]}] in percent; `before` is the previous check.
   A point is stored when both checks sit at least half a point from the last stored one, on the same side of it. */
create or replace function private.market_record_points(p_rows jsonb)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v_n integer;
begin
  insert into public.market_price_points (fixture_id, at, home, draw, away)
  select r.id, clock_timestamp(), r.n[1], r.n[2], r.n[3]
  from (
    select (x ->> 'id')::uuid as id,
           array(select round(e::numeric, 1) from jsonb_array_elements_text(x -> 'now') with ordinality t(e, i) order by i) as n,
           array(select round(e::numeric, 1) from jsonb_array_elements_text(x -> 'before') with ordinality t(e, i) order by i) as b
    from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) x
    where jsonb_typeof(x -> 'now') = 'array' and jsonb_typeof(x -> 'before') = 'array'
  ) r
  join public.fixtures f on f.id = r.id and f.status = 'scheduled' and f.kickoff_at > clock_timestamp()
  left join lateral (
    select p.home, p.draw, p.away from public.market_price_points p where p.fixture_id = r.id order by p.at desc limit 1
  ) l on true
  where cardinality(r.n) = 3 and cardinality(r.b) = 3
    and (l.home is null
      or (abs(r.n[1] - l.home) >= 0.5 and (r.n[1] - l.home) * (r.b[1] - l.home) > 0 and abs(r.b[1] - l.home) >= 0.5)
      or (abs(r.n[2] - l.draw) >= 0.5 and (r.n[2] - l.draw) * (r.b[2] - l.draw) > 0 and abs(r.b[2] - l.draw) >= 0.5)
      or (abs(r.n[3] - l.away) >= 0.5 and (r.n[3] - l.away) * (r.b[3] - l.away) > 0 and abs(r.b[3] - l.away) >= 0.5));
  get diagnostics v_n = row_count;
  return v_n;
end $$;

/* Compares each pick priced by the market with the market's last price before kick-off (at most an hour old). */
create or replace function private.market_score_calls()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_n integer;
  v_since timestamptz := (select nullif(value, '')::timestamptz from public.app_settings where key = 'beat_market_since');
begin
  if v_since is null then return 0; end if;
  insert into public.market_calls (prediction_id, user_id, fixture_id, month, locked_at, kickoff_at, pick_chance, close_chance)
  select p.id, p.user_id, f.id, date_trunc('month', f.kickoff_at at time zone 'Africa/Johannesburg')::date,
         p.created_at, f.kickoff_at, round(100 / p.odds, 1), private.market_chance(o.market_prices, p.market || ':' || p.selection)
  from public.fixtures f
  join public.fixture_odds o on o.fixture_id = f.id
  join public.predictions p on p.fixture_id = f.id
  where f.sport = 'soccer' and f.status in ('scheduled', 'live', 'finished')
    and f.kickoff_at <= now() and f.kickoff_at > now() - interval '12 hours'
    and o.market_at between f.kickoff_at - interval '1 hour' and f.kickoff_at
    and p.market = any (o.market_covers) and p.odds_source = 'market'
    and p.created_at >= v_since and p.created_at < f.kickoff_at
    and private.market_chance(o.market_prices, p.market || ':' || p.selection) is not null
  on conflict (prediction_id) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

/* "Villa's chance went from 42% to 45%." At most three a day, never in quiet hours, on a break or in the last 15 minutes.
   A move counts from the last alert for that match, from when alerts were switched on, or from when prices opened. */
create or replace function private.market_send_alerts()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare
  u record;
  m record;
  v_left integer;
  v_sent integer := 0;
  v_name text;
  v_ko timestamp;
  v_af boolean;
  v_day timestamptz := date_trunc('day', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
begin
  if coalesce((select value from public.app_settings where key = 'market_moves_state'), 'off') = 'off' then return 0; end if;
  for u in
    select s.user_id, s.points, s.scope, s.enabled_at, p.language
    from public.market_alert_settings s
    join public.profiles p on p.id = s.user_id
    where s.enabled and not p.is_banned and not p.is_ai_participant and not p.responsible_play_locked
      and (p.posting_paused_until is null or p.posting_paused_until <= now())
      and (p.suspended_until is null or p.suspended_until <= now())
      and ((select value from public.app_settings where key = 'market_moves_state') = 'on' or p.role = 'admin')
      and private.market_pro_ok(s.user_id)
  loop
    v_left := 3 - (select count(*) from public.market_alerts_sent a where a.user_id = u.user_id and a.sent_at >= v_day);
    continue when v_left <= 0 or public.notification_next_delivery_at(u.user_id, now()) > now() + interval '1 minute';
    v_af := u.language = 'af';
    for m in
      select f.id, f.home, f.away, f.kickoff_at, l.at, d.selection, d.was, d.now
      from public.fixtures f
      cross join lateral (select * from public.market_price_points p where p.fixture_id = f.id order by p.at desc limit 1) l
      cross join lateral (
        select coalesce(max(a.sent_at), '-infinity') as last from public.market_alerts_sent a where a.user_id = u.user_id and a.fixture_id = f.id
      ) s
      cross join lateral (
        select * from (
          (select p.*, 0 as o from public.market_price_points p where p.fixture_id = f.id and p.at <= greatest(u.enabled_at, s.last) order by p.at desc limit 1)
          union all
          (select p.*, 1 as o from public.market_price_points p where p.fixture_id = f.id order by p.at limit 1)
        ) z order by z.o limit 1
      ) r
      cross join lateral (
        select v.selection, v.was, v.now from (values ('home', r.home, l.home), ('draw', r.draw, l.draw), ('away', r.away, l.away)) v(selection, was, now)
        order by abs(v.now - v.was) desc, v.now > v.was desc, v.selection desc limit 1
      ) d
      where f.sport = 'soccer' and f.status = 'scheduled'
        and f.kickoff_at between now() + interval '15 minutes' and now() + interval '14 days'
        and abs(d.now - d.was) >= u.points
        and (u.scope = 'all' or exists (
          select 1 from public.team_follows t where t.user_id = u.user_id and t.sport = 'soccer'
            and lower(btrim(t.team_name)) in (lower(btrim(f.home)), lower(btrim(f.away)))))
      order by abs(d.now - d.was) desc, f.kickoff_at
      limit v_left
    loop
      v_name := case m.selection when 'home' then m.home when 'away' then m.away else null end;
      v_ko := m.kickoff_at at time zone 'Africa/Johannesburg';
      perform public.enqueue_personalized_notification(
        u.user_id, 'market_move:' || m.id || ':' || extract(epoch from m.at)::bigint, 'market_move', 'matchday',
        left(m.home || ' v ' || m.away || case when v_af then ' het geskuif' else ' has moved' end, 140),
        left(case when v_af
          then coalesce(v_name || ' se kans', 'Die kans op ''n gelykop') || ' het van ' || round(m.was) || '% na ' || round(m.now)
               || '% geskuif op Polymarket. Afskop: ' || to_char(v_ko, 'DD/MM HH24:MI') || '. 18+'
          else coalesce(v_name || case when v_name ilike '%s' then '''' else '''s' end || ' chance', 'The chance of a draw') || ' went from ' || round(m.was) || '% to '
               || round(m.now) || '% on Polymarket. Kick-off: ' || to_char(v_ko, 'Dy HH24:MI') || '. 18+' end, 400),
        '/match/' || m.id, jsonb_build_object('fixture_id', m.id, 'selection', m.selection), now());
      insert into public.market_alerts_sent (user_id, fixture_id, selection, was, now) values (u.user_id, m.id, m.selection, m.was, m.now);
      v_sent := v_sent + 1;
    end loop;
  end loop;
  return v_sent;
end $$;

create or replace function public.market_tick(p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  return jsonb_build_object('points', private.market_record_points(p_rows), 'calls', private.market_score_calls(),
                            'alerts', private.market_send_alerts());
end $$;

-- 4. Market Moves ----------------------------------------------------------------------------------------------------
/* Every coming match with a live market price: its stored points, Puntr's own chances and the community's picks. The same
   for every reader, so /api/market serves one shared copy for five minutes instead of asking the database each time. */
create or replace function public.market_moves()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.market_open('market_moves') then return null; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', f.id, 'competition', f.competition, 'home', f.home, 'away', f.away, 'kickoff_at', f.kickoff_at,
      'series', s.series,
      'own', case when o.own_prices ? '1X2:home' then jsonb_build_array(private.market_chance(o.own_prices, '1X2:home'),
        private.market_chance(o.own_prices, '1X2:draw'), private.market_chance(o.own_prices, '1X2:away')) end,
      'crowd', c.crowd) order by f.kickoff_at, f.home)
    from public.fixtures f
    join public.fixture_odds o on o.fixture_id = f.id
    cross join lateral (
      select jsonb_agg(jsonb_build_array(extract(epoch from p.at)::bigint, p.home, p.draw, p.away) order by p.at) as series
      from public.market_price_points p where p.fixture_id = f.id
    ) s
    cross join lateral (
      select jsonb_build_object('home', count(*) filter (where pr.selection = 'home'), 'draw', count(*) filter (where pr.selection = 'draw'),
        'away', count(*) filter (where pr.selection = 'away'), 'members', count(*) filter (where not u.is_ai_participant),
        'ai', count(*) filter (where u.is_ai_participant)) as crowd
      from public.predictions pr join public.profiles u on u.id = pr.user_id and not u.is_banned
      where pr.fixture_id = f.id and pr.market = '1X2'
        and not exists (select 1 from public.hidden_predictions h where h.prediction_id = pr.id)
    ) c
    where f.sport = 'soccer' and f.status = 'scheduled'
      and f.kickoff_at > now() and f.kickoff_at < now() + interval '14 days'
      and o.market_at > now() - interval '2 hours' and '1X2' = any (o.market_covers) and s.series is not null
  ), '[]'::jsonb);
end $$;

create or replace function public.market_my_alerts()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not private.market_open('market_moves') then return null; end if;
  return (select jsonb_build_object(
    'enabled', coalesce(s.enabled, false), 'points', coalesce(s.points, 3), 'scope', coalesce(s.scope, 'followed'),
    'follows', (select count(*) from public.team_follows t where t.user_id = v_uid and t.sport = 'soccer'),
    'phone', coalesce(n.push_enabled, false) and exists (select 1 from public.push_subscriptions q where q.user_id = v_uid and q.enabled),
    'matchday', coalesce('matchday' = any (n.categories), true),
    'allowed', private.market_pro_ok(v_uid))
  from (select 1) one
  left join public.market_alert_settings s on s.user_id = v_uid
  left join public.notification_preferences n on n.user_id = v_uid);
end $$;

create or replace function public.market_save_alerts(p_enabled boolean, p_points integer, p_scope text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.market_open('market_moves') then raise exception 'not_open' using errcode = 'P0001'; end if;
  if p_enabled is null or p_points is null or p_points not in (2, 3, 5) or p_scope is null or p_scope not in ('followed', 'all') then
    raise exception 'invalid_choice' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and not is_banned and is_18_attested) then
    raise exception 'age_not_attested' using errcode = 'P0001';
  end if;
  if p_enabled and not private.market_pro_ok(v_uid) then raise exception 'pro_required' using errcode = 'P0001'; end if;
  insert into public.market_alert_settings as s (user_id, enabled, points, scope)
  values (v_uid, p_enabled, p_points, p_scope)
  on conflict (user_id) do update set enabled = excluded.enabled, points = excluded.points, scope = excluded.scope, updated_at = now(),
    enabled_at = case when excluded.enabled and not s.enabled then now() else s.enabled_at end;
end $$;

-- 5. Beat the market ---------------------------------------------------------------------------------------------------
create or replace function private.market_call_rows(p_month date)
returns table (user_id uuid, username text, is_ai boolean, calls integer, ahead integer, average numeric, last_lock timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select c.user_id, u.username, u.is_ai_participant, count(*)::integer, (count(*) filter (where round(c.points) > 0))::integer,
         round(avg(c.points), 1), max(c.locked_at)
  from public.market_calls c
  join public.fixtures f on f.id = c.fixture_id and f.status not in ('postponed', 'abandoned', 'cancelled')
  join public.public_profiles u on u.id = c.user_id
  where c.month = p_month and not exists (select 1 from public.hidden_predictions h where h.prediction_id = c.prediction_id)
  group by c.user_id, u.username, u.is_ai_participant;
$$;

/* The month's board. Members show once five of them have five calls; AI tipsters are always a separate list. */
create or replace function public.market_board(p_month date default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_month date := date_trunc('month', coalesce(p_month::timestamp, now() at time zone 'Africa/Johannesburg'))::date;
  v_out jsonb;
begin
  if v_uid is null or not private.market_open('beat_market') then return null; end if;
  with r as (select * from private.market_call_rows(v_month)),
  ranked as (
    select r.*, rank() over (partition by is_ai order by average desc, calls desc, last_lock)::integer as pos,
           count(*) filter (where not is_ai) over () as members
    from r where calls >= 5
  )
  select jsonb_build_object(
    'month', v_month, 'min_calls', 5, 'min_members', 5,
    'qualified', (select count(*) from ranked where not is_ai),
    'members', coalesce((select jsonb_agg(jsonb_build_object('rank', pos, 'user_id', user_id, 'username', username, 'calls', calls,
        'ahead', ahead, 'average', average) order by pos) from ranked where not is_ai and members >= 5 and pos <= 100), '[]'),
    'ai', coalesce((select jsonb_agg(jsonb_build_object('rank', pos, 'user_id', user_id, 'username', username, 'calls', calls,
        'ahead', ahead, 'average', average) order by pos) from ranked where is_ai and pos <= 20), '[]'),
    'me', (select jsonb_build_object('calls', r.calls, 'ahead', r.ahead, 'average', r.average,
        'rank', (select pos from ranked k where k.user_id = v_uid and k.members >= 5)) from r where r.user_id = v_uid)
  ) into v_out;
  return v_out;
end $$;

create or replace function public.market_my_calls(p_fixture_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_pro boolean;
begin
  if v_uid is null or not private.market_open('beat_market') then return null; end if;
  v_pro := private.market_pro_ok(v_uid);
  return jsonb_build_object(
    'latest', coalesce((select jsonb_agg(x.j order by x.k desc) from (
      select c.kickoff_at as k, jsonb_build_object('prediction_id', c.prediction_id, 'fixture_id', f.id, 'home', f.home, 'away', f.away,
        'competition', f.competition, 'market', p.market, 'selection', p.selection, 'kickoff_at', c.kickoff_at,
        'was', c.pick_chance, 'now', c.close_chance, 'points', c.points) as j
      from public.market_calls c join public.fixtures f on f.id = c.fixture_id and f.status not in ('postponed', 'abandoned', 'cancelled')
      join public.predictions p on p.id = c.prediction_id
      where c.user_id = v_uid and (p_fixture_id is null or c.fixture_id = p_fixture_id)
      order by c.kickoff_at desc, c.prediction_id limit 20) x), '[]'),
    'allowed', v_pro,
    -- Last 90 days, by league and by how early the pick was made.
    'breakdown', case when v_pro and p_fixture_id is null then coalesce((
      select jsonb_agg(jsonb_build_object('kind', g.kind, 'key', g.key, 'calls', g.calls, 'average', g.average) order by g.kind desc, g.calls desc, g.key)
      from (
        select b.kind, b.key, count(*)::integer as calls, round(avg(b.points), 1) as average
        from (
          select 'league' as kind, f.competition as key, c.points
          from public.market_calls c join public.fixtures f on f.id = c.fixture_id and f.status not in ('postponed', 'abandoned', 'cancelled')
          where c.user_id = v_uid and c.kickoff_at > now() - interval '90 days'
          union all
          select 'timing', case when c.kickoff_at - c.locked_at > interval '24 hours' then 'early' else 'late' end, c.points
          from public.market_calls c join public.fixtures f on f.id = c.fixture_id and f.status not in ('postponed', 'abandoned', 'cancelled')
          where c.user_id = v_uid and c.kickoff_at > now() - interval '90 days'
        ) b group by b.kind, b.key
      ) g), '[]') end);
end $$;

-- 6. Puntr v the market --------------------------------------------------------------------------------------------------
create or replace function private.market_favourite(p_home numeric, p_draw numeric, p_away numeric)
returns text language sql immutable set search_path = pg_temp as $$
  select case when p_home is null or p_draw is null or p_away is null then null
              when p_home > p_draw and p_home > p_away then 'home'
              when p_away > p_draw and p_away > p_home then 'away'
              when p_draw > p_home and p_draw > p_away then 'draw' end;
$$;

/* Tuesday to Monday. A match counts when it finished, had a market price in the hour before kick-off and the community
   picked it. Level at the top means no call ("split"), which is never right. */
create or replace function private.market_week(p_start date)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with m as (
    select f.id, f.home, f.away, f.competition, f.kickoff_at, f.home_score, f.away_score,
      case when f.home_score > f.away_score then 'home' when f.home_score < f.away_score then 'away' else 'draw' end as result,
      private.market_favourite(private.market_chance(o.market_prices, '1X2:home'), private.market_chance(o.market_prices, '1X2:draw'),
        private.market_chance(o.market_prices, '1X2:away')) as market,
      private.market_favourite(private.market_chance(o.own_prices, '1X2:home'), private.market_chance(o.own_prices, '1X2:draw'),
        private.market_chance(o.own_prices, '1X2:away')) as model,
      c.members, c.ai, private.market_favourite(c.h, c.d, c.a) as community
    from public.fixtures f
    join public.fixture_odds o on o.fixture_id = f.id
    cross join lateral (
      select count(*) filter (where pr.selection = 'home')::numeric as h, count(*) filter (where pr.selection = 'draw')::numeric as d,
             count(*) filter (where pr.selection = 'away')::numeric as a,
             count(*) filter (where not u.is_ai_participant) as members, count(*) filter (where u.is_ai_participant) as ai
      from public.predictions pr join public.profiles u on u.id = pr.user_id and not u.is_banned
      where pr.fixture_id = f.id and pr.market = '1X2' and pr.created_at < f.kickoff_at
        and not exists (select 1 from public.hidden_predictions h where h.prediction_id = pr.id)
    ) c
    where f.sport = 'soccer' and f.status = 'finished' and f.home_score is not null and f.away_score is not null
      and f.kickoff_at >= p_start::timestamp at time zone 'Africa/Johannesburg'
      and f.kickoff_at < (p_start + 7)::timestamp at time zone 'Africa/Johannesburg'
      and o.market_at between f.kickoff_at - interval '1 hour' and f.kickoff_at and '1X2' = any (o.market_covers)
      and o.own_prices ? '1X2:home' and c.members + c.ai > 0
  )
  select jsonb_build_object('start', p_start, 'end', p_start + 6, 'matches', count(*),
    'market', count(*) filter (where market = result), 'model', count(*) filter (where model = result),
    'community', count(*) filter (where community = result),
    'members', coalesce(sum(members), 0), 'ai', coalesce(sum(ai), 0),
    'rows', coalesce(jsonb_agg(jsonb_build_object('id', id, 'home', home, 'away', away, 'competition', competition, 'kickoff_at', kickoff_at,
      'home_score', home_score, 'away_score', away_score, 'result', result, 'market', market, 'model', model, 'community', community)
      order by kickoff_at, home), '[]'))
  from m;
$$;
create or replace function private.market_week_start(p_at timestamptz)
returns date language sql immutable set search_path = pg_temp as $$
  select (p_at at time zone 'Africa/Johannesburg')::date - ((extract(isodow from p_at at time zone 'Africa/Johannesburg')::integer + 5) % 7);
$$;

/* Freezes a finished week. Fewer than five matches is not a story. Called by /api/cron/market-week on Tuesdays. */
create or replace function public.market_close_week(p_start date)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v jsonb;
begin
  if p_start is null or extract(isodow from p_start) <> 2 or p_start + 7 > (now() at time zone 'Africa/Johannesburg')::date then
    raise exception 'invalid_week' using errcode = '22023';
  end if;
  -- Kept to its dates on every weekly run, also when the week was stored before. Alerts go after 23 days, so that none
  -- is ever kept past the 30 days that the Privacy page gives.
  delete from public.market_price_points p using public.fixtures f where f.id = p.fixture_id and f.kickoff_at < now() - interval '60 days';
  delete from public.market_alerts_sent where sent_at < now() - interval '23 days';
  select data into v from public.market_weeks where week_start = p_start;
  if v is not null then return v; end if;
  v := private.market_week(p_start);
  if (v ->> 'matches')::integer < 5 then return null; end if;
  insert into public.market_weeks (week_start, data) values (p_start, v) on conflict do nothing;
  return v;
end $$;

create or replace function public.market_week(p_start date default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  w public.market_weeks;
begin
  if not private.market_open('market_week') then return null; end if;
  select * into w from public.market_weeks where p_start is null or week_start = p_start order by week_start desc limit 1;
  return jsonb_build_object(
    'week', w.data,
    'number', case when w.week_start is not null then (select count(*) from public.market_weeks x where x.week_start <= w.week_start) end,
    'article', (select a.slug from public.newsroom_articles a where a.id = w.article_id and a.status = 'PUBLISHED'),
    'weeks', coalesce((select jsonb_agg(week_start order by week_start desc) from public.market_weeks), '[]'),
    -- Before the first full week there is only the week being played.
    'so_far', case when w.week_start is null and p_start is null then private.market_week(private.market_week_start(now())) end);
end $$;

/* The reader's own picks on that week's matches, next to the market's. */
create or replace function public.market_my_week(p_start date)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('picks', count(p.id), 'right', count(p.id) filter (where p.selection = r ->> 'result'),
           'market', count(p.id) filter (where r ->> 'market' = r ->> 'result'))
  from public.market_weeks w
  cross join lateral jsonb_array_elements(w.data -> 'rows') r
  left join public.predictions p on p.fixture_id = (r ->> 'id')::uuid and p.user_id = auth.uid() and p.market = '1X2'
  where w.week_start = p_start and auth.uid() is not null and private.market_open('market_week');
$$;

-- 7. Admin -----------------------------------------------------------------------------------------------------------------
create or replace function public.admin_market_features()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'states', (select jsonb_object_agg(replace(key, '_state', ''), value) from public.app_settings
                where key in ('market_moves_state', 'beat_market_state', 'market_week_state')),
    'pro_required', public.setting_bool('market_pro_required', false),
    'sponsor', coalesce((select value from public.app_settings where key = 'market_week_sponsor'), ''),
    'since', (select value from public.app_settings where key = 'beat_market_since'),
    'matches', (select count(distinct p.fixture_id) from public.market_price_points p join public.fixtures f on f.id = p.fixture_id
                 where f.status = 'scheduled' and f.kickoff_at > now()),
    'last_point', (select max(at) from public.market_price_points),
    'alerts_on', (select count(*) from public.market_alert_settings where enabled),
    'alerts_7d', (select count(*) from public.market_alerts_sent where sent_at > now() - interval '7 days'),
    'calls_30d', (select count(*) from public.market_calls c join public.profiles u on u.id = c.user_id
                   where not u.is_ai_participant and c.kickoff_at > now() - interval '30 days'),
    'weeks', (select count(*) from public.market_weeks));
end $$;

create or replace function public.admin_set_market_feature(p_feature text, p_state text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_feature is null or p_feature not in ('market_moves', 'beat_market', 'market_week')
     or p_state is null or p_state not in ('off', 'admins', 'on') then
    raise exception 'invalid_choice' using errcode = '22023';
  end if;
  -- Picks count from the day members get the board; what admins tried before that is cleared once.
  if p_feature = 'beat_market' and p_state <> 'off' then
    if p_state = 'on' and not exists (select 1 from public.app_settings where key = 'beat_market_opened') then
      insert into public.app_settings (key, value) values ('beat_market_opened', now()::text), ('beat_market_since', now()::text)
      on conflict (key) do update set value = excluded.value;
      delete from public.market_calls;
    else
      insert into public.app_settings (key, value) values ('beat_market_since', now()::text) on conflict (key) do nothing;
    end if;
  end if;
  update public.app_settings set value = p_state where key = p_feature || '_state';
end $$;

create or replace function public.admin_set_market_options(p_pro_required boolean, p_sponsor text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_pro_required is null or char_length(coalesce(p_sponsor, '')) > 60 then raise exception 'invalid_choice' using errcode = '22023'; end if;
  update public.app_settings set value = p_pro_required::text where key = 'market_pro_required';
  update public.app_settings set value = btrim(coalesce(p_sponsor, '')) where key = 'market_week_sponsor';
end $$;

-- 8. Account deletion and data export (POPIA) --------------------------------------------------------------------------------
create or replace function private.market_profile_erased()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.display_name = 'Deleted user' and old.display_name is distinct from 'Deleted user' then
    delete from public.market_alert_settings where user_id = new.id;
    delete from public.market_alerts_sent where user_id = new.id;
    delete from public.market_calls where user_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists market_profile_erased on public.profiles;
create trigger market_profile_erased after update of display_name on public.profiles
  for each row execute function private.market_profile_erased();

create or replace function private.market_export()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('market_features', jsonb_build_object(
    'alert_choices', (select jsonb_build_object('on', enabled, 'points', points, 'matches', scope, 'since', enabled_at)
                        from public.market_alert_settings where user_id = auth.uid()),
    'alerts_sent', coalesce((select jsonb_agg(jsonb_build_object('match', f.home || ' v ' || f.away, 'sent_at', a.sent_at, 'was', a.was, 'now', a.now)
                        order by a.sent_at) from public.market_alerts_sent a join public.fixtures f on f.id = a.fixture_id where a.user_id = auth.uid()), '[]'),
    'beat_the_market', coalesce((select jsonb_agg(jsonb_build_object('prediction_id', c.prediction_id, 'chance_at_pick', c.pick_chance,
                        'chance_at_kickoff', c.close_chance, 'points', c.points) order by c.kickoff_at)
                        from public.market_calls c where c.user_id = auth.uid()), '[]')));
$$;
create or replace function public.export_my_data()
returns jsonb language sql stable set search_path = public, private, pg_temp as $$
  select private.export_my_data() || private.fantasy_export() || private.punt_ai_export() || private.arena_pilot_export()
      || private.market_export();
$$;

-- 9. Start with a history --------------------------------------------------------------------------------------------------
/* Puntr has read Polymarket's prices since November, so matches that are already priced get their points from those
   readings: one an hour, by the same half-a-point, held-twice rule. Runs once, below, and only for matches with no points. */
create or replace function private.market_backfill_points()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r record;
  v_id uuid;
  v_last numeric[];
  v_prev numeric[];
  v_n integer := 0;
begin
  for r in
    with seen as (
      select e.fixture_id, m.selection_key, date_trunc('hour', o.observed_at) as h,
             (array_agg((o.best_bid_price + o.best_ask_price) / 2 order by o.observed_at desc))[1] as mid,
             max(o.observed_at) as at
      from public.fixtures f
      join public.fixture_odds fo on fo.fixture_id = f.id and '1X2' = any (fo.market_covers)
      join public.pfie_market_events e on e.fixture_id = f.id and e.is_active and not e.is_closed and not e.is_archived
      join public.pfie_markets m on m.event_id = e.id and m.selection_key in ('home', 'draw', 'away')
      join public.pfie_market_outcomes x on x.market_id = m.id and x.outcome_key = 'yes'
      join public.pfie_market_observations o on o.market_outcome_id = x.id
      where f.sport = 'soccer' and f.status = 'scheduled' and f.kickoff_at > now()
        and o.best_ask_price >= o.best_bid_price and o.best_ask_price - o.best_bid_price <= 0.06 and o.best_bid_price > 0
        and not exists (select 1 from public.market_price_points p where p.fixture_id = f.id)
      group by 1, 2, 3
    ), hours as (
      select fixture_id, max(at) as at, h, sum(mid) as total,
             max(mid) filter (where selection_key = 'home') as home, max(mid) filter (where selection_key = 'draw') as draw,
             max(mid) filter (where selection_key = 'away') as away
      from seen group by fixture_id, h having count(*) = 3 and sum(mid) between 0.94 and 1.06
    )
    select fixture_id, at, array[round(100 * home / total, 1), round(100 * draw / total, 1), round(100 * away / total, 1)] as c
    from hours order by fixture_id, at
  loop
    if v_id is distinct from r.fixture_id then
      v_id := r.fixture_id; v_last := null; v_prev := null;
    end if;
    if v_prev is not null and (v_last is null or exists (
      select 1 from generate_subscripts(r.c, 1) i
      where abs(r.c[i] - v_last[i]) >= 0.5 and abs(v_prev[i] - v_last[i]) >= 0.5 and (r.c[i] - v_last[i]) * (v_prev[i] - v_last[i]) > 0)) then
      insert into public.market_price_points (fixture_id, at, home, draw, away) values (r.fixture_id, r.at, r.c[1], r.c[2], r.c[3])
      on conflict do nothing;
      v_last := r.c;
      v_n := v_n + 1;
    end if;
    v_prev := r.c;
  end loop;
  return v_n;
end $$;
revoke all on function private.market_backfill_points() from public, anon, authenticated;
select private.market_backfill_points();

-- 10. Rights --------------------------------------------------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'private.market_open(text)', 'private.market_pro_ok(uuid)', 'private.market_chance(jsonb, text)', 'private.market_record_points(jsonb)',
    'private.market_score_calls()', 'private.market_send_alerts()', 'private.market_call_rows(date)',
    'private.market_favourite(numeric, numeric, numeric)', 'private.market_week(date)', 'private.market_week_start(timestamptz)',
    'private.market_profile_erased()', 'private.market_export()',
    'public.market_tick(jsonb)', 'public.market_close_week(date)', 'public.market_features()', 'public.market_moves()',
    'public.market_week(date)', 'public.market_my_alerts()', 'public.market_save_alerts(boolean, integer, text)',
    'public.market_board(date)', 'public.market_my_calls(uuid)', 'public.market_my_week(date)', 'public.admin_market_features()',
    'public.admin_set_market_feature(text, text)', 'public.admin_set_market_options(boolean, text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['public.market_tick(jsonb)', 'public.market_close_week(date)'] loop
    execute format('grant execute on function %s to service_role', f);
  end loop;
  foreach f in array array['public.market_features()', 'public.market_moves()', 'public.market_week(date)'] loop
    execute format('grant execute on function %s to anon, authenticated, service_role', f);
  end loop;
  foreach f in array array['private.market_export()', 'public.market_my_alerts()', 'public.market_save_alerts(boolean, integer, text)',
    'public.market_board(date)', 'public.market_my_calls(uuid)', 'public.market_my_week(date)', 'public.admin_market_features()',
    'public.admin_set_market_feature(text, text)', 'public.admin_set_market_options(boolean, text)'] loop
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- 11. The weekly close: Tuesdays at 09:00 South African time.
select cron.unschedule(jobid) from cron.job where jobname = 'market-week';
select cron.schedule('market-week', '0 7 * * 2', $$select public.invoke_cron('/api/cron/market-week', 60000)$$);
