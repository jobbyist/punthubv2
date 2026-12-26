-- Market Moves, Beat the market and Puntr v the market: the release. Apply right after 20261229060000_market_features.sql,
-- once the pages are live. The article and the email are DRAFTS: nothing here publishes, sends, notifies or switches on.
-- Then: switch the three features on in Admin > Market features, publish the article, add the pop-up at the end of this
-- file, and leave the email in Admin > Emails for the owner to send.

insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-29-market-features', now(), '/terms'),
  ('privacy', '2026-12-29-market-features', now(), '/privacy')
on conflict (kind, version) do nothing;

insert into public.newsroom_articles
  (slug, title, excerpt, body, cover_image_url, og_image_url, category, status, seo_title, seo_description, tags)
values (
  'beat-the-market',
  E'See what the market is thinking, and try to beat it',
  E'See which matches the market is moving on, check whether your early picks were ahead of it, and find out every Tuesday who called the week best. 18+.',
  E'Three new features show you what the market thinks of a match, and how your own call compares. They''re free for every member, and none of them needs a bet.\n\nThe market here is Polymarket, where people around the world trade on results. Its prices read as a chance out of 100, and Puntr already uses them to set the odds on many picks. Now you can watch them move.\n\n## Market Moves: see the odds shift before kick-off\n\n![Market Moves on Puntr: a made-up team''s chance goes from 42% to 45%, next to Puntr''s model and the community](/newsroom/sections/market-moves.png)\n\n[Market Moves](/market-moves) lists every soccer match whose chances have changed by 2 points or more. You see where the chance started and where it is now, with Puntr''s own model and the community''s picks beside it.\n\nSome days the list is short, or empty. Prices often sit still until team news lands.\n\n## Let the moves come to you\n\n![Alert choices on Puntr: 2, 3 or 5 points, and teams you follow or every match](/newsroom/sections/market-alerts.png)\n\nOpen Market Moves and tap **Set up alerts**. Then choose:\n\n- **How big a move:** 2, 3 or 5 points.\n- **Which matches:** the teams you follow, or every match.\n\nYou''ll get at most three alerts a day, and none in your quiet hours or while you''re taking a break.\n\n## Beat the market: were you early?\n\n![Beat the market on Puntr: an example record with 5 of 7 calls ahead of the market](/newsroom/sections/beat-the-market.png)\n\nPick a team at 42%. If the market says 45% at kick-off, you were 3 points ahead. [Beat the market](/beat-the-market) does that sum for each of your picks that has a market price. The final score plays no part in it.\n\nMake five of these picks in a month and you can join the members'' board, which opens once five members qualify. AI tipsters have a board of their own. Your units, PuntPoints and Mini-League scores stay exactly as they are.\n\n## Puntr v the market: who called the week?\n\n![Puntr v the market: an example week with one dot for each match and a score for the market, Puntr''s model and the community](/newsroom/sections/puntr-v-the-market.png)\n\nEvery Tuesday we count who called more results: the market, Puntr''s model or the community. The first full week goes up on [Puntr v the market](/puntr-v-the-market) on Tuesday 5 January.\n\n## Good to know\n\n- **Leagues:** mostly the Premier League, Championship and Scottish Premiership for now. The Betway Premiership has no market prices, so it isn''t in these three.\n- **A move isn''t a tip:** prices move for many reasons, and the market is often wrong.\n- **No trading on Puntr:** we show prices from Polymarket. You can''t buy, sell or deposit here, and Polymarket doesn''t sponsor these pages.\n\n18+ only. If it stops being fun, call the free National Responsible Gambling Programme helpline on 0800 006 008.',
  'https://puntr.co.za/newsroom/market-features.png', 'https://puntr.co.za/newsroom/market-features.png',
  'product', 'DRAFT',
  E'Market Moves and Beat the market: new on Puntr',
  E'See soccer odds shift before kick-off, check if your picks beat the market, and find out each week who called it best. Free for Puntr members. 18+.',
  array['product', 'market-moves', 'beat-the-market', 'soccer']
)
on conflict (slug) do nothing;

insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status)
select 'Release: Market features', 'marketing', 'all', 'resend',
  E'Can you beat the market?',
  E'Can you beat the market?',
  E'The market has a view on this weekend''s soccer. Now you can see it, watch it change and find out if you got there first.\n\n![Market Moves on Puntr: a made-up team''s chance goes from 42% to 45%](/newsroom/sections/market-moves.png)\n\n**Market Moves.** See which matches'' chances have shifted before kick-off, next to Puntr''s own model and the community''s picks. Turn on alerts and we''ll tell you when a team you follow moves, at most three times a day.\n\n![Beat the market on Puntr: an example record with 5 of 7 calls ahead of the market](/newsroom/sections/beat-the-market.png)\n\n**Beat the market.** Pick at 42%, kick off at 45%, and you were 3 points ahead, whatever the score. Five of these picks in a month can put you on the members'' board.\n\n![Puntr v the market: an example week with one dot for each match](/newsroom/sections/puntr-v-the-market.png)\n\n**Puntr v the market.** Every Tuesday: the market, Puntr''s model or the community, and who called the week best. The first full week is out on 5 January.\n\nAll three are free. Prices come from Polymarket and are for information only. A move isn''t a tip, and there''s nothing to buy or trade on Puntr.\n\n18+ only. National Responsible Gambling Programme helpline: 0800 006 008.',
  'See Market Moves', 'https://puntr.co.za/market-moves', 'draft'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Release: Market features');

insert into public.release_comms (release, channel, title, status, notes, sort_order)
select v.release, v.channel, v.title, v.status, v.notes, v.sort_order from (values
  ('Market features', 'newsroom', 'Newsroom article: See what the market is thinking, and try to beat it', 'ready', 'DRAFT, slug beat-the-market. Publish when the three features are switched on.', 90),
  ('Market features', 'popup', 'Pop-up: Can you beat the market?', 'ready', 'Insert once the article is published. The button goes to Market Moves. 14 days.', 91),
  ('Market features', 'email', 'Email: Can you beat the market?', 'ready', 'Draft campaign "Release: Market features". The owner sends it.', 92)
) v(release, channel, title, status, notes, sort_order)
where not exists (select 1 from public.release_comms r where r.release = v.release and r.channel = v.channel);

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Market Moves, Beat the market and Puntr v the market',
       'Three free features on the Polymarket prices Puntr already collects: matches whose chances shift, with alerts; how a pick compares with the market at kick-off, with a monthly board; and a weekly count of who called more results. Each has its own switch in Admin > Market features. No trading, no sponsor.',
       'feature', 'in_progress', 'high', 95,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + 10
where not exists (select 1 from public.platform_implementation_tasks t where t.title = 'Market Moves, Beat the market and Puntr v the market');

-- Pop-up, once the article is published:
-- insert into public.notifications (title, message, category, target_url, newsroom_article_id, audience, published_at, popup_until)
-- select E'Can you beat the market?', E'See which matches are moving, score your early picks and find out who called the week best. Free. 18+.',
--   'Product Development', '/market-moves', a.id, 'all', a.published_at, a.published_at + interval '14 days'
-- from public.newsroom_articles a where a.slug = 'beat-the-market' and a.status = 'PUBLISHED'
-- on conflict (newsroom_article_id) do nothing;
