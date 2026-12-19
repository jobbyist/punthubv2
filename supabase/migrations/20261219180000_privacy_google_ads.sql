-- Privacy Statement 2026-12-19-google-ads: discloses planned Google AdSense ads (not switched on yet),
-- third-party advertising cookies, Google's partner-sites policy and the ad opt-outs (Google Publisher
-- Policies, privacy disclosures). Owner approval 19 Dec 2026. Nothing new is collected today.

insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-19-google-ads', now(), '/privacy')
on conflict (kind, version) do nothing;

insert into public.legal_review_items (title, area, detail, source_ref, priority, status, sort_order)
select 'Google AdSense: Privacy Statement disclosure and the advertising consent choice',
  'Advertising',
  'Owner approved preparing Puntr for Google AdSense (19 Dec 2026). /privacy section 10 (EN and AF, version 2026-12-19-google-ads) now says Google ads are planned but not on, that an "Advertising" choice in Privacy choices will be added and Google''s code loads only after a member turns it on, that third parties including Google may place and read cookies, and links to Google''s partner-sites policy and the ad opt-outs. Confirm the POPIA basis (consent) for advertising cookies, whether non-personalised ads also need consent, and the wording on Pro members and bookmaker ads.',
  'docs/legal-changelog.md 19 Dec 2026', 'medium', 'open', 0
where not exists (select 1 from public.legal_review_items where title like 'Google AdSense: Privacy Statement%');
