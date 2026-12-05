-- A finished fixture's stored score can be corrected but never blanked (5 December 2026).
create or replace function public.fixtures_keep_final_score()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if old.status = 'finished' and new.status = 'finished' then
    new.home_score := coalesce(new.home_score, old.home_score);
    new.away_score := coalesce(new.away_score, old.away_score);
  end if;
  return new;
end;
$$;
revoke all on function public.fixtures_keep_final_score() from public, anon, authenticated;

drop trigger if exists fixtures_keep_final_score on public.fixtures;
create trigger fixtures_keep_final_score
  before update on public.fixtures
  for each row execute function public.fixtures_keep_final_score();

-- Restore the score PFIE verified and graded on 4 December 22:46 UTC (cafonline.com, 365scores.com and others).
update public.fixtures set home_score = 0, away_score = 1
where provider_ref = 'caf-cc:2026:durban-city:azam' and status = 'finished' and home_score is null;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'PFIE: protect final scores and widen result sources',
  'A later run could blank a finished score; results runs could be filled entirely by an official page that had not posted the score. Built; awaiting owner merge.',
  'PFIE / PUNT AI', 'in_progress', 'high', 70, 1000
where not exists (select 1 from public.platform_implementation_tasks where sort_order = 1000);
