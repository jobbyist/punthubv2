-- Privacy choices (/cookies) lists the browser storage that keeps the slip being built (`puntr:betslip`). No table,
-- policy or purpose changes. See docs/legal-changelog.md, 24 December 2026.
insert into public.notice_versions (kind, version, effective_at, url) values
  ('tracking', '2026-12-24-betslip', now(), '/cookies')
on conflict (kind, version) do nothing;
