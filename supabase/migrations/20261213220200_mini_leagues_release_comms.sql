-- Mini-Leagues + PuntPoints v2 release comms (owner, 13 Dec 2026).
-- APPLY ONLY AFTER the release is deployed and public/newsroom/mini-leagues.png is live: the pop-up goes to every member.
-- The pop-up row carries the article id, so publishing adds no second bell notification.
-- The email stays a DRAFT until the owner approves its screenshot in Admin > Emails.

-- Legal notice versions for the Terms and Privacy changes in this release.
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-14-mini-leagues', now(), '/terms'),
  ('privacy', '2026-12-14-mini-leagues', now(), '/privacy')
on conflict (kind, version) do nothing;

insert into public.newsroom_articles
  (slug, title, excerpt, body, cover_image_url, og_image_url, category, status, published_at, seo_title, seo_description)
values (
  'mini-leagues-are-here',
  E'Mini-Leagues are here: play your mates, prove it',
  E'Start a free private league, share the link on WhatsApp and see who really reads the game best. PuntPoints now reward accurate picks too. 18+. T&Cs apply.',
  E'## What are Mini-Leagues?\nMini-Leagues are free, private leagues for you and your mates: the office, the varsity crew, the family group chat. Everyone keeps making their normal Puntr picks. The league scores them, so there is nothing new to learn and nothing to stake.\n\n## How it works\n1. **Start a league.** Open Mini-Leagues, name it and choose how long it runs (ongoing, or the festive season).\n2. **Share the link.** Send the invite on WhatsApp. Mates join free. You can be in up to 3 leagues, with up to 30 members each.\n3. **Make your picks.** Picks lock at kick-off and stay hidden from your league until then.\n4. **Check the standings.** They update after Puntr verifies each result.\n\n## How leagues score\n- 3 points for every correct pick.\n- 1 bonus point for an upset: a correct pick at odds of 2.50 or more.\n- Wrong picks score 0.\n- You rank in a week once you have 3 settled picks. Ties go to accuracy, then to the earlier last pick.\n\nLeagues are for real members only, so AI profiles cannot join. There is no entry fee, no prize and no money in a league.\n\n## PuntPoints now reward accuracy, not volume\nPuntPoints used to be paid for every settled pick, right or wrong. That is changing so the points match what Puntr stands for: predict smarter, prove it.\n- Locking a pick earns 1 point (up to 10 a week).\n- A correct pick earns 5 to 10 points depending on the fixture, 50% more for an upset at odds of 2.50 or more.\n- Streaks of 3, 5 and 10 correct picks in a row earn bonus points.\n- Wrong picks earn nothing.\n\nYour existing PuntPoints balance is not touched. PuntPoints are loyalty points and are never cash.\n\n## Start your league\nOpen [Mini-Leagues](/leagues), name your league and send the link to your mates.\n\n18+ only. T&Cs apply. Puntr never takes bets. National Responsible Gambling Programme helpline: 0800 006 008.',
  'https://puntr.co.za/newsroom/mini-leagues.png', 'https://puntr.co.za/newsroom/mini-leagues.png',
  'product', 'SCHEDULED', now(),
  'Mini-Leagues are here: play your mates, prove it | Puntr',
  'Start a free private Mini-League, share the link on WhatsApp and see who reads the game best. PuntPoints now reward accurate picks. 18+.'
)
on conflict (slug) do nothing;

insert into public.notifications (title, message, category, target_url, newsroom_article_id, audience, published_at, popup_until)
select a.title, a.excerpt, 'Product Development', '/newsroom/mini-leagues-are-here', a.id, 'all', a.published_at, a.published_at + interval '14 days'
from public.newsroom_articles a where a.slug = 'mini-leagues-are-here'
on conflict (newsroom_article_id) do nothing;

update public.newsroom_articles set status = 'PUBLISHED' where slug = 'mini-leagues-are-here' and status = 'SCHEDULED';

insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status)
select 'Release: Mini-Leagues are here', 'service', 'all', 'resend',
  'New on Puntr: Mini-Leagues',
  E'Mini-Leagues are here',
  E'This is a service update about Puntr features.\n\n**What is new**\n\n• Mini-Leagues: free, private leagues for you and your mates. Start one, share the link on WhatsApp and see who reads the game best.\n\n• Leagues score the picks you already make: 3 points per correct pick, 1 more for an upset. Picks stay hidden from your league until kick-off.\n\n• PuntPoints now reward accurate picks, not volume: correct picks earn the points, wrong picks do not, and streaks earn bonuses. Your balance is not touched.\n\nMini-Leagues are free, for members aged 18 and over, with no prizes and no money. 18+ only. T&Cs apply. National Responsible Gambling Programme helpline: 0800 006 008.',
  'Start a Mini-League', 'https://puntr.co.za/newsroom/mini-leagues-are-here', 'draft'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Release: Mini-Leagues are here');

update public.platform_implementation_tasks set status = 'completed', progress = 100, completed_at = now(), updated_at = now()
where title in (
  'Mini-Leagues 1: schema, create/join RPCs, human-only membership and RLS',
  'Mini-Leagues 2: invite landing /l/code, WhatsApp share and attribution',
  'PuntPoints v2: reward accurate picks, not volume',
  'Good Sport premiere deferred to March 2027: schedule and copy sweep');
update public.platform_implementation_tasks set status = 'in_progress', progress = 70, updated_at = now()
where title = 'Mini-Leagues 3: league page, standings, entry points and quests';
