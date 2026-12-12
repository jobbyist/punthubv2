-- Phantom fixture clean-up (owner approved 12 Dec 2026, Job 2d). Reversible: rows are copied to
-- public.fixtures_removed_archive first, and only fixtures that are still 'scheduled', have ZERO picks and nothing
-- else referring to them are removed. Each removal is written to admin_audit_log. The hash-chained pick log
-- (predictions, settlement_events) is not touched.
--   * Paris Saint-Germain v Angers SCO, 22 Nov 14:00 UTC: the match played was Paris FC v Angers SCO (stored, finished 4-0).
--   * Ahli Tripoli v AS FAR, 5 Dec 19:00 UTC: duplicate of Al Ahli Tripoli v FAR Rabat (stored, finished) under
--     other spellings; the spellings now match (src/lib/pfie/teams.ts).
-- Duplicates that are both finished, or that have picks, are left alone and listed for the owner.
create table if not exists public.fixtures_removed_archive (
  like public.fixtures,
  archived_at timestamptz not null default now(),
  archive_reason text not null
);
alter table public.fixtures_removed_archive enable row level security;
revoke all on public.fixtures_removed_archive from anon, authenticated;
grant select, insert on public.fixtures_removed_archive to service_role;
drop policy if exists fixtures_removed_archive_admin_read on public.fixtures_removed_archive;
create policy fixtures_removed_archive_admin_read
  on public.fixtures_removed_archive for select to authenticated using (public.is_admin());
grant select on public.fixtures_removed_archive to authenticated;

create temporary table _phantom on commit drop as
select f.*
  from public.fixtures f
 where f.provider = 'pfie'
   and f.status = 'scheduled'
   and f.provider_ref in ('ligue1:2026:paris-saint-germain:angers-sco', 'caf-cc:2026:ahli-tripoli:far')
   and not exists (select 1 from public.predictions x where x.fixture_id = f.id)
   and not exists (select 1 from public.duels x where x.fixture_id = f.id)
   and not exists (select 1 from public.competition_score_ledger x where x.fixture_id = f.id)
   and not exists (select 1 from public.standings_applied x where x.fixture_id = f.id)
   and not exists (select 1 from public.market_odds x where x.fixture_id = f.id)
   and not exists (select 1 from public.bet_slip_legs x where x.fixture_id = f.id)
   and not exists (select 1 from public.ai_duel_challenges x where x.fixture_id = f.id)
   and not exists (select 1 from public.punt_ai_writeups x where x.fixture_id = f.id)
   and not exists (select 1 from public.punt_ai_writeup_unlocks x where x.fixture_id = f.id)
   and not exists (select 1 from public.pfie_result_sla_events x where x.fixture_id = f.id)
   and not exists (select 1 from public.pfie_history_recovery_attempts x where x.fixture_id = f.id);

insert into public.fixtures_removed_archive
select p.*, now(), case
  when p.provider_ref like 'ligue1:%' then 'phantom: the match played was Paris FC v Angers SCO'
  else 'duplicate of Al Ahli Tripoli v FAR Rabat under other spellings' end
  from _phantom p;

insert into public.admin_audit_log (action, detail)
select 'remove:phantom_fixture',
       jsonb_build_object('fixture_id', p.id, 'provider_ref', p.provider_ref, 'match', p.home || ' v ' || p.away,
                          'kickoff_at', p.kickoff_at, 'archived_to', 'fixtures_removed_archive', 'approved_by', 'owner, 12 Dec 2026')
  from _phantom p;

delete from public.fixtures f using _phantom p where f.id = p.id;
