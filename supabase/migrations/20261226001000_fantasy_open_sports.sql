/*
 * Which Arena sports a new member could play right now. The public Fantasy Arena page shows all three sports, and asks
 * this to know which to offer: a sport counts once the Arena is open to every member and the owner has opened that sport.
 * Football counts while it is paused, because a pause is short.
 */
create or replace function public.fantasy_open_sports()
returns text[] language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(array_agg(s order by n), '{}')
    from (values (1, 'soccer'), (2, 'rugby'), (3, 'basketball')) x(n, s)
   where private.fantasy_setting('fantasy_arena_open') and (s = 'soccer' or private.fantasy_sport_state(s) = 'on');
$$;
revoke all on function public.fantasy_open_sports() from public;
grant execute on function public.fantasy_open_sports() to anon, authenticated;

/*
 * Every rugby and basketball player now has a portrait (public/fantasy/player-<slug>.webp). The new ones are drawn in
 * code; a painted portrait replaces one by saving over its file, with no change here.
 */
update public.fantasy_players set portrait = slug where sport in ('rugby', 'basketball') and portrait is null;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Fantasy Arena: public page for three sports',
       'The Fantasy Arena page shows football, rugby and basketball: a panel for each with its daily time, its six clubs, players and how a round works. A sport that is not open to members yet says when it opens. All 108 rugby and basketball players have a portrait, and player tiles show the whole head.',
       'feature', 'completed', 'high', 100, 1410
 where not exists (select 1 from public.platform_implementation_tasks where title = 'Fantasy Arena: public page for three sports');
