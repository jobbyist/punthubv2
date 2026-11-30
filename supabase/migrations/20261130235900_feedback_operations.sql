-- Puntr feedback operations: triage, audit trail, roadmap linkage and user-visible updates.
alter table public.form_submissions
  add column if not exists user_id uuid references public.profiles(id) on delete set null,
  add column if not exists status text not null default 'new'
    check (status in ('new','under_review','in_progress','resolved','closed')),
  add column if not exists priority text not null default 'normal'
    check (priority in ('low','normal','high','urgent')),
  add column if not exists assigned_to uuid references public.profiles(id) on delete set null,
  add column if not exists resolution_note text,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists form_submissions_user_created_idx
  on public.form_submissions(user_id, created_at desc);
create index if not exists form_submissions_status_created_idx
  on public.form_submissions(status, created_at desc);
create index if not exists form_submissions_priority_created_idx
  on public.form_submissions(priority, created_at desc);
create index if not exists form_submissions_assigned_idx
  on public.form_submissions(assigned_to, status);

create table if not exists public.feedback_updates (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.form_submissions(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null check (event_type in ('created','status_changed','priority_changed','assigned','note_added','roadmap_updated')),
  old_value text,
  new_value text,
  public_message text,
  internal_note text,
  notify_user boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists feedback_updates_submission_created_idx
  on public.feedback_updates(submission_id, created_at asc);

create table if not exists public.feedback_roadmap_items (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references public.form_submissions(id) on delete cascade,
  title text not null,
  description text not null,
  status text not null default 'under_review'
    check (status in ('under_review','planned','in_progress','shipped','declined')),
  priority text not null default 'normal'
    check (priority in ('low','normal','high','urgent')),
  impact_score smallint not null default 3 check (impact_score between 1 and 5),
  public_update text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists feedback_roadmap_status_priority_idx
  on public.feedback_roadmap_items(status, priority, updated_at desc);

alter table public.feedback_updates enable row level security;
alter table public.feedback_roadmap_items enable row level security;
drop policy if exists feedback_updates_admin_read on public.feedback_updates;
create policy feedback_updates_admin_read on public.feedback_updates
  for select to authenticated using (public.is_admin());
drop policy if exists feedback_roadmap_admin_read on public.feedback_roadmap_items;
create policy feedback_roadmap_admin_read on public.feedback_roadmap_items
  for select to authenticated using (public.is_admin());

-- Only the service role writes these operational records; the app server checks is_admin() before every mutation.
