-- Community split counts members and Puntr's AI tipsters (owner, 24 Dec 2026). AI tipsters now share Match result picks
-- out like the researched chances, so a pick on the less likely outcome is allowed for that market. Nothing else in the
-- function changed. New project rules from the same message.
create or replace function public.publish_ai_pick(p_persona_key text, p_fixture_id uuid, p_market text, p_selection text, p_probability numeric)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $function$
declare
  v_uid uuid;
  v_fix public.fixtures;
  v_board record;
  v_odds numeric(6, 2);
  v_created timestamptz;
  v_prev text;
  v_hash text;
  v_id uuid;
  v_day timestamptz := date_trunc('day', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
begin
  if not public.setting_bool('ai_picks_enabled', false) then return null; end if;
  select sp.profile_id into v_uid from public.synthetic_personas sp
    join public.profiles p on p.id = sp.profile_id and p.is_ai_participant and not p.is_banned
   where sp.persona_key = p_persona_key and sp.active;
  if v_uid is null then raise exception 'ai_persona_not_provisioned'; end if;
  select * into v_fix from public.fixtures where id = p_fixture_id;
  if not found or v_fix.sport <> 'soccer' or v_fix.status <> 'scheduled' or v_fix.kickoff_at <= now() + interval '1 hour' then
    return null;
  end if;
  if not ((p_market = '1X2' and p_selection in ('home', 'draw', 'away'))
       or (p_market = 'OU25' and p_selection in ('over', 'under'))
       or (p_market = 'BTTS' and p_selection in ('yes', 'no'))) or p_probability is null
     or p_probability not between (case when p_market = '1X2' then 0.05 else 0.55 end) and 0.9 then
    raise exception 'invalid_pick';
  end if;
  select * into v_board from private.fixture_board(p_fixture_id);
  v_odds := (v_board.prices ->> (p_market || ':' || p_selection))::numeric;
  if v_odds is null then return null; end if;

  perform pg_advisory_xact_lock(7001002);
  if exists (select 1 from public.predictions where user_id = v_uid and fixture_id = p_fixture_id) then return null; end if;
  if (select count(*) from public.predictions pr join public.profiles p on p.id = pr.user_id
       where p.is_ai_participant and pr.created_at >= v_day) >= public.setting_int('ai_pick_daily_cap', 12) then
    return null;
  end if;
  select hash into v_prev from public.predictions order by seq desc limit 1;
  v_prev := coalesce(v_prev, repeat('0', 64));
  v_created := clock_timestamp();
  v_hash := encode(sha256(convert_to(v_prev || v_uid::text || p_fixture_id::text || p_market || p_selection || ''
    || v_odds::text || to_char(v_created at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 'UTF8')), 'hex');
  insert into public.predictions (user_id, fixture_id, market, selection, line, odds, confidence, reasoning, created_at, prev_hash, hash, reference_odds, odds_source)
  values (v_uid, p_fixture_id, p_market, p_selection, null, v_odds, least(5, greatest(1, round(p_probability * 5)))::smallint,
          'AI pick at Puntr''s odds for this match.', v_created, v_prev, v_hash, v_odds,
          case when p_market = any (v_board.covers) then 'market' else 'puntr' end)
  returning id into v_id;
  insert into public.chain_heads (day, last_prediction_id, hash, pick_count)
  values ((v_created at time zone 'Africa/Johannesburg')::date, v_id, v_hash, 1)
  on conflict (day) do update set last_prediction_id = excluded.last_prediction_id, hash = excluded.hash,
    pick_count = public.chain_heads.pick_count + 1;
  return v_id;
end;
$function$;

insert into public.project_rules (title, body, category, severity, source, decided_on, sort_order)
select * from (values
  ('Every AI feature pays for itself', 'Any feature that uses paid AI or data, or changes what Puntr Pro includes, goes through the platform economics first: its real cost at a weak rand, its price in credits, and what it takes from the Pro allowance. Limits are enforced on the server from one shared allowance, never a separate cap per feature. When a member reaches the limit, offer Pay-As-You-Go credits in the same place, with the price shown and no pressure.', 'process', 'guardrail', 'owner', date '2026-12-24', 505),
  ('Show designs before building', 'Show the owner the relevant designs and wait for approval before implementing them.', 'process', 'guardrail', 'owner', date '2026-12-24', 506),
  ('PUNT AI feature guide with every version', 'A versioned PDF guide covers PUNT AI and all its features. Every PUNT AI release updates it in the same release, with a new version number and a list of what changed, and files it in Admin > Internal documents. Earlier versions are kept. It is never committed to the public repository.', 'release', 'guardrail', 'owner', date '2026-12-24', 411),
  ('The community split counts members and AI tipsters', 'The community split on every match counts picks from members and from Puntr''s AI tipsters, and always shows how many came from each. AI picks stay off member leaderboards.', 'social', 'guardrail', 'owner', date '2026-12-24', 601)
) v(title, body, category, severity, source, decided_on, sort_order)
where not exists (select 1 from public.project_rules r where r.title = v.title);

insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-24-community-split', now(), '/terms')
on conflict (kind, version) do nothing;
