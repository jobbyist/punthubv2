insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-05-ambassadors', now(), '/privacy')
on conflict (kind, version) do nothing;
