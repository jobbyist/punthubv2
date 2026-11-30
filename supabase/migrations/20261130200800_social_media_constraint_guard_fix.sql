-- Repair the original media check expression and keep the reaction guard invoker-scoped.
alter table public.community_post_media
  drop constraint if exists community_media_source_check;

alter table public.community_post_media
  add constraint community_media_source_check check (
    (media_type = 'image' and storage_path is not null and external_url is null)
    or (
      media_type = 'gif'
      and external_url is not null
      and external_url ~ '^https://media[0-9]*[.]giphy[.]com/'
      and storage_path is null
    )
  );

create or replace function public.social_reactions_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is distinct from (select auth.uid()) then
    raise exception 'reaction_user_mismatch' using errcode = '42501';
  end if;

  if new.target_type = 'community_post' then
    if not exists (
      select 1 from public.community_posts p
      where p.id = new.target_id and p.status = 'published'
    ) then
      raise exception 'community_post_unavailable' using errcode = '23503';
    end if;
  elsif new.target_type = 'fixture_result' then
    if not exists (
      select 1 from public.team_results r where r.id = new.target_id
    ) then
      raise exception 'fixture_result_unavailable' using errcode = '23503';
    end if;
  end if;

  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

revoke all on function public.social_reactions_guard() from public, anon, authenticated;
