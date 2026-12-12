-- Founding Member sign-ups are closed (owner decision, 13 Dec 2026). Front-end clean-up release.
-- No schema change and no change to Founding Member numbers, badges, credits or entitlements.

-- 1. New Terms and Privacy versions (Founding sign-ups closed; early-access list closed).
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-13-founding-closed', now(), '/terms'),
  ('privacy', '2026-12-13-founding-closed', now(), '/privacy')
on conflict (kind, version) do nothing;

-- 2. /founding now redirects home and the Annual Pass lives on /pricing#annual-pass: repoint old bell links.
update public.notifications
set target_url = case when target_url like '%#annual-pass' then '/pricing#annual-pass' else '/' end
where target_url like '/founding%' or target_url like 'https://puntr.co.za/founding%';
