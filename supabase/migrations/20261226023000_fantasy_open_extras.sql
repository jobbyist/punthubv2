-- The public pages (Fantasy Arena, homepage, roadmap, How it works) show whether Story Mode, Face-Off and rare cards are open to
-- members (owner, 26 Dec 2026: "Open story mode and trading cards same time as Fantasy Arena on Monday", "I want Face Off to
-- go live on Monday as well").
--
-- Reads only. It opens nothing: it repeats the rules the features use themselves, so a page never offers something that
-- would turn a member away. Story Mode also needs a live season with an episode that is out. fantasy_cards_state comes
-- with the cards release; until then cards count as closed.
create or replace function public.fantasy_open_extras()
returns text[] language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(array_agg(x.k order by x.n), '{}')
    from (values
      (1, 'story', private.fantasy_setting('fantasy_story_enabled') and exists (
        select 1 from public.fantasy_story_episodes e join public.fantasy_story_seasons s on s.number = e.season
         where s.status = 'live' and e.status = 'live' and e.version is not null and (e.release_at is null or e.release_at <= now()))),
      (2, 'faceoff', private.fantasy_setting('fantasy_faceoff_enabled')),
      (3, 'cards', exists (select 1 from public.app_settings where key = 'fantasy_cards_state' and value = 'on'))
    ) x(n, k, is_open)
   where private.fantasy_setting('fantasy_arena_open') and x.is_open;
$$;
revoke all on function public.fantasy_open_extras() from public;
grant execute on function public.fantasy_open_extras() to anon, authenticated;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Fantasy Arena: Story Mode, Face-Off and rare cards on the public pages',
       'The Fantasy Arena page has a section each for Story Mode, Face-Off and rare cards. They say Opens Monday 28 December until 12:00 that day, then Open now or Coming soon by the switches in Admin. The homepage, roadmap, How it works, Matchday Hub and Help Centre match.',
       'feature', 'completed', 'high', 100, 1420
 where not exists (select 1 from public.platform_implementation_tasks where title = 'Fantasy Arena: Story Mode, Face-Off and rare cards on the public pages');
