insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-05-ai-tipsters', now(), '/terms')
on conflict (kind, version) do nothing;
-- Platform Updates: wave 3, and A7 now the receipt email is sending.
update public.platform_implementation_tasks set status = 'completed', progress = 100, completed_at = coalesce(completed_at, now()), updated_at = now()
where title in ('A3 Tipster Support verification incl. labelled AI tipsters',
  'A7 Purchase notifications, PDF receipts, billing history', 'A11 AI participant activity and 50/50 weekly leaderboard');
