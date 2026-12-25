-- Fantasy Arena early access (owner, 23 Dec 2026).
-- The Arena is open to admins and to members an admin adds by username. One switch (off by default) opens it to
-- everyone. Every Arena function and policy asks private.fantasy_can_play(); hiding a page is never the only gate.

create table if not exists public.fantasy_access (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  added_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists fantasy_access_added_by_idx on public.fantasy_access(added_by);
alter table public.fantasy_access enable row level security;
revoke all on public.fantasy_access from anon, authenticated;
grant select on public.fantasy_access to authenticated;
drop policy if exists fantasy_access_read on public.fantasy_access;
create policy fantasy_access_read on public.fantasy_access
  for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));

insert into public.app_settings (key, value) values ('fantasy_arena_open', 'false') on conflict (key) do nothing;

/** 18+, human, in good standing and not on a break; then admin, early access or open to all. */
create or replace function private.fantasy_can_play(p_user uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.profiles p
     where p.id = p_user
       and p.is_18_attested
       and not p.is_ai_participant
       and not p.is_banned
       and not p.responsible_play_locked
       and (p.suspended_until is null or p.suspended_until <= now())
       and (p.role = 'admin'
            or exists (select 1 from public.fantasy_access a where a.user_id = p.id)
            or exists (select 1 from public.app_settings s where s.key = 'fantasy_arena_open' and s.value = 'true'))
  );
$$;
revoke all on function private.fantasy_can_play(uuid) from public, anon;
grant execute on function private.fantasy_can_play(uuid) to authenticated, service_role;

/** Raised at the top of every Arena function. */
create or replace function private.fantasy_guard()
returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not private.fantasy_can_play(auth.uid()) or not private.mfa_ok() then
    raise exception 'fantasy_no_access' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;
revoke all on function private.fantasy_guard() from public, anon;

/** What the page needs to decide between the landing page and the Arena. */
create or replace function public.fantasy_my_access()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('can_play',
    auth.uid() is not null and private.fantasy_can_play(auth.uid()) and private.mfa_ok());
$$;

create or replace function public.fantasy_admin_access()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return jsonb_build_object(
    'open', coalesce((select value = 'true' from public.app_settings where key = 'fantasy_arena_open'), false),
    'weekly_predictors', (select count(distinct d.user_id) from public.predictions d
                            join public.profiles p on p.id = d.user_id
                           where d.created_at > now() - interval '7 days'
                             and not p.is_ai_participant and p.role <> 'admin'),
    'waiting', (select count(*) from public.feature_interest where feature = 'fantasy_arena'),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', p.id, 'username', p.username::text, 'display_name', p.display_name,
               'added_at', a.created_at, 'can_play', private.fantasy_can_play(p.id)) order by a.created_at desc)
        from public.fantasy_access a join public.profiles p on p.id = a.user_id), '[]'::jsonb));
end;
$$;

create or replace function public.fantasy_admin_add_member(p_username text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v public.profiles;
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  select * into v from public.profiles where lower(username::text) = lower(ltrim(trim(p_username), '@'));
  if v.id is null then raise exception 'member_not_found'; end if;
  if v.is_ai_participant then raise exception 'ai_profile'; end if;
  if v.is_banned or not v.is_18_attested then raise exception 'member_not_eligible'; end if;
  insert into public.fantasy_access (user_id, added_by) values (v.id, auth.uid()) on conflict (user_id) do nothing;
  if found then perform private.log_admin_action('fantasy_access_added', v.id, 'fantasy_arena', '{}'::jsonb); end if;
end;
$$;

/** Takes early access away. The member's squads and points are kept. */
create or replace function public.fantasy_admin_remove_member(p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  delete from public.fantasy_access where user_id = p_user;
  if found then perform private.log_admin_action('fantasy_access_removed', p_user, 'fantasy_arena', '{}'::jsonb); end if;
end;
$$;

create or replace function public.fantasy_admin_set_open(p_open boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  update public.app_settings set value = case when p_open then 'true' else 'false' end, updated_at = now(), updated_by = auth.uid()
   where key = 'fantasy_arena_open';
  perform private.log_admin_action('fantasy_arena_open_changed', null, 'fantasy_arena', jsonb_build_object('open', p_open));
end;
$$;

revoke all on function public.fantasy_my_access(), public.fantasy_admin_access(), public.fantasy_admin_add_member(text),
  public.fantasy_admin_remove_member(uuid), public.fantasy_admin_set_open(boolean) from public, anon;
grant execute on function public.fantasy_my_access(), public.fantasy_admin_access(), public.fantasy_admin_add_member(text),
  public.fantasy_admin_remove_member(uuid), public.fantasy_admin_set_open(boolean) to authenticated;

-- The draft set-up screen (December sprints 2 to 4) never led to a draft and has no saved rows. It is retired from
-- the site, so members can no longer call its functions. The tables stay, for a later snake-draft format.
revoke execute on function public.get_fantasy_draft_room(uuid) from authenticated;
revoke execute on function public.save_fantasy_draft_setup(uuid, text, text, smallint, timestamptz, uuid[]) from authenticated;
revoke execute on function public.set_fantasy_draft_preferences(uuid, boolean, text[]) from authenticated;
revoke execute on function public.get_fantasy_league_rules(uuid) from authenticated;
revoke execute on function public.save_fantasy_league_rules(uuid, text) from authenticated;
drop policy if exists fantasy_drafts_member_read on public.fantasy_drafts;
create policy fantasy_drafts_member_read on public.fantasy_drafts
  for select to authenticated using (public.is_league_member(league_id) and private.fantasy_can_play((select auth.uid())));
drop policy if exists fantasy_draft_members_member_read on public.fantasy_draft_members;
create policy fantasy_draft_members_member_read on public.fantasy_draft_members
  for select to authenticated using (private.fantasy_can_play((select auth.uid())) and exists (
    select 1 from public.fantasy_drafts d where d.id = fantasy_draft_members.draft_id and public.is_league_member(d.league_id)));
drop policy if exists fantasy_league_rules_member_read on public.fantasy_league_rules;
create policy fantasy_league_rules_member_read on public.fantasy_league_rules
  for select to authenticated using (public.is_league_member(league_id) and private.fantasy_can_play((select auth.uid())));

insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-24-fantasy-early-access', now(), '/privacy')
on conflict (kind, version) do nothing;
