create index if not exists social_reactions_user_idx on public.social_reactions (user_id);
create index if not exists community_post_media_author_idx on public.community_post_media (author_id);
