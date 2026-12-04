-- The server (Admin > Emails and the outbox cron) uses the service role, which had no privileges on the campaign
-- table: the first release send cancelled itself as "campaign_stopped". Grant them and requeue what never left.
grant select, insert, update on public.marketing_email_campaigns to service_role;
grant select, insert, update, delete on public.email_templates to service_role;
update public.email_outbox o set status = 'queued', attempts = 0, claimed_at = null, last_error = null, not_before = now()
from public.marketing_email_campaigns c
where c.id = o.campaign_id and c.name = 'Release: credits and Puntr Pro are live'
  and o.status = 'cancelled' and o.last_error = 'campaign_stopped' and o.sent_at is null;
