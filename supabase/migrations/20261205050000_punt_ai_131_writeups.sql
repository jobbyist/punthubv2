-- PUNT AI 1.3.1 stage 3: researched match write-ups, written once and unlocked per member.
create table if not exists public.punt_ai_writeups (
  fixture_id uuid not null references public.fixtures(id) on delete cascade,
  language text not null check (language in ('en', 'af')),
  answer text not null,
  sources jsonb not null default '[]'::jsonb,
  model text not null,
  researched_at timestamptz not null default now(),
  primary key (fixture_id, language)
);
create table if not exists public.punt_ai_writeup_unlocks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  fixture_id uuid not null references public.fixtures(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, fixture_id)
);
alter table public.punt_ai_writeups enable row level security;
alter table public.punt_ai_writeup_unlocks enable row level security;
revoke all on public.punt_ai_writeups, public.punt_ai_writeup_unlocks from anon, authenticated;
grant select, insert, update, delete on public.punt_ai_writeups, public.punt_ai_writeup_unlocks to service_role;

insert into public.credit_prices (feature, title, credits, active)
values ('punt_ai_writeup', 'PUNT AI match write-up', 2, true)
on conflict (feature) do nothing;

insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-05-punt-ai-writeups', now(), '/privacy'),
  ('terms', '2026-12-05-punt-ai-writeups', now(), '/terms')
on conflict (kind, version) do nothing;

update public.platform_implementation_tasks set status = 'completed', progress = 100, updated_at = now()
where title = 'Deep Analytics: researched match write-up';
