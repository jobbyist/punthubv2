-- Admin > Mobile Apps (owner, 19 Dec 2026): the native app plan (Android first through Google Play, then iOS through
-- the App Store) managed from admin. Strategy report 13 Dec 2026, sections 4.3, 4.5 and 7: releases are gated on the
-- 12 Jan Phase 1 review and the 13 Mar 2027 gate. Admin-only; nothing about members is collected or changed.

create table if not exists public.mobile_app_plan_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('decision', 'account', 'step', 'gate')),
  platform text not null default 'both' check (platform in ('android', 'ios', 'both')),
  title text not null check (char_length(title) between 3 and 160),
  detail text check (detail is null or char_length(detail) <= 2000),
  owner text not null default 'claude' check (owner in ('owner', 'claude')),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'blocked', 'done', 'skipped')),
  decision text check (decision is null or char_length(decision) <= 1000),
  notes text check (notes is null or char_length(notes) <= 2000),
  due_on date,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);
create index if not exists mobile_app_plan_items_sort_idx on public.mobile_app_plan_items (kind, sort);
create index if not exists mobile_app_plan_items_updated_by_idx on public.mobile_app_plan_items (updated_by);

alter table public.mobile_app_plan_items enable row level security;
revoke all on public.mobile_app_plan_items from public, anon, authenticated;
grant select, insert, update, delete on public.mobile_app_plan_items to authenticated;
grant all on public.mobile_app_plan_items to service_role;

drop policy if exists mobile_app_plan_items_admin_read on public.mobile_app_plan_items;
create policy mobile_app_plan_items_admin_read on public.mobile_app_plan_items
  for select to authenticated using (public.is_admin());
drop policy if exists mobile_app_plan_items_admin_insert on public.mobile_app_plan_items;
create policy mobile_app_plan_items_admin_insert on public.mobile_app_plan_items
  for insert to authenticated with check (public.is_admin());
drop policy if exists mobile_app_plan_items_admin_update on public.mobile_app_plan_items;
create policy mobile_app_plan_items_admin_update on public.mobile_app_plan_items
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists mobile_app_plan_items_admin_delete on public.mobile_app_plan_items;
create policy mobile_app_plan_items_admin_delete on public.mobile_app_plan_items
  for delete to authenticated using (public.is_admin());

create or replace function public.mobile_app_plan_items_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;
drop trigger if exists mobile_app_plan_items_touch on public.mobile_app_plan_items;
create trigger mobile_app_plan_items_touch before insert or update on public.mobile_app_plan_items
  for each row execute function public.mobile_app_plan_items_touch();

-- Seed the plan (only once: skipped if any item exists).
insert into public.mobile_app_plan_items (kind, platform, title, detail, owner, due_on, sort)
select v.kind, v.platform, v.title, v.detail, v.owner, v.due_on::date, v.sort
from (values
  -- Decisions (plan section 11)
  ('decision', 'both', 'Account type for both stores', 'Company accounts under Puntr (Pty) Ltd (recommended; needs a D-U-N-S number), or a personal Play account to move faster in January (needs a 12-tester, 14-day closed test).', 'owner', '2026-12-24', 10),
  ('decision', 'android', 'Android release rule', 'Release publicly only at the 12 Jan Phase 1 gate (40 WAP, 35% activation, 10 private leagues, 30 push subscribers, W1 35%+), or set a lower fallback threshold and date.', 'owner', '2027-01-12', 20),
  ('decision', 'both', 'Store payments', 'Google Play Billing and Apple in-app purchase from the first release (recommended), or the first Android release with purchases hidden in the app.', 'owner', '2026-12-28', 30),
  ('decision', 'both', 'Store prices', 'Same rand prices as the website, or slightly higher to cover the 15% store fee.', 'owner', '2026-12-28', 40),
  ('decision', 'both', 'Annual Pass in the apps', 'Sell it as a yearly store subscription, or keep it website-only.', 'owner', '2026-12-28', 50),
  ('decision', 'both', 'PuntPoints and Pro', 'Confirm Pro never earns PuntPoints faster and never affects prize eligibility (both stores require free, equal entry to contests).', 'owner', '2026-12-28', 60),
  ('decision', 'both', 'Bookmaker content in store apps', 'Confirm store apps show no bookmaker ads, affiliate links, booking codes or bookmaker names (Google Play gambling-ads policy; Apple 5.3.4 risk).', 'owner', '2026-12-28', 70),
  -- Accounts and fees (plan section 7)
  ('account', 'both', 'D-U-N-S number for Puntr (Pty) Ltd', 'Free from Dun & Bradstreet; can take up to 30 days. Check first whether Puntr already has one.', 'owner', '2026-12-24', 110),
  ('account', 'android', 'Google Play Console company account', 'US$25 once. Needs the D-U-N-S number, organisation website and phone; payment method check up to 5 days.', 'owner', '2027-01-05', 120),
  ('account', 'android', 'Google payments merchant profile and bank account', 'Receives Play Billing payouts in rand.', 'owner', '2027-01-05', 130),
  ('account', 'android', 'Google Cloud project and service account', 'Free. For the Play Developer API that verifies purchases; linked in Play Console.', 'owner', '2027-01-05', 140),
  ('account', 'ios', 'Apple Developer Program company enrolment', 'US$99 a year. Needs the D-U-N-S number; 1 to 2 weeks.', 'owner', '2027-01-31', 150),
  ('account', 'ios', 'Apple Paid Apps agreement, banking, tax and Small Business Program', 'Needed before in-app purchases can be sold; the Small Business Program sets the 15% fee.', 'owner', '2027-02-07', 160),
  ('account', 'ios', 'Sign in with Apple key and Services ID', 'Free. Added to Supabase auth (Apple guideline 4.8, because Puntr offers Google sign-in).', 'owner', '2027-02-07', 170),
  ('account', 'ios', 'Firebase project for iOS push', 'Free. Only if iOS push goes through Firebase Cloud Messaging.', 'owner', '2027-02-07', 180),
  ('account', 'ios', 'Cloud Mac build access', 'GitHub Actions macOS runners or Codemagic, so no Mac purchase is needed.', 'owner', '2027-02-07', 190),
  ('account', 'both', 'Test devices', 'One Android 13+ phone and one iPhone on a current iOS.', 'owner', '2027-01-05', 200),
  -- Gates (plan section 8)
  ('gate', 'android', 'Phase 1 review: Android public release', '40 WAP, 35% activation, 10 private leagues, 30 push subscribers, W1 35%+ (humans only). If missed: keep the app in closed testing with league captains and review weekly.', 'owner', '2027-01-12', 310),
  ('gate', 'ios', '13 Mar gate: App Store submission', '250 WAP with W4 of 25%+. 75 to 249: iterate 60 days (iOS stays in TestFlight). Under 75: rethink the format and pause iOS.', 'owner', '2027-03-13', 320),
  -- Android build steps (plan sections 3 to 6 and 9)
  ('step', 'both', 'Store-safe mode', 'Server knows a request comes from a store app; hides bookmaker ads, sponsored PUNT AI units, interstitials, affiliate buttons, the Bookmakers directory, tracked redirects and booking codes; odds only as the scoring price with no bookmaker names. RG, 18+ and helpline stay.', 'claude', '2027-01-08', 410),
  ('step', 'android', 'TWA build with Bubblewrap (target Android 16, API 36)', 'Start URL /discover?source=twa, maskable icons, splash, notification delegation.', 'claude', '2027-01-08', 420),
  ('step', 'android', 'Digital Asset Links file', '/.well-known/assetlinks.json on puntr.co.za with the Play app signing fingerprint.', 'claude', '2027-01-08', 430),
  ('step', 'both', 'Platform analytics and attribution', 'Record web, android-app or ios-app on analytics events and sign-up attribution; read the Play install referrer.', 'claude', '2027-01-08', 440),
  ('step', 'android', 'Play Billing products and server verification', 'Digital Goods and Payment Request APIs in Wallet and Pro; server verifies and acknowledges each token within 3 days, grants through the existing credit ledger and Pro entitlement; real-time developer notifications for renewals.', 'claude', '2027-01-08', 450),
  ('step', 'android', 'Push opt-in copy for the app', 'Existing web push works through the TWA; tune the standalone prompt copy; Android 13+ asks permission.', 'claude', '2027-01-08', 460),
  ('step', 'android', 'Internal testing track', 'First signed build uploaded to Play Console internal testing.', 'claude', '2027-01-08', 470),
  ('step', 'android', 'Closed test with 12 to 20 league captains', 'Doubles as the report''s 20 league captains action, and covers the 14-day rule if a personal account is used.', 'owner', '2027-01-06', 480),
  ('step', 'both', 'Privacy notice update for store processors', 'Name Google and Apple as payment processors for store purchases and Firebase for iOS push; legal changelog entry [attorney review].', 'claude', '2027-01-15', 490),
  ('step', 'android', 'Store listing, screenshots, Data safety and content rating', 'Adults-only rating; account deletion web page; privacy policy link.', 'claude', '2027-01-22', 500),
  ('step', 'android', 'Public release with staged rollout', '20% then 100%, with a Newsroom article, pop-up and member email per the release rule. Only after the Phase 1 gate.', 'owner', '2027-01-31', 510),
  -- iOS build steps
  ('step', 'ios', 'Capacitor shell pointing at the live site', 'Thin native shell; store-safe mode applies.', 'claude', '2027-02-14', 610),
  ('step', 'ios', 'Native push through Apple', 'Device-token type on push subscriptions and a second send path in the push endpoint; 3 pushes per matchweek limit.', 'claude', '2027-02-21', 620),
  ('step', 'ios', 'Sign in with Apple and system-browser Google sign-in', 'Google blocks sign-in in embedded web views; return through a universal link.', 'claude', '2027-02-21', 630),
  ('step', 'ios', 'Apple in-app purchase products and server notifications', 'Packs as consumables, Pro as a subscription (Capacitor plugin or RevenueCat).', 'claude', '2027-02-28', 640),
  ('step', 'ios', 'Share sheet and haptics (widget in reserve)', 'Native touches for Apple guideline 4.2; a league-rank widget if the first review pushes back.', 'claude', '2027-02-28', 650),
  ('step', 'both', 'In-app contest rules page with Apple disclaimer', 'Official rules for the Festive League, league prizes and voucher rewards, stating Apple is not a sponsor (5.3.1, 5.3.2).', 'claude', '2027-02-28', 660),
  ('step', 'ios', 'Apple app site association file', 'Universal links for invites, match pages and email links.', 'claude', '2027-02-28', 670),
  ('step', 'ios', 'TestFlight with league captains', 'Build frozen and ready by Derby Week (6 to 13 Mar).', 'owner', '2027-03-06', 680),
  ('step', 'ios', 'App Store submission with review note', 'Free to play, no deposits or wagering, no bookmaker links in the app, prizes funded by Puntr, rules link. Only after the 13 Mar gate.', 'owner', '2027-03-16', 690),
  ('step', 'ios', 'App Store release', 'One rejection round allowed for; release before 31 Mar 2027.', 'owner', '2027-03-31', 700)
) as v(kind, platform, title, detail, owner, due_on, sort)
where not exists (select 1 from public.mobile_app_plan_items);
