-- PUNT AI v1: ratings, analytics events, opt-in chat history for PFIE learning (12 months), service-role only.
alter table public.punt_ai_usage
  add column if not exists language text,
  add column if not exists model text,
  add column if not exists latency_ms integer,
  add column if not exists rating smallint check (rating in (-1, 1));

create table if not exists public.punt_ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  usage_id uuid references public.punt_ai_usage(id) on delete set null,
  question text not null check (char_length(question) <= 1000),
  answer text not null check (char_length(answer) <= 6000),
  language text not null,
  created_at timestamptz not null default now()
);
create index if not exists punt_ai_messages_user_idx on public.punt_ai_messages (user_id, created_at);
alter table public.punt_ai_messages enable row level security;
revoke all on public.punt_ai_messages from anon, authenticated;
grant select, insert, delete on public.punt_ai_messages to service_role;

create table if not exists public.punt_ai_events (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('upgrade_shown', 'upgrade_click', 'harm_response', 'history_deleted')),
  created_at timestamptz not null default now()
);
alter table public.punt_ai_events enable row level security;
revoke all on public.punt_ai_events from anon, authenticated;
grant select, insert on public.punt_ai_events to service_role;
grant select, insert, update on public.app_settings to service_role;
grant insert on public.consent_records to service_role;
grant select, insert, update on public.punt_ai_usage to service_role;

alter table public.consent_records drop constraint if exists consent_records_purpose_check;
alter table public.consent_records add constraint consent_records_purpose_check check (purpose in
  ('terms','privacy_notice','marketing_email','marketing_whatsapp','analytics','affiliate_tracking','push_notifications','pfie_learning','punt_ai_chat'));

select cron.schedule('punt-ai-history-retention', '25 1 * * *',
  $$delete from public.punt_ai_messages where created_at < now() - interval '12 months'$$);
