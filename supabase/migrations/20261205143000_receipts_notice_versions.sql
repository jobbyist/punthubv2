insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-05-receipts', now(), '/privacy'),
  ('terms', '2026-12-05-receipts', now(), '/terms')
on conflict (kind, version) do nothing;
