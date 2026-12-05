-- "Your matchday, quicker" release, approved by the owner on 5 December 2026. Apply after the cover is deployed.
-- The pop-up row is inserted before publishing and carries the article id, so there is no second bell notification.
insert into public.newsroom_articles
  (slug, title, excerpt, body, cover_image_url, og_image_url, category, status, published_at, seo_title, seo_description)
values ('matchday-top-ups-receipts', E'Your matchday, quicker', E'Quicker credit top-ups, billing history with PDF receipts and a refreshed Tools page. 18+. T&Cs apply.', E'## Top up where you are\nWhen you need credits, choose a pack in a panel on the same screen and pay through PayFast. Credit purchases are non-refundable except where the law says otherwise. Our [refund policy](/refunds) has the detail.\n\n## Your receipts in one place\nYour Wallet and Account now show your billing history, with a branded PDF receipt for confirmed payments. Credit packs have clearer names.\n\n## Your next step\nSigned-in members see Explore Matchday buttons and, at most, one reminder at a time based on their own account, such as a first pick or a match they opened. You can hide it for the day. No reminders show during a break.\n\n## Also new\n- A refreshed Tools page, now also under Discover on your phone\n- Choose or change your preferred bookmaker in your Account\n\n## Privacy\nWe corrected our privacy notice: if you agreed to analytics and are signed in, events are linked to your account ID. They never include your name, email address or anything you type. You can change your choice under [Privacy choices](/cookies).\n\n18+ only. T&Cs apply. National Responsible Gambling Programme helpline: 0800 006 008.', 'https://puntr.co.za/newsroom/matchday-quicker.png', 'https://puntr.co.za/newsroom/matchday-quicker.png', 'product', 'SCHEDULED', now(), E'Your matchday, quicker | Puntr', E'Quicker credit top-ups, billing history with PDF receipts and a refreshed Tools page. 18+. T&Cs apply.')
on conflict (slug) do nothing;

insert into public.notifications (title, message, category, target_url, newsroom_article_id, audience, published_at, popup_until)
select a.title, a.excerpt, 'Product Development', '/newsroom/matchday-top-ups-receipts', a.id, 'all', a.published_at, a.published_at + interval '14 days'
from public.newsroom_articles a where a.slug = 'matchday-top-ups-receipts'
on conflict (newsroom_article_id) do nothing;

update public.newsroom_articles set status = 'PUBLISHED' where slug = 'matchday-top-ups-receipts' and status = 'SCHEDULED';

insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status)
select 'Release: Your matchday, quicker', 'service', 'all', 'resend', 'New on Puntr: quicker top-ups and your receipts', E'Your matchday, quicker', E'This is a service update about Puntr features.\n\n**What is new**\n\n• Top up credits in a few taps, from the screen you are on\n\n• Billing history in your Wallet and Account, with branded PDF receipts\n\n• Clearer credit pack names. Credit purchases are non-refundable except where the law says otherwise: see puntr.co.za/refunds\n\n• Explore Matchday buttons, and one daily reminder of your next step that you can hide\n\n• A refreshed Tools page, now also under Discover on your phone\n\n• Choose or change your preferred bookmaker in your Account\n\n18+ only. T&Cs apply. National Responsible Gambling Programme helpline: 0800 006 008.',
  'Read the update', 'https://puntr.co.za/newsroom/matchday-top-ups-receipts', 'draft'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Release: Your matchday, quicker');

-- Owner decisions of 5 December: NPI teaser and landing page on 11 December 11:15 SAST; Betslip Builder starts 5 December 12:00 SAST.
update public.platform_implementation_tasks set due_date = '2026-12-11', updated_at = now()
where title like 'B4 %' or title like 'B5 %';
