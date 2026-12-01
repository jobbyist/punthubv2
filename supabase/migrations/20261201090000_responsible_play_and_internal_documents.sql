-- Responsible Play controls and private admin document storage.
alter table public.profiles
  add column if not exists responsible_play_locked boolean not null default false,
  add column if not exists responsible_play_lock_reason text,
  add column if not exists responsible_play_locked_until timestamptz;

create table if not exists public.responsible_play_restrictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  kind text not null check (kind in ('self_exclusion','take_a_break')),
  status text not null default 'active' check (status in ('active','reinstatement_requested','reinstated','expired')),
  started_at timestamptz not null default now(),
  ends_at timestamptz,
  reinstatement_requested_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > started_at)
);
create unique index if not exists responsible_play_one_active_per_user
  on public.responsible_play_restrictions(user_id) where status in ('active','reinstatement_requested');

create table if not exists public.responsible_play_counselling_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  preferred_name text not null,
  contact_detail text not null,
  contact_method text not null check (contact_method in ('email','phone','whatsapp')),
  preferred_time text not null check (preferred_time in ('morning','afternoon','evening','any')),
  message text,
  consented_at timestamptz not null default now(),
  status text not null default 'received' check (status in ('received','referred','closed')),
  created_at timestamptz not null default now()
);

alter table public.responsible_play_restrictions enable row level security;
alter table public.responsible_play_counselling_requests enable row level security;
drop policy if exists responsible_play_own_read on public.responsible_play_restrictions;
create policy responsible_play_own_read on public.responsible_play_restrictions
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists responsible_play_admin_all on public.responsible_play_restrictions;
create policy responsible_play_admin_all on public.responsible_play_restrictions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists responsible_play_counselling_admin_all on public.responsible_play_counselling_requests;
create policy responsible_play_counselling_admin_all on public.responsible_play_counselling_requests
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.responsible_play_restrictions, public.responsible_play_counselling_requests from anon, authenticated;
grant select on public.responsible_play_restrictions to authenticated;
grant all on public.responsible_play_restrictions, public.responsible_play_counselling_requests to service_role;

create or replace function public.is_puntr_access_allowed()
returns boolean language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and not p.is_banned
      and not p.responsible_play_locked
  );
$$;
revoke all on function public.is_puntr_access_allowed() from public, anon;
grant execute on function public.is_puntr_access_allowed() to authenticated, service_role;

create or replace function public.start_responsible_play_restriction(p_kind text, p_duration integer)
returns uuid language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_end timestamptz; v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if p_kind not in ('self_exclusion','take_a_break') then raise exception 'invalid_kind'; end if;
  if p_kind = 'self_exclusion' then
    if p_duration not in (6,12,24,0) then raise exception 'invalid_duration'; end if;
    v_end := case when p_duration = 0 then null else now() + make_interval(months => p_duration) end;
  else
    if p_duration not in (1,7,30) then raise exception 'invalid_duration'; end if;
    v_end := now() + make_interval(days => p_duration);
  end if;
  if not exists(select 1 from public.profiles where id=v_uid) then raise exception 'profile_required'; end if;
  if exists(select 1 from public.responsible_play_restrictions where user_id=v_uid and status in ('active','reinstatement_requested')) then
    raise exception 'restriction_already_active';
  end if;
  insert into public.responsible_play_restrictions(user_id,kind,ends_at)
  values(v_uid,p_kind,v_end) returning id into v_id;
  update public.profiles set responsible_play_locked=true,
    responsible_play_lock_reason=p_kind, responsible_play_locked_until=v_end
  where id=v_uid;
  return v_id;
end;
$$;
revoke all on function public.start_responsible_play_restriction(text,integer) from public, anon;
grant execute on function public.start_responsible_play_restriction(text,integer) to authenticated, service_role;

create or replace function public.request_responsible_play_reinstatement()
returns uuid language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  update public.responsible_play_restrictions
  set status='reinstatement_requested', reinstatement_requested_at=now()
  where user_id=v_uid and status='active' and (ends_at is null or ends_at <= now())
  returning id into v_id;
  if v_id is null then raise exception 'not_eligible_for_reinstatement'; end if;
  return v_id;
end;
$$;
revoke all on function public.request_responsible_play_reinstatement() from public, anon;
grant execute on function public.request_responsible_play_reinstatement() to authenticated, service_role;

-- A restrictive policy on every existing RLS-protected public table makes access restrictions effective
-- even when a client calls Supabase directly rather than going through a Puntr server function.
do $$
declare t record;
begin
  for t in select n.nspname, c.relname
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind='r' and c.relrowsecurity
      and c.relname not in ('profiles','responsible_play_restrictions')
  loop
    execute format('drop policy if exists responsible_play_access_guard on %I.%I',t.nspname,t.relname);
    execute format('create policy responsible_play_access_guard on %I.%I as restrictive for all to authenticated using (public.is_puntr_access_allowed()) with check (public.is_puntr_access_allowed())',t.nspname,t.relname);
  end loop;
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('puntr-internal-documents','puntr-internal-documents',false,20971520,
  array['application/pdf','image/png','image/jpeg','image/webp','text/plain','text/markdown','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update set public=false,file_size_limit=20971520,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists puntr_internal_docs_admin_all on storage.objects;
create policy puntr_internal_docs_admin_all on storage.objects
  for all to authenticated using (bucket_id='puntr-internal-documents' and public.is_admin())
  with check (bucket_id='puntr-internal-documents' and public.is_admin());
