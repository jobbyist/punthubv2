-- The pinned guide says Fantasy Arena is open on Monday 28 December 2026 at 12:00, by itself (owner: "YES", 25 Dec 2026).
-- It follows the live switches: nothing changes until the Arena is open to every member, and only the sports open then are
-- named. It looks again every 5 minutes until 18:00, so a late opening or a sport opened later is picked up, then the job
-- removes itself. An edit in place sends no notification.
--
-- Put the "is coming" text back at any time: select private.guide_set_arena('{}');

/** Writes the guide's Arena line for these sports. None: the "is coming" line. Leaves a guide that was reworded by hand alone. */
create or replace function private.guide_set_arena(p_sports text[])
returns boolean language plpgsql set search_path = public, pg_temp as $$
declare
  c_any constant text := E'\\n- \\*\\*Fantasy Arena is (coming|open):\\*\\*[^\\n]*';
  c_new constant text := E'\n- **Odds filled in for you:**';
  c_last constant text := E'(\\n- \\*\\*From January:\\*\\*[^\\n]*)';
  c_picture_coming constant text := '![Still to come on Puntr: the Festive League from 26 December, magazine Vol. 3 on 31 December, and Fantasy Arena](/newsroom/sections/guide-still-to-come.png)';
  c_picture_open constant text := '![Still to come on Puntr: the Festive League from 26 December, magazine Vol. 3 and the last day for the Annual Pass on 31 December, and a monthly voucher giveaway](/newsroom/sections/guide-still-to-come-2.png)';
  v_old text;
  v_body text;
  v_names text[] := array(select n from (values (1, 'soccer', 'football'), (2, 'rugby', 'rugby'), (3, 'basketball', 'basketball')) x(o, s, n)
                           where s = any (p_sports) order by o);
  v_list text;
begin
  select body into v_old from public.newsroom_articles where slug = 'guide-to-puntr' and status = 'PUBLISHED' for update;
  if v_old is null or v_old !~ c_any or position(c_new in v_old) = 0 or v_old !~ c_last then return false; end if;
  v_body := regexp_replace(v_old, c_any, '', 'g');
  if cardinality(v_names) > 0 then
    v_list := case cardinality(v_names) when 1 then v_names[1] when 2 then v_names[1] || ' or ' || v_names[2]
                   else v_names[1] || ', ' || v_names[2] || ' or ' || v_names[3] end;
    v_body := replace(v_body, c_new, E'\n- **Fantasy Arena is open:** build a squad of five invented players in ' || v_list
      || ', pick a captain and climb the table. It''s free to play. [Open Fantasy Arena](/fantasy-arena).' || c_new);
    v_body := replace(v_body, c_picture_coming, c_picture_open);
  else
    v_body := regexp_replace(v_body, c_last, E'\\1\n- **Fantasy Arena is coming:** build a squad of five invented players in football, rugby or basketball, pick a captain and climb the table. Free to play. Ask us to [tell you when it opens](/fantasy-arena).');
    v_body := replace(v_body, c_picture_open, c_picture_coming);
  end if;
  if v_body is distinct from v_old then
    update public.newsroom_articles set body = v_body where slug = 'guide-to-puntr' and status = 'PUBLISHED';
  end if;
  return true;
end;
$$;
revoke all on function private.guide_set_arena(text[]) from public, anon, authenticated;

/** One look by the job. Returns what it did, so cron.job_run_details and a manual run both say something useful. */
create or replace function private.guide_follow_arena(p_now timestamptz default now())
returns text language plpgsql set search_path = public, pg_temp as $$
declare
  v_sports text[] := array(select s from unnest(array['soccer', 'rugby', 'basketball']) s
                            where private.fantasy_setting('fantasy_arena_open') and private.fantasy_sport_state(s) = 'on');
  v_did text := 'waiting';
begin
  if p_now < '2026-12-28 12:00+02' then return 'too early'; end if;
  if p_now < '2026-12-28 18:05+02' and cardinality(v_sports) > 0 then
    v_did := case when private.guide_set_arena(v_sports) then 'open: ' || array_to_string(v_sports, ', ') else 'guide reworded, left alone' end;
  end if;
  if p_now >= '2026-12-28 18:00+02' or (cardinality(v_sports) = 3 and v_did like 'open%') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'guide-arena-opens';
    v_did := v_did || ', job removed';
  end if;
  return v_did;
end;
$$;
revoke all on function private.guide_follow_arena(timestamptz) from public, anon, authenticated;

-- 12:00 to 18:55 South African time on 28 December. The first run at or after 18:00 removes the job.
select cron.schedule('guide-arena-opens', '*/5 10-16 28 12 *', 'select private.guide_follow_arena()');

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Newsroom: the pinned guide says Fantasy Arena is open on 28 December',
       'Scheduled for Monday 28 December 2026 at 12:00. The job guide-arena-opens rewrites one line and one picture in Your guide to Puntr once the Arena is open to every member, names only the sports that are open, looks again every 5 minutes until 18:00, then removes itself. To put the old text back: select private.guide_set_arena(''{}'').',
       'content', 'in_progress', 'medium', 90,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + 10
where not exists (select 1 from public.platform_implementation_tasks t where t.title = 'Newsroom: the pinned guide says Fantasy Arena is open on 28 December');
