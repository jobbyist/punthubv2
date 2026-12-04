-- Major-match campaign drafts and onboarding emails. Nothing here sends: every row starts as a draft.
alter table public.marketing_email_campaigns
  add column if not exists automation_key text
    check (automation_key in ('finish_signup', 'first_pick', 'follow_teams')),
  add column if not exists match_fixture_id uuid references public.fixtures(id) on delete set null,
  add column if not exists send_by timestamptz;
alter table public.marketing_email_campaigns drop constraint if exists marketing_email_campaigns_status_check;
alter table public.marketing_email_campaigns add constraint marketing_email_campaigns_status_check
  check (status in ('draft', 'scheduled', 'sending', 'sent', 'paused', 'cancelled', 'active'));
create unique index if not exists marketing_email_campaigns_automation
  on public.marketing_email_campaigns (automation_key);
create unique index if not exists marketing_email_campaigns_match
  on public.marketing_email_campaigns (match_fixture_id);

insert into public.marketing_email_campaigns
  (name, kind, audience, provider, status, automation_key, subject, heading, content, cta_label, cta_url)
values
  ('Onboarding 1: finish your sign-up', 'service', 'all', 'brevo', 'draft', 'finish_signup',
   'Your Puntr sign-up is one step away', 'Finish setting up your account',
   E'You started creating a Puntr account with this email address but have not finished setting it up.\n\nSign in with the same address to complete the last step. Puntr is for people aged 18 and over.\n\nThis is the only reminder we will send. If you did not start a sign-up or changed your mind, you can ignore this email.',
   'Finish sign-up', 'https://puntr.co.za/join?utm_source=email&utm_medium=lifecycle&utm_campaign=finish_signup'),
  ('Onboarding 2: first pick', 'marketing', 'all', 'brevo', 'draft', 'first_pick',
   'Your first call is waiting', 'Predict smarter. Prove it.',
   E'Your Puntr account is ready, and your record starts with your first pick.\n\nChoose a match, make your call before kick-off and it is time-stamped and graded after the final whistle. Picks are free.\n\nPast results never predict future ones.',
   'Make your first pick', 'https://puntr.co.za/predictions?utm_source=email&utm_medium=lifecycle&utm_campaign=first_pick'),
  ('Onboarding 3: follow your teams', 'marketing', 'all', 'brevo', 'draft', 'follow_teams',
   'Follow your teams on Puntr', 'Keep your teams close',
   E'Follow the clubs you care about to find their fixtures faster and build your picks around the football you watch.\n\nIt takes a few taps, and you can change who you follow at any time.',
   'Choose your teams', 'https://puntr.co.za/teams?utm_source=email&utm_medium=lifecycle&utm_campaign=follow_teams')
on conflict (automation_key) do nothing;

-- Carling Knockout final: date, time and venue as published by news reports of the PSL announcement. The match is
-- not in Puntr's fixtures, so the email must not offer a pick on it.
insert into public.marketing_email_campaigns
  (name, kind, audience, provider, status, subject, heading, content, cta_label, cta_url, send_by)
select 'Match: Pirates v Chiefs, Carling Knockout final', 'marketing', 'all', 'brevo', 'draft',
  'Pirates v Chiefs: the Soweto derby final', 'Predict what''s next. Prove your worth.',
  E'Orlando Pirates v Kaizer Chiefs, Carling Knockout final. Saturday 12 December at 15:30 SAST, Moses Mabhida Stadium, Durban.\n\nWho are you backing to lift the trophy? Follow both clubs on Puntr and sharpen your read on the football around the final.\n\nPast results never predict future ones.',
  'Follow the teams', 'https://puntr.co.za/teams?utm_source=email&utm_medium=lifecycle&utm_campaign=cko_final',
  '2026-12-12T15:30:00+02:00'
where not exists (select 1 from public.marketing_email_campaigns
  where name = 'Match: Pirates v Chiefs, Carling Knockout final');

select cron.unschedule('email-automations') where exists (select 1 from cron.job where jobname = 'email-automations');
select cron.schedule('email-automations', '10 6 * * *', $$select public.invoke_cron('/api/cron/email-automations')$$);

insert into public.notice_versions (kind, version, effective_at, url)
values ('privacy', '2026-12-05-email-automations', now(), '/privacy')
on conflict (kind, version) do nothing;

-- Platform Updates.
update public.platform_implementation_tasks
set status = 'in_progress', progress = 80,
    description = 'Built: daily major-match drafts, Pirates v Chiefs final draft and three onboarding emails, all unsent until approved. Left: BREVO_API_KEY, test send, owner approval of copy.'
where sort_order = 933;
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'PayFast notifications for credits and Pro: signature and cancellation fix',
  'Fixed in code (PR #562). A live R25 test payment is still pending.', 'Bug Fixes & Updates', 'in_progress', 'critical', 90, 943
where not exists (select 1 from public.platform_implementation_tasks where sort_order = 943);
