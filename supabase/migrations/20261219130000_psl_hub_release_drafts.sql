-- Betway Premiership hub release: DRAFTS ONLY (owner asked for drafts, 19 Dec 2026).
-- Do not publish the article, create the pop-up or send the email until the owner approves the screenshots.
-- When approved: publish the article (Admin > Newsroom), then add the pop-up below from Admin > Notifications
-- (or the commented insert), then send the service email from Admin > Emails.
-- Publishing creates its own bell notification: keep only the pop-up one (owner, 4 Dec 2026).

insert into public.newsroom_articles
  (slug, title, excerpt, body, cover_image_url, og_image_url, category, status, seo_title, seo_description)
values (
  'betway-premiership-hub',
  E'Puntr is now the home of the Betway Premiership',
  E'Free PUNT AI previews for every PSL match, league stats and top scorers, past champions, the latest PSL news, the free PSL Season League and a weekly PSL leaderboard. 18+.',
  E'## One home for the PSL\nThe new Betway Premiership hub puts everything PSL in one place: this week''s fixtures, a free PUNT AI preview for every match, league stats, the latest PSL news, the PSL Season League and the weekly PSL leaderboard.\n\n![The Betway Premiership hub on Puntr, with the league logo and this week''s PUNT AI previews](/newsroom/betway-premiership-hub-header.png)\n\n[Open the PSL hub](/competitions/betway-premiership)\n\n## Free PUNT AI previews for every PSL match\nEvery Betway Premiership match now gets a free PUNT AI preview, written up to three days before kick-off: form, team news, head-to-head and what to watch, with the sources it used. You don''t need credits or Puntr Pro to read them, and you can read them before you sign in. Previews are written by AI, can be wrong or out of date, and are never betting tips.\n\n## Attack, defence and top scorers\nSee which teams score and concede the most, counted per match played so a team with a game in hand is compared fairly. A chart and a table show every team''s goals, next to this season''s top scorers from the official PSL site.\n\n![Attack and defence stats on the PSL hub: best and worst attack and defence, and goals for every team](/newsroom/betway-premiership-hub-stats.png)\n\n## Players of the season and past champions\nThe 2025/26 PSL Awards winners sit beside every league champion since 1996/97, with a chart of titles by club. Each list names the source it comes from.\n\n![League winners since 1996/97 on the PSL hub, with titles by club](/newsroom/betway-premiership-hub-champions.png)\n\n## The latest PSL news\nHeadlines from trusted South African and international football sites, refreshed through the day. Each one opens on the publisher''s own site.\n\n![Latest PSL news headlines on the PSL hub, from trusted football sites](/newsroom/betway-premiership-hub-news.png)\n\n## The PSL Season League\nOne free league for every PSL fan, running to the end of the season on 31 May 2027. Join once and your normal Betway Premiership picks count automatically. There is no prize and no money, and it doesn''t count towards your 3 Mini-Leagues.\n\n## This week''s PSL leaderboard\nSee who is reading the PSL best this week, Monday to Sunday, with the same points as Leaderboards.\n\n## Every league, one directory\nThe new [League Directory](/competitions) lists every league and cup on Puntr, with the Betway Premiership first. Tap the star on any league to favourite it and put its matches first on your Matchday card. Favourites are private. You''ll find Leagues and Teams in the site menu, and under Matchday in the bottom bar on your phone.\n\n## How to get started\n1. Open the PSL hub and read this weekend''s previews.\n2. Join the PSL Season League.\n3. Make your picks before kick-off.\n\nPuntr is a free prediction game. Puntr never takes bets. 18+ only. National Responsible Gambling Programme helpline: 0800 006 008.',
  'https://puntr.co.za/newsroom/betway-premiership-hub.png', 'https://puntr.co.za/newsroom/betway-premiership-hub.png',
  'product', 'DRAFT',
  'Puntr is now the home of the Betway Premiership | Puntr',
  'Free PUNT AI previews for every PSL match, attack and defence stats, top scorers, past champions, PSL news, the free PSL Season League and a weekly PSL leaderboard. 18+.'
)
on conflict (slug) do nothing;

insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status)
select 'Betway Premiership hub', 'service', 'all', 'resend',
  'Puntr is now the home of the Betway Premiership',
  E'The home of the PSL is on Puntr',
  E'Everything Betway Premiership now lives in one place on Puntr: the new PSL hub.\n\n**Free PUNT AI previews.** Every PSL match gets a free preview up to three days before kick-off, with form, team news, head-to-head and the sources used. No credits or Puntr Pro needed. Previews are written by AI, can be wrong and are never betting tips.\n\n**League stats.** Best and worst attack and defence, goals for every team, this season''s top scorers, the 2025/26 PSL Awards and every champion since 1996/97.\n\n**The latest PSL news.** Headlines from trusted football sites, each opening on the publisher''s own site.\n\n**The PSL Season League.** One free league for every PSL fan, running to 31 May 2027. Join once and your normal PSL picks count. It doesn''t use one of your 3 Mini-League places.\n\n**A weekly PSL leaderboard.** See who is reading the PSL best each week, Monday to Sunday.\n\n**A League Directory with favourites.** Star the leagues you follow to put their matches first on your Matchday card. Leagues and Teams are now in the menu and under Matchday in the bottom bar.\n\nPuntr never takes bets. 18+ only. National Responsible Gambling Programme helpline: 0800 006 008.',
  'Take a look', 'https://puntr.co.za/newsroom/betway-premiership-hub', 'draft'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Betway Premiership hub');

insert into public.release_comms (release, channel, title, status, notes, sort_order) values
  ('Betway Premiership hub', 'newsroom', 'Newsroom article: Puntr is now the home of the Betway Premiership', 'ready', 'DRAFT, slug betway-premiership-hub. Publish after owner approval.', 40),
  ('Betway Premiership hub', 'popup', 'Pop-up: The home of the PSL is here', 'ready', 'Create after the article is published; Take a look links to the article.', 41),
  ('Betway Premiership hub', 'email', 'Service email: Puntr is now the home of the Betway Premiership', 'ready', 'Draft campaign "Betway Premiership hub". Send after owner approves the screenshot.', 42)
on conflict do nothing;

-- Pop-up to add once the article is published (owner approval first):
-- insert into public.notifications (title, message, category, target_url, newsroom_article_id, audience, published_at, popup_until)
-- select 'The home of the PSL is here',
--   'Free PUNT AI previews, league stats and PSL news for every Betway Premiership fan, plus the free PSL Season League. 18+.',
--   'Product Development', '/newsroom/betway-premiership-hub', a.id, 'all', now(), now() + interval '14 days'
-- from public.newsroom_articles a where a.slug = 'betway-premiership-hub' and a.status = 'PUBLISHED'
-- on conflict (newsroom_article_id) do nothing;
