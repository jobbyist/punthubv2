-- Simple score: the "locked after the first match" check now looks at the
-- matches the league counts before AND after the switch. Before this, a
-- Simple score league (say, Betway Premiership only) could switch back to
-- Puntr scoring after a match in another competition had kicked off, and that
-- match's picks would then count retroactively.
create or replace function public.set_league_scoring_mode(p_league uuid, p_mode text, p_competitions text[] default null)
returns leagues
language plpgsql
security definer
set search_path to 'public'
as $function$
declare l leagues; v_comps text[];
begin
  select * into l from leagues where id = p_league and archived_at is null;
  if l.id is null then raise exception 'League not found'; end if;
  if auth.uid() is null or l.owner_id <> auth.uid() or l.public_key is not null then
    raise exception 'Only the captain can change scoring';
  end if;
  if p_mode not in ('markets', 'score') then raise exception 'Unknown scoring mode'; end if;
  if p_mode = 'score' then
    if not public.score_mode_open() then raise exception 'Simple score opens on 8 January 2027'; end if;
    v_comps := private.score_mode_competitions(coalesce(p_competitions, l.competitions));
    if v_comps is null then raise exception 'Choose 1 to 3 competitions'; end if;
  else
    v_comps := case when coalesce(l.origin, 'puntr') = 'puntr' then null else l.competitions end;
  end if;
  if p_mode = l.scoring_mode and v_comps is not distinct from l.competitions then return l; end if;
  if exists (select 1 from fixtures f
              where f.kickoff_at >= l.starts_at and f.kickoff_at <= now()
                and (l.ends_at is null or f.kickoff_at <= l.ends_at)
                and (l.competitions is null or v_comps is null
                     or f.competition = any(l.competitions)
                     or f.competition = any(v_comps))) then
    raise exception 'Scoring is locked after the first match';
  end if;
  update leagues set scoring_mode = p_mode, competitions = v_comps where id = l.id returning * into l;
  return l;
end $function$;

revoke all on function public.set_league_scoring_mode(uuid, text, text[]) from public, anon;
grant execute on function public.set_league_scoring_mode(uuid, text, text[]) to authenticated;
