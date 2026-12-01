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
  reinstatement_eligible_at timestamptz,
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
declare v_uid uuid := auth.uid(); v_end timestamptz; v_eligible timestamptz; v_id uuid;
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
  v_eligible := coalesce(v_end, now() + interval '6 months');
  if not exists(select 1 from public.profiles where id=v_uid) then raise exception 'profile_required'; end if;
  if exists(select 1 from public.responsible_play_restrictions where user_id=v_uid and status in ('active','reinstatement_requested')) then
    raise exception 'restriction_already_active';
  end if;
  insert into public.responsible_play_restrictions(user_id,kind,ends_at,reinstatement_eligible_at)
  values(v_uid,p_kind,v_end,v_eligible) returning id into v_id;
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
  where user_id=v_uid and status='active' and reinstatement_eligible_at <= now()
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

-- Protect the new restriction fields from member-side profile updates. Security-definer workflows
-- execute as the database owner and may update them; ordinary authenticated clients may not.
create or replace function public.profiles_guard()
returns trigger language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_client boolean := coalesce(auth.role(), '') in ('anon','authenticated')
    and current_user not in ('postgres','service_role','supabase_admin');
begin
  if new.birth_year is not null and new.birth_year > extract(year from now())::integer - 18 then
    raise exception 'birth_year must be at least 18 years ago' using errcode='check_violation';
  end if;
  if v_client then
    if new.username::text like 'deleted-%' then raise exception 'reserved username' using errcode='check_violation'; end if;
    if tg_op='INSERT' then
      new.role:='user'; new.founding_number:=null; new.is_banned:=false; new.posting_paused_until:=null;
      new.responsible_play_locked:=false; new.responsible_play_lock_reason:=null; new.responsible_play_locked_until:=null;
    else
      if new.role is distinct from old.role
        or new.founding_number is distinct from old.founding_number
        or new.is_banned is distinct from old.is_banned
        or new.posting_paused_until is distinct from old.posting_paused_until
        or new.referral_code is distinct from old.referral_code
        or new.referred_by is distinct from old.referred_by
        or new.popia_consent_at is distinct from old.popia_consent_at
        or new.created_at is distinct from old.created_at
        or new.id is distinct from old.id
        or new.responsible_play_locked is distinct from old.responsible_play_locked
        or new.responsible_play_lock_reason is distinct from old.responsible_play_lock_reason
        or new.responsible_play_locked_until is distinct from old.responsible_play_locked_until then
        raise exception 'protected profile columns cannot be changed' using errcode='insufficient_privilege';
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- Reinstatement and restriction status changes commit together; no account can be unlocked
-- while its reinstatement review remains pending (or vice versa).
create or replace function public.admin_review_responsible_play(
  p_request_id uuid, p_approve boolean, p_admin_id uuid
)
returns boolean language plpgsql security definer
set search_path = public, pg_temp
as $$
declare v_request public.responsible_play_restrictions%rowtype;
begin
  if not exists(select 1 from public.profiles where id=p_admin_id and role='admin' and not is_banned) then
    raise exception 'admin_required' using errcode='insufficient_privilege';
  end if;
  select * into v_request from public.responsible_play_restrictions
    where id=p_request_id for update;
  if not found or v_request.status<>'reinstatement_requested' then raise exception 'review_not_pending'; end if;
  if v_request.reinstatement_eligible_at is not null and v_request.reinstatement_eligible_at>now() then raise exception 'restriction_period_active'; end if;
  if p_approve then
    update public.profiles set responsible_play_locked=false,
      responsible_play_lock_reason=null,responsible_play_locked_until=null
    where id=v_request.user_id;
    update public.responsible_play_restrictions set status='reinstated',
      reviewed_at=now(),reviewed_by=p_admin_id where id=p_request_id;
  else
    update public.responsible_play_restrictions set status='active',
      reviewed_at=now(),reviewed_by=p_admin_id where id=p_request_id;
  end if;
  return true;
end;
$$;
revoke all on function public.admin_review_responsible_play(uuid,boolean,uuid) from public,anon,authenticated;
grant execute on function public.admin_review_responsible_play(uuid,boolean,uuid) to service_role;

-- Keep private internal files isolated even if another storage policy is added later.
-- Also apply Responsible Play account locks to authenticated storage access.
drop policy if exists responsible_play_storage_access_guard on storage.objects;
create policy responsible_play_storage_access_guard on storage.objects
  as restrictive for all to authenticated
  using (
    public.is_puntr_access_allowed()
    and (bucket_id <> 'puntr-internal-documents' or public.is_admin())
  )
  with check (
    public.is_puntr_access_allowed()
    and (bucket_id <> 'puntr-internal-documents' or public.is_admin())
  );
