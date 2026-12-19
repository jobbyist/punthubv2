-- NO PUNT INTENDED. magazine (19 Dec 2026): issues managed in Admin > NO PUNT INTENDED, reactions and comments on an
-- issue, and the email-gated PDF download. Vol. 1 to 3 are seeded by 20261219170100_npi_issues_seed.sql.

-- 1. Issues --------------------------------------------------------------------------------------------------------
-- An issue is live when status = 'published' and published_at has passed, so a future date schedules it.
-- `content` holds the words and layout blocks (see src/lib/npi-issue.ts); Admin > NO PUNT INTENDED edits it.
create table if not exists public.npi_issues (
  id uuid primary key default gen_random_uuid(),
  volume integer not null unique check (volume > 0),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  title text not null check (char_length(title) between 3 and 120),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz not null,
  pdf_path text check (pdf_path is null or pdf_path ~ '^[a-z0-9-]{3,80}\.pdf$'),
  audio_url text check (audio_url is null or audio_url ~ '^/[A-Za-z0-9/._-]+\.mp3$' or audio_url ~ '^https://[a-z0-9.-]+\.supabase\.co/'),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists npi_issues_live_idx on public.npi_issues (published_at desc) where status = 'published';
alter table public.npi_issues enable row level security;
create policy npi_issues_public_read on public.npi_issues
  for select to anon, authenticated using (status = 'published' and published_at <= now());
create policy npi_issues_admin_read on public.npi_issues
  for select to authenticated using (public.is_admin());
create policy npi_issues_admin_write on public.npi_issues
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.npi_issues to anon, authenticated;
grant insert, update, delete on public.npi_issues to authenticated;
grant all on public.npi_issues to service_role;

create or replace function public.npi_issues_touch() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;
create trigger npi_issues_touch before update on public.npi_issues
  for each row execute function public.npi_issues_touch();

-- 2. Reactions reuse social_reactions -------------------------------------------------------------------------------
alter table public.social_reactions drop constraint if exists social_reactions_target_type_check;
alter table public.social_reactions add constraint social_reactions_target_type_check
  check (target_type = any (array['community_post', 'fixture_result', 'npi_issue']));

-- 3. Comments -------------------------------------------------------------------------------------------------------
create table if not exists public.npi_comments (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.npi_issues (id) on delete cascade,
  author_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_id uuid references public.npi_comments (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 2 and 1000),
  status text not null default 'published' check (status in ('published', 'hidden', 'removed')),
  created_at timestamptz not null default now()
);
create index if not exists npi_comments_issue_idx on public.npi_comments (issue_id, created_at);
create index if not exists npi_comments_author_idx on public.npi_comments (author_id);
create index if not exists npi_comments_parent_idx on public.npi_comments (parent_id);
alter table public.npi_comments enable row level security;

create policy npi_comments_public_read on public.npi_comments
  for select to anon, authenticated using (status = 'published');
-- Members post as themselves, one level of replies, only where community posting is allowed for them.
create policy npi_comments_member_insert on public.npi_comments
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and status = 'published'
    and private.current_member_can_post()
    and (
      parent_id is null
      or exists (
        select 1 from public.npi_comments p
        where p.id = npi_comments.parent_id and p.parent_id is null
          and p.issue_id = npi_comments.issue_id and p.status = 'published'
      )
    )
  );
create policy npi_comments_own_delete on public.npi_comments
  for delete to authenticated using (author_id = (select auth.uid()));
-- Moderation: admins hide or remove a comment.
create policy npi_comments_admin_read on public.npi_comments
  for select to authenticated using (public.is_admin());
create policy npi_comments_admin_update on public.npi_comments
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
-- Same responsible-play guard as community posts and reactions.
create policy responsible_play_access_guard on public.npi_comments
  as restrictive for all to authenticated
  using (public.is_puntr_access_allowed()) with check (public.is_puntr_access_allowed());

grant select on public.npi_comments to anon, authenticated;
grant insert, update, delete on public.npi_comments to authenticated;
grant all on public.npi_comments to service_role;

create or replace function public.npi_comments_guard() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.npi_comments
      where author_id = new.author_id and created_at > now() - interval '1 minute') >= 5
     or (select count(*) from public.npi_comments
      where author_id = new.author_id and created_at > now() - interval '1 day') >= 40 then
    raise exception 'slow_down';
  end if;
  new.body := btrim(new.body);
  return new;
end;
$$;
revoke all on function public.npi_comments_guard() from public, anon, authenticated;
create trigger npi_comments_guard before insert on public.npi_comments
  for each row execute function public.npi_comments_guard();

-- 4. Email-gated PDF downloads ---------------------------------------------------------------------------------------
-- One row per address per issue. Written only by the server (service role); admins can read.
create table if not exists public.npi_downloads (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.npi_issues (id) on delete cascade,
  email text not null check (char_length(email) <= 254 and email = lower(email)),
  -- Separate, optional consent: email when a new volume is out. Never used for anything else.
  alerts_opt_in boolean not null default false,
  notice_version text not null,
  created_at timestamptz not null default now(),
  unique (issue_id, email)
);
alter table public.npi_downloads enable row level security;
create policy npi_downloads_admin_read on public.npi_downloads
  for select to authenticated using (public.is_admin());
grant select on public.npi_downloads to authenticated;
grant all on public.npi_downloads to service_role;

create or replace function public.npi_downloads_guard() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.npi_downloads where created_at > now() - interval '1 minute') >= 60 then
    raise exception 'slow_down';
  end if;
  return new;
end;
$$;
revoke all on function public.npi_downloads_guard() from public, anon, authenticated;
create trigger npi_downloads_guard before insert on public.npi_downloads
  for each row execute function public.npi_downloads_guard();

-- Retention: a download without the alerts opt-in is kept 90 days (to count downloads and stop abuse);
-- an opt-in is kept 12 months from sign-up, or until the reader withdraws it.
select cron.schedule('npi-downloads-retention', '35 2 * * *', $$
  delete from public.npi_downloads
  where (alerts_opt_in = false and created_at < now() - interval '90 days')
     or created_at < now() - interval '12 months'
$$);

-- 5. Private storage for the PDFs (read only through short-lived signed links from the server) --------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('npi', 'npi', false, 20971520, array['application/pdf'])
on conflict (id) do nothing;
-- Admins upload and replace PDFs from Admin > NO PUNT INTENDED. Readers never read the bucket directly.
create policy npi_pdf_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'npi' and public.is_admin());
create policy npi_pdf_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'npi' and public.is_admin());
create policy npi_pdf_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'npi' and public.is_admin()) with check (bucket_id = 'npi' and public.is_admin());
create policy npi_pdf_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'npi' and public.is_admin());

-- 6. Privacy notice version --------------------------------------------------------------------------------------
insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-19-npi-magazine', now(), '/privacy')
on conflict (kind, version) do nothing;
