-- Fantasy Arena: nobody slips in after kick-off. now() is the time a request began, so one that waited its turn just
-- before kick-off could still join a sprint or a cup, or change a five, a moment late. These read the clock after the wait.

create or replace function public.fantasy_join_sprint()
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v_squad public.fantasy_squads;
  v_round uuid;
  v_at timestamptz;
begin
  perform private.fantasy_advance();
  select * into v_squad from public.fantasy_squads where user_id = v_user;
  if v_squad.user_id is null then raise exception 'no_squad'; end if;
  perform pg_advisory_xact_lock(hashtext('fantasy_sprint'));
  select id into v_round from public.fantasy_rounds where kind = 'sprint' and status = 'open' and locks_at > clock_timestamp() order by locks_at limit 1;
  if v_round is null then
    v_at := private.fantasy_next_sprint_at();
    insert into public.fantasy_rounds (kind, number, locks_at, match_seconds)
      values ('sprint', (select count(*) + 1 from public.fantasy_rounds where kind = 'sprint'), v_at, 300) returning id into v_round;
    perform private.fantasy_draw_fixtures(v_round);
  end if;
  insert into public.fantasy_entries (round_id, user_id, players, captain) values (v_round, v_user, v_squad.players, v_squad.captain)
  on conflict (round_id, user_id) do nothing;
  return v_round;
end;
$$;

create or replace function public.fantasy_join_cup()
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := private.fantasy_guard();
  v_squad public.fantasy_squads;
  v_cup uuid;
begin
  perform private.fantasy_advance();
  select * into v_squad from public.fantasy_squads where user_id = v_user;
  if v_squad.user_id is null then raise exception 'no_squad'; end if;
  perform pg_advisory_xact_lock(hashtext('fantasy_cup'));
  select c.id into v_cup from public.fantasy_cups c join public.fantasy_cup_entries e on e.cup_id = c.id and e.user_id = v_user
   where c.status = 'open' and c.starts_at > clock_timestamp() limit 1;
  if v_cup is not null then return v_cup; end if;
  select c.id into v_cup from public.fantasy_cups c where c.status = 'open' and c.starts_at > clock_timestamp()
     and (select count(*) from public.fantasy_cup_entries e where e.cup_id = c.id) < 8 order by c.starts_at, c.number limit 1;
  if v_cup is null then v_cup := private.fantasy_make_cup(private.fantasy_next_cup_at(), 600, 300); end if;
  insert into public.fantasy_cup_entries (cup_id, user_id, players, captain) values (v_cup, v_user, v_squad.players, v_squad.captain);
  return v_cup;
end;
$$;

create or replace function public.fantasy_save_squad(p_players text[], p_captain text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid := private.fantasy_guard();
begin
  -- Rounds that are due lock with the old five before the new one is saved.
  perform private.fantasy_advance();
  perform private.fantasy_check_squad(p_players, p_captain);
  insert into public.fantasy_squads (user_id, players, captain) values (v_user, p_players, p_captain)
  on conflict (user_id) do update set players = excluded.players, captain = excluded.captain, updated_at = now();
  update public.fantasy_entries e set players = p_players, captain = p_captain
    from public.fantasy_rounds r
   where r.id = e.round_id and e.user_id = v_user and r.kind = 'sprint' and r.status = 'open' and r.locks_at > clock_timestamp();
  update public.fantasy_cup_entries e set players = p_players, captain = p_captain
    from public.fantasy_cups c
   where c.id = e.cup_id and e.user_id = v_user and c.status = 'open' and c.starts_at > clock_timestamp();
end;
$$;

