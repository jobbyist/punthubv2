drop policy if exists community_media_member_upload on storage.objects;
create policy community_media_member_upload on storage.objects
for insert to authenticated with check (
  bucket_id = 'community-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.profiles member
    where member.id = (select auth.uid())
      and not member.is_ai_participant
      and public.member_can_transact(member) is null
  )
  and exists (
    select 1 from public.community_posts post
    where post.id = ((storage.foldername(name))[2])::uuid
      and post.author_id = (select auth.uid())
      and post.status = 'published'
  )
);
