-- "Bring your pool over" service email (owner approved the screenshot, 19 Dec 2026: "I approve the email.").
-- Queued by a one-off job on Monday 21 December 2026 at 12:00 SAST (10:00 UTC), when the article and pop-up go
-- live, so members who join before then get it too. Same pattern as 20261219150500_simple_score_release_schedule.sql.
-- Audience matches Admin > Emails for a service email: every member who is not banned, not an AI participant and
-- not deleted. The job only claims the campaign while it is still a draft, so cancelling it in Admin > Emails
-- before then stops the send. The job removes itself.

update public.marketing_email_campaigns
set scheduled_at = '2026-12-21T10:00:00Z',
    notes = 'Owner approved 19 Dec 2026. Queued automatically on Mon 21 Dec 2026 at 12:00 SAST by the one-off job pool-move-email. Cancel here before then to stop it.'
where name = 'Release: Bring your pool over' and status = 'draft';

select cron.schedule('pool-move-email', '0 10 21 12 *', $job$
do $do$
begin
  with c as (
    update public.marketing_email_campaigns set status = 'sending'
    where name = 'Release: Bring your pool over' and status = 'draft'
      and now() >= '2026-12-21T10:00:00Z' and now() < '2026-12-22T10:00:00Z'
    returning id, subject, content, created_by
  )
  insert into public.email_outbox (user_id, kind, subject, body, priority, campaign_id, created_by)
  select p.id, 'service', c.subject, c.content, 4, c.id, c.created_by
  from c cross join public.profiles p
  where p.is_banned = false and p.is_ai_participant = false and p.username not like 'deleted-%';
  if now() >= '2026-12-21T10:00:00Z' then perform cron.unschedule('pool-move-email'); end if;
end $do$;
$job$);
