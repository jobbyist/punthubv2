/*
 * Which Arena sports are open to every member. The public Fantasy Arena page asks, so it only ever names sports a
 * visitor can really play: rugby and basketball appear on it when the owner opens them to members, and leave it when
 * they are switched off or back to admins only. Football is the Arena's first sport and is always listed.
 */
create or replace function public.fantasy_open_sports()
returns text[] language sql stable security definer set search_path = public, pg_temp as $$
  select array_agg(s order by n)
    from (values (1, 'soccer'), (2, 'rugby'), (3, 'basketball')) x(n, s)
   where s = 'soccer' or private.fantasy_sport_state(s) = 'on';
$$;
revoke all on function public.fantasy_open_sports() from public;
grant execute on function public.fantasy_open_sports() to anon, authenticated;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Fantasy Arena: public page for three sports',
       'The Fantasy Arena page shows every sport that is open to members: a panel for each with its daily time, its six clubs, players and how a round works. Rugby and basketball appear by themselves when they open to members. Player portraits in the squad builder show the whole head.',
       'feature', 'in_progress', 'high', 80, 1410
 where not exists (select 1 from public.platform_implementation_tasks where title = 'Fantasy Arena: public page for three sports');
