-- Bigger Mini-Leagues, Phase 1: keep published copy true, and draft the Mon 5 Jan 2027 release.
--
-- 1. The published articles that state the old limits (and the scheduled pool-move article) ("up to 3 leagues, with up to 30 members") are corrected
--    in place, because the new limits apply as soon as 20261219160000_mini_league_limits.sql runs.
-- 2. DRAFTS ONLY for the release: do not publish the article, create the pop-up or send the email until the owner
--    approves the screenshots. When approved: set the article to PUBLISHED with published_at
--    '2027-01-05 07:00:00+02' (a future published_at keeps the article, pop-up and bell hidden until then), add the
--    pop-up below with the same published_at, then send the service email from Admin > Emails on 5 Jan.
--    Publishing creates its own bell notification: keep only the pop-up one.
-- The cover (public/newsroom/bigger-mini-leagues.png) and section cards (public/newsroom/sections/office-leagues-*.png)
-- are drawn by scripts/newsroom-assets/section_card.py.

update public.newsroom_articles
   set body = replace(body,
         'You can be in up to 3 leagues, with up to 30 members each.',
         'You can be in up to 10 private leagues, with up to 100 members each. Public leagues don''t count.'),
       updated_at = now()
 where slug = 'mini-leagues-are-here'
   and body like '%You can be in up to 3 leagues, with up to 30 members each.%';

update public.newsroom_articles
   set body = replace(body,
         'You can be in up to 3 leagues of up to 30 members.',
         'You can be in up to 10 private leagues of up to 100 members, and public leagues don''t count.'),
       updated_at = now()
 where slug = 'guide-to-puntr'
   and body like '%You can be in up to 3 leagues of up to 30 members.%';

-- The scheduled "Bring your pool over" article (21 Dec) said moved pools hold 30 or 50; they now get 100 like any league.
update public.newsroom_articles
   set body = replace(replace(body,
         'pools hold up to 30 or 50 members',
         'pools hold up to 100 members'),
         'Most pools hold up to 30 members, and bigger pools up to 50. For 51 to 100 people, Puntr''s team raises the limit after you move.',
         'A moved pool holds up to 100 members, the same as any Mini-League. For a bigger group, let Puntr know after you move and our team can raise the limit.'),
       updated_at = now()
 where slug = 'bring-your-pool-over'
   and body like '%Most pools hold up to 30 members, and bigger pools up to 50.%';

insert into public.newsroom_articles
  (slug, title, excerpt, body, cover_image_url, og_image_url, category, status, seo_title, seo_description)
values (
  'bigger-mini-leagues-office',
  E'Bigger Mini-Leagues for your office pool',
  E'You can now be in up to 10 Mini-Leagues, captain up to 5, and bring up to 100 people into each one. Public leagues don''t use a slot. Free, 18+.',
  E'## Room for the whole office\n\nMini-Leagues just got a lot bigger. You can now be in up to **10 Mini-Leagues** (it was 3), captain up to **5**, and each league holds up to **100 members** (it was 30). That''s room for the whole office, the res, the five-a-side group and the family chat, all at once.\n\n![Mini-League limits now: be in 10 leagues, captain 5, up to 100 members a league, and public leagues don''t count](/newsroom/sections/office-leagues-1.png)\n\n## Public leagues don''t use a slot\n\nThe Puntr Festive League and the PSL Season League are open to every member, and they no longer count towards your limit. Join them and still have all 10 places for your own leagues.\n\n## Weekly PuntPoints, kept fair\n\nLeagues with 4 or more ranked members still earn weekly PuntPoints: +5 when you make 3 or more picks, and +25 for the week''s winner. With more leagues, these are now paid for your **best 3 leagues each week**, and for **one league win a week**. That keeps the bonus about playing well, not about joining as many leagues as possible.\n\n![Weekly league PuntPoints: +5 for 3 or more picks in your best 3 leagues, +25 for one league win a week, from 4 ranked members](/newsroom/sections/office-leagues-2.png)\n\n## Start your office league\n\n1. Open Mini-Leagues and start a league. Name it after the team, the floor or the office.\n2. Share the invite link on WhatsApp, Teams or email. Everyone joins free.\n3. Make your normal picks. Picks lock at kick-off and stay hidden from your league until then.\n4. Check the standings after each verified result.\n\nAlready running a pool somewhere else? Use **Bring your pool** on the Mini-Leagues page to move it over in one tap.\n\n![Mini-Leagues in four steps: start a league, share the link, make your picks and check the standings](/newsroom/sections/mini-leagues-1.png)\n\n[Start a Mini-League](/leagues)\n\n## Good to know\n\nMini-Leagues are free, with no entry fee, no stakes, no prizes and no money. Please don''t use a league to collect money or run a cash pool. Members of a league see each other''s usernames and results, and your picks stay hidden until kick-off. Puntr never takes bets. 18+ only. National Responsible Gambling Programme helpline: 0800 006 008.',
  'https://puntr.co.za/newsroom/bigger-mini-leagues.png', 'https://puntr.co.za/newsroom/bigger-mini-leagues.png',
  'product', 'DRAFT',
  'Bigger Mini-Leagues for your office pool | Puntr',
  'Be in up to 10 Mini-Leagues and bring up to 100 people into each one. Public leagues don''t count. Free, 18+.'
)
on conflict (slug) do nothing;

insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status)
select 'Bigger Mini-Leagues for offices', 'service', 'all', 'resend',
  'Mini-Leagues now fit the whole office',
  E'Bigger Mini-Leagues for your office pool',
  E'Mini-Leagues just got bigger. You can now be in up to **10 Mini-Leagues**, captain up to **5**, and bring up to **100 people** into each one.\n\n![Mini-League limits now: be in 10 leagues, captain 5, up to 100 members a league, and public leagues don''t count](/newsroom/sections/office-leagues-1.png)\n\n**Public leagues don''t use a slot.** The Festive League and the PSL Season League no longer count, so all 10 places are yours.\n\n**Weekly PuntPoints stay fair.** League PuntPoints are paid for your best 3 leagues each week, and for one league win a week.\n\n![Weekly league PuntPoints: +5 for 3 or more picks in your best 3 leagues, +25 for one league win a week](/newsroom/sections/office-leagues-2.png)\n\nStart a league for the office, share the link on WhatsApp or Teams, and see who reads the game best.\n\n![Mini-Leagues in four steps: start a league, share the link, make your picks and check the standings](/newsroom/sections/mini-leagues-1.png)\n\nMini-Leagues are free, with no stakes, no prizes and no money. Puntr never takes bets. 18+ only. National Responsible Gambling Programme helpline: 0800 006 008.',
  'Start a league', 'https://puntr.co.za/newsroom/bigger-mini-leagues-office', 'draft'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Bigger Mini-Leagues for offices');

insert into public.release_comms (release, channel, title, status, notes, sort_order)
select v.* from (values
  ('Bigger Mini-Leagues for offices', 'newsroom', 'Newsroom article: Bigger Mini-Leagues for your office pool', 'ready', 'DRAFT, slug bigger-mini-leagues-office. Schedule for Mon 5 Jan 2027 07:00 SAST after owner approval.', 60),
  ('Bigger Mini-Leagues for offices', 'popup', 'Pop-up: Bigger Mini-Leagues for your office pool', 'ready', 'Insert with published_at 5 Jan 2027 07:00 SAST once the article is scheduled; Take a look links to the article.', 61),
  ('Bigger Mini-Leagues for offices', 'email', 'Service email: Mini-Leagues now fit the whole office', 'ready', 'Draft campaign "Bigger Mini-Leagues for offices". Send on 5 Jan after the owner approves the screenshot.', 62)
) as v(release, channel, title, status, notes, sort_order)
where not exists (select 1 from public.release_comms r where r.release = v.release and r.channel = v.channel);

-- Pop-up to add once the article is scheduled (owner approval first):
-- insert into public.notifications (title, message, category, target_url, newsroom_article_id, audience, published_at, popup_until)
-- select 'Bigger Mini-Leagues for your office pool',
--   'Be in up to 10 Mini-Leagues, with up to 100 members each. Public leagues don''t count. Free, 18+.',
--   'Product Development', '/newsroom/bigger-mini-leagues-office', a.id, 'all', a.published_at, a.published_at + interval '14 days'
-- from public.newsroom_articles a where a.slug = 'bigger-mini-leagues-office' and a.status = 'PUBLISHED'
-- on conflict (newsroom_article_id) do nothing;
