-- Owner request (15 Dec 2026): mobile dock tab renamed "Matchday Hub" -> "Matchday", Live Scores added to the Matchday
-- flyout, and Mini-Leagues gets its own icon (it shared the Users icon with Brand ambassadors). Navigation only: no data,
-- legal or consent changes.
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, completed_at)
select 'Navigation: Matchday tab, Live Scores link, Mini-Leagues icon',
       'Mobile dock tab label is now "Matchday" (the hub keeps its "Matchday Hub" name everywhere else). Live Scores added to the Matchday flyout (and its path lights the tab). Mini-Leagues uses the Medal icon in the header, mobile menu, dock flyout and sidebar, so it no longer matches Brand ambassadors. en-ZA and af copy added.',
       'Platform', 'completed', 'medium', 100, now()
where not exists (
  select 1 from public.platform_implementation_tasks where title = 'Navigation: Matchday tab, Live Scores link, Mini-Leagues icon'
);
