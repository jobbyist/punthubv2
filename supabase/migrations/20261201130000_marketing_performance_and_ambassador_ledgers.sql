create or replace function public.log_marketing_platform_update()
returns trigger language plpgsql security definer set search_path=public as $marketing$
declare task uuid := '3161d681-fbfe-4fb6-9677-e47449cc6ddd';
declare row_id text;
begin
  if auth.uid() is not null and not public.is_admin() then raise exception 'forbidden'; end if;
  row_id := coalesce(to_jsonb(new)->>'id',to_jsonb(old)->>'id');
  insert into public.platform_implementation_task_events(task_id,actor_id,event_type,detail)
  values(task,auth.uid(),'marketing_'||tg_table_name,
    jsonb_build_object('table',tg_table_name,'operation',tg_op,'record_id',row_id,'at',now()));
  update public.platform_implementation_tasks set updated_at=now() where id=task;
  if tg_op = 'DELETE' then return old; else return new; end if;
end $marketing$;

-- Marketing performance and ambassador commission ledgers.
create table if not exists public.marketing_campaign_metrics (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.marketing_campaigns(id) on delete cascade,
  metric_date date not null default current_date,
  source text not null default 'manual' check (source in ('manual','meta_ads','meta_pixel','x','brevo','import')),
  spend_amount numeric(12,2) not null default 0,
  currency text not null default 'USD',
  impressions bigint not null default 0,
  reach bigint not null default 0,
  clicks bigint not null default 0,
  landing_page_views bigint not null default 0,
  registrations bigint not null default 0,
  paid_conversions bigint not null default 0,
  revenue_zar numeric(12,2) not null default 0,
  notes text not null default '',
  created_by uuid,
  created_at timestamptz not null default now(),
  unique(campaign_id,metric_date,source)
);
create index if not exists marketing_campaign_metrics_date_idx on public.marketing_campaign_metrics(metric_date desc,campaign_id);

create table if not exists public.marketing_ambassador_commissions (
  id uuid primary key default gen_random_uuid(),
  ambassador_id uuid not null references public.marketing_ambassadors(id) on delete cascade,
  commission_type text not null check (commission_type in ('pro_recurring','payg_credit')),
  period_start date not null,
  period_end date not null,
  qualifying_revenue numeric(12,2) not null,
  commission_rate numeric(5,2) not null,
  commission_amount numeric(12,2) not null,
  currency text not null default 'ZAR',
  status text not null default 'pending' check (status in ('pending','approved','paid','reversed')),
  transaction_reference text,
  notes text not null default '',
  created_by uuid,
  created_at timestamptz not null default now(),
  check (period_end >= period_start),
  check (qualifying_revenue >= 0 and commission_amount >= 0),
  check (commission_rate between 0 and 100)
);
create index if not exists marketing_ambassador_commissions_ambassador_idx on public.marketing_ambassador_commissions(ambassador_id,period_start desc);

alter table public.marketing_campaign_metrics enable row level security;
revoke all on public.marketing_campaign_metrics from anon, authenticated;
grant select,insert,update,delete on public.marketing_campaign_metrics to authenticated;
create policy marketing_campaign_metrics_admin_all on public.marketing_campaign_metrics for all to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.marketing_ambassador_commissions enable row level security;
revoke all on public.marketing_ambassador_commissions from anon, authenticated;
grant select,insert,update,delete on public.marketing_ambassador_commissions to authenticated;
create policy marketing_ambassador_commissions_admin_all on public.marketing_ambassador_commissions for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop trigger if exists marketing_campaign_metrics_platform_update on public.marketing_campaign_metrics;
create trigger marketing_campaign_metrics_platform_update after insert or update or delete on public.marketing_campaign_metrics for each row execute function public.log_marketing_platform_update();
drop trigger if exists marketing_ambassador_commissions_platform_update on public.marketing_ambassador_commissions;
create trigger marketing_ambassador_commissions_platform_update after insert or update or delete on public.marketing_ambassador_commissions for each row execute function public.log_marketing_platform_update();

do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='marketing_campaign_metrics') then
    alter publication supabase_realtime add table public.marketing_campaign_metrics;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='marketing_ambassador_commissions') then
    alter publication supabase_realtime add table public.marketing_ambassador_commissions;
  end if;
end $$;

insert into public.marketing_campaigns(name,channel,campaign_type,objective,status,budget_amount,budget_currency,notes)
select 'Facebook Carousel — Founding Members','facebook','paid','Website visits / registrations','active',2,'USD','Owner-reported live test: USD 2/day continuously for five days. Review results before changing budget or creative.'
where not exists(select 1 from public.marketing_campaigns where name='Facebook Carousel — Founding Members');
insert into public.marketing_campaigns(name,channel,campaign_type,objective,status,budget_amount,budget_currency,notes)
select 'Instagram Reel — Founding Members','instagram','paid','Website visits / registrations','active',2,'USD','Owner-reported live test: USD 2/day continuously for five days. Review results before changing budget or creative.'
where not exists(select 1 from public.marketing_campaigns where name='Instagram Reel — Founding Members');

insert into public.marketing_work_items(title,category,status,priority,due_date,details)
select v.title,v.category,'todo',v.priority,v.due_date,v.details
from (values
('Review five-day Facebook and Instagram ad experiment','paid_media','high','2026-12-06'::date,'Compare spend, CPM, CTR, landing-page views, registrations, paid conversions and cost per acquisition before changing budgets.'),
('Populate Marketing asset library with owner-supplied files','asset_management','high','2026-12-07'::date,'Upload ad creatives, captions, content calendars, playbooks, market research, receipts, rate cards, sponsorship prospects, press kit and high-resolution brand assets with attribution and usage instructions.'),
('Connect Meta Pixel and verify conversion events','analytics','high','2026-12-07'::date,'Configure consent-aware PageView, ViewContent, Lead, CompleteRegistration, InitiateCheckout and Purchase events; test deduplication and event diagnostics.'),
('Connect X analytics and campaign attribution','analytics','medium','2026-12-14'::date,'Use supported X API access or documented manual import; never scrape or store API secrets in client code.'),
('Connect Brevo and configure consent-based lifecycle journeys','email','high','2026-12-07'::date,'Verify sending domain, contact consent, suppression and unsubscribe handling, segments, scheduled journeys and reporting. Resend remains transactional/internal only.'),
('Build ambassador partner access, referral and earnings dashboard','ambassadors','critical','2026-12-07'::date,'Member-facing partner portal with referral links, qualifying Pro recurring commissions, PAYG commissions, earnings ledger, payouts, trial goals, approved creatives and code redemption counts. Community contribution metrics remain mandatory during and after trial.'),
('Configure monthly automated Lighthouse reporting','seo','medium','2026-12-14'::date,'Schedule PageSpeed/Lighthouse checks, store monthly reports and alert on material regressions.'),
('Connect free-tier AI keyword research assistant','seo','medium','2026-12-14'::date,'Server-side model integration with daily quota, cache, transparent usage and editorial review.')
) as v(title,category,priority,due_date,details)
where not exists(select 1 from public.marketing_work_items w where w.title=v.title);
