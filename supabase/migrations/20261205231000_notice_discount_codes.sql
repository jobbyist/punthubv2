insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-05-discount', now(), '/terms'),
  ('privacy', '2026-12-05-discount', now(), '/privacy')
on conflict (kind, version) do nothing;
