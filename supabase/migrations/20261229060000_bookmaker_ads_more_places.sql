-- Bookmaker ads in more places (owner, 26 Dec 2026). Screens only: this records the work in Admin > Platform Updates.
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Bookmaker ads: more places, and a new pop-up',
       'One labelled ad between matches on the Matchday Hub, Fixtures, Live scores and Results, on the homepage and in the side column, and the Bookmakers part on match pages. Partners take equal turns. The new spots and every full-screen ad need wording the bookmaker approved in Admin > Affiliates. 1xBet is not in the new spots for now. Not for Pro members, and none in Fantasy Arena.',
       'feature', 'in_progress', 'high', 80,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + 10
where not exists (
  select 1 from public.platform_implementation_tasks t where t.title = 'Bookmaker ads: more places, and a new pop-up'
);
