-- Terms: Puntr estimates (own odds where Polymarket has none). Privacy choices: the slip kept on the device
-- (`puntr:betslip`). No table, policy or purpose changes. See docs/legal-changelog.md, 24 December 2026.
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-24-betslip', now(), '/terms'),
  ('tracking', '2026-12-24-betslip', now(), '/cookies')
on conflict (kind, version) do nothing;
