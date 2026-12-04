-- PUNT AI 1.3.0 (beta): thumbs-down reasons, and Platform Updates tracking (owner, 4 December 2026).
alter table public.punt_ai_usage add column if not exists rating_reason text
  check (rating_reason in ('wrong', 'outdated', 'missing', 'sources', 'other'));
alter table public.punt_ai_usage add column if not exists rating_comment text check (char_length(rating_comment) <= 600);

select cron.schedule('punt-ai-rating-comment-retention', '40 1 * * *',
  $$update public.punt_ai_usage set rating_comment = null where rating_comment is not null and created_at < now() - interval '12 months'$$);

insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-04-punt-ai-130', now(), '/privacy')
on conflict do nothing;

update public.platform_implementation_tasks
set status = 'completed', progress = 100, completed_at = now(), updated_at = now()
where title = 'PUNT AI v3: production readiness' and status <> 'completed';

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select v.title, v.description, 'PFIE / PUNT AI', v.status, 'high', v.progress, v.sort_order
from (values
  ('PUNT AI 1.3.0 (beta): feedback replies, admin backlog and answer guidance',
   'Version label, thumbs up/down replies with reasons, admin tasks and review of marked-down answers, owner answer guidance, odds comparison wording.', 'in_progress', 90, -590),
  ('PUNT AI release announcement (1.3.0 beta)',
   'Pop-up, Newsroom article with cover, and service email after the owner approves the screenshot.', 'planned', 0, -589),
  ('PUNT AI streamed answers',
   'Show the answer as it is written to cut the wait.', 'planned', 0, -588)
) as v(title, description, status, progress, sort_order)
where not exists (select 1 from public.platform_implementation_tasks t where t.title = v.title);
