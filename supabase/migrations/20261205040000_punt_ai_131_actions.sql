-- PUNT AI 1.3.1 stage 2: anonymous counts of the actions shown and pressed under answers.
alter table public.punt_ai_events add column if not exists action text check (char_length(action) <= 40);
alter table public.punt_ai_events drop constraint if exists punt_ai_events_kind_check;
alter table public.punt_ai_events add constraint punt_ai_events_kind_check
  check (kind in ('upgrade_shown', 'upgrade_click', 'harm_response', 'history_deleted', 'insight_view', 'feedback', 'cta_shown', 'cta_click'));

insert into public.notice_versions (purpose, version, published_at, url) values
  ('privacy', '2026-12-05-punt-ai-131-actions', now(), '/privacy')
on conflict do nothing;

update public.platform_implementation_tasks set status = 'completed', progress = 100, updated_at = now()
where title = 'PUNT AI 1.3.1: contextual actions';
