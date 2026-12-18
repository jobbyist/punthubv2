-- Admin > Release control: feature-switch audit log (Stage 2 remainder, Job 4, 18 Dec 2026).
-- Who changed which switch and when. Trigger-based, append-only, admin read-only.
-- Stores the switch name and the fields that changed (old and new). No member data.

create table if not exists public.switch_audit_log (
  id bigint generated always as identity primary key,
  changed_at timestamptz not null default now(),
  actor_id uuid references public.profiles (id) on delete set null,
  source_table text not null,
  switch_key text not null,
  operation text not null check (operation in ('INSERT','UPDATE','DELETE')),
  changes jsonb not null default '{}'::jsonb
);
create index if not exists switch_audit_log_changed_idx on public.switch_audit_log (changed_at desc);
create index if not exists switch_audit_log_actor_idx on public.switch_audit_log (actor_id);

alter table public.switch_audit_log enable row level security;
drop policy if exists switch_audit_log_admin_read on public.switch_audit_log;
create policy switch_audit_log_admin_read on public.switch_audit_log
  for select to authenticated using (public.is_admin());

-- Append-only: nobody writes except the trigger (security definer) and the service role.
revoke all on public.switch_audit_log from public, anon, authenticated;
grant select on public.switch_audit_log to authenticated;
grant all on public.switch_audit_log to service_role;

create or replace function public.log_switch_change()
returns trigger
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $$
declare
  o jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end;
  n jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;
  src jsonb := case when tg_op = 'DELETE' then o else n end;
  diff jsonb := '{}'::jsonb;
  k text;
begin
  for k in select jsonb_object_keys(o || n) loop
    continue when k in ('updated_at','updated_by','created_at');
    if (o -> k) is distinct from (n -> k) then
      diff := diff || jsonb_build_object(k, jsonb_build_object('old', o -> k, 'new', n -> k));
    end if;
  end loop;
  if tg_op = 'UPDATE' and diff = '{}'::jsonb then return new; end if;
  insert into public.switch_audit_log (actor_id, source_table, switch_key, operation, changes)
  values (
    auth.uid(), tg_table_name,
    coalesce(src ->> 'key', src ->> 'title', src ->> 'name', src ->> 'id'),
    tg_op, diff
  );
  return coalesce(new, old);
end;
$$;
revoke all on function public.log_switch_change() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'popup_settings','app_settings','ops_settings','reward_settings','content_settings',
    'live_score_settings','practice_settings','giveaways','bookmaker_odds_permissions'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists switch_audit_log_trg on public.%I', t);
      execute format(
        'create trigger switch_audit_log_trg after insert or update or delete on public.%I
           for each row execute function public.log_switch_change()', t);
    end if;
  end loop;
end $$;

-- Read-only list for the Release control tab, with the actor's name.
create or replace function public.admin_switch_audit(p_limit integer default 100, p_table text default null)
returns table (
  id bigint, changed_at timestamptz, actor_name text, source_table text,
  switch_key text, operation text, changes jsonb
)
language plpgsql
stable
security definer
set search_path to 'public','pg_temp'
as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return query
    select l.id, l.changed_at, coalesce(p.display_name, p.username), l.source_table,
           l.switch_key, l.operation, l.changes
    from public.switch_audit_log l
    left join public.profiles p on p.id = l.actor_id
    where p_table is null or l.source_table = p_table
    order by l.changed_at desc, l.id desc
    limit least(greatest(coalesce(p_limit, 100), 1), 500);
end;
$$;
revoke all on function public.admin_switch_audit(integer, text) from public, anon;
grant execute on function public.admin_switch_audit(integer, text) to authenticated, service_role;
