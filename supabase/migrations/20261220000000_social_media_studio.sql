-- Puntr Social Media Studio: admin-managed drafts, schedule planner and generated creative references.
create table if not exists public.social_media_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 140),
  topic text not null check (char_length(topic) between 1 and 500),
  caption text not null check (char_length(caption) between 1 and 5000),
  platform text not null check (platform in ('instagram','facebook','x')),
  format text not null check (format in ('square','portrait','landscape','story')),
  status text not null default 'draft' check (status in ('draft','scheduled','published','archived')),
  scheduled_at timestamptz,
  creative_url text,
  hashtags text[] not null default '{}',
  campaign text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint social_media_scheduled_requires_time check (status <> 'scheduled' or scheduled_at is not null)
);
create index if not exists social_media_posts_schedule_idx on public.social_media_posts (scheduled_at asc) where status <> 'archived';
alter table public.social_media_posts enable row level security;
drop policy if exists "No direct social post access" on public.social_media_posts;
create policy "No direct social post access" on public.social_media_posts for all using (false) with check (false);
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('puntr-social-creatives','puntr-social-creatives',true,10485760,array['image/svg+xml'])
on conflict (id) do update set public = true, file_size_limit = 10485760, allowed_mime_types = array['image/svg+xml'];
