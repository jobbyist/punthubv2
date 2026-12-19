-- Bigger Mini-Leagues for offices: release comms (owner approved the email, 19 Dec 2026: "Approved", then
-- "Schedule for 5 Jan"). Same pattern as 20261219150500_simple_score_release_schedule.sql.
-- Article, pop-up and bell go live Monday 5 January 2027 at 07:00 SAST (05:00 UTC); a future published_at keeps
-- them hidden until then, and the newsroom-publish-due job flips SCHEDULED to PUBLISHED.
-- The pop-up row carries the article id, so publishing adds no second bell notification.

update public.newsroom_articles set status = 'SCHEDULED', published_at = '2027-01-05T05:00:00Z'
where slug = 'bigger-mini-leagues-office' and status = 'DRAFT';

insert into public.notifications (title, message, category, target_url, newsroom_article_id, audience, published_at, popup_until)
select 'Bigger Mini-Leagues for your office pool',
  'Be in up to 10 Mini-Leagues, with up to 100 members each. Public leagues don''t count. Free, 18+.',
  'Product Development', '/newsroom/bigger-mini-leagues-office', a.id, 'all',
  a.published_at, a.published_at + interval '14 days'
from public.newsroom_articles a where a.slug = 'bigger-mini-leagues-office'
on conflict (newsroom_article_id) do nothing;

update public.release_comms set status = 'scheduled', updated_at = now()
where release = 'Bigger Mini-Leagues for offices' and status = 'ready';

-- Service email: queued by a one-off job at the same moment, so members who join before 5 January get it too.
-- Audience matches Admin > Emails for a service email: every member who is not banned, not an AI participant and
-- not deleted. The job reads the campaign's text when it runs, so an edit made in Admin > Emails before then is
-- what goes out. It only claims the campaign while it is still a draft, so cancelling it before then stops the
-- send. The job removes itself.
update public.marketing_email_campaigns
set scheduled_at = '2027-01-05T05:00:00Z',
    notes = 'Owner approved 19 Dec 2026. Queued automatically on Mon 5 Jan 2027 at 07:00 SAST by the one-off job office-leagues-email. Cancel here before then to stop it.'
where name = 'Bigger Mini-Leagues for offices' and status = 'draft';

select cron.schedule('office-leagues-email', '0 5 5 1 *', $job$
do $do$
begin
  with c as (
    update public.marketing_email_campaigns set status = 'sending'
    where name = 'Bigger Mini-Leagues for offices' and status = 'draft'
      and now() >= '2027-01-05T05:00:00Z' and now() < '2027-01-06T05:00:00Z'
    returning id, subject, content, created_by
  )
  insert into public.email_outbox (user_id, kind, subject, body, priority, campaign_id, created_by)
  select p.id, 'service', c.subject, c.content, 4, c.id, c.created_by
  from c cross join public.profiles p
  where p.is_banned = false and p.is_ai_participant = false and p.username not like 'deleted-%';
  if now() >= '2027-01-05T05:00:00Z' then perform cron.unschedule('office-leagues-email'); end if;
end $do$;
$job$);
