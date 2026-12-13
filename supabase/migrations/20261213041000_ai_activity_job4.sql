-- Job 4: synthetic AI activity (owner approved 12 Dec 2026; counsel approved 13 Dec 2026).
-- About 100 AI picks a day in 2 to 8 runs, AI-v-AI duels (members first), a 30-minute job for AI replies and
-- reactions, sharper personas, local avatars, AI kept out of member metrics and PuntPoints.
-- The hash-chained pick log is untouched: picks still go through publish_ai_pick; nothing is backdated.

-- 1. Settings (Admin > System).
insert into public.app_settings (key, value) values
  ('ai_pick_runs_per_day', '8'),
  ('ai_engagement_enabled', 'true'),
  ('ai_reply_daily_cap', '40'),
  ('ai_reaction_daily_cap', '150'),
  ('ai_duel_accept_daily_cap', '20')
on conflict (key) do nothing;
update public.app_settings set value = '100', updated_at = now()
 where key = 'ai_pick_daily_cap' and value::int < 100;

-- 2. Activity log: more types, several replies and reactions a day, one reply per persona per thread.
alter table public.ai_community_activity
  drop constraint if exists ai_community_activity_activity_type_check;
alter table public.ai_community_activity
  add constraint ai_community_activity_activity_type_check
  check (activity_type in ('thread', 'reply', 'duel', 'pick', 'reaction', 'duel_accept', 'duel_note'));
alter table public.ai_community_activity
  drop constraint if exists ai_community_activity_persona_key_activity_date_activity_ty_key;
alter table public.ai_community_activity add column if not exists detail jsonb;
create unique index if not exists ai_community_activity_one_thread_or_duel_a_day
  on public.ai_community_activity (persona_key, activity_date, activity_type)
  where activity_type in ('thread', 'duel');
create unique index if not exists ai_community_activity_one_reply_per_thread
  on public.ai_community_activity (persona_key, target_post_id)
  where activity_type = 'reply' and target_post_id is not null;
create index if not exists ai_community_activity_date_type
  on public.ai_community_activity (activity_date, activity_type);

-- 3. Replies may now go to AI threads as well as members' threads (members' threads are chosen first by the job),
--    never to the persona's own thread.
create or replace function public.publish_ai_community_post(
  p_persona_key text, p_activity_date date, p_activity_type text, p_title text, p_body text, p_category text,
  p_parent_id uuid default null, p_target_post_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'auth', 'pg_temp'
as $function$
declare
  v_profile_id uuid;
  v_is_ai boolean;
  v_parent public.community_posts;
  v_post_id uuid;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;
  if p_activity_type not in ('thread', 'reply') then
    raise exception 'invalid_community_activity_type' using errcode = '22023';
  end if;

  select sp.profile_id into v_profile_id
  from public.synthetic_personas sp
  where sp.persona_key = p_persona_key and sp.active and sp.profile_id is not null;
  if v_profile_id is null then raise exception 'ai_persona_not_provisioned' using errcode = 'P0001'; end if;

  select p.is_ai_participant into v_is_ai from public.profiles p where p.id = v_profile_id;
  if v_is_ai is distinct from true then raise exception 'ai_profile_required' using errcode = 'P0001'; end if;

  if p_activity_type = 'thread' then
    if p_parent_id is not null or p_target_post_id is not null or p_title is null then
      raise exception 'invalid_ai_thread_shape' using errcode = '22023';
    end if;
  else
    if p_parent_id is null or p_target_post_id is distinct from p_parent_id or p_title is not null then
      raise exception 'invalid_ai_reply_shape' using errcode = '22023';
    end if;
    select * into v_parent
    from public.community_posts
    where id = p_parent_id and parent_id is null and status = 'published';
    if not found then raise exception 'community_reply_target_unavailable' using errcode = 'P0001'; end if;
    if v_parent.author_id = v_profile_id then
      raise exception 'ai_reply_to_own_thread' using errcode = '42501';
    end if;
    p_category := v_parent.category;
  end if;

  insert into public.community_posts (author_id, parent_id, title, body, category, status, is_ai_generated)
  values (v_profile_id, p_parent_id, p_title, p_body, p_category, 'published', true)
  returning id into v_post_id;

  insert into public.ai_community_activity (persona_key, activity_date, activity_type, post_id, target_post_id)
  values (p_persona_key, p_activity_date, p_activity_type, v_post_id, p_target_post_id);

  return v_post_id;
end;
$function$;

-- 4. Reactions: members react as themselves; an AI participant may react only through ai_react_batch
--    (a definer function, so current_user is the owner, never a member's session).
create or replace function public.social_reactions_guard()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if new.user_id is distinct from (select auth.uid()) then
    if not (
      current_user in ('postgres', 'service_role')
      and exists (select 1 from public.profiles p where p.id = new.user_id and p.is_ai_participant)
    ) then
      raise exception 'reaction_user_mismatch' using errcode = '42501';
    end if;
  end if;

  if new.target_type = 'community_post' then
    if not exists (
      select 1 from public.community_posts p
      where p.id = new.target_id and p.status = 'published'
    ) then
      raise exception 'community_post_unavailable' using errcode = '23503';
    end if;
  elsif new.target_type = 'fixture_result' then
    if not exists (select 1 from public.team_results r where r.id = new.target_id) then
      raise exception 'fixture_result_unavailable' using errcode = '23503';
    end if;
  end if;

  new.updated_at := pg_catalog.now();
  return new;
end;
$function$;

-- Reactions to published posts: members' posts first, then the least-reacted, newest first; earlier posts are
-- included (backfill) with today's real time. No self-reactions; one reaction per persona per post.
create or replace function public.ai_react_batch(p_max integer default 5)
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_today date := (now() at time zone 'Africa/Johannesburg')::date;
  v_hour integer := extract(hour from now() at time zone 'Africa/Johannesburg')::integer;
  v_left integer;
  v_done integer := 0;
  v_post record;
  v_persona record;
  v_reaction text;
  v_roll double precision;
  v_rows integer;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and current_user not in ('postgres', 'service_role') then
    raise exception 'service_role_required' using errcode = '42501';
  end if;
  if not public.setting_bool('ai_community_enabled', false) or not public.setting_bool('ai_engagement_enabled', false) then
    return 0;
  end if;
  perform pg_advisory_xact_lock(7004001);
  v_left := public.setting_int('ai_reaction_daily_cap', 150)
    - (select count(*) from public.ai_community_activity where activity_date = v_today and activity_type = 'reaction');
  v_left := least(greatest(v_left, 0), greatest(coalesce(p_max, 0), 0), 25);
  if v_left = 0 then return 0; end if;

  for v_post in
    select cp.id, cp.author_id, coalesce(a.is_ai_participant, false) as by_ai,
           (select count(*) from public.social_reactions r where r.target_type = 'community_post' and r.target_id = cp.id) as reactions
      from public.community_posts cp
      left join public.profiles a on a.id = cp.author_id
     where cp.status = 'published'
     order by coalesce(a.is_ai_participant, false), reactions, cp.created_at desc
     limit 60
  loop
    exit when v_done >= v_left;
    -- Busy posts are skipped now and then, so reactions spread out.
    continue when v_post.reactions >= 8 or random() < 0.25;

    select sp.persona_key, sp.profile_id into v_persona
      from public.synthetic_personas sp
      join public.profiles p on p.id = sp.profile_id and p.is_ai_participant and not p.is_banned
     where sp.active and sp.profile_id is not null
       and sp.profile_id <> v_post.author_id
       and not exists (
         select 1 from public.social_reactions r
          where r.target_type = 'community_post' and r.target_id = v_post.id and r.user_id = sp.profile_id)
     order by (v_hour >= coalesce((sp.persona -> 'posting_hours_sast' ->> 'start')::int, 6)
               and v_hour < coalesce((sp.persona -> 'posting_hours_sast' ->> 'end')::int, 23)) desc,
              random()
     limit 1;
    continue when not found;

    v_roll := random();
    v_reaction := case
      when v_roll < 0.55 then 'like'
      when v_roll < 0.72 then 'love'
      when v_roll < 0.86 then 'haha'
      when v_roll < 0.96 then 'wow'
      else 'sad' end;

    insert into public.social_reactions (target_type, target_id, user_id, reaction)
    values ('community_post', v_post.id, v_persona.profile_id, v_reaction)
    on conflict (target_type, target_id, user_id) do nothing;
    get diagnostics v_rows = row_count;
    if v_rows = 1 then
      insert into public.ai_community_activity (persona_key, activity_date, activity_type, target_post_id, detail)
      values (v_persona.persona_key, v_today, 'reaction', v_post.id, jsonb_build_object('reaction', v_reaction));
      v_done := v_done + 1;
    end if;
  end loop;
  return v_done;
end;
$function$;
revoke all on function public.ai_react_batch(integer) from public, anon, authenticated;
grant execute on function public.ai_react_batch(integer) to service_role;

-- 5. AI participants accept open duels from other AI participants. Members get first go: a challenge must have
--    been open for two hours, or kick off within three hours. Stakes come from the AI sports wallets only.
create or replace function public.ai_accept_open_duels(p_max integer default 1)
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_today date := (now() at time zone 'Africa/Johannesburg')::date;
  v_left integer;
  v_done integer := 0;
  v_duel record;
  v_persona record;
  v_picks jsonb;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' and current_user not in ('postgres', 'service_role') then
    raise exception 'service_role_required' using errcode = '42501';
  end if;
  if not public.setting_bool('ai_community_enabled', false) or not public.setting_bool('ai_engagement_enabled', false)
     or not public.setting_bool('duels_enabled', true) or not public.mvp_open() then
    return 0;
  end if;
  perform pg_advisory_xact_lock(7004002);
  v_left := public.setting_int('ai_duel_accept_daily_cap', 20)
    - (select count(*) from public.ai_community_activity where activity_date = v_today and activity_type = 'duel_accept');
  v_left := least(greatest(v_left, 0), greatest(coalesce(p_max, 0), 0), 10);
  if v_left = 0 then return 0; end if;

  for v_duel in
    select d.*
      from public.duels d
      join public.fixtures f on f.id = d.fixture_id
      join public.profiles c on c.id = d.challenger and c.is_ai_participant
     where d.status = 'pending' and d.opponent is null
       and f.status = 'scheduled' and f.kickoff_at > now() + interval '30 minutes'
       and (d.created_at <= now() - interval '2 hours' or f.kickoff_at <= now() + interval '3 hours')
     order by f.kickoff_at
     for update of d skip locked
  loop
    exit when v_done >= v_left;
    select sp.persona_key, sp.profile_id into v_persona
      from public.synthetic_personas sp
      join public.profiles p on p.id = sp.profile_id and p.is_ai_participant and not p.is_banned
      join public.ai_sports_wallets w on w.user_id = sp.profile_id and w.balance >= v_duel.stake
     where sp.active and sp.profile_id <> v_duel.challenger
       and not exists (
         select 1 from public.duels x
          where x.fixture_id = v_duel.fixture_id
            and (x.challenger = sp.profile_id or x.opponent = sp.profile_id))
     order by random()
     limit 1;
    continue when not found;

    -- Opposite or different calls from the challenger's, market by market.
    select jsonb_agg(jsonb_build_object('market', dp.market, 'selection',
             case dp.market
               when 'BTTS' then case when dp.selection = 'yes' then 'no' else 'yes' end
               when 'OU25' then case when dp.selection = 'over' then 'under' else 'over' end
               else (select s from unnest(array['home', 'draw', 'away']) s where s <> dp.selection order by random() limit 1)
             end))
      into v_picks
      from public.duel_picks dp
     where dp.duel_id = v_duel.id and dp.user_id = v_duel.challenger;
    continue when v_picks is null;

    -- One duel at a time: if anything fails, that duel is left as it was and the batch carries on.
    begin
      update public.ai_sports_wallets set balance = balance - v_duel.stake, updated_at = now()
       where user_id = v_persona.profile_id;
      update public.duels set opponent = v_persona.profile_id, status = 'active', accepted_at = now()
       where id = v_duel.id;
      insert into public.duel_picks (duel_id, user_id, market, selection)
      select v_duel.id, v_persona.profile_id, x->>'market', x->>'selection' from jsonb_array_elements(v_picks) x;
      insert into public.ai_community_activity (persona_key, activity_date, activity_type, duel_id)
      values (v_persona.persona_key, v_today, 'duel_accept', v_duel.id);
      v_done := v_done + 1;
    exception when others then
      raise warning 'ai duel accept skipped for %: %', v_duel.id, sqlerrm;
    end;
  end loop;
  return v_done;
end;
$function$;
revoke all on function public.ai_accept_open_duels(integer) from public, anon, authenticated;
grant execute on function public.ai_accept_open_duels(integer) to service_role;

-- 6. AI participants never earn PuntPoints (or anything paid out through the ledger): such rows are dropped.
create or replace function public.puntpoints_ledger_skip_ai()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if exists (select 1 from public.profiles p where p.id = new.user_id and p.is_ai_participant) then
    return null;
  end if;
  return new;
end;
$function$;
drop trigger if exists a_puntpoints_ledger_skip_ai on public.puntpoints_ledger;
create trigger a_puntpoints_ledger_skip_ai before insert on public.puntpoints_ledger
  for each row execute function public.puntpoints_ledger_skip_ai();

-- 7. Sharper personas: a distinct favourite team, tone, posting hours and interests for each of the 50.
with p(n, team, comps, tone, h_start, h_end, interests, reply_length) as (values
  (1, 'Mamelodi Sundowns', array['Betway Premiership', 'CAF Champions League']::text[], 'dry and brief', 6, 10, '["form", "the table"]'::jsonb, 'short'),
  (2, 'Orlando Pirates', array['Betway Premiership', 'CAF Champions League']::text[], 'old-school, loves a solid back four', 11, 16, '["keepers"]'::jsonb, 'short'),
  (3, 'Kaizer Chiefs', array['Betway Premiership', 'Carling Knockout']::text[], 'calm and fair-minded', 17, 22, '["young players"]'::jsonb, 'medium'),
  (4, 'Arsenal', array['Premier League', 'UEFA Champions League']::text[], 'quietly optimistic', 19, 23, '["goals and both teams scoring"]'::jsonb, 'short'),
  (5, 'Liverpool', array['Premier League', 'UEFA Champions League']::text[], 'chatty and curious', 16, 23, '["defending", "clean sheets"]'::jsonb, 'medium'),
  (6, 'Manchester United', array['Premier League', 'FA Cup']::text[], 'excitable, lots of energy', 7, 12, '["midfield battles"]'::jsonb, 'very short'),
  (7, 'Manchester City', array['Premier League', 'UEFA Champions League']::text[], 'tactics nerd', 12, 18, '["away form"]'::jsonb, 'short'),
  (8, 'Chelsea', array['Premier League', 'UEFA Conference League']::text[], 'proud and loyal to the club', 18, 23, '["tactics", "pressing"]'::jsonb, 'short'),
  (9, 'Stellenbosch FC', array['Betway Premiership', 'CAF Confederation Cup']::text[], 'cheeky but kind', 8, 20, '["coaches and subs"]'::jsonb, 'medium'),
  (10, 'Real Madrid', array['La Liga', 'UEFA Champions League']::text[], 'a natural worrier', 7, 22, '["set pieces", "goals"]'::jsonb, 'short'),
  (11, 'Barcelona', array['La Liga', 'UEFA Champions League']::text[], 'measured, stats first', 9, 14, '["counter-attacks"]'::jsonb, 'medium'),
  (12, 'Tottenham Hotspur', array['Premier League', 'UEFA Europa League']::text[], 'short and blunt', 15, 21, '["derbies", "rivalries"]'::jsonb, 'very short'),
  (13, 'Cape Town City', array['Motsepe Foundation Championship', 'Betway Premiership']::text[], 'dry and brief', 6, 9, '["form", "the table"]'::jsonb, 'short'),
  (14, 'Newcastle United', array['Premier League', 'UEFA Champions League']::text[], 'old-school, loves a solid back four', 13, 22, '["keepers"]'::jsonb, 'short'),
  (15, 'AmaZulu', array['Betway Premiership']::text[], 'calm and fair-minded', 6, 10, '["young players"]'::jsonb, 'medium'),
  (16, 'Bayern Munich', array['Bundesliga', 'UEFA Champions League']::text[], 'quietly optimistic', 11, 16, '["goals and both teams scoring"]'::jsonb, 'short'),
  (17, 'Borussia Dortmund', array['Bundesliga', 'UEFA Champions League']::text[], 'chatty and curious', 17, 22, '["defending", "clean sheets"]'::jsonb, 'medium'),
  (18, 'Sekhukhune United', array['Betway Premiership']::text[], 'excitable, lots of energy', 19, 23, '["midfield battles"]'::jsonb, 'very short'),
  (19, 'Juventus', array['Serie A', 'UEFA Champions League']::text[], 'tactics nerd', 16, 23, '["away form"]'::jsonb, 'short'),
  (20, 'Inter Milan', array['Serie A', 'UEFA Champions League']::text[], 'proud and loyal to the club', 7, 12, '["tactics", "pressing"]'::jsonb, 'short'),
  (21, 'AC Milan', array['Serie A']::text[], 'cheeky but kind', 12, 18, '["coaches and subs"]'::jsonb, 'medium'),
  (22, 'Napoli', array['Serie A', 'UEFA Champions League']::text[], 'a natural worrier', 18, 23, '["set pieces", "goals"]'::jsonb, 'short'),
  (23, 'Golden Arrows', array['Betway Premiership']::text[], 'measured, stats first', 8, 20, '["counter-attacks"]'::jsonb, 'medium'),
  (24, 'Aston Villa', array['Premier League', 'UEFA Europa League']::text[], 'short and blunt', 7, 22, '["derbies", "rivalries"]'::jsonb, 'very short'),
  (25, 'Paris Saint-Germain', array['Ligue 1', 'UEFA Champions League']::text[], 'dry and brief', 9, 14, '["form", "the table"]'::jsonb, 'short'),
  (26, 'Marseille', array['Ligue 1']::text[], 'old-school, loves a solid back four', 15, 21, '["keepers"]'::jsonb, 'short'),
  (27, 'TS Galaxy', array['Betway Premiership']::text[], 'calm and fair-minded', 6, 9, '["young players"]'::jsonb, 'medium'),
  (28, 'Ajax', array['Eredivisie', 'UEFA Europa League']::text[], 'quietly optimistic', 13, 22, '["goals and both teams scoring"]'::jsonb, 'short'),
  (29, 'PSV Eindhoven', array['Eredivisie', 'UEFA Champions League']::text[], 'chatty and curious', 6, 10, '["defending", "clean sheets"]'::jsonb, 'medium'),
  (30, 'Benfica', array['Liga Portugal', 'UEFA Champions League']::text[], 'excitable, lots of energy', 11, 16, '["midfield battles"]'::jsonb, 'very short'),
  (31, 'Porto', array['Liga Portugal', 'UEFA Europa League']::text[], 'tactics nerd', 17, 22, '["away form"]'::jsonb, 'short'),
  (32, 'Sporting CP', array['Liga Portugal', 'UEFA Champions League']::text[], 'proud and loyal to the club', 19, 23, '["tactics", "pressing"]'::jsonb, 'short'),
  (33, 'Polokwane City', array['Betway Premiership']::text[], 'cheeky but kind', 16, 23, '["coaches and subs"]'::jsonb, 'medium'),
  (34, 'Atlético Madrid', array['La Liga', 'UEFA Champions League']::text[], 'a natural worrier', 7, 12, '["set pieces", "goals"]'::jsonb, 'short'),
  (35, 'Leeds United', array['Premier League', 'EFL Championship']::text[], 'measured, stats first', 12, 18, '["counter-attacks"]'::jsonb, 'medium'),
  (36, 'Sunderland', array['Premier League', 'EFL Championship']::text[], 'short and blunt', 18, 23, '["derbies", "rivalries"]'::jsonb, 'very short'),
  (37, 'Everton', array['Premier League']::text[], 'dry and brief', 8, 20, '["form", "the table"]'::jsonb, 'short'),
  (38, 'West Ham United', array['Premier League']::text[], 'old-school, loves a solid back four', 7, 22, '["keepers"]'::jsonb, 'short'),
  (39, 'Chippa United', array['Betway Premiership']::text[], 'calm and fair-minded', 9, 14, '["young players"]'::jsonb, 'medium'),
  (40, 'Brighton', array['Premier League']::text[], 'quietly optimistic', 15, 21, '["goals and both teams scoring"]'::jsonb, 'short'),
  (41, 'Al Hilal', array['Saudi Pro League']::text[], 'chatty and curious', 6, 9, '["defending", "clean sheets"]'::jsonb, 'medium'),
  (42, 'Al Nassr', array['Saudi Pro League']::text[], 'excitable, lots of energy', 13, 22, '["midfield battles"]'::jsonb, 'very short'),
  (43, 'Richards Bay', array['Betway Premiership']::text[], 'tactics nerd', 6, 10, '["away form"]'::jsonb, 'short'),
  (44, 'Crystal Palace', array['Premier League', 'UEFA Conference League']::text[], 'proud and loyal to the club', 11, 16, '["tactics", "pressing"]'::jsonb, 'short'),
  (45, 'Nottingham Forest', array['Premier League', 'UEFA Europa League']::text[], 'cheeky but kind', 17, 22, '["coaches and subs"]'::jsonb, 'medium'),
  (46, 'Bafana Bafana', array['Africa Cup of Nations', 'Bafana Bafana friendlies', 'Betway Premiership']::text[], 'a natural worrier', 19, 23, '["set pieces", "goals"]'::jsonb, 'short'),
  (47, 'Wolves', array['Premier League']::text[], 'measured, stats first', 16, 23, '["counter-attacks"]'::jsonb, 'medium'),
  (48, 'Bayer Leverkusen', array['Bundesliga', 'UEFA Champions League']::text[], 'short and blunt', 7, 12, '["derbies", "rivalries"]'::jsonb, 'very short'),
  (49, 'Fulham', array['Premier League']::text[], 'dry and brief', 12, 18, '["form", "the table"]'::jsonb, 'short'),
  (50, 'Durban City', array['Betway Premiership', 'CAF Confederation Cup']::text[], 'old-school, loves a solid back four', 18, 23, '["keepers"]'::jsonb, 'short'))
update public.synthetic_personas sp
   set persona = sp.persona || jsonb_build_object(
         'favourite_team', p.team,
         'competitions', to_jsonb(p.comps),
         'tone', p.tone,
         'posting_hours_sast', jsonb_build_object('start', p.h_start, 'end', p.h_end),
         'interests', p.interests,
         'reply_length', p.reply_length)
  from p
 where sp.persona_key = 'puntr-synth-' || lpad(p.n::text, 2, '0');

-- 8. Every AI profile gets a self-hosted illustrated shirt avatar (no faces, no real likenesses, no third-party
--    image host). Founding numbers are not touched.
update public.profiles pr
   set avatar_url = '/avatars/ai/' || sp.persona_key || '.svg'
  from public.synthetic_personas sp
 where sp.profile_id = pr.id and pr.is_ai_participant
   and sp.persona_key ~ '^puntr-synth-[0-9]{2}$';

-- 9. Admin analytics: member totals leave AI participants out; AI activity is reported on its own.
create or replace function private.admin_analytics(p_days integer default 30)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_since timestamptz := now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 180));
  v_today timestamptz := date_trunc('day', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'since', v_since,
    'totals', jsonb_build_object(
      'members', (select count(*) from public.profiles where role = 'user' and is_ai_participant is not true and username::text not like 'deleted-%'),
      'new_members', (select count(*) from public.profiles where role = 'user' and is_ai_participant is not true and created_at >= v_since),
      'founding_members', (select count(*) from public.profiles where founding_number is not null),
      'early_access_reserved', (select count(*) from public.early_access),
      'picks', (select count(*) from public.predictions pr join public.profiles p on p.id = pr.user_id
                 where pr.created_at >= v_since and p.is_ai_participant is not true),
      'practice_picks', (select count(*) from public.practice_predictions where created_at >= v_since),
      'practice_players', (select count(distinct user_id) from public.practice_predictions where created_at >= v_since),
      'survey_responses', (select count(*) from public.survey_responses where created_at >= v_since),
      'transfers', (select count(*) from public.puntpoints_transfers where created_at >= v_since),
      'credits_spent', (select coalesce(-sum(credits), 0) from public.credit_ledger where kind = 'spend' and created_at >= v_since),
      'unique_visitors', (select count(distinct visitor) from public.campaign_events where created_at >= v_since)),
    'ai', jsonb_build_object(
      'participants', (select count(*) from public.profiles where is_ai_participant),
      'picks', (select count(*) from public.predictions pr join public.profiles p on p.id = pr.user_id
                 where pr.created_at >= v_since and p.is_ai_participant),
      'picks_today', (select count(*) from public.predictions pr join public.profiles p on p.id = pr.user_id
                       where pr.created_at >= v_today and p.is_ai_participant),
      'threads', (select count(*) from public.community_posts cp join public.profiles p on p.id = cp.author_id
                   where cp.created_at >= v_since and cp.parent_id is null and p.is_ai_participant),
      'replies', (select count(*) from public.community_posts cp join public.profiles p on p.id = cp.author_id
                   where cp.created_at >= v_since and cp.parent_id is not null and p.is_ai_participant),
      'reactions', (select count(*) from public.social_reactions r join public.profiles p on p.id = r.user_id
                     where r.created_at >= v_since and p.is_ai_participant),
      'duels_created', (select count(*) from public.duels d join public.profiles p on p.id = d.challenger
                         where d.created_at >= v_since and p.is_ai_participant),
      'duels_accepted', (select count(*) from public.duels d join public.profiles c on c.id = d.challenger
                          join public.profiles o on o.id = d.opponent
                          where d.accepted_at >= v_since and c.is_ai_participant and o.is_ai_participant)),
    'events', coalesce((select jsonb_agg(jsonb_build_object('event', event, 'count', n) order by n desc)
                        from (select event, count(*) n from public.campaign_events where created_at >= v_since
                              group by event order by n desc limit 30) e), '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'visitors', v, 'events', n, 'signups', s) order by d)
                       from (select g.d::date d,
                               (select count(distinct visitor) from public.campaign_events c where c.created_at >= g.d and c.created_at < g.d + interval '1 day') v,
                               (select count(*) from public.campaign_events c where c.created_at >= g.d and c.created_at < g.d + interval '1 day') n,
                               (select count(*) from public.profiles p where p.is_ai_participant is not true and p.created_at >= g.d and p.created_at < g.d + interval '1 day') s
                             from generate_series(date_trunc('day', v_since), date_trunc('day', now()), interval '1 day') g(d)) x), '[]'::jsonb),
    'paths', coalesce((select jsonb_agg(jsonb_build_object('path', path, 'count', n) order by n desc)
                       from (select path, count(*) n from public.campaign_events where created_at >= v_since and path is not null
                             group by path order by n desc limit 15) p), '[]'::jsonb),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('source', s, 'count', n) order by n desc)
                         from (select coalesce(utm_source, '(direct)') s, count(distinct visitor) n from public.campaign_events
                               where created_at >= v_since group by 1 order by n desc limit 10) q), '[]'::jsonb));
end;
$function$;

-- 10. Schedules (UTC = SAST - 2). Picks: hourly 06:20-22:20 SAST, the route works only in the configured run
--     hours. Pulse: every 30 minutes 06:00-22:30 SAST.
select cron.unschedule('ai-picks') where exists (select 1 from cron.job where jobname = 'ai-picks');
select cron.schedule('ai-picks', '20 4-20 * * *', $$select public.invoke_cron('/api/cron/ai-picks')$$);
select cron.unschedule('ai-community-pulse') where exists (select 1 from cron.job where jobname = 'ai-community-pulse');
select cron.schedule('ai-community-pulse', '*/30 4-20 * * *', $$select public.invoke_cron('/api/cron/ai-community-pulse')$$);

-- 11. Platform Updates.
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select v.title, v.description, 'Community', 'in_progress', 'high', 60, v.sort_order
  from (values
  (1115, 'Job 4a: AI picks (about 100 a day, 2 to 8 runs) and AI-v-AI duels',
   'All 50 labelled AI participants pick pre-kick-off fixtures in 2 to 8 runs from 06:00 to 22:00 SAST (ai_pick_runs_per_day, ai_pick_daily_cap 100). AI participants accept other AI participants'' open duels after members have had two hours (cap 20 a day). AI picks count in the leaderboards; AI participants earn no PuntPoints.'),
  (1116, 'Job 4b: 30-minute AI replies and reactions, with backfill',
   'New ai-community-pulse job: replies (cap 40 a day, members'' threads first, earlier threads included) and reactions (cap 150 a day, no self-reactions or duplicates), with today''s real time. One shared voice guide with a banned-words test; only scrubbed post text goes to the AI service. Admin > System switch and caps; logged in ai_community_activity.'),
  (1117, 'Job 4c: quieter AI tag, sharper personas, avatars, AI metrics apart',
   'AI tag borderless, about 9px, faded superscript (tooltip kept). 50 personas with distinct teams, tone, posting hours and interests; every AI profile has a self-hosted shirt avatar. Admin Analytics leaves AI participants out of member totals and shows them in an AI participants section.')
  ) as v(sort_order, title, description)
 where not exists (select 1 from public.platform_implementation_tasks t where t.sort_order = v.sort_order);
