-- Simple score Mini-Leagues release (Fri 8 Jan 2027): DRAFTS ONLY.
-- Do not publish the article, create the pop-up or send the email until the owner approves the screenshots.
-- When approved: set the article to PUBLISHED with published_at '2027-01-08 07:00:00+02' (a future published_at keeps
-- the article, pop-up and bell hidden until then), add the pop-up below with the same published_at, then send the
-- service email from Admin > Emails on 8 Jan. Publishing creates its own bell notification: keep only the pop-up one.
-- The giveaway is not mentioned: counsel has not yet confirmed Simple score leagues qualify (legal changelog, 19 Dec).

insert into public.newsroom_articles
  (slug, title, excerpt, body, cover_image_url, og_image_url, category, status, seo_title, seo_description)
values (
  'simple-score-mini-leagues',
  E'New in Mini-Leagues: Simple score',
  E'Start a Mini-League where everyone guesses the score of each match: 3 points for the exact score, 2 for the right result and goal difference, 1 for the right result. No odds needed. Free, 18+.',
  E'## Bring the office pool to Puntr\nMini-Leagues now have a second way to play. Start a league with Simple score and everyone guesses the score of each match, like the office pool or the family WhatsApp group already does. You don''t need to know anything about odds or markets: just the score.\n\n![A Simple score match card on Puntr: two steppers for the home and away goals, locked at kick-off](/newsroom/simple-score-mini-leagues.png)\n\n## How scoring works\nEvery match scores 3, 2 or 1 point:\n- **3 points** for the exact score.\n- **2 points** for the right result and the right goal difference (say 1-0 when it ends 2-1, or 1-1 when it ends 0-0).\n- **1 point** for the right result only.\n\nIt''s the full-time score after 90 minutes. Postponed and cancelled matches don''t count. You rank once three of your scores have settled, and ties are split on exact scores, then right results.\n\n![The Simple score points table: 3 for the exact score, 2 for the right result and goal difference, 1 for the right result](/newsroom/simple-score-scoring.png)\n\n## Fill in the week in a minute\nEvery Simple score league has a Scores tab with the week''s matches, grouped by day. Tap the plus and minus buttons and your score saves as you go. You can change or clear it until kick-off, when it locks. After kick-off you see everyone''s scores for that match, and the points they scored once the result is in. You can also enter your score from the match page, and the home page reminds you when matches in the next two days still need a score.\n\n![The Scores tab of a Simple score league: this week''s matches with steppers, and a finished match showing the final score and points](/newsroom/simple-score-scores-tab.png)\n\n## Just for your league\nSimple score guesses stay inside your league. They are not picks, so they never count on your public record, accuracy, leaderboards or Tipster Support. Your normal picks at odds still build your record, and you can be in a Simple score league and a Puntr scoring league at the same time.\n\n## Start a Simple score league\n1. Open Mini-Leagues and start a league.\n2. Under "How will you score?", choose Simple score.\n3. Choose 1 to 3 competitions, for example the Betway Premiership and the Premier League.\n4. Share the invite link on WhatsApp.\n\nCaptains of an existing league can switch it to Simple score until its first match kicks off. After that, start a new league for your score game.\n\n![Starting a Mini-League with Simple score and two competitions chosen](/newsroom/simple-score-start.png)\n\n[Start a Mini-League](/leagues)\n\nMini-Leagues are free, with no entry fee, no stakes, no prizes and no money. The weekly PuntPoints bonuses for leagues with 4 or more ranked members apply to Simple score leagues too. Puntr never takes bets. 18+ only. National Responsible Gambling Programme helpline: 0800 006 008.',
  'https://puntr.co.za/newsroom/simple-score-mini-leagues.png', 'https://puntr.co.za/newsroom/simple-score-mini-leagues.png',
  'product', 'DRAFT',
  'New in Mini-Leagues: Simple score | Puntr',
  'Guess the score of each match with your mates: 3 points for the exact score, 2 for the right result and goal difference, 1 for the right result. Free, 18+.'
)
on conflict (slug) do nothing;

insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status)
select 'Simple score Mini-Leagues', 'service', 'all', 'resend',
  'New in Mini-Leagues: guess the score',
  E'Bring the office pool to Puntr',
  E'Mini-Leagues now have a second way to play: **Simple score**.\n\n![A Simple score match card on Puntr with steppers for the home and away goals](/newsroom/simple-score-mini-leagues.png)\n\nStart a league, choose up to 3 competitions, and everyone guesses the score of each match. No odds needed.\n\n**3 points** for the exact score, **2** for the right result and goal difference, **1** for the right result.\n\n![The Simple score points table: 3 for the exact score, 2 for the right result and goal difference, 1 for the right result](/newsroom/simple-score-scoring.png)\n\n**Quick to fill in.** The new Scores tab lists the week''s matches. Tap to save, and change your score until kick-off. After kick-off you see everyone''s scores.\n\n![The Scores tab of a Simple score league with this week''s matches and a finished match](/newsroom/simple-score-scores-tab.png)\n\n**Just for your league.** Score guesses never count on your public record. Your normal picks still build it.\n\nStart a league, choose Simple score and share the link on WhatsApp.\n\n![Starting a Mini-League with Simple score and two competitions chosen](/newsroom/simple-score-start.png)\n\nMini-Leagues are free, with no stakes, no prizes and no money. Puntr never takes bets. 18+ only. National Responsible Gambling Programme helpline: 0800 006 008.',
  'Start a league', 'https://puntr.co.za/newsroom/simple-score-mini-leagues', 'draft'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Simple score Mini-Leagues');

insert into public.release_comms (release, channel, title, status, notes, sort_order) values
  ('Simple score Mini-Leagues', 'newsroom', 'Newsroom article: New in Mini-Leagues: Simple score', 'ready', 'DRAFT, slug simple-score-mini-leagues. Schedule for 8 Jan 2027 07:00 SAST after owner approval.', 50),
  ('Simple score Mini-Leagues', 'popup', 'Pop-up: New in Mini-Leagues: Simple score', 'ready', 'Insert with published_at 8 Jan 2027 07:00 SAST once the article is scheduled; Take a look links to the article.', 51),
  ('Simple score Mini-Leagues', 'email', 'Service email: New in Mini-Leagues: guess the score', 'ready', 'Draft campaign "Simple score Mini-Leagues". Send on 8 Jan after the owner approves the screenshot.', 52)
on conflict do nothing;

-- Pop-up to add once the article is scheduled (owner approval first):
-- insert into public.notifications (title, message, category, target_url, newsroom_article_id, audience, published_at, popup_until)
-- select 'New in Mini-Leagues: Simple score',
--   'Guess the score of each match with your mates. 3 points for the exact score, no odds needed. Free, 18+.',
--   'Product Development', '/newsroom/simple-score-mini-leagues', a.id, 'all', a.published_at, a.published_at + interval '14 days'
-- from public.newsroom_articles a where a.slug = 'simple-score-mini-leagues' and a.status = 'PUBLISHED'
-- on conflict (newsroom_article_id) do nothing;
