/* Story Mode and Face-Off, ready to open with Fantasy Arena. Nothing here opens either: both keep their own switch.
   1. A Face-Off nobody accepts gives its entry back within the hour after its 24 hours are up. Until now that waited
      until one of the two opened Face-Off again. A match whose time ran out moves on by itself too.
   2. The Terms no longer promise animated scenes in a full episode: episode 1 has voices and a comic, and no animation. */

/** Moves on what ran out of time. While Face-Off is off, only unanswered challenges: nobody can reach a match then, so
    nobody is made to miss a call. */
create or replace function private.faceoff_sweep()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare r record; f public.fantasy_faceoffs; n integer := 0;
begin
  for r in select id, status, challenger from public.fantasy_faceoffs
            where kind = 'friend' and ((status = 'pending' and created_at <= now() - interval '24 hours')
               or (status = 'active' and deadline <= now() and private.fantasy_setting('fantasy_faceoff_enabled')))
            order by created_at limit 500 loop
    f := private.faceoff_advance(r.id);
    if r.status = 'pending' and f.status = 'expired' then
      perform private.faceoff_note(r.challenger, 'Your Face-Off was not accepted', 'Nobody accepted in 24 hours, so your entry is back.', r.id);
    end if;
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function private.faceoff_sweep() from public, anon, authenticated;

do $cron$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('faceoff-sweep', '*/15 * * * *', 'select private.faceoff_sweep()');
  end if;
end $cron$;

insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-28-fantasy-arena-story', now(), '/terms')
on conflict (kind, version) do nothing;
