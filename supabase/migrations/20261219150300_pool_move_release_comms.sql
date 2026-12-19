-- "Bring your pool over" release comms (owner, 19 Dec 2026): published Monday 21 December 2026 at 12:00 SAST
-- (10:00 UTC). A future published_at keeps the article, pop-up and bell hidden until then (newsroom.ts,
-- whats-new.ts and use-notifications.ts all read published_at <= now).
-- APPLY ONLY AFTER this release is deployed, so the cover and section images are live on puntr.co.za.
-- Images sit between the sections (owner rule for Newsroom articles) and between the email's paragraphs
-- (owner rule for emails, 19 Dec 2026). The pop-up row carries the article id, so publishing adds no second bell
-- notification. The email stays a DRAFT until the owner approves its screenshot and sends it from Admin > Emails.

insert into public.newsroom_articles
  (slug, title, excerpt, body, cover_image_url, og_image_url, category, status, published_at, seo_title, seo_description)
values (
  'bring-your-pool-over',
  $t$Bring your pool over: move your group to Puntr in one tap$t$,
  $e$Run a prediction pool in a WhatsApp group, a spreadsheet or another app? Turn it into a free Puntr Mini-League and share it with your group in one tap. 18+. T&Cs apply.$e$,
  $art$Most prediction pools live in a WhatsApp group, a spreadsheet or another app, with one person keeping score by hand. From today you can move yours to Puntr in one tap. Your pool becomes a free Mini-League, your group joins from one link, and Puntr keeps the table.

## How it works
![How it works: name your pool, say where it runs now, tap once to open WhatsApp with the invite, and your mates land straight in the pool](/newsroom/sections/pool-move-1.png)

1. **Tap Bring your pool** on [Mini-Leagues](/leagues) or the [Bring your pool](/pools) page, and give it a name.
2. **Say where it runs now** and about how many people play.
3. **Tap once.** Your Mini-League is ready and WhatsApp opens with the invite, so you only choose the group.
4. **Your mates tap the link.** They sign up free and land straight in the pool, with no code to type.

## What your group sees
Every invite you share now shows your pool on its link preview: the pool's name, who the captain is, how many have joined and Puntr's promise that picks lock at kick-off and every result is checked.

![The link preview your group sees in WhatsApp: the pool's name, its captain and how many have joined](/newsroom/sections/pool-move-preview.png)

Scoring is the same as every Mini-League: 3 points for a correct pick and 1 more for an upset at odds of 2.50 or more. Picks stay hidden from the league until kick-off.

## Tools for the pool captain
![Pool captain tools: see how many have joined, send a reminder from your own WhatsApp, copy a line for the group description and show a QR code](/newsroom/sections/pool-move-2.png)

- **Joined so far:** a progress bar shows how many have joined against the size you gave.
- **Reminder:** if fewer than half have joined after two days, send a reminder in one tap. It goes from your own WhatsApp, and Puntr messages nobody.
- **Group description:** copy a short line with the link to pin in your WhatsApp group.
- **QR code:** on a computer, show a QR code on screen or print it for the office kitchen, and anyone 18 or over can scan it to join.

## Good to know
![Good to know: everyone starts on 0, you can keep your old pool, pools hold up to 30 or 50 members, and Puntr never sees your contacts](/newsroom/sections/pool-move-3.png)

- Nothing is copied from your old pool and everyone starts on 0, so the table is fair from the first round.
- You can keep your old pool going alongside Puntr for as long as you like.
- Most pools hold up to 30 members, and bigger pools up to 50. For 51 to 100 people, Puntr's team raises the limit after you move.
- Puntr never asks for or sees your group's phone numbers. You share the link in your own group, and each person signs up themselves.
- Mini-Leagues are free for members aged 18 and over, with no entry fee, no prize and no money involved.

## Bring your pool
Open [Bring your pool](/pools), name your pool and share it with your group.

18+ only. T&Cs apply. Puntr never takes bets. National Responsible Gambling Programme helpline: 0800 006 008.$art$,
  'https://puntr.co.za/newsroom/bring-your-pool-over.png', 'https://puntr.co.za/newsroom/bring-your-pool-over.png',
  'product', 'SCHEDULED', '2026-12-21T10:00:00Z',
  'Bring your pool over: move your prediction pool to Puntr in one tap | Puntr',
  'Move your office, varsity or WhatsApp prediction pool to a free Puntr Mini-League in one tap and share it with your group. 18+.'
)
on conflict (slug) do nothing;

-- Pop-up first (it carries the article id), so publishing adds no second bell notification.
insert into public.notifications (title, message, category, target_url, newsroom_article_id, audience, published_at, popup_until)
select a.title, a.excerpt, 'Product Development', '/newsroom/bring-your-pool-over', a.id, 'all',
  a.published_at, a.published_at + interval '14 days'
from public.newsroom_articles a where a.slug = 'bring-your-pool-over'
on conflict (newsroom_article_id) do nothing;

update public.newsroom_articles set status = 'PUBLISHED'
where slug = 'bring-your-pool-over' and status in ('DRAFT', 'SCHEDULED');

-- Service update email, kept as a draft. A paragraph that is only an image renders as a full-width image.
insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status, notes)
select 'Release: Bring your pool over', 'service', 'all', 'resend',
  'New on Puntr: bring your pool over in one tap',
  'Bring your pool over in one tap',
  $m$This is a service update about Puntr features.

![Bring your pool over: one tap, same group. Turn your pool into a free Mini-League](/newsroom/bring-your-pool-over.png)

Run a prediction pool in a WhatsApp group, a spreadsheet or another app? You can now move it to Puntr in one tap. Name your pool, say where it runs now, and WhatsApp opens with the invite. Your mates tap the link, sign up free and land straight in the pool.

![How it works: name your pool, say where it runs now, tap once to open WhatsApp with the invite, and your mates land straight in the pool](/newsroom/sections/pool-move-1.png)

Every invite shows your pool's name on its link preview. As captain, you see how many have joined, can send a reminder from your own WhatsApp and, on a computer, can show a QR code for people to scan.

![Pool captain tools: see how many have joined, send a reminder from your own WhatsApp, copy a line for the group description and show a QR code](/newsroom/sections/pool-move-2.png)

Everyone starts on 0 and nothing is copied from your old pool. Puntr never sees your group's phone numbers. Mini-Leagues are free, with no entry fee, no prize and no money involved.

18+ only. T&Cs apply. National Responsible Gambling Programme helpline: 0800 006 008.$m$,
  'Bring your pool', 'https://puntr.co.za/newsroom/bring-your-pool-over', 'draft',
  'Send on Monday 21 December 2026 at 12:00 SAST, when the article and pop-up go live, after the owner approves the screenshot.'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Release: Bring your pool over');
