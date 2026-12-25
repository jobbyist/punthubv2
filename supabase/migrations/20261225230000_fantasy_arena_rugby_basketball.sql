-- Fantasy Arena: rugby and basketball beside football (owner approved the clubs, names and screens on 25 Dec 2026).
-- Both sports start switched off. Football keeps its clubs, times, points, badges, cup and Mini-Leagues exactly as they are:
-- every column added here defaults to football, and every function that takes a sport takes football when none is given.
-- A sport is 'soccer', 'rugby' or 'basketball'. The clock counts minutes in football (90) and rugby (80), and steps of ten
-- seconds in basketball (240), so points can land play by play.

/* ---------- Tables ---------- */

alter table public.fantasy_clubs add column if not exists sport text not null default 'soccer' check (sport in ('soccer', 'rugby', 'basketball'));
alter table public.fantasy_players add column if not exists sport text not null default 'soccer';
alter table public.fantasy_players drop constraint if exists fantasy_players_position_check;
alter table public.fantasy_players add constraint fantasy_players_position_check check (
  (sport = 'soccer' and position in ('GK', 'DEF', 'MID', 'FWD'))
  or (sport = 'rugby' and position in ('PR', 'HK', 'LK', 'FL', 'N8', 'SH', 'FH', 'CE', 'WG', 'FB'))
  or (sport = 'basketball' and position in ('GD', 'FW', 'CT')));

alter table public.fantasy_rounds add column if not exists sport text not null default 'soccer' check (sport in ('soccer', 'rugby', 'basketball'));
alter table public.fantasy_rounds drop constraint if exists fantasy_rounds_cup_is_football;
alter table public.fantasy_rounds add constraint fantasy_rounds_cup_is_football check (kind <> 'cup' or sport = 'soccer');
drop index if exists public.fantasy_rounds_league_key;
create unique index fantasy_rounds_league_key on public.fantasy_rounds(sport, season, number) where kind = 'league';
drop index if exists public.fantasy_rounds_sprint_key;
create unique index fantasy_rounds_sprint_key on public.fantasy_rounds(sport, locks_at) where kind = 'sprint';

-- One five per sport.
alter table public.fantasy_squads add column if not exists sport text not null default 'soccer' check (sport in ('soccer', 'rugby', 'basketball'));
alter table public.fantasy_squads drop constraint if exists fantasy_squads_pkey;
alter table public.fantasy_squads add primary key (user_id, sport);

-- Basketball points have a decimal.
alter table public.fantasy_entries alter column points type numeric;
alter table public.fantasy_matchups alter column a_points type numeric, alter column b_points type numeric;
alter table public.fantasy_cup_ties alter column a_points type numeric, alter column b_points type numeric;

insert into public.app_settings (key, value) values ('fantasy_rugby_state', 'off'), ('fantasy_basketball_state', 'off')
on conflict (key) do nothing;

/* ---------- The clubs and players on the approved boards ---------- */

insert into public.fantasy_clubs (slug, name, short_code, city, color, color_2, sort_order, sport) values
  ('scrum-society', 'Scrum Society', 'SCR', 'Stellenbosch', '#0F4A2B', '#C9A35A', 1, 'rugby'),
  ('karoo-thorns', 'Karoo Thorns', 'KAR', 'Graaff-Reinet', '#A33A17', '#F6E6C8', 2, 'rugby'),
  ('highveld-anvils', 'Highveld Anvils', 'HIG', 'eMalahleni', '#54585C', '#F26A21', 3, 'rugby'),
  ('berg-breakers', 'Berg Breakers', 'BER', 'Winterton', '#4B2470', '#BFE0F2', 4, 'rugby'),
  ('kimberley-diggers', 'Kimberley Diggers', 'KIM', 'Kimberley', '#12305C', '#E6EDF3', 5, 'rugby'),
  ('wild-coast-wreckers', 'Wild Coast Wreckers', 'WCW', 'Port St Johns', '#8E1B26', '#7DB3A2', 6, 'rugby'),
  ('joburg-buckets', 'Joburg Buckets', 'JHB', 'Johannesburg', '#5B2A86', '#E0B354', 1, 'basketball'),
  ('cape-crossovers', 'Cape Crossovers', 'CPX', 'Cape Town', '#14284B', '#F2716B', 2, 'basketball'),
  ('durban-fastbreak', 'Durban Fastbreak', 'DBN', 'Durban', '#1D1D1F', '#F5C518', 3, 'basketball'),
  ('tshwane-skyhooks', 'Tshwane Skyhooks', 'TSH', 'Pretoria', '#2F7FC1', '#C8D0D8', 4, 'basketball'),
  ('bloem-rebounds', 'Bloem Rebounds', 'BFN', 'Bloemfontein', '#B71C2B', '#FBEFE0', 5, 'basketball'),
  ('mbombela-swish', 'Mbombela Swish', 'MBO', 'Mbombela', '#1F6B2E', '#F47A20', 6, 'basketball')
on conflict (slug) do nothing;

-- Same scale as football: a price is a game number, never money, and 10 stands for a rating of 62.
insert into public.fantasy_players (sport, slug, club, name, position, rating, price, shirt, portrait)
select v.sport, v.slug, v.club, v.name, v.pos, round(62 + (v.price - 10) / 0.7)::smallint, v.price, v.shirt, v.portrait
  from (values
  ('rugby', 'rg-lamprecht', 'scrum-society', 'B. Lamprecht', 'PR', 12, 1, 'rg-lamprecht'),
  ('rugby', 'rg-mdledle', 'scrum-society', 'T. Mdledle', 'HK', 14, 2, null),
  ('rugby', 'rg-rossouw', 'scrum-society', 'G. Rossouw', 'LK', 15, 4, null),
  ('rugby', 'rg-ndzimande', 'scrum-society', 'S. Ndzimande', 'FL', 18, 7, null),
  ('rugby', 'rg-vorster', 'scrum-society', 'H. Vorster', 'N8', 21, 8, null),
  ('rugby', 'rg-arendse', 'scrum-society', 'D. Arendse', 'SH', 17, 9, null),
  ('rugby', 'rg-loubser', 'scrum-society', 'P. Loubser', 'FH', 19, 10, null),
  ('rugby', 'rg-mtyanda', 'scrum-society', 'L. Mtyanda', 'CE', 16, 12, null),
  ('rugby', 'rg-petersen', 'scrum-society', 'K. Petersen', 'WG', 20, 14, null),
  ('rugby', 'rg-swanepoel', 'scrum-society', 'J. Swanepoel', 'FB', 13, 15, null),
  ('rugby', 'rg-jafta', 'karoo-thorns', 'A. Jafta', 'PR', 13, 1, null),
  ('rugby', 'rg-bezuidenhout', 'karoo-thorns', 'W. Bezuidenhout', 'HK', 12, 2, null),
  ('rugby', 'rg-oosthuizen', 'karoo-thorns', 'C. Oosthuizen', 'LK', 14, 4, null),
  ('rugby', 'rg-sigcau', 'karoo-thorns', 'M. Sigcau', 'FL', 19, 7, null),
  ('rugby', 'rg-plaatjie', 'karoo-thorns', 'E. Plaatjie', 'N8', 17, 8, null),
  ('rugby', 'rg-koopman', 'karoo-thorns', 'R. Koopman', 'SH', 16, 9, null),
  ('rugby', 'rg-theron', 'karoo-thorns', 'F. Theron', 'FH', 24, 10, 'rg-theron'),
  ('rugby', 'rg-booi', 'karoo-thorns', 'N. Booi', 'CE', 18, 12, null),
  ('rugby', 'rg-stuurman', 'karoo-thorns', 'V. Stuurman', 'WG', 15, 14, null),
  ('rugby', 'rg-marais', 'karoo-thorns', 'I. Marais', 'FB', 20, 15, null),
  ('rugby', 'rg-mahlangu', 'highveld-anvils', 'J. Mahlangu', 'PR', 15, 1, null),
  ('rugby', 'rg-skosana', 'highveld-anvils', 'D. Skosana', 'HK', 13, 2, null),
  ('rugby', 'rg-lourens', 'highveld-anvils', 'S. Lourens', 'LK', 16, 4, null),
  ('rugby', 'rg-masombuka', 'highveld-anvils', 'T. Masombuka', 'FL', 20, 7, 'rg-masombuka'),
  ('rugby', 'rg-grobler', 'highveld-anvils', 'P. Grobler', 'N8', 18, 8, null),
  ('rugby', 'rg-mthimunye', 'highveld-anvils', 'K. Mthimunye', 'SH', 14, 9, null),
  ('rugby', 'rg-viljoen', 'highveld-anvils', 'L. Viljoen', 'FH', 17, 10, null),
  ('rugby', 'rg-nkabinde', 'highveld-anvils', 'B. Nkabinde', 'CE', 19, 12, null),
  ('rugby', 'rg-sithebe', 'highveld-anvils', 'O. Sithebe', 'WG', 22, 14, null),
  ('rugby', 'rg-cronje', 'highveld-anvils', 'R. Cronje', 'FB', 12, 15, null),
  ('rugby', 'rg-zwane', 'berg-breakers', 'M. Zwane', 'PR', 14, 1, null),
  ('rugby', 'rg-hattingh', 'berg-breakers', 'G. Hattingh', 'HK', 15, 2, null),
  ('rugby', 'rg-fynn', 'berg-breakers', 'E. Fynn', 'LK', 16, 4, 'rg-fynn'),
  ('rugby', 'rg-dladla', 'berg-breakers', 'S. Dladla', 'FL', 21, 7, null),
  ('rugby', 'rg-msimang', 'berg-breakers', 'C. Msimang', 'N8', 19, 8, null),
  ('rugby', 'rg-naicker', 'berg-breakers', 'H. Naicker', 'SH', 18, 9, null),
  ('rugby', 'rg-shelembe', 'berg-breakers', 'T. Shelembe', 'FH', 20, 10, null),
  ('rugby', 'rg-haswell', 'berg-breakers', 'A. Haswell', 'CE', 13, 12, null),
  ('rugby', 'rg-ndaba', 'berg-breakers', 'N. Ndaba', 'WG', 17, 14, null),
  ('rugby', 'rg-hlongwane', 'berg-breakers', 'Z. Hlongwane', 'FB', 12, 15, null),
  ('rugby', 'rg-mokgoro', 'kimberley-diggers', 'O. Mokgoro', 'PR', 12, 1, null),
  ('rugby', 'rg-visagie', 'kimberley-diggers', 'F. Visagie', 'HK', 14, 2, null),
  ('rugby', 'rg-gaborone', 'kimberley-diggers', 'K. Gaborone', 'LK', 13, 4, null),
  ('rugby', 'rg-seekoei', 'kimberley-diggers', 'D. Seekoei', 'FL', 17, 7, null),
  ('rugby', 'rg-strydom', 'kimberley-diggers', 'W. Strydom', 'N8', 18, 8, null),
  ('rugby', 'rg-modise', 'kimberley-diggers', 'L. Modise', 'SH', 19, 9, null),
  ('rugby', 'rg-kok', 'kimberley-diggers', 'J. Kok', 'FH', 16, 10, null),
  ('rugby', 'rg-tsatsi', 'kimberley-diggers', 'P. Tsatsi', 'CE', 15, 12, null),
  ('rugby', 'rg-molehe', 'kimberley-diggers', 'T. Molehe', 'WG', 28, 14, 'rg-molehe'),
  ('rugby', 'rg-beukes', 'kimberley-diggers', 'S. Beukes', 'FB', 20, 15, null),
  ('rugby', 'rg-mbewu', 'wild-coast-wreckers', 'X. Mbewu', 'PR', 13, 1, null),
  ('rugby', 'rg-nomvete', 'wild-coast-wreckers', 'L. Nomvete', 'HK', 12, 2, null),
  ('rugby', 'rg-sobekwa', 'wild-coast-wreckers', 'A. Sobekwa', 'LK', 17, 4, null),
  ('rugby', 'rg-gcilitshana', 'wild-coast-wreckers', 'B. Gcilitshana', 'FL', 16, 7, null),
  ('rugby', 'rg-tshaka', 'wild-coast-wreckers', 'M. Tshaka', 'N8', 20, 8, null),
  ('rugby', 'rg-coetsee', 'wild-coast-wreckers', 'R. Coetsee', 'SH', 22, 9, 'rg-coetsee'),
  ('rugby', 'rg-ngxola', 'wild-coast-wreckers', 'V. Ngxola', 'FH', 15, 10, null),
  ('rugby', 'rg-mapuma', 'wild-coast-wreckers', 'S. Mapuma', 'CE', 18, 12, null),
  ('rugby', 'rg-dalasile', 'wild-coast-wreckers', 'Y. Dalasile', 'WG', 21, 14, null),
  ('rugby', 'rg-whitfield', 'wild-coast-wreckers', 'C. Whitfield', 'FB', 14, 15, null),
  ('basketball', 'bk-motaung', 'joburg-buckets', 'S. Motaung', 'GD', 29, 1, 'bk-motaung'),
  ('basketball', 'bk-khoza', 'joburg-buckets', 'L. Khoza', 'GD', 18, 7, null),
  ('basketball', 'bk-pillay', 'joburg-buckets', 'T. Pillay', 'GD', 13, 11, null),
  ('basketball', 'bk-mabena', 'joburg-buckets', 'B. Mabena', 'FW', 20, 22, null),
  ('basketball', 'bk-sithole', 'joburg-buckets', 'R. Sithole', 'FW', 16, 23, null),
  ('basketball', 'bk-naude', 'joburg-buckets', 'J. Naude', 'FW', 12, 30, null),
  ('basketball', 'bk-baloyi', 'joburg-buckets', 'M. Baloyi', 'CT', 19, 41, null),
  ('basketball', 'bk-okeke', 'joburg-buckets', 'D. Okeke', 'CT', 14, 50, null),
  ('basketball', 'bk-daniels', 'cape-crossovers', 'C. Daniels', 'GD', 21, 2, 'bk-daniels'),
  ('basketball', 'bk-mtshali', 'cape-crossovers', 'N. Mtshali', 'GD', 17, 5, null),
  ('basketball', 'bk-solomons', 'cape-crossovers', 'A. Solomons', 'GD', 14, 13, null),
  ('basketball', 'bk-fransman', 'cape-crossovers', 'W. Fransman', 'FW', 19, 21, null),
  ('basketball', 'bk-ngalo', 'cape-crossovers', 'O. Ngalo', 'FW', 15, 24, null),
  ('basketball', 'bk-basson', 'cape-crossovers', 'E. Basson', 'FW', 12, 32, null),
  ('basketball', 'bk-mqhayi', 'cape-crossovers', 'Z. Mqhayi', 'CT', 20, 44, null),
  ('basketball', 'bk-erasmus', 'cape-crossovers', 'P. Erasmus', 'CT', 13, 55, null),
  ('basketball', 'bk-khuzwayo', 'durban-fastbreak', 'M. Khuzwayo', 'GD', 20, 3, null),
  ('basketball', 'bk-perumal', 'durban-fastbreak', 'V. Perumal', 'GD', 16, 8, null),
  ('basketball', 'bk-mkhabela', 'durban-fastbreak', 'T. Mkhabela', 'GD', 13, 10, null),
  ('basketball', 'bk-cebekhulu', 'durban-fastbreak', 'S. Cebekhulu', 'FW', 19, 20, 'bk-cebekhulu'),
  ('basketball', 'bk-maharaj', 'durban-fastbreak', 'D. Maharaj', 'FW', 18, 25, null),
  ('basketball', 'bk-zungu', 'durban-fastbreak', 'L. Zungu', 'FW', 14, 33, null),
  ('basketball', 'bk-buthelezi', 'durban-fastbreak', 'N. Buthelezi', 'CT', 17, 42, null),
  ('basketball', 'bk-harris', 'durban-fastbreak', 'G. Harris', 'CT', 12, 52, null),
  ('basketball', 'bk-mokgatle', 'tshwane-skyhooks', 'P. Mokgatle', 'GD', 18, 0, null),
  ('basketball', 'bk-venter', 'tshwane-skyhooks', 'H. Venter', 'GD', 15, 6, null),
  ('basketball', 'bk-rapetsoa', 'tshwane-skyhooks', 'S. Rapetsoa', 'GD', 12, 12, null),
  ('basketball', 'bk-tau', 'tshwane-skyhooks', 'M. Tau', 'FW', 21, 23, null),
  ('basketball', 'bk-brits', 'tshwane-skyhooks', 'J. Brits', 'FW', 16, 31, null),
  ('basketball', 'bk-seabi', 'tshwane-skyhooks', 'O. Seabi', 'FW', 13, 34, null),
  ('basketball', 'bk-januarie', 'tshwane-skyhooks', 'R. Januarie', 'CT', 14, 45, 'bk-januarie'),
  ('basketball', 'bk-ledwaba', 'tshwane-skyhooks', 'K. Ledwaba', 'CT', 22, 54, null),
  ('basketball', 'bk-tsotetsi', 'bloem-rebounds', 'N. Tsotetsi', 'GD', 17, 4, null),
  ('basketball', 'bk-motsamai', 'bloem-rebounds', 'B. Motsamai', 'GD', 16, 9, null),
  ('basketball', 'bk-olivier', 'bloem-rebounds', 'A. Olivier', 'GD', 13, 14, null),
  ('basketball', 'bk-lotter', 'bloem-rebounds', 'C. Lotter', 'FW', 17, 21, 'bk-lotter'),
  ('basketball', 'bk-moloi', 'bloem-rebounds', 'T. Moloi', 'FW', 19, 27, null),
  ('basketball', 'bk-rampai', 'bloem-rebounds', 'K. Rampai', 'FW', 14, 35, null),
  ('basketball', 'bk-lesenyeho', 'bloem-rebounds', 'P. Lesenyeho', 'CT', 21, 40, null),
  ('basketball', 'bk-kemp', 'bloem-rebounds', 'W. Kemp', 'CT', 12, 53, null),
  ('basketball', 'bk-mnguni', 'mbombela-swish', 'E. Mnguni', 'GD', 23, 1, 'bk-mnguni'),
  ('basketball', 'bk-silinda', 'mbombela-swish', 'L. Silinda', 'GD', 15, 5, null),
  ('basketball', 'bk-mavuso', 'mbombela-swish', 'F. Mavuso', 'GD', 12, 15, null),
  ('basketball', 'bk-shabangu', 'mbombela-swish', 'T. Shabangu', 'FW', 18, 24, null),
  ('basketball', 'bk-kotze', 'mbombela-swish', 'R. Kotze', 'FW', 14, 28, null),
  ('basketball', 'bk-malope', 'mbombela-swish', 'B. Malope', 'FW', 16, 30, null),
  ('basketball', 'bk-mathebula', 'mbombela-swish', 'D. Mathebula', 'CT', 19, 43, null),
  ('basketball', 'bk-shongwe', 'mbombela-swish', 'J. Shongwe', 'CT', 13, 51, null)
  ) as v(sport, slug, club, name, pos, price, shirt, portrait)
on conflict (slug) do nothing;

/* ---------- What differs between the sports ---------- */

create or replace function private.fantasy_length(p_sport text)
returns integer language sql immutable set search_path = public, pg_temp as $$
  select case p_sport when 'rugby' then 80 when 'basketball' then 240 else 90 end;
$$;

/** 'on' for everyone with access, 'admins' for admins only, or 'off'. Football is on or off. */
create or replace function private.fantasy_sport_state(p_sport text)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select case when p_sport = 'soccer' then case when private.fantasy_paused() then 'off' else 'on' end
              else coalesce((select value from public.app_settings where key = 'fantasy_' || p_sport || '_state' and value in ('on', 'admins')), 'off') end;
$$;

/** Whether this member's five plays in a sport now. */
create or replace function private.fantasy_can_play_sport(p_user uuid, p_sport text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select private.fantasy_can_play(p_user)
     and (p_sport = 'soccer' or case private.fantasy_sport_state(p_sport)
            when 'on' then true
            when 'admins' then exists (select 1 from public.profiles where id = p_user and role = 'admin')
            else false end);
$$;

/** The Arena guard for one sport. While only admins play it, nobody else can read it. A sport that is off keeps its results readable. */
create or replace function private.fantasy_sport_guard(p_sport text)
returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_user uuid := private.fantasy_guard();
begin
  if p_sport is null or p_sport not in ('soccer', 'rugby', 'basketball') then raise exception 'unknown_sport'; end if;
  if private.fantasy_sport_state(p_sport) = 'admins' and not private.is_admin() then
    raise exception 'fantasy_no_access' using errcode = '42501';
  end if;
  return v_user;
end;
$$;

/** The part of the five a position fills. */
create or replace function private.fantasy_slot(p_sport text, p_position text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select case p_sport
    when 'rugby' then case when p_position in ('PR', 'HK', 'LK', 'FL', 'N8') then 'forward' else 'back' end
    when 'basketball' then case p_position when 'GD' then 'guard' when 'FW' then 'forward' else 'centre' end
    else case when p_position = 'GK' then 'keeper' else 'outfield' end end;
$$;

/** What a scoring play puts on the scoreboard. An own goal counts for the other side. */
create or replace function private.fantasy_worth(p_type text)
returns integer language sql immutable set search_path = public, pg_temp as $$
  select case p_type when 'goal' then 1 when 'own_goal' then 1
    when 'try' then 5 when 'conversion' then 2 when 'penalty' then 3 when 'drop_goal' then 3
    when 'two' then 2 when 'three' then 3 when 'free_throw' then 1 else 0 end;
$$;

/** Football: one keeper. Rugby: two forwards, two backs, one of either. Basketball: two guards, two forwards, a centre. Mirrors squadProblem(). */
create or replace function private.fantasy_check_squad(p_players text[], p_captain text)
returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v record;
begin
  select count(*) n, count(distinct sport) sports, min(sport) sport, coalesce(sum(price), 0) cost,
         count(*) filter (where private.fantasy_slot(sport, position) = 'keeper') keepers,
         count(*) filter (where private.fantasy_slot(sport, position) = 'forward') forwards,
         count(*) filter (where private.fantasy_slot(sport, position) = 'guard') guards into v
    from public.fantasy_players where slug = any (p_players) and active;
  if coalesce(cardinality(p_players), 0) <> 5 or v.n <> 5 or v.sports <> 1 then raise exception 'squad_size'; end if;
  if v.sport = 'soccer' and v.keepers <> 1 then raise exception 'squad_keeper'; end if;
  if v.sport = 'rugby' and v.forwards not in (2, 3) then raise exception 'squad_rugby'; end if;
  if v.sport = 'basketball' and (v.guards <> 2 or v.forwards <> 2) then raise exception 'squad_basketball'; end if;
  if exists (select 1 from public.fantasy_players where slug = any (p_players) group by club having count(*) > 2) then
    raise exception 'squad_club';
  end if;
  if v.cost > 100 then raise exception 'squad_budget'; end if;
  if p_captain is null or not p_captain = any (p_players) then raise exception 'squad_captain'; end if;
end;
$$;

/* ---------- Rounds ---------- */

create or replace function private.fantasy_draw_fixtures(p_round uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  with c as (select slug, row_number() over (order by md5(p_round::text || slug)) n from public.fantasy_clubs
              where sport = (select sport from public.fantasy_rounds where id = p_round))
  insert into public.fantasy_fixtures (round_id, home, away)
  select p_round, a.slug, b.slug from c a join c b on b.n = a.n + 1 where a.n % 2 = 1;
$$;

/** A season: every club plays every other twice, one round a day. Rugby 18:00, football 19:00, basketball 21:00, South African time. */
drop function if exists private.fantasy_new_season();
create or replace function private.fantasy_new_season(p_sport text default 'soccer')
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_season smallint := coalesce((select max(season) from public.fantasy_rounds where kind = 'league' and sport = p_sport), 0) + 1;
  v_first timestamptz := (date_trunc('day', now() at time zone 'Africa/Johannesburg')
    + make_interval(hours => case p_sport when 'rugby' then 18 when 'basketball' then 21 else 19 end)) at time zone 'Africa/Johannesburg';
  v_clubs text[];
  v_round uuid;
  a text; b text;
begin
  if v_first < now() + interval '1 hour' then v_first := v_first + interval '1 day'; end if;
  select array_agg(slug order by md5(v_season::text || slug)) into v_clubs from public.fantasy_clubs where sport = p_sport;
  for r in 0..9 loop
    insert into public.fantasy_rounds (sport, kind, season, number, locks_at, match_seconds)
      values (p_sport, 'league', v_season, r + 1, v_first + make_interval(days => r), 900) returning id into v_round;
    -- Circle method: club 6 stays, the other five turn. The second half swaps home and away.
    for i in 0..2 loop
      a := case when i = 0 then v_clubs[6] else v_clubs[((r + i) % 5) + 1] end;
      b := case when i = 0 then v_clubs[(r % 5) + 1] else v_clubs[((r + 5 - i) % 5) + 1] end;
      if ((r % 5) + i) % 2 = 1 then select b, a into a, b; end if;
      if r >= 5 then select b, a into a, b; end if;
      insert into public.fantasy_fixtures (round_id, home, away) values (v_round, a, b);
    end loop;
  end loop;
end;
$$;

/** The five an Arena squad fields: one club's players, or any football players for Arena Select. */
create or replace function private.fantasy_house_five(p_key uuid, p_house text)
returns table (players text[], captain text) language sql stable security definer set search_path = public, pg_temp as $$
  with pool as (
    select slug, sport, private.fantasy_slot(sport, position) slot,
           row_number() over (partition by private.fantasy_slot(sport, position) order by md5(p_key::text || slug)) n,
           get_byte(decode(md5(p_key::text), 'hex'), 0) % 2 toss
      from public.fantasy_players where active and (club = p_house or (p_house = 'arena-select' and sport = 'soccer'))),
  five as (
    select slug, slot from pool
     where n <= case slot when 'keeper' then 1 when 'outfield' then 4 when 'guard' then 2 when 'centre' then 1
                          when 'back' then 3 - toss
                          else case when sport = 'rugby' then 2 + toss else 2 end end)
  select array_agg(slug), (select slug from five where slot <> 'keeper' order by md5(slug || p_key::text) limit 1) from five;
$$;

drop function if exists private.fantasy_points_at(uuid, integer);
create or replace function private.fantasy_points_at(p_round uuid, p_minute integer)
returns table (player text, points numeric) language sql stable security definer set search_path = public, pg_temp as $$
  select e.p, sum(e.v)
    from public.fantasy_fixtures f, jsonb_to_recordset(f.events) as e(m integer, p text, v numeric)
   where f.round_id = p_round and e.m <= p_minute
   group by e.p;
$$;

drop function if exists private.fantasy_five_points(uuid, integer, text[], text);
create or replace function private.fantasy_five_points(p_round uuid, p_minute integer, p_players text[], p_captain text)
returns numeric language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum(p.points * case when p.player = p_captain then 2 else 1 end), 0)
    from private.fantasy_points_at(p_round, p_minute) p where p.player = any (p_players);
$$;

/** The match clock now: null until the round has locked, then up to fantasy_length() when it is over. */
create or replace function private.fantasy_minute(p_round public.fantasy_rounds)
returns integer language sql stable set search_path = public, pg_temp as $$
  select case when p_round.status = 'final' then private.fantasy_length(p_round.sport)
              when p_round.status = 'open' or now() < p_round.locks_at then null
              else least(private.fantasy_length(p_round.sport),
                         floor(extract(epoch from now() - p_round.locks_at) * private.fantasy_length(p_round.sport) / p_round.match_seconds)::integer) end;
$$;

create or replace function private.fantasy_score(p_round public.fantasy_rounds)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_end integer := private.fantasy_length(p_round.sport);
begin
  update public.fantasy_rounds
     set status = 'final', final_at = coalesce(final_at, now()),
         player_points = coalesce((select jsonb_object_agg(player, points) from private.fantasy_points_at(p_round.id, v_end)), '{}'::jsonb)
   where id = p_round.id;
  with ranked as (
    select e.id, private.fantasy_five_points(p_round.id, v_end, e.players, e.captain) pts from public.fantasy_entries e where e.round_id = p_round.id)
  update public.fantasy_entries e set points = ranked.pts, rank = (select count(*) + 1 from ranked o where o.pts > ranked.pts)
    from ranked where ranked.id = e.id;
  update public.fantasy_matchups m
     set a_points = (select points from public.fantasy_entries where round_id = p_round.id and user_id = m.a),
         b_points = (select points from public.fantasy_entries where round_id = p_round.id and user_id = m.b)
   where m.round_id = p_round.id;
end;
$$;

/** Badges for a round that has just been scored. Badges with a points target count football points, because the sports score on different scales. */
create or replace function private.fantasy_award(p_round public.fantasy_rounds)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_members integer := (select count(*) from public.fantasy_entries where round_id = p_round.id and user_id is not null);
begin
  insert into public.fantasy_badges (user_id, badge, round_id)
  select e.user_id, b.badge, p_round.id
    from public.fantasy_entries e
    cross join lateral (values
      ('debut', true),
      ('squad_goals', p_round.sport = 'soccer' and (select count(*) = 5 from unnest(e.players) s(slug)
                        where coalesce((select (r.player_points ->> s.slug)::numeric from public.fantasy_rounds r where r.id = p_round.id), 0) >= 2)),
      ('captains_call', p_round.sport = 'soccer' and coalesce((select 2 * (r.player_points ->> e.captain)::numeric from public.fantasy_rounds r where r.id = p_round.id), 0) >= 20),
      ('tactician', p_round.kind = 'league' and v_members >= 10
          and (select count(*) from public.fantasy_entries o where o.round_id = p_round.id and o.user_id is not null and o.points > e.points) < ceil(v_members / 10.0)),
      ('triple_threat', (select count(distinct r.sport) = 3 from public.fantasy_entries o join public.fantasy_rounds r on r.id = o.round_id
                          where o.user_id = e.user_id and r.status = 'final'))
    ) b(badge, won)
   where e.round_id = p_round.id and e.user_id is not null and b.won
  on conflict do nothing;

  if p_round.kind = 'league' then
    if p_round.sport = 'soccer' then
      insert into public.fantasy_badges (user_id, badge, round_id)
      select t.user_id, b.badge, p_round.id
        from (select e.user_id, sum(o.points) total,
                     sum(o.points) filter (where date_trunc('week', r.locks_at at time zone 'Africa/Johannesburg')
                                               = date_trunc('week', p_round.locks_at at time zone 'Africa/Johannesburg')) week
                from public.fantasy_entries e
                join public.fantasy_entries o on o.user_id = e.user_id
                join public.fantasy_rounds r on r.id = o.round_id and r.kind = 'league' and r.status = 'final' and r.sport = 'soccer'
               where e.round_id = p_round.id and e.user_id is not null group by e.user_id) t
       cross join lateral (values ('centurion', t.total >= 100), ('half_century', t.total >= 500), ('grand_master', t.total >= 1000),
                                  ('ton_up', t.week >= 100)) b(badge, won)
       where b.won
      on conflict do nothing;
    end if;

    -- Above the average of the other squads in this round and the two before it, in the same sport.
    insert into public.fantasy_badges (user_id, badge, round_id)
    select x.user_id, 'streak_master', p_round.id
      from (select e.user_id, e.points > avg(e.points) over (partition by e.round_id) beat
              from public.fantasy_entries e
             where e.user_id is not null and e.round_id in (select id from public.fantasy_rounds
                    where kind = 'league' and status = 'final' and sport = p_round.sport and locks_at <= p_round.locks_at order by locks_at desc limit 3)) x
     group by x.user_id having count(*) = 3 and bool_and(x.beat)
    on conflict do nothing;

    -- Top of the table when the season ends, with at least four members in it.
    if not exists (select 1 from public.fantasy_rounds where kind = 'league' and sport = p_round.sport and season = p_round.season and status <> 'final') then
      insert into public.fantasy_badges (user_id, badge, round_id)
      select user_id, 'arena_legend', p_round.id
        from (select e.user_id, rank() over (order by sum(e.points) desc) r, count(*) over () n
                from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
               where r.kind = 'league' and r.sport = p_round.sport and r.season = p_round.season and e.user_id is not null group by e.user_id) s
       where s.r = 1 and s.n >= 4
      on conflict do nothing;
    end if;
  elsif p_round.kind = 'cup' and p_round.stage = 2 then
    insert into public.fantasy_badges (user_id, badge, round_id)
    select c.user_id, 'survivor', p_round.id
      from public.fantasy_cup_ties t join public.fantasy_cup_entries c on c.id = t.winner
     where t.cup_id = p_round.cup_id and t.stage = 2 and c.user_id is not null
    on conflict do nothing;
  end if;
end;
$$;

create or replace function private.fantasy_start_cup(p_cup uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_free integer;
begin
  delete from public.fantasy_cup_entries where cup_id = p_cup and user_id is not null and not private.fantasy_can_play(user_id);
  select 8 - count(*) into v_free from public.fantasy_cup_entries where cup_id = p_cup;
  insert into public.fantasy_cup_entries (cup_id, house, players, captain)
  select p_cup, h.house, f.players, f.captain
    from (select house from (select slug house, md5(p_cup::text || slug) o from public.fantasy_clubs where sport = 'soccer'
                             union all select 'arena-select', '~') s order by o limit greatest(v_free, 0)) h,
         lateral private.fantasy_house_five(p_cup, h.house) f
  on conflict do nothing;
  -- Nobody left to play: an eighth place cannot be filled, so the cup is called off rather than played by the Arena alone.
  if (select count(*) from public.fantasy_cup_entries where cup_id = p_cup) < 8 then
    update public.fantasy_cups set status = 'final' where id = p_cup;
    delete from public.fantasy_rounds where cup_id = p_cup;
    return;
  end if;
  insert into public.fantasy_cup_ties (cup_id, stage, slot, a, b)
  select p_cup, 1, (x.n + 1) / 2, x.id, y.id
    from (select id, row_number() over (order by md5(p_cup::text || id::text)) n from public.fantasy_cup_entries where cup_id = p_cup) x
    join (select id, row_number() over (order by md5(p_cup::text || id::text)) n from public.fantasy_cup_entries where cup_id = p_cup) y on y.n = x.n + 1
   where x.n % 2 = 1;
  update public.fantasy_cups set status = 'playing' where id = p_cup;
end;
$$;

/**
 * Moves every due round forward in every sport: score what has played out, then lock what is due, then open a season where
 * a sport is running without one. A sport that is off finishes the matches under way and starts nothing new.
 */
create or replace function private.fantasy_advance()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v public.fantasy_rounds;
  v_running text[] := array(select s from unnest(array['soccer', 'rugby', 'basketball']) s where private.fantasy_sport_state(s) <> 'off');
  v_sport text;
begin
  if not exists (select 1 from public.fantasy_rounds where status <> 'final' and locks_at <= now())
     and not exists (select 1 from unnest(v_running) s where not exists (
           select 1 from public.fantasy_rounds r where r.kind = 'league' and r.sport = s and r.status = 'open' and r.locks_at > now())) then
    return 0;
  end if;
  perform pg_advisory_xact_lock(hashtext('fantasy_advance'));
  v_running := array(select s from unnest(array['soccer', 'rugby', 'basketball']) s where private.fantasy_sport_state(s) <> 'off');

  for v in select * from public.fantasy_rounds r
            where status = 'locked' and now() >= locks_at + make_interval(secs => match_seconds)
              and not exists (select 1 from public.fantasy_fixtures f where f.round_id = r.id and f.events is null)
            order by locks_at, stage loop
    perform private.fantasy_score(v);
    if v.kind = 'cup' then perform private.fantasy_settle_cup(v); end if;
    perform private.fantasy_award(v);
  end loop;

  for v in select * from public.fantasy_rounds where status = 'open' and locks_at <= now() and sport = any (v_running) order by locks_at, stage loop
    if v.kind = 'league' then
      insert into public.fantasy_entries (round_id, user_id, players, captain)
      select v.id, s.user_id, s.players, s.captain from public.fantasy_squads s
       where s.sport = v.sport and private.fantasy_can_play_sport(s.user_id, v.sport)
      on conflict do nothing;
      -- Mini-Leagues meet in football only.
      if v.sport = 'soccer' then perform private.fantasy_draw_matchups(v); end if;
    elsif v.kind = 'sprint' then
      perform private.fantasy_add_house(v.id, c.slug)
         from (select slug from public.fantasy_clubs where sport = v.sport order by md5(slug || v.id::text) limit 3) c;
      -- Somebody who joined and then started a break, or lost access, does not play.
      delete from public.fantasy_entries where round_id = v.id and user_id is not null and not private.fantasy_can_play_sport(user_id, v.sport);
    else
      if v.stage = 1 then
        perform private.fantasy_start_cup(v.cup_id);
      elsif exists (select 1 from public.fantasy_rounds where cup_id = v.cup_id and stage = v.stage - 1 and status <> 'final') then
        continue; -- the round before it is still being played
      end if;
      insert into public.fantasy_entries (round_id, user_id, house, players, captain)
      select v.id, c.user_id, c.house, c.players, c.captain
        from public.fantasy_cup_ties t join public.fantasy_cup_entries c on c.id in (t.a, t.b)
       where t.cup_id = v.cup_id and t.stage = v.stage and (c.user_id is null or private.fantasy_can_play(c.user_id))
      on conflict do nothing;
    end if;
    update public.fantasy_rounds set status = 'locked' where id = v.id;
  end loop;

  foreach v_sport in array v_running loop
    if not exists (select 1 from public.fantasy_rounds where kind = 'league' and sport = v_sport and status <> 'final') then
      perform private.fantasy_new_season(v_sport);
    end if;
  end loop;
  return private.fantasy_waiting();
end;
$$;

create or replace function public.fantasy_engine_pending()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'players', (select jsonb_agg(jsonb_build_object('slug', slug, 'club', club, 'position', position, 'rating', rating)) from public.fantasy_players where active),
    'fixtures', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'home', f.home, 'away', f.away, 'seed', f.seed, 'sport', r.sport))
      from public.fantasy_fixtures f join public.fantasy_rounds r on r.id = f.round_id where r.status = 'locked' and f.events is null), '[]'::jsonb));
$$;

/** The next sprint, at least two minutes away: football on the hour from 07:00 to 22:00, basketball at quarter past and rugby at half past, 07 to 21. */
drop function if exists private.fantasy_next_sprint_at();
create or replace function private.fantasy_next_sprint_at(p_sport text default 'soccer')
returns timestamptz language sql stable set search_path = public, pg_temp as $$
  select min(slot) at time zone 'Africa/Johannesburg' from (
    select date_trunc('hour', now() at time zone 'Africa/Johannesburg')
             + make_interval(hours => h, mins => case p_sport when 'rugby' then 30 when 'basketball' then 15 else 0 end) slot
      from generate_series(0, 24) h) s
   where slot at time zone 'Africa/Johannesburg' > now() + interval '2 minutes'
     and extract(hour from slot) between 7 and case when p_sport = 'soccer' then 22 else 21 end;
$$;

/* ---------- What members call ---------- */

create or replace function private.fantasy_round_brief(p public.fantasy_rounds, p_user uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('id', p.id, 'sport', p.sport, 'kind', p.kind, 'season', p.season, 'number', p.number, 'locks_at', p.locks_at,
    'ends_at', p.locks_at + make_interval(secs => p.match_seconds), 'status', p.status, 'minute', private.fantasy_minute(p),
    'entered', exists (select 1 from public.fantasy_entries where round_id = p.id and user_id = p_user),
    'entries', (select count(*) from public.fantasy_entries where round_id = p.id and user_id is not null),
    'fixtures', (select jsonb_agg(jsonb_build_object('home', home, 'away', away) order by home) from public.fantasy_fixtures where round_id = p.id));
$$;

drop function if exists public.fantasy_home();
create or replace function public.fantasy_home(p_sport text default 'soccer')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_sport_guard(p_sport);
  v_pending integer := private.fantasy_advance();
  v_season smallint := (select max(season) from public.fantasy_rounds where kind = 'league' and sport = p_sport);
  v_sprint public.fantasy_rounds;
begin
  select * into v_sprint from public.fantasy_rounds where kind = 'sprint' and sport = p_sport and status = 'open' and locks_at > now() order by locks_at limit 1;
  return jsonb_build_object(
    'needs_engine', v_pending > 0,
    'now', now(),
    'sport', p_sport,
    'name', private.fantasy_name(v_user, null),
    'squad', (select jsonb_build_object('players', players, 'captain', captain) from public.fantasy_squads where user_id = v_user and sport = p_sport),
    'next', (select private.fantasy_round_brief(r, v_user) from public.fantasy_rounds r
              where kind = 'league' and sport = p_sport and status = 'open' order by locks_at limit 1),
    'live', coalesce((select jsonb_agg(private.fantasy_round_brief(r, v_user) order by locks_at desc)
              from public.fantasy_rounds r where status = 'locked' and kind <> 'cup' and sport = p_sport), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(x.j order by x.locks_at desc) from (
        select r.locks_at, jsonb_build_object('id', r.id, 'kind', r.kind, 'number', r.number, 'locks_at', r.locks_at, 'points', e.points, 'rank', e.rank,
                 'of', (select count(*) from public.fantasy_entries o where o.round_id = r.id)) j
          from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
         where e.user_id = v_user and r.status = 'final' and r.kind <> 'cup' and r.sport = p_sport order by r.locks_at desc limit 5) x), '[]'::jsonb),
    'sprint', jsonb_build_object('locks_at', coalesce(v_sprint.locks_at, private.fantasy_next_sprint_at(p_sport)), 'id', v_sprint.id,
       'entered', exists (select 1 from public.fantasy_entries where round_id = v_sprint.id and user_id = v_user),
       'entries', (select count(*) from public.fantasy_entries where round_id = v_sprint.id)),
    'season', (select jsonb_build_object('number', v_season, 'rank', t.rank, 'points', t.points, 'of', t.of) from (
        select user_id, sum(points) points, rank() over (order by sum(points) desc) rank, count(*) over () of
          from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
         where r.kind = 'league' and r.sport = p_sport and r.season = v_season and r.status = 'final' group by user_id) t where t.user_id = v_user));
end;
$$;

drop function if exists public.fantasy_market();
create or replace function public.fantasy_market(p_sport text default 'soccer')
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.fantasy_sport_guard(p_sport);
  return (
    with recent as (select player_points pp, row_number() over (order by locks_at desc) n from public.fantasy_rounds
                     where kind = 'league' and sport = p_sport and status = 'final' order by locks_at desc limit 5)
    select jsonb_build_object(
      'clubs', (select jsonb_agg(jsonb_build_object('slug', slug, 'name', name, 'code', short_code, 'color', color, 'color2', color_2) order by sort_order)
                  from public.fantasy_clubs where sport = p_sport),
      'players', (select jsonb_agg(jsonb_build_object('slug', p.slug, 'club', p.club, 'name', p.name, 'position', p.position, 'price', p.price,
          'shirt', p.shirt, 'portrait', p.portrait,
          'last', (select (pp ->> p.slug)::numeric from recent where n = 1),
          'average', (select round(avg(coalesce((pp ->> p.slug)::numeric, 0)), 1) from recent)) order by p.price desc, p.slug)
        from public.fantasy_players p where p.active and p.sport = p_sport)));
end;
$$;

/** Saves a five for the sport its players belong to. Contests in that sport that have not started take the new five. */
create or replace function public.fantasy_save_squad(p_players text[], p_captain text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_sport text := coalesce((select sport from public.fantasy_players where slug = p_players[1]), 'soccer');
  v_user uuid := private.fantasy_sport_guard(v_sport);
begin
  -- Rounds that are due lock with the old five before the new one is saved.
  perform private.fantasy_advance();
  perform private.fantasy_check_squad(p_players, p_captain);
  insert into public.fantasy_squads (user_id, sport, players, captain) values (v_user, v_sport, p_players, p_captain)
  on conflict (user_id, sport) do update set players = excluded.players, captain = excluded.captain, updated_at = now();
  update public.fantasy_entries e set players = p_players, captain = p_captain
    from public.fantasy_rounds r
   where r.id = e.round_id and e.user_id = v_user and r.kind = 'sprint' and r.sport = v_sport and r.status = 'open' and r.locks_at > clock_timestamp();
  if v_sport = 'soccer' then
    update public.fantasy_cup_entries e set players = p_players, captain = p_captain
      from public.fantasy_cups c
     where c.id = e.cup_id and e.user_id = v_user and c.status = 'open' and c.starts_at > clock_timestamp();
  end if;
end;
$$;

drop function if exists public.fantasy_join_sprint();
create or replace function public.fantasy_join_sprint(p_sport text default 'soccer')
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_sport_guard(p_sport);
  v_squad public.fantasy_squads;
  v_round uuid;
  v_at timestamptz;
begin
  if private.fantasy_sport_state(p_sport) = 'off' then raise exception 'arena_paused'; end if;
  perform private.fantasy_advance();
  select * into v_squad from public.fantasy_squads where user_id = v_user and sport = p_sport;
  if v_squad.user_id is null then raise exception 'no_squad'; end if;
  perform pg_advisory_xact_lock(hashtext('fantasy_sprint'));
  select id into v_round from public.fantasy_rounds
   where kind = 'sprint' and sport = p_sport and status = 'open' and locks_at > clock_timestamp() order by locks_at limit 1;
  if v_round is null then
    v_at := private.fantasy_next_sprint_at(p_sport);
    insert into public.fantasy_rounds (sport, kind, number, locks_at, match_seconds)
      values (p_sport, 'sprint', (select count(*) + 1 from public.fantasy_rounds where kind = 'sprint' and sport = p_sport), v_at, 300) returning id into v_round;
    perform private.fantasy_draw_fixtures(v_round);
  end if;
  insert into public.fantasy_entries (round_id, user_id, players, captain) values (v_round, v_user, v_squad.players, v_squad.captain)
  on conflict (round_id, user_id) do nothing;
  return v_round;
end;
$$;

create or replace function public.fantasy_join_cup()
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v_squad public.fantasy_squads;
  v_cup uuid;
begin
  if private.fantasy_paused() then raise exception 'arena_paused'; end if;
  perform private.fantasy_advance();
  select * into v_squad from public.fantasy_squads where user_id = v_user and sport = 'soccer';
  if v_squad.user_id is null then raise exception 'no_squad'; end if;
  perform pg_advisory_xact_lock(hashtext('fantasy_cup'));
  select c.id into v_cup from public.fantasy_cups c join public.fantasy_cup_entries e on e.cup_id = c.id and e.user_id = v_user
   where c.status = 'open' and c.starts_at > clock_timestamp() limit 1;
  if v_cup is not null then return v_cup; end if;
  select c.id into v_cup from public.fantasy_cups c where c.status = 'open' and c.starts_at > clock_timestamp()
     and (select count(*) from public.fantasy_cup_entries e where e.cup_id = c.id) < 8 order by c.starts_at, c.number limit 1;
  if v_cup is null then v_cup := private.fantasy_make_cup(private.fantasy_next_cup_at(), 600, 300); end if;
  insert into public.fantasy_cup_entries (cup_id, user_id, players, captain) values (v_cup, v_user, v_squad.players, v_squad.captain);
  return v_cup;
end;
$$;

drop function if exists public.fantasy_admin_quick_sprint();
create or replace function public.fantasy_admin_quick_sprint(p_sport text default 'soccer')
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare v_round uuid;
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  perform private.fantasy_sport_guard(p_sport);
  if private.fantasy_sport_state(p_sport) = 'off' then raise exception 'arena_paused'; end if;
  perform pg_advisory_xact_lock(hashtext('fantasy_sprint'));
  select id into v_round from public.fantasy_rounds
   where kind = 'sprint' and sport = p_sport and status = 'open' and locks_at between now() and now() + interval '3 minutes' limit 1;
  if v_round is not null then return v_round; end if;
  insert into public.fantasy_rounds (sport, kind, number, locks_at, match_seconds)
    values (p_sport, 'sprint', (select count(*) + 1 from public.fantasy_rounds where kind = 'sprint' and sport = p_sport), now() + interval '2 minutes', 300) returning id into v_round;
  perform private.fantasy_draw_fixtures(v_round);
  perform private.log_admin_action('fantasy_quick_sprint', null, v_round::text, jsonb_build_object('sport', p_sport));
  return v_round;
end;
$$;

create or replace function public.fantasy_round(p_round uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v_pending integer := private.fantasy_advance();
  v public.fantasy_rounds;
  v_minute integer;
begin
  select * into v from public.fantasy_rounds where id = p_round;
  if v.id is null then raise exception 'round_not_found'; end if;
  perform private.fantasy_sport_guard(v.sport);
  v_minute := private.fantasy_minute(v);
  return private.fantasy_round_brief(v, v_user) || jsonb_build_object(
    'needs_engine', v_pending > 0,
    'now', now(),
    'corrections', coalesce((select jsonb_agg(jsonb_build_object('action', c.action, 'event', c.event, 'reason', c.reason, 'at', c.created_at) order by c.created_at desc)
      from public.fantasy_corrections c where c.round_id = v.id), '[]'::jsonb),
    'can_report', private.fantasy_can_report(v, v_user),
    'report', (select jsonb_build_object('message', d.message, 'status', d.status, 'reply', d.reply, 'at', d.created_at)
      from public.fantasy_reports d where d.round_id = v.id and d.user_id = v_user),
    'fixtures', (select jsonb_agg(jsonb_build_object('home', f.home, 'away', f.away,
        'home_score', s.h, 'away_score', s.a, 'events', s.ev) order by f.home)
      from public.fantasy_fixtures f
      left join lateral (
        select coalesce(sum(private.fantasy_worth(e.t)) filter (where (e.c = f.home) <> (e.t = 'own_goal')), 0) h,
               coalesce(sum(private.fantasy_worth(e.t)) filter (where (e.c = f.away) <> (e.t = 'own_goal')), 0) a,
               jsonb_agg(jsonb_build_object('m', e.m, 't', e.t, 'c', e.c, 'p', e.p, 'v', e.v) order by e.n)
                 filter (where e.t not in ('start', 'sixty', 'tackle', 'metres')) ev
          from rows from (jsonb_to_recordset(f.events) as (m integer, t text, c text, p text, v numeric)) with ordinality as e(m, t, c, p, v, n)
         where e.m <= v_minute) s on v_minute is not null and f.events is not null
     where f.round_id = v.id),
    'table', case when v_minute is null then '[]'::jsonb else coalesce((
      with pts as materialized (select * from private.fantasy_points_at(v.id, v_minute)),
      total as (select e.id, e.user_id, e.house, e.players, e.captain,
                       (select coalesce(sum(p.points * case when p.player = e.captain then 2 else 1 end), 0) from pts p where p.player = any (e.players)) points
                  from public.fantasy_entries e where e.round_id = v.id),
      ranked as (select *, rank() over (order by points desc) rank from total)
      select jsonb_agg(jsonb_build_object('rank', rank, 'name', private.fantasy_name(user_id, house), 'house', house, 'me', user_id is not distinct from v_user,
               'players', players, 'captain', captain, 'points', points) order by rank, user_id = v_user desc nulls last, private.fantasy_name(user_id, house))
        from ranked where rank <= 50 or user_id = v_user), '[]'::jsonb) end,
    'player_points', case when v_minute is null then '{}'::jsonb else coalesce((select jsonb_object_agg(player, points) from private.fantasy_points_at(v.id, v_minute)), '{}'::jsonb) end);
end;
$$;

drop function if exists public.fantasy_season_table(integer);
create or replace function public.fantasy_season_table(p_season integer default null, p_sport text default 'soccer')
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_sport_guard(p_sport);
  v_season integer := coalesce(p_season, (select max(season) from public.fantasy_rounds where kind = 'league' and sport = p_sport and status = 'final'),
                               (select max(season) from public.fantasy_rounds where kind = 'league' and sport = p_sport), 1);
begin
  return jsonb_build_object('season', v_season,
    'latest', (select max(season) from public.fantasy_rounds where kind = 'league' and sport = p_sport),
    'played', (select count(*) from public.fantasy_rounds where kind = 'league' and sport = p_sport and season = v_season and status = 'final'),
    'rounds', (select count(*) from public.fantasy_rounds where kind = 'league' and sport = p_sport and season = v_season),
    'table', coalesce((select jsonb_agg(jsonb_build_object('rank', rank, 'name', private.fantasy_name(user_id, null), 'me', user_id = v_user,
        'played', played, 'points', points, 'best', best) order by rank, user_id = v_user desc)
      from (select user_id, count(*) played, sum(points) points, max(points) best, rank() over (order by sum(points) desc) rank
              from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
             where r.kind = 'league' and r.sport = p_sport and r.season = v_season and r.status = 'final' group by user_id) t
     where rank <= 100 or user_id = v_user), '[]'::jsonb));
end;
$$;

create or replace function public.fantasy_my_leagues()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_user uuid := private.fantasy_guard();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'captain', l.owner_id = v_user, 'on', coalesce(f.active, false),
      'members', (select count(*) from public.league_members x where x.league_id = l.id and x.left_at is null),
      'ready', (select count(*) from public.league_members x join public.fantasy_squads s on s.user_id = x.user_id and s.sport = 'soccer'
                 where x.league_id = l.id and x.left_at is null and private.fantasy_can_play(x.user_id)))
      order by coalesce(f.active, false) desc, l.name)
    from public.leagues l join public.league_members m on m.league_id = l.id and m.user_id = v_user and m.left_at is null
    left join public.fantasy_leagues f on f.league_id = l.id
   where l.archived_at is null and l.public_key is null), '[]'::jsonb);
end;
$$;

/** One Mini-League in the Arena: this season's table (3 for a win, 1 for a draw, then points) and the latest matchups. */
create or replace function public.fantasy_league(p_league uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v_pending integer := private.fantasy_advance();
  v_season smallint;
  v_last public.fantasy_rounds;
begin
  if not public.is_league_member(p_league) or not exists (select 1 from public.fantasy_leagues where league_id = p_league and active) then
    raise exception 'league_not_found';
  end if;
  select r.* into v_last from public.fantasy_rounds r join public.fantasy_matchups m on m.round_id = r.id and m.league_id = p_league order by r.locks_at desc limit 1;
  v_season := coalesce(v_last.season, (select max(season) from public.fantasy_rounds where kind = 'league' and sport = 'soccer'));
  return jsonb_build_object('needs_engine', v_pending > 0, 'now', now(), 'season', v_season,
    'name', (select name from public.leagues where id = p_league),
    'captain', (select owner_id = v_user from public.leagues where id = p_league),
    'next_at', (select min(locks_at) from public.fantasy_rounds where kind = 'league' and sport = 'soccer' and status = 'open'),
    'round', case when v_last.id is null then null else jsonb_build_object('id', v_last.id, 'number', v_last.number, 'status', v_last.status, 'minute', private.fantasy_minute(v_last)) end,
    'matchups', coalesce((select jsonb_agg(jsonb_build_object(
        'a', private.fantasy_name(m.a, null), 'b', private.fantasy_name(m.b, null), 'mine', m.a = v_user or coalesce(m.b = v_user, false),
        'a_me', m.a = v_user, 'b_me', coalesce(m.b = v_user, false),
        'a_points', coalesce(m.a_points, (select private.fantasy_five_points(v_last.id, private.fantasy_minute(v_last), e.players, e.captain) from public.fantasy_entries e where e.round_id = v_last.id and e.user_id = m.a)),
        'b_points', coalesce(m.b_points, (select private.fantasy_five_points(v_last.id, private.fantasy_minute(v_last), e.players, e.captain) from public.fantasy_entries e where e.round_id = v_last.id and e.user_id = m.b)))
        order by (m.a = v_user or coalesce(m.b = v_user, false)) desc, m.b is null) from public.fantasy_matchups m where m.league_id = p_league and m.round_id = v_last.id), '[]'::jsonb),
    'table', coalesce((
      with sides as (
        select m.a who, m.a_points mine, m.b_points theirs, m.b is not null met from public.fantasy_matchups m join public.fantasy_rounds r on r.id = m.round_id
         where m.league_id = p_league and r.season = v_season and r.status = 'final'
        union all
        select m.b, m.b_points, m.a_points, true from public.fantasy_matchups m join public.fantasy_rounds r on r.id = m.round_id
         where m.league_id = p_league and r.season = v_season and r.status = 'final' and m.b is not null),
      t as (select who, count(*) filter (where met and mine > theirs) w, count(*) filter (where met and mine = theirs) d,
                   count(*) filter (where met and mine < theirs) l, coalesce(sum(mine), 0) points from sides group by who),
      ranked as (select *, w * 3 + d score, rank() over (order by w * 3 + d desc, points desc) rank from t)
      select jsonb_agg(jsonb_build_object('rank', rank, 'name', private.fantasy_name(who, null), 'me', who = v_user,
               'w', w, 'd', d, 'l', l, 'points', points, 'score', score) order by rank, private.fantasy_name(who, null)) from ranked), '[]'::jsonb));
end;
$$;

create or replace function public.fantasy_my_badges()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_user uuid := private.fantasy_guard();
begin
  return jsonb_build_object(
    'total', (select coalesce(sum(e.points), 0) from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
               where e.user_id = v_user and r.kind = 'league' and r.sport = 'soccer' and r.status = 'final'),
    'earned', coalesce((select jsonb_object_agg(badge, earned_at) from public.fantasy_badges where user_id = v_user), '{}'::jsonb));
end;
$$;

/** Whether the member can open the Arena, whether football is paused, and the sports this member can play now. */
create or replace function public.fantasy_my_access()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with me as (select auth.uid() is not null and private.fantasy_can_play(auth.uid()) and private.mfa_ok() ok)
  select jsonb_build_object('can_play', me.ok, 'paused', private.fantasy_paused(),
    'sports', case when me.ok then (select jsonb_agg(s order by n) from (values (1, 'soccer'), (2, 'rugby'), (3, 'basketball')) x(n, s)
                                     where private.fantasy_can_play_sport(auth.uid(), s)) else '[]'::jsonb end)
    from me;
$$;

/* ---------- Admin ---------- */

/**
 * Turns a sport on, off, or on for admins only. Football is on or off. Matches under way always finish. When a sport starts
 * again, anything that should have kicked off meanwhile gets a new time: daily rounds move on by whole days, sprints and
 * cups kick off ten minutes from now. Opening a sport that only admins have played clears their test rounds, so members
 * start at season 1.
 */
create or replace function public.fantasy_admin_set_sport(p_sport text, p_state text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_was text;
begin
  perform private.fantasy_admin();
  if p_sport is null or p_sport not in ('soccer', 'rugby', 'basketball') or p_state is null
     or p_state not in ('on', 'off', 'admins') or (p_sport = 'soccer' and p_state = 'admins') then
    raise exception 'unknown_sport';
  end if;
  perform pg_advisory_xact_lock(hashtext('fantasy_advance'));
  v_was := private.fantasy_sport_state(p_sport);
  if p_state = v_was then return; end if;
  if p_state = 'off' then
    -- What was due before the pause still kicks off.
    perform private.fantasy_advance();
  elsif p_sport <> 'soccer' and p_state = 'on' and not exists (
          select 1 from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id join public.profiles p on p.id = e.user_id
           where r.sport = p_sport and p.role <> 'admin') then
    delete from public.fantasy_rounds where sport = p_sport;
  elsif v_was = 'off' then
    update public.fantasy_rounds r
       set locks_at = r.locks_at + make_interval(days => d.days)
      from (select ceil(extract(epoch from now() + interval '10 minutes' - min(locks_at)) / 86400)::integer days
              from public.fantasy_rounds where kind = 'league' and sport = p_sport and status = 'open') d
     where r.kind = 'league' and r.sport = p_sport and r.status = 'open' and d.days > 0;
    update public.fantasy_rounds r set locks_at = now() + make_interval(mins => 9 + d.n)
      from (select id, row_number() over (order by locks_at)::integer n from public.fantasy_rounds
             where kind = 'sprint' and sport = p_sport and status = 'open' and locks_at <= now()) d where d.id = r.id;
    if p_sport = 'soccer' then
      update public.fantasy_rounds r
         set locks_at = r.locks_at + (now() + interval '10 minutes' - d.first)
        from (select cup_id, min(locks_at) first from public.fantasy_rounds where kind = 'cup' and status = 'open' group by cup_id) d
       where r.cup_id = d.cup_id and r.status = 'open' and d.first <= now();
      update public.fantasy_cups c set starts_at = r.locks_at
        from public.fantasy_rounds r where r.cup_id = c.id and r.stage = 1 and c.status = 'open';
    end if;
  end if;
  if p_sport = 'soccer' then
    update public.app_settings set value = case when p_state = 'off' then 'true' else 'false' end, updated_at = now(), updated_by = auth.uid()
     where key = 'fantasy_soccer_paused';
    perform private.log_admin_action('fantasy_paused_changed', null, 'soccer', jsonb_build_object('paused', p_state = 'off'));
  else
    update public.app_settings set value = p_state, updated_at = now(), updated_by = auth.uid() where key = 'fantasy_' || p_sport || '_state';
    perform private.log_admin_action('fantasy_sport_changed', null, p_sport, jsonb_build_object('from', v_was, 'to', p_state));
  end if;
end;
$$;

/** Pauses or starts football, for the button in Admin > Fantasy Arena. */
create or replace function public.fantasy_admin_set_paused(p_paused boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_paused is null then return; end if;
  perform public.fantasy_admin_set_sport('soccer', case when p_paused then 'off' else 'on' end);
end;
$$;

create or replace function public.fantasy_admin_overview()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_pending integer;
begin
  perform private.fantasy_admin();
  v_pending := private.fantasy_advance();
  return jsonb_build_object('needs_engine', v_pending > 0, 'paused', private.fantasy_paused(),
    'squads', (select count(*) from public.fantasy_squads),
    'played_7d', (select count(distinct e.user_id) from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id
                   where e.user_id is not null and r.status <> 'open' and r.locks_at > now() - interval '7 days'),
    'next_at', (select min(locks_at) from public.fantasy_rounds where kind = 'league' and sport = 'soccer' and status = 'open'),
    'sports', (select jsonb_agg(jsonb_build_object('sport', s, 'state', private.fantasy_sport_state(s),
          'clubs', (select count(*) from public.fantasy_clubs c where c.sport = s),
          'players', (select count(*) from public.fantasy_players p where p.sport = s and p.active),
          'next_at', (select min(locks_at) from public.fantasy_rounds r where r.kind = 'league' and r.sport = s and r.status = 'open')) order by n)
        from (values (1, 'soccer'), (2, 'rugby'), (3, 'basketball')) x(n, s)),
    'rounds', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'sport', x.sport, 'kind', x.kind, 'season', x.season, 'number', x.number, 'stage', x.stage,
          'status', x.status, 'locks_at', x.locks_at,
          'entries', (select count(*) from public.fantasy_entries e where e.round_id = x.id and e.user_id is not null),
          'corrections', (select count(*) from public.fantasy_corrections c where c.round_id = x.id)) order by x.locks_at desc)
        from (select * from public.fantasy_rounds r
               where r.status <> 'open' or r.locks_at < now() + interval '26 hours' order by r.locks_at desc limit 40) x), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'round_id', d.round_id, 'sport', r.sport, 'kind', r.kind, 'number', r.number,
          'name', p.display_name, 'username', p.username::text, 'message', d.message, 'status', d.status, 'reply', d.reply, 'at', d.created_at)
          order by (d.status = 'open') desc, d.created_at desc)
        from (select * from public.fantasy_reports order by (status = 'open') desc, created_at desc limit 50) d
        join public.fantasy_rounds r on r.id = d.round_id join public.profiles p on p.id = d.user_id), '[]'::jsonb));
end;
$$;

create or replace function public.fantasy_admin_round(p_round uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v public.fantasy_rounds;
begin
  perform private.fantasy_admin();
  select * into v from public.fantasy_rounds where id = p_round;
  if v.id is null then raise exception 'round_not_found'; end if;
  return jsonb_build_object('id', v.id, 'sport', v.sport, 'kind', v.kind, 'number', v.number, 'status', v.status, 'locks_at', v.locks_at,
    'fixtures', (select jsonb_agg(jsonb_build_object('id', f.id, 'home', f.home, 'away', f.away, 'home_score', f.home_score, 'away_score', f.away_score,
        'engine', f.engine, 'seed', f.seed, 'events', coalesce(f.events, '[]'::jsonb),
        'players', (select jsonb_agg(jsonb_build_object('slug', p.slug, 'club', p.club, 'name', p.name, 'position', p.position) order by p.club, p.shirt)
                      from public.fantasy_players p where p.club in (f.home, f.away))) order by f.home) from public.fantasy_fixtures f where f.round_id = v.id),
    'clubs', (select jsonb_object_agg(slug, name) from public.fantasy_clubs where sport = v.sport),
    'corrections', coalesce((select jsonb_agg(jsonb_build_object('fixture_id', c.fixture_id, 'action', c.action, 'event', c.event, 'reason', c.reason, 'at', c.created_at,
        'by', (select display_name from public.profiles where id = c.admin_id)) order by c.created_at desc)
      from public.fantasy_corrections c where c.round_id = v.id), '[]'::jsonb));
end;
$$;

create or replace function public.fantasy_admin_correct(p_fixture uuid, p_action text, p_event jsonb, p_reason text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v public.fantasy_fixtures;
  v_round public.fantasy_rounds;
  v_at integer;
  v_event jsonb;
begin
  perform private.fantasy_admin();
  select * into v from public.fantasy_fixtures where id = p_fixture for update;
  select * into v_round from public.fantasy_rounds where id = v.round_id;
  if v_round.id is null or v_round.status <> 'final' or v.events is null then raise exception 'round_not_final'; end if;
  if v_round.kind = 'cup' then raise exception 'cup_stands'; end if;
  if char_length(trim(coalesce(p_reason, ''))) not between 5 and 200 then raise exception 'reason_length'; end if;
  if p_action = 'removed' then
    select (n - 1)::integer, e into v_at, v_event from jsonb_array_elements(v.events) with ordinality x(e, n) where e = p_event order by n limit 1;
    if v_at is null then raise exception 'event_not_found'; end if;
    v.events := v.events - v_at;
  elsif p_action = 'added' then
    v_event := jsonb_build_object('m', (p_event ->> 'm')::integer, 't', p_event ->> 't', 'c', p_event ->> 'c', 'p', p_event ->> 'p', 'v', (p_event ->> 'v')::numeric);
    if v_event ->> 't' is null
       or not (v_event ->> 't' = any (case v_round.sport
                 when 'rugby' then array['try', 'assist', 'won_back', 'penalty', 'drop_goal', 'conversion', 'tackle', 'metres', 'yellow', 'red']
                 when 'basketball' then array['two', 'three', 'free_throw', 'steal', 'block', 'assist', 'rebound', 'lost']
                 else array['goal', 'assist', 'clean_sheet', 'saves', 'yellow', 'red', 'own_goal'] end))
       or coalesce((v_event ->> 'm')::integer, -1) not between 1 and private.fantasy_length(v_round.sport)
       or coalesce((v_event ->> 'v')::numeric, 99) not between -10 and (case when v_round.sport = 'rugby' then 15 else 10 end)
       or not exists (select 1 from public.fantasy_players where slug = v_event ->> 'p' and club = v_event ->> 'c' and club in (v.home, v.away)) then
      raise exception 'event_invalid';
    end if;
    select jsonb_agg(e order by (e ->> 'm')::integer, n) into v.events
      from jsonb_array_elements(v.events || v_event) with ordinality x(e, n);
  else
    raise exception 'event_invalid';
  end if;
  update public.fantasy_fixtures
     set events = v.events,
         home_score = (select coalesce(sum(private.fantasy_worth(e ->> 't')), 0) from jsonb_array_elements(v.events) e where (e ->> 'c' = v.home) <> (e ->> 't' = 'own_goal')),
         away_score = (select coalesce(sum(private.fantasy_worth(e ->> 't')), 0) from jsonb_array_elements(v.events) e where (e ->> 'c' = v.away) <> (e ->> 't' = 'own_goal'))
   where id = v.id;
  insert into public.fantasy_corrections (round_id, fixture_id, action, event, reason, admin_id)
    values (v_round.id, v.id, p_action, v_event, trim(p_reason), auth.uid());
  perform private.fantasy_score(v_round);
  perform private.fantasy_award(v_round);
  perform private.log_admin_action('fantasy_result_corrected', null, v.id::text, jsonb_build_object('action', p_action, 'event', v_event, 'reason', trim(p_reason)));
end;
$$;

/** The member's own Arena data, added to the account data export. One five per sport. */
create or replace function private.fantasy_export()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('fantasy_arena', jsonb_build_object(
    'early_access_since', (select created_at from public.fantasy_access where user_id = auth.uid()),
    'squads', coalesce((select jsonb_agg(jsonb_build_object('sport', sport, 'players', players, 'captain', captain, 'updated_at', updated_at) order by sport)
      from public.fantasy_squads where user_id = auth.uid()), '[]'::jsonb),
    'rounds', coalesce((select jsonb_agg(jsonb_build_object('sport', r.sport, 'kind', r.kind, 'season', r.season, 'number', r.number, 'kick_off', r.locks_at,
        'players', e.players, 'captain', e.captain, 'points', e.points, 'rank', e.rank) order by r.locks_at)
      from public.fantasy_entries e join public.fantasy_rounds r on r.id = e.round_id where e.user_id = auth.uid()), '[]'::jsonb),
    'cups', coalesce((select jsonb_agg(jsonb_build_object('number', c.number, 'starts_at', c.starts_at, 'players', e.players, 'captain', e.captain) order by c.starts_at)
      from public.fantasy_cup_entries e join public.fantasy_cups c on c.id = e.cup_id where e.user_id = auth.uid()), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(jsonb_build_object('sport', r.sport, 'kind', r.kind, 'number', r.number, 'message', d.message, 'status', d.status, 'reply', d.reply, 'sent_at', d.created_at) order by d.created_at)
      from public.fantasy_reports d join public.fantasy_rounds r on r.id = d.round_id where d.user_id = auth.uid()), '[]'::jsonb),
    'badges', coalesce((select jsonb_agg(jsonb_build_object('badge', badge, 'earned_at', earned_at) order by earned_at) from public.fantasy_badges where user_id = auth.uid()), '[]'::jsonb)));
$$;

/* ---------- Who may call what ---------- */

revoke all on function private.fantasy_length(text), private.fantasy_sport_state(text), private.fantasy_can_play_sport(uuid, text),
  private.fantasy_sport_guard(text), private.fantasy_slot(text, text), private.fantasy_worth(text), private.fantasy_new_season(text),
  private.fantasy_points_at(uuid, integer), private.fantasy_five_points(uuid, integer, text[], text), private.fantasy_next_sprint_at(text)
  from public, anon, authenticated;
revoke all on function public.fantasy_home(text), public.fantasy_market(text), public.fantasy_join_sprint(text), public.fantasy_admin_quick_sprint(text),
  public.fantasy_season_table(integer, text), public.fantasy_admin_set_sport(text, text) from public, anon;
grant execute on function public.fantasy_home(text), public.fantasy_market(text), public.fantasy_join_sprint(text), public.fantasy_admin_quick_sprint(text),
  public.fantasy_season_table(integer, text), public.fantasy_admin_set_sport(text, text) to authenticated;

insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-26-fantasy-arena-sports', now(), '/privacy'),
  ('terms', '2026-12-26-fantasy-arena-sports', now(), '/terms')
on conflict (kind, version) do nothing;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Fantasy Arena: rugby and basketball',
       'Daily rugby round at 18:00 and basketball round at 21:00 beside football, each with six invented clubs, its own five, season table, sprints and match engine. Owner approved the clubs, names and screens on 25 Dec 2026. Both sports ship switched off in Admin > Fantasy Arena: off, admins only, or on. Still to do: 96 portraits, an admin test round per sport, then the owner decides when each sport opens.',
       'feature', 'in_progress', 'high', 80,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + 10
where not exists (select 1 from public.platform_implementation_tasks t where t.title = 'Fantasy Arena: rugby and basketball');
