-- Privacy choices (/cookies) now lists the browser storage that keeps a visitor's tapped picks until they sign up
-- (`puntr:pending-picks`). No table, policy or purpose changes. See docs/legal-changelog.md, 23 December 2026.
insert into public.notice_versions (kind, version, effective_at, url) values
  ('tracking', '2026-12-23-pick-first', now(), '/cookies')
on conflict (kind, version) do nothing;
