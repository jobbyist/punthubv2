-- Simple score release comms (owner approved the screenshots, 19 Dec 2026: "Schedule and send").
-- Article, pop-up and bell go live Friday 8 January 2027 at 07:00 SAST (05:00 UTC); a future published_at keeps
-- them hidden until then, and the newsroom-publish-due job flips SCHEDULED to PUBLISHED.
-- The pop-up row carries the article id, so publishing adds no second bell notification.

update public.newsroom_articles set status = 'SCHEDULED', published_at = '2027-01-08T05:00:00Z'
where slug = 'simple-score-mini-leagues' and status = 'DRAFT';

insert into public.notifications (title, message, category, target_url, newsroom_article_id, audience, published_at, popup_until)
select 'New in Mini-Leagues: Simple score',
  'Guess the score of each match with your mates. 3 points for the exact score, no odds needed. Free, 18+.',
  'Product Development', '/newsroom/simple-score-mini-leagues', a.id, 'all',
  a.published_at, a.published_at + interval '14 days'
from public.newsroom_articles a where a.slug = 'simple-score-mini-leagues'
on conflict (newsroom_article_id) do nothing;

-- Service email: queued by a one-off job at the same moment, so members who join before 8 January get it too.
-- Audience matches Admin > Emails for a service email (adminSendCampaign): every member who is not banned,
-- not an AI participant and not deleted. The job only claims the campaign while it is still a draft, so
-- cancelling it in Admin > Emails before then (status cancelled) stops the send. The job removes itself.
update public.marketing_email_campaigns
set scheduled_at = '2027-01-08T05:00:00Z',
    notes = 'Owner approved 19 Dec 2026. Queued automatically on 8 Jan 2027 at 07:00 SAST by the one-off job simple-score-email. Cancel here before then to stop it.'
where name = 'Simple score Mini-Leagues' and status = 'draft';

-- One DO block, so the queue step and the self-removal run as a single statement.
select cron.schedule('simple-score-email', '0 5 8 1 *', $job$
do $do$
begin
  with c as (
    update public.marketing_email_campaigns set status = 'sending'
    where name = 'Simple score Mini-Leagues' and status = 'draft'
      and now() >= '2027-01-08T05:00:00Z' and now() < '2027-01-09T05:00:00Z'
    returning id, subject, content, created_by
  )
  insert into public.email_outbox (user_id, kind, subject, body, priority, campaign_id, created_by)
  select p.id, 'service', c.subject, c.content, 4, c.id, c.created_by
  from c cross join public.profiles p
  where p.is_banned = false and p.is_ai_participant = false and p.username not like 'deleted-%';
  if now() >= '2027-01-08T05:00:00Z' then perform cron.unschedule('simple-score-email'); end if;
end $do$;
$job$);
