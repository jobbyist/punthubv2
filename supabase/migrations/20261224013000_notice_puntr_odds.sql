-- Terms and Privacy: Puntr sets the odds on every pick, and reads slip photos on its own server.
-- See docs/legal-changelog.md, 24 December 2026.
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-24-puntr-odds', now(), '/terms'),
  ('privacy', '2026-12-24-puntr-odds', now(), '/privacy')
on conflict (kind, version) do nothing;
