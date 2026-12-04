-- PUNT AI 1.3.0 (beta) release: Newsroom article, one pop-up linked to it, and the service email as a draft.
insert into public.newsroom_articles
  (slug, title, excerpt, body, cover_image_url, og_image_url, category, status, published_at, seo_title, seo_description)
values ('punt-ai-1-3-0-beta', E'PUNT AI is here (beta)', E'PUNT AI, our football assistant, is on. It researches your question on external football sources and shows you where the answer came from. 18+. T&Cs apply.', E'PUNT AI is on from 4 December 2026, as Release Version 1.3.0 (beta). It is Puntr''s football assistant.\n\n## What it does\n\n- Researches football questions on external sources and lists the ones it used\n- Chats in English or Afrikaans, and suggests follow-up questions\n- Suggests prompts from the teams you follow and your picks\n- Sits at the top of the Deep Analytics panel on match cards: tap Ask PUNT AI\n- Takes your feedback: thumbs up, thumbs down with a reason, and a short check-in now and then\n\n## Who can use it\n\n- Puntr Pro members: included, within fair-use limits\n- Pay-As-You-Go and free credits: 2 credits for each answer, charged only when an answer arrives\n- You must be 18 or older, with an account in good standing and no active break or self-exclusion\n\n## Your data\n\nWhat you ask and the answers are stored and used to improve Puntr''s services, including PUNT AI and PFIE. You accept this before your first question. Contact details are removed before chats are stored, they are kept for up to 12 months, and you can delete them. Don''t type personal information. The Privacy policy has the detail.\n\n## What it won''t do\n\nPUNT AI is in beta and can be wrong, so check the sources. It gives no betting tips, no certain outcomes and no bookmaker prices. Football only for now.\n\n18+ only. T&Cs apply. National Responsible Gambling Programme helpline: 0800 006 008.', 'https://puntr.co.za/newsroom/punt-ai-1-3-0.png', 'https://puntr.co.za/newsroom/punt-ai-1-3-0.png', 'product', 'PUBLISHED', now(),
  E'PUNT AI is here (beta) | Puntr', E'PUNT AI, Puntr''s football assistant, researches questions on external sources. Version 1.3.0 (beta). 18+.')
on conflict (slug) do nothing;

delete from public.notifications n using public.newsroom_articles a
where a.slug = 'punt-ai-1-3-0-beta' and n.newsroom_article_id = a.id and n.popup_until is null;

insert into public.notifications (title, message, category, target_url, newsroom_article_id, audience, published_at, popup_until)
select E'PUNT AI is here (beta)', E'Ask a football question and get a researched answer with sources. Included with Puntr Pro, or 2 credits an answer. 18+. T&Cs apply.',
  'Product Development', '/newsroom/punt-ai-1-3-0-beta', a.id, 'all', now(), now() + interval '14 days'
from public.newsroom_articles a where a.slug = 'punt-ai-1-3-0-beta'
  and not exists (select 1 from public.notifications where title = E'PUNT AI is here (beta)' and popup_until is not null);

insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status)
select 'Release: PUNT AI 1.3.0 (beta)', 'service', 'all', 'resend', E'New on Puntr: PUNT AI (beta)', E'PUNT AI is here (beta)', E'This is a service update about a new Puntr feature. PUNT AI, our football assistant, is on as Release Version 1.3.0 (beta).\n\n**What it does**\n\n• Researches your football question on external sources and shows the ones it used\n\n• Chats in English or Afrikaans and suggests follow-ups\n\n• Sits at the top of Deep Analytics on match cards: tap Ask PUNT AI\n\n**Who can use it**\n\n• **PUNTR PRO**: included, within fair-use limits\n\n• **PAY-AS-YOU-GO CREDITS**: 2 credits for each answer, charged only when an answer arrives. Founding Members can use their free monthly credits\n\nYour questions and the answers are stored and used to improve Puntr''s services, including PUNT AI and PFIE. You accept this before your first question, and you can delete your history.\n\nPUNT AI can be wrong, so check the sources. No betting tips, no certain outcomes. 18+ only. T&Cs apply. National Responsible Gambling Programme helpline: 0800 006 008.',
  'Read the update', 'https://puntr.co.za/newsroom/punt-ai-1-3-0-beta', 'draft'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Release: PUNT AI 1.3.0 (beta)');

update public.platform_implementation_tasks set status = 'completed', progress = 100, completed_at = now(), updated_at = now()
where title = 'PUNT AI 1.3.0 (beta): feedback replies, admin backlog and answer guidance' and status <> 'completed';
update public.platform_implementation_tasks set status = 'in_progress', progress = 80, updated_at = now(),
  description = 'Newsroom article and pop-up published. Service email saved as a draft in Admin > Emails, waiting for the owner''s approval of the screenshot.'
where title = 'PUNT AI release announcement (1.3.0 beta)';
update public.platform_implementation_tasks set status = 'cancelled', updated_at = now()
where title = 'PUNT AI release announcement' and status = 'planned';
