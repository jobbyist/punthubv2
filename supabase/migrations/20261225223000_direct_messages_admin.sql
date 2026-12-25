-- Admin > Messages (owner request, 25 Dec 2026): the reports queue, pauses and the platform switch for direct messages.
-- Admins see reported messages only. No function here returns any other message, and every action is in the admin log.

-- 1. A report outlives either account: the evidence stays, the link to the person goes.
alter table public.dm_reports alter column reporter_id drop not null;
alter table public.dm_reports alter column reported_id drop not null;
alter table public.dm_reports drop constraint if exists dm_reports_reporter_id_fkey;
alter table public.dm_reports drop constraint if exists dm_reports_reported_id_fkey;
alter table public.dm_reports add constraint dm_reports_reporter_id_fkey
  foreign key (reporter_id) references public.profiles (id) on delete set null;
alter table public.dm_reports add constraint dm_reports_reported_id_fkey
  foreign key (reported_id) references public.profiles (id) on delete set null;
alter table public.dm_reports add column if not exists outcome text
  check (outcome is null or outcome in ('no_action', 'paused'));

-- 2. Closing a report goes through admin_dm_resolve (section 5), so it is always logged. The direct update went in
--    20261225190000_dm_resolve_report.sql.

-- 3. Pause or lift one member's messages. Days 0 lifts it. The member is told in the bell, without who reported.
create or replace function private.dm_apply_pause(p_user uuid, p_days integer)
returns timestamptz language plpgsql security definer set search_path = public, pg_temp as $$
declare v_until timestamptz := case when p_days > 0 then now() + make_interval(days => p_days) end;
begin
  insert into public.dm_settings (user_id, paused_until) values (p_user, v_until)
  on conflict (user_id) do update set paused_until = excluded.paused_until;
  insert into public.notifications (title, message, category, target_url, recipient_id, audience, visibility)
  values (
    case when p_days > 0 then 'Your messages are paused' else 'Your messages are back on' end,
    case when p_days > 0 then 'We looked at a report and paused your messages until '
                || to_char(v_until at time zone 'Africa/Johannesburg', 'FMDD Mon YYYY')
                || '. The rest of Puntr works as usual. Contact support if you think this is wrong.'
         else 'You can send and receive messages again.' end,
    'Messages', case when p_days > 0 then '/support' else '/messages' end, p_user, 'all', 'members');
  return v_until;
end $$;
revoke all on function private.dm_apply_pause(uuid, integer) from public, anon, authenticated;

create or replace function public.admin_dm_set_pause(p_user uuid, p_days integer)
returns timestamptz language plpgsql security definer set search_path = public, pg_temp as $$
declare v_until timestamptz;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_days is null or p_days not in (0, 7, 30, 90) then raise exception 'invalid_days'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'not_found'; end if;
  v_until := private.dm_apply_pause(p_user, p_days);
  perform private.log_admin_action(case when p_days > 0 then 'dm_pause' else 'dm_pause_lifted' end,
    p_user, null, jsonb_build_object('days', p_days));
  return v_until;
end $$;

-- 4. The queue. Other reports about the same member show whether this is a pattern.
create or replace function public.admin_dm_reports(p_open boolean default true)
returns table (id uuid, reason text, note text, snapshot text, created_at timestamptz, resolved_at timestamptz,
               outcome text, resolved_by_username text, reported_id uuid, reported_username text, reporter_username text,
               reported_paused_until timestamptz, reporters_30d integer)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select r.id, r.reason, r.note, r.snapshot, r.created_at, r.resolved_at, r.outcome, a.username::text,
           r.reported_id, d.username::text, p.username::text,
           case when s.paused_until > now() then s.paused_until end,
           (select count(distinct x.reporter_id)::integer from public.dm_reports x
             where x.reported_id = r.reported_id and x.created_at > now() - interval '30 days')
      from public.dm_reports r
      left join public.profiles d on d.id = r.reported_id
      left join public.profiles p on p.id = r.reporter_id
      left join public.profiles a on a.id = r.resolved_by
      left join public.dm_settings s on s.user_id = r.reported_id
     where (r.resolved_at is null) = coalesce(p_open, true)
     order by case when r.resolved_at is null then r.created_at end asc, r.resolved_at desc
     limit 100;
end $$;

-- 5. Close a report: no action, or pause the member for 7, 30 or 90 days.
create or replace function public.admin_dm_resolve(p_report uuid, p_days integer default 0)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare r public.dm_reports;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_days is null or p_days not in (0, 7, 30, 90) then raise exception 'invalid_days'; end if;
  select * into r from public.dm_reports where id = p_report and resolved_at is null for update;
  if r.id is null then raise exception 'not_found'; end if;
  if p_days > 0 and r.reported_id is not null then perform private.dm_apply_pause(r.reported_id, p_days); end if;
  update public.dm_reports
     set resolved_at = now(), resolved_by = auth.uid(), outcome = case when p_days > 0 then 'paused' else 'no_action' end
   where id = p_report;
  perform private.log_admin_action('dm_report_closed', r.reported_id, p_report::text,
    jsonb_build_object('reason', r.reason, 'days', p_days));
end $$;

-- The first release's button, for an admin page still open when this is released: same rules, same log.
create or replace function public.dm_resolve_report(p_report uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  select public.admin_dm_resolve(p_report, 0);
$$;
revoke all on function public.dm_resolve_report(uuid) from public, anon;
grant execute on function public.dm_resolve_report(uuid) to authenticated;

-- 6. Counts only: how much Messages is used, never what is said. Plus who is paused now.
create or replace function public.admin_dm_overview()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'enabled', public.setting_bool('dm_enabled', false),
    'open_reports', (select count(*) from public.dm_reports where resolved_at is null),
    'opted_in', (select count(*) from public.dm_settings where allow_league or allow_pro_tipster),
    'active_chats_7d', (select count(distinct thread_id) from public.dm_messages where created_at > now() - interval '7 days'),
    'messages_7d', (select count(*) from public.dm_messages where created_at > now() - interval '7 days'),
    'paused', coalesce((select jsonb_agg(jsonb_build_object('user_id', p.id, 'username', p.username, 'until', s.paused_until)
                                         order by s.paused_until)
                          from public.dm_settings s join public.profiles p on p.id = s.user_id
                         where s.paused_until > now()), '[]'::jsonb));
end $$;

-- 7. The platform switch.
create or replace function public.admin_dm_set_enabled(p_on boolean)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.app_settings (key, value) values ('dm_enabled', case when p_on then 'true' else 'false' end)
  on conflict (key) do update set value = excluded.value;
  perform private.log_admin_action('dm_enabled', null, 'dm_enabled', jsonb_build_object('on', coalesce(p_on, false)));
  return coalesce(p_on, false);
end $$;

revoke all on function public.admin_dm_set_pause(uuid, integer), public.admin_dm_reports(boolean),
  public.admin_dm_resolve(uuid, integer), public.admin_dm_overview(), public.admin_dm_set_enabled(boolean) from public, anon;
grant execute on function public.admin_dm_set_pause(uuid, integer), public.admin_dm_reports(boolean),
  public.admin_dm_resolve(uuid, integer), public.admin_dm_overview(), public.admin_dm_set_enabled(boolean) to authenticated;

-- 8. A new report rings the bell for every admin, so nothing waits unseen. No message text in it.
create or replace function private.dm_report_alert()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.notifications (title, message, category, target_url, recipient_id, audience, visibility)
  select 'A message was reported', 'Open Admin, then Messages, to review it.', 'Messages', '/admin?tab=messages', p.id, 'all', 'members'
    from public.profiles p where p.role = 'admin' and not p.is_banned;
  return new;
end $$;
drop trigger if exists dm_report_alert on public.dm_reports;
create trigger dm_report_alert after insert on public.dm_reports
  for each row execute function private.dm_report_alert();
