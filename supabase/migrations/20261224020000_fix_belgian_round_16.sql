-- Belgian Pro League, 26 and 27 December 2026. Checked against voetbalprimeur.be, skysports.com and whoscored.com on 24 Dec 2026.
-- 1. The 13:30 (Belgian time) match is Club Brugge v Charleroi, not Cercle Brugge. No member picks; one duel between two AI
--    profiles on goals markets stays on this match.
-- 2. Seven kick-offs were stored one hour early.
-- 3. Standard Liege v Union St.-Gilloise was missing.
do $$
begin
  if exists (select 1 from public.predictions where fixture_id = '53a37801-eda0-417e-8071-b6162cbcaa92')
     or exists (select 1 from public.stacked_picks where fixture_id = '53a37801-eda0-417e-8071-b6162cbcaa92')
     or exists (select 1 from public.league_score_picks where fixture_id = '53a37801-eda0-417e-8071-b6162cbcaa92') then
    raise exception 'fixture has picks: correct it by hand';
  end if;
  update public.fixtures set home = 'Club Brugge', provider_ref = 'belgian-pro:2026:club-brugge:sporting-charleroi',
    kickoff_at = '2026-12-26 12:30:00+00'
   where id = '53a37801-eda0-417e-8071-b6162cbcaa92' and home = 'Cercle Brugge KSV' and status = 'scheduled';
  update public.fixtures f set kickoff_at = v.right_time
  from (values
    ('7b28dbe3-a18e-43f5-ad56-54e982c250b3'::uuid, '2026-12-26 14:00:00+00'::timestamptz, '2026-12-26 15:00:00+00'::timestamptz),
    ('496d6673-4bf2-49fa-b892-64fa3540b3b9', '2026-12-26 16:15:00+00', '2026-12-26 17:15:00+00'),
    ('550063e7-102d-4f03-aee0-57980baf5a6a', '2026-12-26 18:45:00+00', '2026-12-26 19:45:00+00'),
    ('72f82a1f-c05e-4ab3-8869-f0811134fccf', '2026-12-27 14:00:00+00', '2026-12-27 15:00:00+00'),
    ('7064df5e-3a74-4c7f-92d2-21859530876c', '2026-12-27 16:30:00+00', '2026-12-27 17:30:00+00'),
    ('baf348c2-17ca-4f30-9987-e15066306069', '2026-12-27 17:15:00+00', '2026-12-27 18:15:00+00')
  ) v(id, wrong_time, right_time)
  where f.id = v.id and f.kickoff_at = v.wrong_time and f.status = 'scheduled';
  insert into public.fixtures (sport, competition, home, away, kickoff_at, status, provider, provider_ref)
  select 'soccer', 'Belgian Pro League', 'Standard Liege', 'Union St.-Gilloise', '2026-12-26 19:45:00+00', 'scheduled', 'pfie',
         'belgian-pro:2026:standard-liege:union-st-gilloise'
  where not exists (select 1 from public.fixtures where competition = 'Belgian Pro League' and home ilike 'Standard%'
                    and away ilike 'Union%' and kickoff_at between '2026-12-25' and '2026-12-28');
end $$;
