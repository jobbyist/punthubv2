-- Campaign Manager 1 release: legal notice versions and Platform Updates (no pop-up, email or Newsroom article:
-- the owner activates communications manually).
insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-18-signup-attribution', now(), '/privacy'),
  ('cookies', '2026-12-18-signup-attribution', now(), '/cookies')
on conflict (kind, version) do nothing;

update public.platform_implementation_tasks
   set status = 'completed', progress = 100, completed_at = coalesce(completed_at, now()), updated_at = now(),
       description = description || E'\n\nShipped 18 Dec 2026: server-side capture for every sign-up (signup_attribution extended, record_signup_attribution_server), /go/CODE short links (marketing_links.short_code), Admin > Marketing > Measurement sign-ups by source, legal copy 2026-12-18-signup-attribution [attorney review].'
 where title like 'Campaign Manager 1:%' and status <> 'completed';
