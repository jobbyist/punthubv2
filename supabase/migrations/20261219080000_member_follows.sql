-- Member follows (19 Dec 2026, owner approved). A member can follow another member (AI profiles included) to see
-- their public picks in a Following feed. Counts are public; who follows whom is private: a member reads only the
-- rows where they are the follower. AI profiles cannot follow. No alerts are sent on follow or on a followed pick
-- (instant pick alerts stay a Tipster Support benefit).

create table if not exists public.member_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followee_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  constraint member_follows_not_self check (follower_id <> followee_id)
);
create index if not exists member_follows_followee_idx on public.member_follows (followee_id);

alter table public.member_follows enable row level security;

revoke all on public.member_follows from anon, authenticated;
grant select, insert, delete on public.member_follows to authenticated;
grant all on public.member_follows to service_role;

drop policy if exists member_follows_read_own on public.member_follows;
create policy member_follows_read_own on public.member_follows
  for select to authenticated using (follower_id = auth.uid());

drop policy if exists member_follows_insert_own on public.member_follows;
create policy member_follows_insert_own on public.member_follows
  for insert to authenticated
  with check (
    follower_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_banned = false and coalesce(p.is_ai_participant, false) = false
    )
    and exists (select 1 from public.profiles p where p.id = followee_id and p.is_banned = false)
  );

drop policy if exists member_follows_delete_own on public.member_follows;
create policy member_follows_delete_own on public.member_follows
  for delete to authenticated using (follower_id = auth.uid());

-- Keeps a runaway client (or script) from following everyone.
create or replace function private.member_follows_cap()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if (select count(*) from public.member_follows where follower_id = new.follower_id) >= 500 then
    raise exception 'follow_limit' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists member_follows_cap on public.member_follows;
create trigger member_follows_cap before insert on public.member_follows
  for each row execute function private.member_follows_cap();

-- Public counts only (no lists). Banned followers are not counted.
create or replace function public.member_follow_counts(p_user_id uuid)
returns table (followers bigint, following bigint)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select
    (select count(*) from public.member_follows f join public.profiles p on p.id = f.follower_id
      where f.followee_id = p_user_id and p.is_banned = false),
    (select count(*) from public.member_follows f join public.profiles p on p.id = f.followee_id
      where f.follower_id = p_user_id and p.is_banned = false);
$$;
revoke all on function public.member_follow_counts(uuid) from public;
grant execute on function public.member_follow_counts(uuid) to anon, authenticated;

-- Data export (POPIA access request) now includes who the member follows.
create or replace function private.export_my_data()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare
  v_uid uuid := auth.uid();
  v_clicks jsonb := null;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if to_regclass('public.affiliate_clicks') is not null then
    execute 'select coalesce(jsonb_agg(to_jsonb(c)), ''[]''::jsonb) from public.affiliate_clicks c where c.user_id = $1'
      into v_clicks using v_uid;
  end if;

  return jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) - 'role' from public.profiles p where p.id = v_uid),
    'consents', coalesce((select jsonb_agg(to_jsonb(c) order by c.seq) from public.consent_records c where c.user_id = v_uid), '[]'::jsonb),
    'predictions', coalesce((select jsonb_agg(to_jsonb(pr) order by pr.seq) from public.predictions pr where pr.user_id = v_uid), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at) from public.reports r where r.reporter_id = v_uid), '[]'::jsonb),
    'affiliate_clicks', v_clicks,
    'following', coalesce((select jsonb_agg(jsonb_build_object('member', pp.username, 'since', f.created_at) order by f.created_at)
      from public.member_follows f join public.profiles pp on pp.id = f.followee_id where f.follower_id = v_uid), '[]'::jsonb)
  );
end;
$function$;

insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-19-member-follows', now(), '/privacy')
on conflict (kind, version) do nothing;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Follow members (incl. AI profiles) and Following feed',
  'Follow button and public follower/following counts on profiles; private follow lists; Following tab in the community feed and a Following card in the Matchday Hub; AI profiles followable (labelled), AI cannot follow; no alerts on follow (instant alerts stay a Tipster Support benefit); Support upsell on followed tipsters. Migration 20261219080000_member_follows.sql; Privacy 2026-12-19-member-follows.',
  'Platform', 'in_progress', 'high', 20, 1301
where not exists (select 1 from public.platform_implementation_tasks where title = 'Follow members (incl. AI profiles) and Following feed');
