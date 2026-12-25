-- Fantasy Arena 3.0 — versioned league rules and roster presets.
-- Scoring remains provisional until the sport's licensed event feed and scoring model are verified.

create table if not exists public.fantasy_league_rules (
  league_id uuid primary key references public.leagues(id) on delete cascade,
  draft_id uuid not null references public.fantasy_drafts(id) on delete cascade,
  sport text not null check (sport in ('soccer', 'rugby', 'basketball')),
  rules_version text not null,
  rules jsonb not null,
  locked_at timestamptz,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.fantasy_league_rules enable row level security;
drop policy if exists fantasy_league_rules_member_read on public.fantasy_league_rules;
create policy fantasy_league_rules_member_read on public.fantasy_league_rules
  for select to authenticated using (public.is_league_member(league_id));
revoke all on public.fantasy_league_rules from anon, authenticated;
grant select on public.fantasy_league_rules to authenticated;

create or replace function public.get_fantasy_league_rules(p_league uuid)
returns jsonb
language plpgsql volatile security definer set search_path = public as $func$
declare
  v_league public.leagues;
  v_rules public.fantasy_league_rules;
begin
  if auth.uid() is null or not public.is_league_member(p_league) then
    raise exception 'Join this Mini-League to view its rules';
  end if;
  select * into v_league from public.leagues where id = p_league;
  select * into v_rules from public.fantasy_league_rules where league_id = p_league;
  return jsonb_build_object(
    'rules', case when v_rules.league_id is null then 'null'::jsonb else to_jsonb(v_rules) end,
    'locked', coalesce(v_rules.locked_at is not null, false) or v_league.starts_at <= now(),
    'can_edit', v_league.owner_id = auth.uid() and v_league.starts_at > now()
  );
end;
$func$;

create or replace function public.save_fantasy_league_rules(p_league uuid, p_sport text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_profile public.profiles;
  v_league public.leagues;
  v_draft public.fantasy_drafts;
  v_rules jsonb;
  v_version text;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into v_profile from public.profiles where id = auth.uid();
  if v_profile.id is null or not coalesce(v_profile.is_18_attested, false) then
    raise exception 'Confirm you are 18+ first';
  end if;
  if coalesce(v_profile.is_ai_participant, false) then raise exception 'AI profiles cannot configure rules'; end if;
  if coalesce(v_profile.responsible_play_locked, false) then raise exception 'Your account is on a break'; end if;

  select * into v_league from public.leagues
   where id = p_league and owner_id = auth.uid() and archived_at is null;
  if v_league.id is null then raise exception 'Only the Mini-League captain can configure rules'; end if;
  if v_league.starts_at <= now() then raise exception 'League rules are frozen once the season starts'; end if;

  select * into v_draft from public.fantasy_drafts where league_id = p_league and status = 'setup';
  if v_draft.id is null then raise exception 'Complete draft setup before configuring rules'; end if;
  if p_sport is distinct from v_draft.sport then raise exception 'Rules sport must match the draft sport'; end if;
  if exists (select 1 from public.fantasy_league_rules where league_id = p_league and locked_at is not null) then
    raise exception 'League rules are locked';
  end if;

  if p_sport = 'soccer' then
    v_version := 'soccer-2026.1';
    v_rules := jsonb_build_object(
      'roster_size', 15, 'starters', 11, 'bench', 4, 'max_per_club', 3,
      'captain_multiplier', 2, 'vice_captain', true,
      'free_transfers_per_gameweek', 1, 'transfer_bank_limit', 2,
      'scoring_status', 'provider_pending'
    );
  elsif p_sport = 'rugby' then
    v_version := 'rugby-2026.1';
    v_rules := jsonb_build_object(
      'roster_size', 23, 'starters', 15, 'bench', 8,
      'scoring_status', 'provider_pending', 'positions_status', 'provider_pending'
    );
  elsif p_sport = 'basketball' then
    v_version := 'basketball-2026.1';
    v_rules := jsonb_build_object(
      'roster_size', 13, 'active', 10, 'bench', 3,
      'positions', jsonb_build_array('PG','SG','G','SF','PF','F','C','C','UTIL','UTIL'),
      'scoring_status', 'provider_pending'
    );
  else
    raise exception 'Choose a supported sport';
  end if;

  insert into public.fantasy_league_rules
    (league_id, draft_id, sport, rules_version, rules, locked_at, created_by, updated_at)
  values
    (p_league, v_draft.id, p_sport, v_version, v_rules, null, auth.uid(), now())
  on conflict (league_id) do update set
    draft_id = excluded.draft_id,
    sport = excluded.sport,
    rules_version = excluded.rules_version,
    rules = excluded.rules,
    updated_at = now();
  return jsonb_build_object('version', v_version, 'rules', v_rules, 'locked', false);
end;
$$;

revoke all on function public.get_fantasy_league_rules(uuid) from public, anon;
revoke all on function public.save_fantasy_league_rules(uuid, text) from public, anon;
grant execute on function public.get_fantasy_league_rules(uuid) to authenticated;
grant execute on function public.save_fantasy_league_rules(uuid, text) to authenticated;

comment on table public.fantasy_league_rules is
  'Versioned Fantasy Arena roster and league-rule presets. Scoring stays provider-pending until licensed data and sport-specific scoring are verified.';
