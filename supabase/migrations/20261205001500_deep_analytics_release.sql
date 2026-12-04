-- Deep Analytics release: Newsroom article, pop-up linked to it, and one combined service email draft.
insert into public.newsroom_articles
  (slug, title, excerpt, body, cover_image_url, og_image_url, category, status, published_at, seo_title, seo_description)
values ('deep-analytics-is-live', E'Deep Analytics is live', E'Upcoming football matches now show a Confidence Score, an Algorithmic Read and a model analysis from recorded results. 18+. T&Cs apply.', E'Open View Deep Analytics on an upcoming football match to see three new readings. You need to be signed in.\n\n## What you see\n\n- Confidence Score, out of 100: how strongly the recorded results point one way\n- Algorithmic Read: which way they lean, or "Too close to call"\n- Model analysis: goals scored and conceded per match for both sides\n\n## How it works\n\nPuntr uses a fixed goals method on each side''s last 10 recorded results, with a small home adjustment. A side needs at least 5 results, or no figures are shown. No AI calculates the figures.\n\n## What it is not\n\nThe score is not the chance of being right. The method ignores injuries, line-ups and opponent strength. It is not betting advice. For researched team news with sources, tap Ask PUNT AI.\n\n18+ only. T&Cs apply. National Responsible Gambling Programme helpline: 0800 006 008.', 'https://puntr.co.za/newsroom/deep-analytics.png', 'https://puntr.co.za/newsroom/deep-analytics.png', 'product', 'PUBLISHED', now(),
  E'Deep Analytics is live | Puntr', E'Upcoming football matches now show a Confidence Score, an Algorithmic Read and a model analysis from recorded results. 18+. T&Cs apply.')
on conflict (slug) do nothing;

delete from public.notifications n using public.newsroom_articles a
where a.slug = 'deep-analytics-is-live' and n.newsroom_article_id = a.id and n.popup_until is null;

insert into public.notifications (title, message, category, target_url, newsroom_article_id, audience, published_at, popup_until)
select E'Deep Analytics is live', E'Upcoming football matches now show a Confidence Score and an Algorithmic Read from recorded results. 18+. T&Cs apply.',
  'Product Development', '/newsroom/deep-analytics-is-live', a.id, 'all', now(), now() + interval '14 days'
from public.newsroom_articles a where a.slug = 'deep-analytics-is-live'
  and not exists (select 1 from public.notifications where title = E'Deep Analytics is live' and popup_until is not null);

update public.marketing_email_campaigns set subject = E'New on Puntr: PUNT AI (beta) and Deep Analytics', heading = E'PUNT AI and Deep Analytics are here', content = E'This is a service update about new Puntr features. PUNT AI, our football assistant, is on as Release Version 1.3.0 (beta), and Deep Analytics now has live readings.\n\n**PUNT AI**\n\n• Researches your football question on external sources and shows the ones it used\n\n• Chats in English or Afrikaans and suggests follow-ups\n\n• Sits at the top of Deep Analytics on match cards: tap Ask PUNT AI\n\n• **PUNTR PRO**: included, within fair-use limits\n\n• **PAY-AS-YOU-GO CREDITS**: 2 credits for each answer, charged only when an answer arrives. Founding Members can use their free monthly credits\n\n**Deep Analytics**\n\n• Confidence Score, Algorithmic Read and model analysis on upcoming football matches with enough recorded results\n\n• Included for signed-in members, calculated from recorded results with a fixed method\n\nYour PUNT AI questions and the answers are stored and used to improve Puntr''s services, including PUNT AI and PFIE. You accept this before your first question, and you can delete your history.\n\nPUNT AI can be wrong, so check the sources. Confidence Score is not the chance of being right. No betting tips, no certain outcomes. 18+ only. T&Cs apply. National Responsible Gambling Programme helpline: 0800 006 008.'
where name = 'Release: PUNT AI 1.3.0 (beta)' and status = 'draft';

update public.platform_implementation_tasks
set title = 'PUNT AI release announcement (1.3.0 beta)', description = 'PUNT AI and Deep Analytics: articles and pop-ups published. One combined service email is a draft, waiting for the owner''s approval of the screenshot.'
where title = 'PUNT AI release announcement (1.3.0 beta)';
