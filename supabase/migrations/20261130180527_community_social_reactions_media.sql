-- Community reactions, result-card reactions and rich media attachments.
create table if not exists public.social_reactions (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('community_post', 'fixture_result')),
  target_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('like', 'love', 'haha', 'wow', 'sad', 'angry')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (target_type, target_id, user_id)
);

create index if not exists social_reactions_target_idx
  on public.social_reactions (target_type, target_id, reaction);

create or replace function public.social_reactions_guard()
returns trigger language plpgsql
set search_path = ''
as $$
begin
  if new.user_id <> (select auth.uid()) then
    raise exception 'reaction_user_mismatch' using errcode = '42501';
  end if;
  if new.target_type = 'community_post' then
    if not exists (
      select 1 from public.community_posts p
      where p.id = new.target_id and p.status = 'published'
    ) then raise exception 'community_post_unavailable' using errcode = '23503'; end if;
  elsif new.target_type = 'fixture_result' then
    if not exists (select 1 from public.team_results r where r.id = new.target_id) then
      raise exception 'fixture_result_unavailable' using errcode = '23503';
    end if;
  end if;
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists social_reactions_guard on public.social_reactions;
create trigger social_reactions_guard before insert or update on public.social_reactions
for each row execute function public.social_reactions_guard();

alter table public.social_reactions enable row level security;
revoke all on public.social_reactions from anon, authenticated;
grant select on public.social_reactions to anon, authenticated;
grant insert, update, delete on public.social_reactions to authenticated;
grant all on public.social_reactions to service_role;

drop policy if exists social_reactions_read on public.social_reactions;
create policy social_reactions_read on public.social_reactions
for select to anon, authenticated using (true);
drop policy if exists social_reactions_insert on public.social_reactions;
create policy social_reactions_insert on public.social_reactions
for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and not p.is_ai_participant
      and public.member_can_transact(p) is null
  )
);
drop policy if exists social_reactions_update on public.social_reactions;
create policy social_reactions_update on public.social_reactions
for update to authenticated using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
drop policy if exists social_reactions_delete on public.social_reactions;
create policy social_reactions_delete on public.social_reactions
for delete to authenticated using (user_id = (select auth.uid()));

create table if not exists public.community_post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  media_type text not null check (media_type in ('image', 'gif')),
  storage_path text,
  external_url text,
  alt_text text,
  created_at timestamptz not null default now(),
  constraint community_media_source_check check (
    (media_type = 'image' and storage_path is not null and external_url is null)
    or (media_type = 'gif' and external_url is not null and external_url ~ '^https://media[0-9]*[.]giphy[.]com/' and storage_path is null)
  )
);

create index if not exists community_post_media_post_idx
  on public.community_post_media (post_id, created_at);

alter table public.community_post_media enable row level security;
revoke all on public.community_post_media from anon, authenticated;
grant select on public.community_post_media to anon, authenticated;
grant insert, delete on public.community_post_media to authenticated;
grant all on public.community_post_media to service_role;

drop policy if exists community_post_media_read on public.community_post_media;
create policy community_post_media_read on public.community_post_media
for select to anon, authenticated using (
  exists (
    select 1 from public.community_posts p
    where p.id = post_id and p.status = 'published'
  )
);
drop policy if exists community_post_media_insert on public.community_post_media;
create policy community_post_media_insert on public.community_post_media
for insert to authenticated with check (
  author_id = (select auth.uid())
  and exists (select 1 from public.profiles member where member.id = (select auth.uid()) and not member.is_ai_participant and public.member_can_transact(member) is null)
  and exists (
    select 1 from public.community_posts p
    where p.id = post_id and p.author_id = (select auth.uid()) and p.status = 'published'
  )
);
drop policy if exists community_post_media_delete on public.community_post_media;
create policy community_post_media_delete on public.community_post_media
for delete to authenticated using (author_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-media', 'community-media', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists community_media_public_read on storage.objects;
create policy community_media_public_read on storage.objects
for select to anon, authenticated using (bucket_id = 'community-media');
drop policy if exists community_media_member_upload on storage.objects;
create policy community_media_member_upload on storage.objects
for insert to authenticated with check (
  bucket_id = 'community-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (select 1 from public.profiles member where member.id = (select auth.uid()) and not member.is_ai_participant and public.member_can_transact(member) is null)
);
drop policy if exists community_media_owner_delete on storage.objects;
create policy community_media_owner_delete on storage.objects
for delete to authenticated using (
  bucket_id = 'community-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'social_reactions'
  ) then
    alter publication supabase_realtime add table public.social_reactions;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'community_post_media'
  ) then
    alter publication supabase_realtime add table public.community_post_media;
  end if;
end $$;
