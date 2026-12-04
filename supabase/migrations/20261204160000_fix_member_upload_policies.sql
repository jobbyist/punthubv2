-- Three RLS policies call public.member_can_transact(), which members may not execute (revoked in
-- 20261113170000). Postgres checks that permission when it plans the policy, so every signed-in
-- INSERT into storage.objects (any bucket), community_post_media and social_reactions failed with
-- "permission denied for function member_can_transact". Route the policies through a helper that
-- only answers for the caller.
create or replace function private.current_member_can_post()
returns boolean language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and not p.is_ai_participant and public.member_can_transact(p) is null
  );
$$;
revoke all on function private.current_member_can_post() from public, anon;
grant execute on function private.current_member_can_post() to authenticated, service_role;

drop policy if exists social_reactions_insert on public.social_reactions;
create policy social_reactions_insert on public.social_reactions
for insert to authenticated with check (
  user_id = (select auth.uid()) and private.current_member_can_post()
);

drop policy if exists community_post_media_insert on public.community_post_media;
create policy community_post_media_insert on public.community_post_media
for insert to authenticated with check (
  author_id = (select auth.uid())
  and private.current_member_can_post()
  and exists (
    select 1 from public.community_posts p
    where p.id = post_id and p.author_id = (select auth.uid()) and p.status = 'published'
  )
);

drop policy if exists community_media_member_upload on storage.objects;
create policy community_media_member_upload on storage.objects
for insert to authenticated with check (
  bucket_id = 'community-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and private.current_member_can_post()
  and exists (
    select 1 from public.community_posts post
    where post.id = ((storage.foldername(objects.name))[2])::uuid
      and post.author_id = (select auth.uid()) and post.status = 'published'
  )
);
