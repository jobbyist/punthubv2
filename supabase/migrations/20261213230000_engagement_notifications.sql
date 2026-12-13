-- Job 9 (Platform Updates 1190): engagement notifications on the existing feature set.
-- Ships with everything OFF: live alerts are off by default for every member and switched off in Admin > System,
-- and the three emails are drafts. Nothing here sends to members. Live alerts only report a live, unofficial score:
-- they never touch picks, grading, PFIE settlement or the hash-chained pick log.

-- 1. Member opt-in (default off) lives in notification_preferences, beside push_enabled and the categories.
alter table public.notification_preferences
  add column if not exists live_score_alerts boolean not null default false;

-- 2. Consent purpose, recorded in consent_records through record_consent('live_score_alerts', ...).
alter table public.consent_records drop constraint if exists consent_records_purpose_check;
alter table public.consent_records add constraint consent_records_purpose_check check (purpose in
  ('terms','privacy_notice','marketing_email','marketing_whatsapp','analytics','affiliate_tracking','push_notifications','pfie_learning','punt_ai_chat','live_score_alerts'));

-- 3. Admin switch (starts OFF) next to the live-score kill switch.
alter table public.live_score_settings add column if not exists alerts_enabled boolean not null default false;
grant update (alerts_enabled) on public.live_score_settings to authenticated;

-- 4. Last score the alert job saw per fixture, so each goal and each full time alerts once. Service role only.
create table if not exists public.live_score_alert_state (
  fixture_id uuid primary key references public.fixtures (id) on delete cascade,
  home_score smallint not null,
  away_score smallint not null,
  state text not null,
  updated_at timestamptz not null default now()
);
alter table public.live_score_alert_state enable row level security;
revoke all on public.live_score_alert_state from anon, authenticated;
grant all on public.live_score_alert_state to service_role;

-- 5. Privacy notice version (live alerts add: a consent record, a preference, push delivery of a live score).
insert into public.notice_versions (kind, version, effective_at, url)
values ('privacy', '2026-12-13-live-alerts', now(), '/privacy')
on conflict do nothing;

-- 6. Release material, all held back until the owner approves the email screenshots.
--    The Newsroom article is a DRAFT (publishing it creates its own bell notification, so it is published with the release).
insert into public.newsroom_articles
  (slug, title, excerpt, body, cover_image_url, og_image_url, category, status, seo_title, seo_description)
values ('live-goal-alerts', 'Goal and full-time alerts, if you want them',
  'Opt in to live, unofficial push alerts for matches you have a pick on or follow. Off by default. 18+. T&Cs apply.',
  E'## Live alerts, only if you switch them on\nOpen Account, then Notifications, and turn on live goal and full-time alerts. You get a push alert when a goal goes in or a match ends, only in matches where you have an ungraded pick or follow a team. At most 6 a day, and your quiet hours are respected.\n\n## Live and unofficial\nScores come from third-party feeds and may be delayed or corrected. An alert is never the official result and never says a pick won or lost. Picks are graded only once the final result is verified.\n\n## Your choice\nThis is off until you turn it on, and you can turn it off at any time in Account. It needs push notifications to be on.\n\n18+ only. T&Cs apply. National Responsible Gambling Programme helpline: 0800 006 008.',
  'https://puntr.co.za/newsroom/live-goal-alerts.png', 'https://puntr.co.za/newsroom/live-goal-alerts.png',
  'product', 'DRAFT', 'Goal and full-time alerts | Puntr',
  'Opt in to live, unofficial push alerts for matches you have a pick on or follow. Off by default.')
on conflict (slug) do nothing;

-- 7. Email drafts for Admin > Emails. status = draft: nothing queues or sends until an admin sends them.
insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status, notes)
select 'Update: live goal alerts', 'service', 'all', 'resend', 'New on Puntr: optional live goal alerts', 'Live goal and full-time alerts, if you want them',
  E'You can now opt in to a push alert when a goal goes in or a match ends.\n\n• Only for matches where you have an ungraded pick or follow a team\n\n• Off until you switch it on in Account, and at most 6 a day\n\n• Live and unofficial: scores may be delayed or corrected and are never the official result. An alert never says a pick won or lost; picks are graded once the final result is verified\n\nPush notifications need to be on for alerts to reach you.',
  'Choose your alerts', 'https://puntr.co.za/account?utm_source=email&utm_medium=lifecycle&utm_campaign=live_alerts', 'draft',
  'DRAFT. Owner approves the screenshot first. Send as a service update only after the live alert switch is on in Admin > System.'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Update: live goal alerts');

insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status, notes)
select 'Weekly: your Puntr week', 'marketing', 'all', 'resend', 'Your Puntr week: fixtures, your record, what is next', 'Your week on Puntr',
  E'A short look at the week ahead.\n\n• This week''s football: Betway Premiership, EPL, UCL and more. Lock a pick before kick-off\n\n• Your record is built only from verified results. Open your profile to see it\n\n• Live scores show on the Live Scores page while matches are on. They are live and unofficial\n\nPredict smarter. Prove it.',
  'See this week''s fixtures', 'https://puntr.co.za/fixtures?utm_source=email&utm_medium=lifecycle&utm_campaign=weekly_digest', 'draft',
  'DRAFT. Weekly digest, marketing opt-in only, priority 5. Sent in batches within the daily email budget.'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Weekly: your Puntr week');

insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status, notes)
select 'Winback: it has been a while', 'marketing', 'all', 'resend', 'Still here when you are ready', 'It has been a while',
  E'We have not seen a pick from you for a few weeks.\n\n• Football is on every week: Betway Premiership, EPL, UCL and more\n\n• Your earlier picks and your verified record are still on your profile\n\n• Locking a pick takes under a minute, and there is no pressure to play\n\nIf you would rather take a break, Account has tools for that, and you can switch these emails off at any time.',
  'Open Puntr', 'https://puntr.co.za/predictions?utm_source=email&utm_medium=lifecycle&utm_campaign=winback', 'draft',
  'DRAFT. Once per lapsed member (21 days, no pick), marketing opt-in only, priority 7, never to members on a break.'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Winback: it has been a while');

-- 8. Platform Updates.
update public.platform_implementation_tasks
set status = 'in_progress', progress = 70, updated_at = now()
where sort_order = 1190;
