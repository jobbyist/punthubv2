-- Release announcement (5 December 2026): apply when the release is live on puntr.co.za.
-- The pop-up is the only bell notification. The email is a draft: it is sent from Admin > Emails after owner approval.
insert into public.newsroom_articles
  (slug, title, excerpt, body, cover_image_url, og_image_url, category, status, published_at, seo_title, seo_description)
values ('a-better-first-matchday', 'A better first matchday on Puntr',
  'Faster sign-up, your favourites from the start, a new Rewards page and quicker settlement work. 18+.',
  E'## Start with what you follow\nSign-up now asks for your date of birth, then lets you pick favourite sports, teams, competitions and the bookmaker you use. You land on Discover with your Kickoff Quests. Puntr covers football today.\n\n## PuntPoints rewards\nPicks, duels, quests and invites earn PuntPoints. The new [Rewards page](/rewards) shows what you can redeem: OTT vouchers, Pay-As-You-Go credits, Puntr Pro passes, PSL match tickets and Tipster Support. Points have no cash value.\n\n## Also in this release\nThe Carling Knockout joins coverage on 11 December. We changed how results are processed so finished picks settle sooner. Fantasy Arena has a "Notify me when it''s ready" button. Several screen and form fixes are included.\n\n18+ only. T&Cs apply. National Responsible Gambling Programme helpline: 0800 006 008.',
  'https://puntr.co.za/newsroom/matchday-onboarding.png', 'https://puntr.co.za/newsroom/matchday-onboarding.png',
  'product', 'SCHEDULED', now(), 'A better first matchday | Puntr',
  'Faster sign-up, favourites from the start and a new Rewards page. 18+.')
on conflict (slug) do nothing;

insert into public.notifications (title, message, category, target_url, newsroom_article_id, audience, published_at, popup_until)
select a.title, a.excerpt, 'Product Development', '/newsroom/a-better-first-matchday', a.id, 'all', now(), now() + interval '14 days'
from public.newsroom_articles a where a.slug = 'a-better-first-matchday'
on conflict (newsroom_article_id) do nothing;

update public.newsroom_articles set status = 'PUBLISHED' where slug = 'a-better-first-matchday' and status = 'SCHEDULED';

insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status, notes)
select 'Release: first matchday (December)', 'service', 'all', 'resend', 'What changed on Puntr this week', 'A better first matchday',
  E'We have updated Puntr.\n\nYour home page now starts with the teams and competitions you follow, and the Rewards page shows clearly what your PuntPoints can be redeemed for.\n\nThe Carling Knockout joins coverage on 11 December, and we changed how results are processed so finished picks settle sooner.\n\nPuntPoints have no cash value. 18+. T&Cs apply. Helpline 0800 006 008.',
  'See what changed', 'https://puntr.co.za/newsroom/a-better-first-matchday', 'draft',
  'Needs the owner''s approval of a screenshot before sending.'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Release: first matchday (December)');
