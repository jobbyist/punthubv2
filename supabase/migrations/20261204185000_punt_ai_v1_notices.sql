insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-04-punt-ai-v1', now(), '/privacy'),
  ('terms', '2026-12-04-punt-ai-v1', now(), '/terms')
on conflict (kind, version) do nothing;
