-- Allow the trusted server-side service_role client to access social media posts.
-- RLS remains enabled and denies direct client access; service_role bypasses RLS
-- and is only used from authenticated, admin-guarded server functions.
grant select, insert, update, delete on table public.social_media_posts to service_role;
