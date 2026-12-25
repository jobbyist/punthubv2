/* Two fixes to Face-Off before it opens. It stays switched off.
   1. Missing two calls in a row ends a match, as the Terms say. Until now two missed calls anywhere in a match ended it.
   2. A member's download of their own data now lists their Face-Off entries, free and paid. */

create or replace function private.faceoff_advance(p_id uuid)
returns public.fantasy_faceoffs language plpgsql security definer set search_path = public, pg_temp as $$
declare
  f public.fantasy_faceoffs; s text; v_a text; v_d text; v_out text; v_step interval; v_next timestamptz; v_att text;
begin
  select * into f from public.fantasy_faceoffs where id = p_id for update;
  if f.status = 'pending' and f.created_at + interval '24 hours' <= now() then
    perform private.faceoff_close(p_id, 'expired', 'Face-Off not accepted in 24 hours');
    select * into f from public.fantasy_faceoffs where id = p_id;
    return f;
  end if;
  v_step := case f.speed when 'live' then interval '30 seconds' else interval '24 hours' end;

  while f.status = 'active' loop
    if (select count(*) from public.fantasy_faceoff_calls where faceoff_id = p_id and moment = f.moment) < 2 then
      exit when f.deadline is null or f.deadline > now();
      if f.moment = 1 and not exists (select 1 from public.fantasy_faceoff_calls where faceoff_id = p_id) then
        -- Nobody made a call: the match never started.
        perform private.faceoff_close(p_id, 'cancelled', 'Face-Off never started');
        exit;
      end if;
      foreach s in array array['challenger', 'opponent'] loop
        if exists (select 1 from public.fantasy_faceoff_calls where faceoff_id = p_id and moment = f.moment and side = s) then
          if s = 'challenger' then f.challenger_missed := 0; else f.opponent_missed := 0; end if;
        elsif s = 'challenger' then f.challenger_missed := f.challenger_missed + 1;
        else f.opponent_missed := f.opponent_missed + 1;
        end if;
      end loop;
      update public.fantasy_faceoffs set challenger_missed = f.challenger_missed, opponent_missed = f.opponent_missed where id = p_id;
      -- One missed call is a warning and the game calls for them. A second one in a row ends the match.
      if f.challenger_missed >= 2 or f.opponent_missed >= 2 then
        perform private.faceoff_finish(f, case when f.challenger_missed >= 2 and f.opponent_missed >= 2 then 'draw'
          when f.challenger_missed >= 2 then 'opponent' else 'challenger' end, true);
        exit;
      end if;
      insert into public.fantasy_faceoff_calls (faceoff_id, moment, side, call, auto)
      select p_id, f.moment, x, private.faceoff_random_call(f.moment, x), true from unnest(array['challenger', 'opponent']) x
      on conflict do nothing;
      v_next := f.deadline + v_step;
    else
      -- Both made their call, so an earlier missed call no longer counts.
      update public.fantasy_faceoffs set challenger_missed = 0, opponent_missed = 0
       where id = p_id and (challenger_missed > 0 or opponent_missed > 0);
      v_next := now() + v_step;
    end if;

    v_att := case when private.faceoff_attacks(f.moment, 'challenger') then 'challenger' else 'opponent' end;
    select max(call) filter (where side = v_att), max(call) filter (where side <> v_att) into v_a, v_d
      from public.fantasy_faceoff_calls where faceoff_id = p_id and moment = f.moment;
    v_out := private.faceoff_outcome(v_a, v_d);
    update public.fantasy_faceoffs set
      challenger_goals = challenger_goals + (v_out = 'goal' and v_att = 'challenger')::integer,
      opponent_goals = opponent_goals + (v_out = 'goal' and v_att = 'opponent')::integer,
      challenger_halves = challenger_halves + (v_out = 'half' and v_att = 'challenger')::integer,
      opponent_halves = opponent_halves + (v_out = 'half' and v_att = 'opponent')::integer,
      moment = moment + 1, deadline = case when kind = 'practice' then null else v_next end
     where id = p_id returning * into f;
    if f.moment > 6 then
      -- Goals first, then half chances. Level on both is a draw.
      perform private.faceoff_finish(f, case
        when (f.challenger_goals, f.challenger_halves) > (f.opponent_goals, f.opponent_halves) then 'challenger'
        when (f.challenger_goals, f.challenger_halves) < (f.opponent_goals, f.opponent_halves) then 'opponent' else 'draw' end, false);
    end if;
    select * into f from public.fantasy_faceoffs where id = p_id;
  end loop;
  select * into f from public.fantasy_faceoffs where id = p_id;
  return f;
end;
$$;
revoke all on function private.faceoff_advance(uuid) from public, anon, authenticated;

create or replace function private.arena_pilot_export()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('fantasy_arena_story', jsonb_build_object(
      'episodes_played', coalesce((select jsonb_agg(jsonb_build_object('season', e.season, 'episode', e.number, 'version', r.mode, 'status', r.status,
          'choices', r.choices, 'score', r.result, 'started_at', r.started_at, 'finished_at', r.finished_at) order by r.started_at)
        from public.fantasy_story_runs r join public.fantasy_story_episodes e on e.id = r.episode_id where r.user_id = auth.uid()), '[]'::jsonb),
      'saved', coalesce((select jsonb_agg(jsonb_build_object('season', season, 'facts', facts, 'trust', trust)) from public.fantasy_story_saves where user_id = auth.uid()), '[]'::jsonb),
      'unlocked', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'key', key, 'points', points, 'at', created_at) order by created_at) from public.fantasy_story_unlocks where user_id = auth.uid()), '[]'::jsonb),
      'player_stats', coalesce((select jsonb_agg(jsonb_build_object('player', player, 'stat', stat, 'steps', steps)) from public.fantasy_story_stats where user_id = auth.uid()), '[]'::jsonb)),
    'fantasy_arena_face_off', jsonb_build_object(
      'challenges_off', (select challenges_off from public.fantasy_faceoff_settings where user_id = auth.uid()),
      'entries', coalesce((select jsonb_agg(jsonb_build_object('at', created_at, 'free', free, 'credits', credits, 'returned_at', returned_at) order by created_at)
        from public.fantasy_faceoff_entries where user_id = auth.uid()), '[]'::jsonb),
      'matches', coalesce((select jsonb_agg(jsonb_build_object('kind', f.kind, 'speed', f.speed, 'status', f.status, 'created_at', f.created_at, 'finished_at', f.finished_at,
          'my_goals', case when f.challenger = auth.uid() then f.challenger_goals else f.opponent_goals end,
          'their_goals', case when f.challenger = auth.uid() then f.opponent_goals else f.challenger_goals end,
          'my_calls', (select jsonb_agg(c.call order by c.moment) from public.fantasy_faceoff_calls c where c.faceoff_id = f.id and c.side = case when f.challenger = auth.uid() then 'challenger' else 'opponent' end),
          'my_lines', (select jsonb_agg(l.line order by l.id) from public.fantasy_faceoff_lines l where l.faceoff_id = f.id and l.user_id = auth.uid())) order by f.created_at)
        from public.fantasy_faceoffs f where auth.uid() in (f.challenger, f.opponent)), '[]'::jsonb)));
$$;
revoke all on function private.arena_pilot_export() from public, anon;
grant execute on function private.arena_pilot_export() to authenticated;
