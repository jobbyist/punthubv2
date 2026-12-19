-- Session 1 (owner approved 19 Dec 2026): Admin > Project Rules, and clean-up of duplicate fixtures.

-- 1. Project Rules: the owner's strict rules for Puntr, read before every implementation task.
create table if not exists public.project_rules (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 160),
  body text not null check (char_length(body) between 3 and 4000),
  category text not null default 'process'
    check (category in ('brand','copy','legal','database','release','process','retroactive','social')),
  severity text not null default 'guardrail' check (severity in ('guardrail','standard','reminder')),
  -- Only active rules bind. 'proposed' rules are recommendations waiting for the owner to switch them on.
  active boolean not null default true,
  source text not null default 'owner' check (source in ('owner','repo','recommended')),
  decided_on date,
  sort_order integer not null default 1000,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists project_rules_order_idx on public.project_rules (active desc, category, sort_order);
alter table public.project_rules enable row level security;
revoke all on public.project_rules from anon;
revoke all on public.project_rules from authenticated;
grant select, insert, update, delete on public.project_rules to authenticated;
grant all on public.project_rules to service_role;
drop policy if exists project_rules_admin_all on public.project_rules;
create policy project_rules_admin_all on public.project_rules for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.touch_project_rules() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists project_rules_touch on public.project_rules;
create trigger project_rules_touch before update on public.project_rules
  for each row execute function public.touch_project_rules();

insert into public.project_rules (title, body, category, severity, active, source, decided_on, sort_order)
select v.title, v.body, v.category, v.severity, v.active, v.source, v.decided_on::date, v.sort_order
from (values
 ('Matchday Hub, never Predictions', 'Discover is always called "Matchday Hub" unless the owner says otherwise. The hub must never be called "Predictions". The bottom navigation tab is just "Matchday".', 'brand', 'guardrail', true, 'owner', '2026-12-13', 10),
 ('PUNT AI is the name for every AI feature', 'All AI features on the platform sit under the PUNT AI name (PuntPicks is a PUNT AI feature). PUNT AI covers football only.', 'brand', 'guardrail', true, 'owner', '2026-12-13', 20),
 ('Never use the Sparkles icon', 'The Sparkles icon is not used anywhere on the platform. PUNT AI uses its own logo and mark.', 'brand', 'guardrail', true, 'owner', '2026-12-13', 30),
 ('Rounded corners everywhere', 'Use the radius tokens (rounded-lg, rounded-xl, rounded-2xl, card-surface). Never rounded-none or a square card, panel, banner or button. This replaces the earlier square-corner style.', 'brand', 'guardrail', true, 'owner', '2026-12-19', 40),
 ('Feature pages open with FeatureHero and their own logo', 'PuntPicks, PuntPoints, PUNT AI, Mini-Leagues, Duels, Tipster Support and any new feature open with FeatureHero carrying the feature''s own FeatureLogo.', 'brand', 'standard', true, 'owner', '2026-12-19', 50),
 ('Introduce features with strong branding and retire old entry points', 'Every new feature ships with strong branding and strategic entry points. Entry points that no longer help members, or that the new feature replaces, are retired in the same release. PuntPoints branding is as strong as PuntPicks.', 'brand', 'guardrail', true, 'owner', '2026-12-13', 60),
 ('Distinct icons for Mini-Leagues and Brand Ambassadors', 'Mini-Leagues and Brand Ambassadors must never share an icon. Live Scores sits under the Matchday tab.', 'brand', 'standard', true, 'owner', '2026-12-15', 70),
 ('Never imply profit', 'No "earn more", "win money", "sure", "guaranteed", "value bet" or "#1". Keep 18+ and the 0800 006 008 helpline on every page (through RgNotice).', 'copy', 'guardrail', true, 'repo', null, 100),
 ('Mini-Leagues copy: giveaway, not "no prizes"', 'Never say Mini-Leagues have "no prize" or "no prizes". Say "free to play" or "no entry fee and no money". The monthly voucher giveaway rules are at /terms#giveaway. The PSL Season League does not count for the giveaway.', 'copy', 'guardrail', true, 'owner', '2026-12-19', 110),
 ('No raw translation keys', 'Add every key to en-ZA and af in the same commit as the code that uses it. Search every use when renaming a key, including template keys. translation-keys.test.ts must pass and is never weakened.', 'copy', 'guardrail', true, 'owner', '2026-12-05', 120),
 ('Legal pages move with the product', 'Any PR that changes what the platform collects, stores, shows, sends or promises updates /terms, /privacy, /cookies, /affiliate-disclosure and /refunds as needed, the notice_versions rows, and docs/legal-changelog.md, and marks uncertain items [attorney review].', 'legal', 'guardrail', true, 'repo', null, 200),
 ('POPIA: collect the least', 'No tracker or non-essential cookie before consent. Never send personal data to Firecrawl, Gemini or any AI service. Record consent in consent_records. Never claim something the product does not do.', 'legal', 'guardrail', true, 'repo', null, 210),
 ('Every schema change is a migration with RLS', 'New SQL file in supabase/migrations named <UTC timestamp>_<slug>.sql, RLS on every table, types.ts regenerated after applying. Never edit generated Supabase files except types.ts.', 'database', 'guardrail', true, 'repo', null, 300),
 ('The pick log is hash-chained: never repoint or delete picks', 'Duplicate or phantom fixtures are fixed by reconciling their result so settlement grades the picks, or by archiving a row that has no picks, duels or other children. Picks are never moved between fixtures.', 'database', 'guardrail', true, 'owner', '2026-12-19', 310),
 ('Every release is announced', 'Pop-up notification, email update (screenshot approved by the owner before it is sent) and a Newsroom article in Product development with a cover image. Emails and Newsroom articles carry images between paragraphs and sections.', 'release', 'standard', true, 'owner', '2026-12-19', 400),
 ('After a PUNT AI release add a quality question set', 'Add a new release value in punt_ai_quality_checks by migration, and review checked answers in Admin > PUNT AI before planning the next release.', 'release', 'standard', true, 'owner', '2026-12-05', 410),
 ('Local checks, not GitHub Actions', 'bun run lint, typecheck, test and build must pass locally before merging. Do not use or wait for GitHub Actions for code tasks.', 'process', 'guardrail', true, 'owner', '2026-12-04', 500),
 ('Every task is tracked in Platform Updates and mvp.md', 'Each task started or finished is an implementation task in Admin > Platform Updates, kept in step with mvp.md. A task is not done until both match.', 'process', 'guardrail', true, 'owner', '2026-12-19', 510),
 ('Read Project Rules before every task', 'Before planning or building, read every active rule in this table (Admin > Project Rules). If a request conflicts with an active rule, say so and ask the owner before building.', 'process', 'guardrail', true, 'owner', '2026-12-19', 520),
 ('AI profiles: small tags, never in private leagues, tracked separately', 'AI profiles cannot join private leagues. Their tags are small and not prominent. Their activity is tracked separately from human activity in admin. AI picks stay off human leaderboards.', 'social', 'guardrail', true, 'owner', '2026-12-12', 600),
 ('Badges go to the top 3 in public leagues and pick accuracy, AI profiles included', 'Community badges are awarded to the top 3 performers in public leagues and on pick-accuracy results, for human and AI profiles, never from private-league participation.', 'social', 'standard', true, 'owner', '2026-12-19', 610),
 ('Post-merge sweep of copy and entry points', 'After every merge or migration, sweep navigation, entry points, pop-ups, emails, Newsroom, legal and website copy, for signed-in and signed-out members, so every page matches the code.', 'retroactive', 'guardrail', false, 'recommended', null, 700),
 ('Retire what a feature replaces', 'When a feature replaces an older one, remove or redirect its old links, banners, quests and copy in the same PR.', 'retroactive', 'standard', false, 'recommended', null, 710),
 ('Every feature has copy for every audience', 'Write the guest, new member, active member and Puntr Pro versions of each feature''s entry points and copy, and check the signed-out view of the page.', 'retroactive', 'standard', false, 'recommended', null, 720),
 ('Privacy-sensitive social features need safety controls', 'Messaging, follows, profiles and invites ship with privacy settings, block and report, rate limits, 18+ checks and no AI profiles, and are flagged [attorney review].', 'social', 'guardrail', false, 'recommended', null, 730),
 ('New behaviour is tracked in analytics', 'Features that change AI, follow, league or message behaviour add their analytics events in the same PR and appear in Admin > Analytics.', 'process', 'standard', false, 'recommended', null, 740)
) as v(title, body, category, severity, active, source, decided_on, sort_order)
where not exists (select 1 from public.project_rules r where r.title = v.title);

-- 2. Duplicate fixtures: the same match stored under two spellings (AZ and AZ Alkmaar, Dundee Utd and Dundee United,
-- N.E.C., Beer-Sheva, Sheffield Utd, West Brom). Only rows with NO children of any kind are archived (reversible, logged);
-- rows that hold picks, duels or results stay and are reconciled by settlement now that the spellings match.

do $$
declare
  candidate uuid;
  r record;
  refs bigint;
  total bigint;
  removed int := 0;
  ids uuid[] := array[
    '3dbf511f-e899-42a4-83dc-046ce20b1cf0', -- Ararat-Armenia v N.E.C. (kick-off 20:00 was wrong; b187b8e3 v N.E.C. Nijmegen stays)
    'ab698a03-da45-4493-8cd1-6bd9157a4f53', -- Besiktas v Hapoel Beer-Sheva (a55f7048 stays)
    '93e7cde7-a270-490c-81c1-626190ecad30', -- Sheffield Utd v Southampton (458a1446 stays)
    '385b33dc-29a5-4406-8554-eed3846742bf'  -- Swansea v West Brom (d563bc89 stays; it holds the applied standings)
  ]::uuid[];
begin
  foreach candidate in array ids loop
    total := 0;
    for r in
      select c.conrelid::regclass::text as tbl, a.attname as col
        from pg_constraint c
        join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
       where c.contype = 'f' and c.confrelid = 'public.fixtures'::regclass
         and c.conrelid <> 'public.fixtures_removed_archive'::regclass
    loop
      execute format('select count(*) from %s where %I = $1', r.tbl, r.col) into refs using candidate;
      total := total + refs;
    end loop;
    if total = 0 and exists (select 1 from public.fixtures where id = candidate) then
      insert into public.fixtures_removed_archive
        (id, sport, competition, home, away, kickoff_at, status, home_score, away_score, provider, provider_ref,
         updated_at, pick_points, archived_at, archive_reason)
        select f.id, f.sport, f.competition, f.home, f.away, f.kickoff_at, f.status, f.home_score, f.away_score,
               f.provider, f.provider_ref, f.updated_at, f.pick_points, now(),
               'duplicate of the same match under another team-name spelling (19 Dec 2026)'
          from public.fixtures f where f.id = candidate;
      insert into public.admin_audit_log (action, detail)
        select 'remove:duplicate_fixture',
               jsonb_build_object('fixture_id', f.id, 'provider_ref', f.provider_ref, 'match', f.home || ' v ' || f.away,
                                  'kickoff_at', f.kickoff_at, 'archived_to', 'fixtures_removed_archive',
                                  'approved_by', 'owner, 19 Dec 2026 (fix duplicates)')
          from public.fixtures f where f.id = candidate;
      delete from public.fixtures where id = candidate;
      removed := removed + 1;
    end if;
  end loop;
  raise notice 'duplicate fixtures archived: %', removed;
end $$;

-- 3. Platform Updates: the social, profile and badge programme (owner approved sessions 1 and 2 on 19 Dec 2026).
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select v.title, v.description, v.category, v.status, v.priority, v.progress,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + v.n * 10
from (values
 (1, 'Session 1: Admin > Project Rules tab', 'New project_rules table (admin-only RLS), Admin > Project Rules tab with add, edit, switch on/off, delete and audit log, seeded with the repo and owner rules plus the recommended retroactive-update rules.', 'platform', 'in_progress', 'high', 90),
 (2, 'Session 1: duplicate teams and fixtures (AZ, Dundee Utd, N.E.C.)', 'Team aliases and tests, duplicate-fixture detector, archive of zero-child duplicate rows. Owner decisions pending: phantom Motherwell v Dundee United picks, Porto/Sporting and Bayern/Slavia duplicates that hold duels.', 'bug', 'in_progress', 'critical', 85),
 (3, 'Session 1: PUNT AI chat on mobile, tablet and desktop', 'Stops the iOS zoom on focus (16px input), follows the on-screen keyboard through visualViewport, keeps the composer above the keyboard, rounded side panel on tablet and desktop.', 'bug', 'in_progress', 'critical', 90),
 (4, 'Session 2: member profile page and leaderboard links', 'Weekly leaderboard names link to /u/<username>; profile gets record, followers and following, stats components, motion and a badge slot, mobile first.', 'feature', 'planned', 'high', 0),
 (5, 'Session 3: community badges and Users-tab controls', 'Badges for the top 3 in public leagues and pick accuracy, human and AI profiles, never private leagues; admin controls in the Users tab. Waiting for the owner to approve after checking usage.', 'feature', 'planned', 'high', 0),
 (6, 'Sessions 4 to 7: TO DO checklist, follow requests and invitations, direct messages, PUNT AI duel preview', 'On hold until the owner approves after checking weekly usage. See the implementation plan doc for order and scope.', 'feature', 'planned', 'medium', 0)
) as v(n, title, description, category, status, priority, progress)
where not exists (select 1 from public.platform_implementation_tasks t where t.title = v.title);
