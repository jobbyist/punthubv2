-- The server had no permission on the new 1.4.0 tables, so lookups ran but could not be stored.
grant select, insert, update, delete on public.team_meetings, public.team_meeting_unlocks to service_role;
grant select on public.ai_feature_costs to service_role;

create table if not exists public.internal_guides (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug ~ '^[A-Za-z0-9_]{3,60}$'),
  version text not null check (version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  title text not null,
  summary text not null,
  dated text not null,
  body text not null,
  file_path text,
  filed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (slug, version)
);
comment on table public.internal_guides is 'Text of internal guides. The server draws each new edition as a PDF and files it in the private documents bucket.';
alter table public.internal_guides enable row level security;
revoke all on public.internal_guides from public, anon, authenticated;
grant select, update on public.internal_guides to service_role;

create or replace function private.file_new_guide()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.invoke_cron('/api/cron/file-guides', 60000);
  return null;
exception when others then
  raise warning 'guide filing not started: %', sqlerrm;
  return null;
end $$;
drop trigger if exists internal_guides_file on public.internal_guides;
create trigger internal_guides_file after insert on public.internal_guides for each statement execute function private.file_new_guide();
