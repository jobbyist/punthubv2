-- Keep the reaction trigger invoker-scoped and remove direct RPC execution.
create or replace function public.social_reactions_guard()
returns trigger
language plpgsql
set search_path = public, auth, pg_temp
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
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.social_reactions_guard() from public, anon, authenticated;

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
