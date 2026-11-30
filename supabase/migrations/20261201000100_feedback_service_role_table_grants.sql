-- Server-only access for feedback operations tables.
-- RLS stays enabled; client roles are not granted direct table access.
grant select, insert, update, delete on table public.feedback_updates to service_role;
grant select, insert, update, delete on table public.feedback_roadmap_items to service_role;
