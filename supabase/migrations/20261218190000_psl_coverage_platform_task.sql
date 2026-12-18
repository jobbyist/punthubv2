-- Job 7 (18 Dec 2026): PSL coverage enhancement. Records the work in Admin > Platform Updates.
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order, completed_at)
select
  'PSL coverage: PSL-first slate, indexable fixture pages, derby and big-club flags',
  'Strategy report sections 2.3, 3, 4.3 and 5.3. PSL (Betway Premiership) fixtures are pinned first within each day on Fixtures and the Matchday Hub. /match/:id is now a public, indexable page for signed-out visitors (title, meta, SportsEvent structured data, community Match result percentages once 5 human picks exist, 18+ and RgNotice); members still get the full match room. PSL slate fixtures (3 days back, 3 weeks ahead) are in the sitemap. Soweto derby, big-club (Chiefs, Pirates, Sundowns), Derby Week (6 to 13 Mar 2027) and PSL finale (22 May 2027) flags show on fixture rows and match pages. en-ZA and af copy added. No email, pop-up or Newsroom article sent. Open: league IDs are set in the environment, live-score and settlement stay as shipped; derby fixtures appear only once the provider lists them.',
  'Growth', 'completed', 'high', 100, 1170, now()
where not exists (
  select 1 from public.platform_implementation_tasks
  where title = 'PSL coverage: PSL-first slate, indexable fixture pages, derby and big-club flags'
);
