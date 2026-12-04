-- PUNT AI v3: researched answers with follow-ups, in-chat feedback, updated data notice.
alter table public.punt_ai_cache add column if not exists followups jsonb not null default '[]'::jsonb;

alter table public.punt_ai_events add column if not exists score smallint check (score between 1 and 3);
alter table public.punt_ai_events add column if not exists comment text check (char_length(comment) <= 600);
alter table public.punt_ai_events drop constraint if exists punt_ai_events_kind_check;
alter table public.punt_ai_events add constraint punt_ai_events_kind_check
  check (kind in ('upgrade_shown', 'upgrade_click', 'harm_response', 'history_deleted', 'insight_view', 'feedback'));
grant update on public.punt_ai_events to service_role;

select cron.schedule('punt-ai-feedback-retention', '30 1 * * *',
  $$update public.punt_ai_events set comment = null where comment is not null and created_at < now() - interval '12 months'$$);

insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-04-punt-ai-v3', now(), '/privacy'),
  ('terms', '2026-12-04-punt-ai-v3', now(), '/terms')
on conflict do nothing;
