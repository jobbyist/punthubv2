-- Festive League + January giveaway announcement: DRAFTS ONLY (owner, 13 Dec 2026).
-- Do not publish, schedule or send until (1) the owner has approved the email screenshot, and
-- (2) for the giveaway parts, counsel has approved the giveaway (Admin > Mini-Leagues & Growth > Attorney reviews).
-- No pop-up is created here: add it when the article is published (notifications.popup_until).

insert into public.newsroom_articles
  (slug, title, excerpt, body, cover_image_url, og_image_url, category, status, seo_title, seo_description)
values (
  'festive-league-and-january-giveaway',
  E'The Puntr Festive League is on, and bigger leagues get better chances',
  E'Join the free Festive League from 26 December to 7 January. In January, verified members in leagues of 4 or more are entered into a free OTT voucher draw, and bigger leagues get more entries. 18+. T&Cs apply.',
  E'## The Festive League\nFrom 26 December to 7 January every Puntr member is invited to one big league. It is free and there is no prize: join, make your picks and see where you rank against everyone.\n\n[Join the Festive League](/l/ZN4R6ZF)\n\n## January: the Mini-League giveaway\nIn January we are giving away an OTT voucher worth up to R250, funded by Puntr. Entry is free and automatic if you qualify:\n- You are 18 or older and have a verified identity on Puntr (upload your ID once, it is deleted after review).\n- You are in a Mini-League with at least 4 qualifying members.\n- You make at least 15 settled picks in January.\n\n## Bigger leagues, better chances\nThe more mates in your league, the more entries each of you gets in the draw:\n- League of 4 or more: 1 entry\n- League of 8 or more: 2 entries\n- League of 15 or more: 3 entries\n\nOne winner is drawn at random in front of a witness after the month ends. Entries are per member, never more than 3.\n\n## How to get ready\n1. Verify your identity in your account.\n2. Start a Mini-League or join one, and invite your mates with the link.\n3. Keep making your picks.\n\nPuntPoints are never cash. Puntr never takes bets. 18+ only. T&Cs apply. National Responsible Gambling Programme helpline: 0800 006 008.',
  'https://puntr.co.za/newsroom/festive-league.png', 'https://puntr.co.za/newsroom/festive-league.png',
  'community', 'DRAFT',
  'The Puntr Festive League and the January giveaway | Puntr',
  'Join the free Festive League, then get your mates into a Mini-League for the January OTT voucher draw. Bigger leagues, more entries. 18+.'
)
on conflict (slug) do nothing;

insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status)
select 'Festive League and January giveaway', 'marketing', 'all', 'resend',
  'The Puntr Festive League is on',
  E'Join the Festive League, then bring your mates',
  E'The Puntr Festive League runs from 26 December to 7 January. It is free, open to every member and has no prize: make your picks and see where you rank.\n\nIn January there is more. We are giving away an OTT voucher worth up to R250, funded by Puntr, in a free draw for verified members in Mini-Leagues. The bigger your league, the more entries each member gets.\n\n**How to qualify**\n\n• Be 18 or older and have a verified identity on Puntr.\n\n• Be in a Mini-League with at least 4 qualifying members.\n\n• Make at least 15 settled picks in January.\n\nEntry is free and no purchase is needed. 18+ only. T&Cs apply. Puntr never takes bets. National Responsible Gambling Programme helpline: 0800 006 008.',
  'Join the Festive League', 'https://puntr.co.za/l/ZN4R6ZF', 'draft'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Festive League and January giveaway');

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, due_date, sort_order, created_by, updated_by)
select 'Festive League and January giveaway: announcement drafts and marketing assets',
  'Newsroom article and email are DRAFTS. Festive League card on /leagues is live. Giveaway announcement held until counsel approves and the owner approves the email screenshot. Assets in the project docs.',
  c.category, 'in_progress', 'high', 60, '2026-12-24', 1280, c.created_by, c.updated_by
from public.platform_implementation_tasks c where c.title like 'Mini-Leagues monthly OTT voucher giveaway%'
and not exists (select 1 from public.platform_implementation_tasks where title like 'Festive League and January giveaway%');
