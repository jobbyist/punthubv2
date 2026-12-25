-- Reported messages: the database records which admin dealt with a report, and when. The browser can no longer say.
create or replace function public.dm_resolve_report(p_report uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'dm_not_allowed'; end if;
  update public.dm_reports set resolved_at = now(), resolved_by = auth.uid()
   where id = p_report and resolved_at is null;
end $$;
revoke all on function public.dm_resolve_report(uuid) from public, anon;
grant execute on function public.dm_resolve_report(uuid) to authenticated;

drop policy if exists dm_reports_admin_update on public.dm_reports;
revoke update on public.dm_reports from authenticated;
revoke update (resolved_at, resolved_by) on public.dm_reports from authenticated;
