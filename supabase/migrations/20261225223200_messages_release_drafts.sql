-- Puntr Messages release: DRAFTS ONLY. Nothing here publishes, sends or notifies.
-- After the owner approves: publish the article (published_at = release time), add the pop-up at the end of this file with
-- the same published_at, then send the email from Admin > Emails (marketing kind: only members who said yes to marketing email get it). The pop-up row carries the article id, so
-- publishing adds no second bell notification.

insert into public.newsroom_articles
  (slug, title, excerpt, body, cover_image_url, og_image_url, category, status, seo_title, seo_description, tags)
values (
  'puntr-messages',
  E'Chat with your league mates on Puntr',
  E'You can now message members of your Mini-Leagues on Puntr. It''s off until you switch it on, and you choose who can write to you. 18+.',
  E'You can now send private messages to other members on Puntr. It''s there for the talk that belongs to your Mini-League: who is top, who got lucky and who picks the next league name.\n\n## You choose who can write to you\n\n![The two switches that choose who can message you: members of my Mini-Leagues, and Pro members and tipsters](/newsroom/sections/messages-choose.png)\n\nMessages are off for everyone to start with. Open **Messages** from the menu and you''ll see two switches:\n\n- **Members of my Mini-Leagues:** anyone in a league with you, private or public.\n- **Pro members and tipsters:** Puntr Pro members and members with Tipster Support can message each other.\n\nA chat can only start when both of you have the same switch on. To write to someone, open their profile and tap **Message**.\n\n## Stop any chat in two taps\n\n![Mute, block and report, the three ways to stop a chat on Puntr](/newsroom/sections/messages-control.png)\n\nMute a chat to stop its alerts. Block a member and they can no longer write to you. Report a message and our team gets a copy to look at. We don''t tell the other member about any of these.\n\nYou can delete your own messages, and you can switch Messages off again whenever you like. New messages show up inside Puntr only. We don''t email or text you about them.\n\n## What stays out\n\n![What Puntr stops in a message: links, phone numbers and emails, bookmaker names, betting offers](/newsroom/sections/messages-rules.png)\n\nMessages are text only. They can''t carry links, phone numbers, email addresses, bookmaker names or betting offers.\n\nMessages are deleted after 90 days. When you delete your account, the messages you sent go too. We never send your messages to an AI service.\n\nMessages are for members aged 18 and over. If betting stops being fun, call the free helpline on 0800 006 008.',
  'https://puntr.co.za/newsroom/messages.png', 'https://puntr.co.za/newsroom/messages.png',
  'product', 'DRAFT',
  E'Puntr Messages: chat with your league mates',
  E'Message your Mini-League mates on Puntr. It''s off until you switch it on, both of you must agree, and you can mute, block or report at any time. 18+.',
  array['product','mini-leagues','tipster-support','messages']
)
on conflict (slug) do nothing;

insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status)
select 'Release: Messages', 'marketing', 'all', 'resend',
  E'You can now message your Mini-League mates on Puntr',
  E'Chat with your league mates',
  E'You can now message other members on Puntr, if you want to. It''s off until you switch it on.\n\n![An example chat on Puntr Messages: Two points behind you now. Saturday decides it. Bring it on.](/newsroom/messages.png)\n\n**Who can chat.** Members of the same Mini-League can message each other, and so can Puntr Pro members and members with Tipster Support. You both need it switched on first.\n\n![The two switches that choose who can message you: members of my Mini-Leagues, and Pro members and tipsters](/newsroom/sections/messages-choose.png)\n\n**You stay in control.** Mute a chat, block a member or report a message whenever you like. We don''t tell the other member. You can also delete your own messages.\n\n![Mute, block and report, the three ways to stop a chat on Puntr](/newsroom/sections/messages-control.png)\n\n**What stays out.** Messages can''t carry links, phone numbers, email addresses, bookmaker names or betting offers. They''re deleted after 90 days, and we never send them to an AI service.\n\n![What Puntr stops in a message: links, phone numbers and emails, bookmaker names, betting offers](/newsroom/sections/messages-rules.png)\n\n18+ only. National Responsible Gambling Programme helpline: 0800 006 008.',
  'Choose who can message you', 'https://puntr.co.za/messages', 'draft'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Release: Messages');

insert into public.release_comms (release, channel, title, status, notes, sort_order)
select v.release, v.channel, v.title, v.status, v.notes, v.sort_order from (values
  ('Messages', 'newsroom', 'Newsroom article: Chat with your league mates on Puntr', 'ready', 'DRAFT, slug puntr-messages. Publish with the new look once the owner approves.', 60),
  ('Messages', 'popup', 'Pop-up: Messages are here', 'ready', 'Insert once the article is published; Take a look links to the article. 14 days.', 61),
  ('Messages', 'email', 'Email: You can now message your Mini-League mates on Puntr', 'ready', 'Draft campaign "Release: Messages". Send after the owner approves the screenshot.', 62)
) v(release, channel, title, status, notes, sort_order)
where not exists (select 1 from public.release_comms r where r.release = v.release and r.channel = v.channel);

-- Pop-up to add once the article is published (owner approval first):
-- insert into public.notifications (title, message, category, target_url, newsroom_article_id, audience, published_at, popup_until)
-- select E'Messages are here', E'Chat with your Mini-League mates, and between Puntr Pro members and tipsters. It''s off until you switch it on, and you can mute or block anyone. 18+.',
--   'Product Development', '/newsroom/puntr-messages', a.id, 'all', a.published_at, a.published_at + interval '14 days'
-- from public.newsroom_articles a where a.slug = 'puntr-messages' and a.status = 'PUBLISHED'
-- on conflict (newsroom_article_id) do nothing;
