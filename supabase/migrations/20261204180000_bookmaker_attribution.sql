-- Bookmaker campaign attribution and reporting (prompt 4). Additive only.

alter table public.marketing_campaigns
  add column if not exists partner_id uuid references public.affiliate_partners(id) on delete restrict,
  add column if not exists code text;
alter table public.marketing_campaigns
  add constraint marketing_campaigns_code_format check (code is null or code ~ '^[a-z0-9_.-]{3,64}$');
create unique index if not exists marketing_campaigns_code_key on public.marketing_campaigns(code) where code is not null;
create index if not exists marketing_campaigns_partner_idx on public.marketing_campaigns(partner_id);

create table public.partner_placements (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.affiliate_partners(id) on delete cascade,
  campaign_id uuid not null references public.marketing_campaigns(id) on delete cascade,
  placement text not null check (placement ~ '^[a-z0-9-]{1,40}$'),
  starts_on date not null,
  ends_on date not null,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create index partner_placements_lookup on public.partner_placements(partner_id, placement, starts_on);
create index partner_placements_campaign on public.partner_placements(campaign_id);

alter table public.affiliate_ad_events
  add column if not exists campaign_id uuid references public.marketing_campaigns(id) on delete set null,
  add column if not exists event_key uuid,
  add column if not exists visitor_day text;
create unique index if not exists affiliate_ad_events_event_key on public.affiliate_ad_events(event_key) where event_key is not null;
create index if not exists affiliate_ad_events_partner_time on public.affiliate_ad_events(partner_id, created_at);
create index if not exists affiliate_ad_events_campaign on public.affiliate_ad_events(campaign_id) where campaign_id is not null;

-- Server-only salt so the daily visitor key cannot be recomputed from a consent id.
create table private.partner_visitor_salt (only_row boolean primary key default true check (only_row), salt uuid not null default gen_random_uuid());
insert into private.partner_visitor_salt default values;
revoke all on private.partner_visitor_salt from public, anon, authenticated;

create or replace function private.record_ad_event_v2(
  p_partner uuid, p_creative uuid, p_placement text, p_kind text, p_event_key uuid, p_visitor text
) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_agent text := coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'user-agent', '');
  v_day date := (now() at time zone 'Africa/Johannesburg')::date;
  v_key text;
  v_campaign uuid;
begin
  if p_kind not in ('impression','click','dismiss') then return; end if;
  if p_placement is null or p_placement !~ '^[a-z0-9-]{1,40}$' then return; end if;
  -- Automated traffic is dropped; the user agent is read here and never stored.
  if v_agent ~* '(bot|crawl|spider|slurp|headless|lighthouse|preview|curl|wget|python-requests)' then return; end if;
  -- Puntr staff browsing is not operator traffic.
  if auth.uid() is not null and exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then return; end if;
  if not exists (select 1 from public.affiliate_partners where id = p_partner and status = 'live' and category = 'bookmaker') then return; end if;
  if (select count(*) from public.affiliate_ad_events where partner_id = p_partner and created_at > now() - interval '1 minute') >= 300 then return; end if;
  if p_creative is not null and not exists (select 1 from public.affiliate_creatives where id = p_creative and partner_id = p_partner) then
    p_creative := null;
  end if;
  if p_visitor is not null and length(p_visitor) between 8 and 64 then
    select encode(sha256(convert_to(s.salt::text || '|' || p_visitor || '|' || p_partner::text || '|' || v_day::text, 'UTF8')), 'hex')
      into v_key from private.partner_visitor_salt s;
    -- A double tap or retried request within five seconds counts once.
    if exists (select 1 from public.affiliate_ad_events where partner_id = p_partner and visitor_day = v_key
               and placement = p_placement and kind = p_kind and created_at > now() - interval '5 seconds') then return; end if;
  end if;
  select b.campaign_id into v_campaign from public.partner_placements b
   where b.partner_id = p_partner and b.placement = p_placement and v_day between b.starts_on and b.ends_on
   order by b.created_at desc limit 1;
  insert into public.affiliate_ad_events (partner_id, creative_id, placement, kind, campaign_id, event_key, visitor_day)
  values (p_partner, p_creative, p_placement, p_kind, v_campaign, p_event_key, v_key)
  on conflict do nothing;
  if random() < 0.005 then delete from public.affiliate_ad_events where created_at < now() - interval '90 days'; end if;
end;
$$;
create or replace function public.record_ad_event_v2(
  p_partner uuid, p_creative uuid, p_placement text, p_kind text, p_event_key uuid default null, p_visitor text default null
) returns void language sql security invoker set search_path = public, private, pg_temp
as $$ select private.record_ad_event_v2($1,$2,$3,$4,$5,$6) $$;
revoke all on function private.record_ad_event_v2(uuid,uuid,text,text,uuid,text) from public;
revoke all on function public.record_ad_event_v2(uuid,uuid,text,text,uuid,text) from public;
grant execute on function private.record_ad_event_v2(uuid,uuid,text,text,uuid,text) to anon, authenticated, service_role;
grant execute on function public.record_ad_event_v2(uuid,uuid,text,text,uuid,text) to anon, authenticated, service_role;

-- Daily totals with no identifiers, kept after raw events are pruned.
create table public.partner_daily_stats (
  id bigint generated always as identity primary key,
  day date not null,
  partner_id uuid not null references public.affiliate_partners(id) on delete cascade,
  campaign_id uuid references public.marketing_campaigns(id) on delete set null,
  placement text not null,
  impressions integer not null default 0,
  clicks integer not null default 0,
  dismissals integer not null default 0,
  unique_clickers integer not null default 0
);
create index partner_daily_stats_lookup on public.partner_daily_stats(partner_id, day);

create or replace function private.refresh_partner_stats() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_from date := (now() at time zone 'Africa/Johannesburg')::date - 85; -- inside raw retention
begin
  perform pg_advisory_xact_lock(hashtext('refresh_partner_stats'));
  delete from public.partner_daily_stats where day >= v_from;
  insert into public.partner_daily_stats (day, partner_id, campaign_id, placement, impressions, clicks, dismissals, unique_clickers)
  select (e.created_at at time zone 'Africa/Johannesburg')::date, e.partner_id, e.campaign_id, e.placement,
         count(*) filter (where e.kind = 'impression'), count(*) filter (where e.kind = 'click'),
         count(*) filter (where e.kind = 'dismiss'), count(distinct e.visitor_day) filter (where e.kind = 'click')
    from public.affiliate_ad_events e
   where (e.created_at at time zone 'Africa/Johannesburg')::date >= v_from
   group by 1,2,3,4;
end;
$$;
revoke all on function private.refresh_partner_stats() from public, anon, authenticated;

-- First and last campaign touch for a new member (Analytics consent only; removed with the account).
create table public.signup_attribution (
  user_id uuid primary key references auth.users(id) on delete cascade,
  first_campaign text, first_source text, first_medium text, first_at timestamptz,
  last_campaign text, last_source text, last_medium text, last_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.signup_attribution enable row level security;
revoke all on public.signup_attribution from anon, authenticated;

create or replace function private.record_signup_attribution(p_first jsonb, p_last jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_safe constant text := '^[a-z0-9_.-]{1,64}$';
  f_at timestamptz; l_at timestamptz;
begin
  if auth.uid() is null then return; end if;
  -- Only a profile created in the last day can be attributed.
  if not exists (select 1 from public.profiles where id = auth.uid() and created_at > now() - interval '1 day' and not is_ai_participant) then return; end if;
  begin f_at := (p_first ->> 'at')::timestamptz; l_at := (p_last ->> 'at')::timestamptz; exception when others then return; end;
  if f_at is null or l_at is null or f_at > now() + interval '5 minutes' or l_at > now() + interval '5 minutes' or f_at < now() - interval '90 days' then return; end if;
  insert into public.signup_attribution (user_id, first_campaign, first_source, first_medium, first_at, last_campaign, last_source, last_medium, last_at)
  values (auth.uid(),
    case when p_first ->> 'campaign' ~ v_safe then p_first ->> 'campaign' end,
    case when p_first ->> 'source' ~ v_safe then p_first ->> 'source' end,
    case when p_first ->> 'medium' ~ v_safe then p_first ->> 'medium' end, f_at,
    case when p_last ->> 'campaign' ~ v_safe then p_last ->> 'campaign' end,
    case when p_last ->> 'source' ~ v_safe then p_last ->> 'source' end,
    case when p_last ->> 'medium' ~ v_safe then p_last ->> 'medium' end, l_at)
  on conflict (user_id) do nothing;
end;
$$;
create or replace function public.record_signup_attribution(p_first jsonb, p_last jsonb) returns void
language sql security invoker set search_path = public, private, pg_temp
as $$ select private.record_signup_attribution($1,$2) $$;
revoke all on function private.record_signup_attribution(jsonb,jsonb), public.record_signup_attribution(jsonb,jsonb) from public, anon;
grant execute on function private.record_signup_attribution(jsonb,jsonb), public.record_signup_attribution(jsonb,jsonb) to authenticated, service_role;

create table public.partner_conversions (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.affiliate_partners(id) on delete restrict,
  campaign_id uuid references public.marketing_campaigns(id) on delete set null,
  sub_id text not null default '' check (length(sub_id) <= 80),
  period_start date not null,
  period_end date not null,
  registrations integer not null default 0 check (registrations >= 0),
  qualified integer not null default 0 check (qualified >= 0),
  revenue_share_zar numeric(12,2) not null default 0,
  source_reference text not null check (length(source_reference) between 3 and 200),
  imported_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check (period_end >= period_start)
);
-- The same operator file cannot be imported twice.
create unique index partner_conversions_once on public.partner_conversions
  (partner_id, coalesce(campaign_id, '00000000-0000-0000-0000-000000000000'::uuid), sub_id, period_start, period_end);

create table public.partner_reports (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.affiliate_partners(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  status text not null default 'draft' check (status in ('draft','sent')),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (partner_id, month)
);

create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null check (length(action) <= 80),
  partner_id uuid,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_audit_log_partner on public.admin_audit_log(partner_id, created_at desc);

create or replace function private.audit_partner_row() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  if (v ->> 'partner_id') is not null then
    insert into public.admin_audit_log (actor_id, action, partner_id, detail)
    values (auth.uid(), lower(tg_op) || ':' || tg_table_name, (v ->> 'partner_id')::uuid,
            jsonb_build_object('row', coalesce(v ->> 'id', v ->> 'partner_id')));
  end if;
  return null;
end;
$$;
revoke all on function private.audit_partner_row() from public, anon, authenticated;

create or replace function private.log_partner_action(p_action text, p_partner uuid, p_detail jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  insert into public.admin_audit_log (actor_id, action, partner_id, detail)
  values (auth.uid(), left(p_action, 80), p_partner, coalesce(p_detail, '{}'::jsonb));
end;
$$;
create or replace function public.log_partner_action(p_action text, p_partner uuid, p_detail jsonb default '{}'::jsonb) returns void
language sql security invoker set search_path = public, private, pg_temp as $$ select private.log_partner_action($1,$2,$3) $$;

-- One operator per call, so a report can never carry another operator's figures.
create or replace function private.admin_partner_report(
  p_partner uuid, p_from date, p_to date, p_campaign uuid, p_placement text, p_window_days integer
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_partner record; v jsonb;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if p_partner is null or p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then raise exception 'invalid report request'; end if;
  if p_window_days is null or p_window_days not between 1 and 90 then raise exception 'invalid window'; end if;
  select id, name into v_partner from public.affiliate_partners where id = p_partner;
  if not found then raise exception 'unknown partner'; end if;
  if p_campaign is not null and not exists (select 1 from public.marketing_campaigns where id = p_campaign and partner_id = p_partner) then
    raise exception 'campaign does not belong to this partner';
  end if;
  perform private.refresh_partner_stats();
  with s as (
    select * from public.partner_daily_stats
     where partner_id = p_partner and day between p_from and p_to
       and (p_campaign is null or campaign_id = p_campaign) and (p_placement is null or placement = p_placement)
  ), codes as (
    select code from public.marketing_campaigns where partner_id = p_partner and code is not null and (p_campaign is null or id = p_campaign)
  ), signups as (
    select a.* from public.signup_attribution a join public.profiles p on p.id = a.user_id
     where (p.created_at at time zone 'Africa/Johannesburg')::date between p_from and p_to
  )
  select jsonb_build_object(
    'partner', jsonb_build_object('id', v_partner.id, 'name', v_partner.name),
    'from', p_from, 'to', p_to, 'window_days', p_window_days, 'generated_at', now(),
    'totals', (select jsonb_build_object('impressions', coalesce(sum(impressions),0), 'clicks', coalesce(sum(clicks),0),
                 'dismissals', coalesce(sum(dismissals),0), 'unique_clickers', coalesce(sum(unique_clickers),0)) from s),
    'by_placement', coalesce((select jsonb_agg(x order by x.placement) from (select placement, sum(impressions) impressions, sum(clicks) clicks, sum(unique_clickers) unique_clickers from s group by placement) x), '[]'),
    'by_campaign', coalesce((select jsonb_agg(x order by x.campaign) from (select coalesce(c.name, 'No campaign') campaign, sum(s.impressions) impressions, sum(s.clicks) clicks, sum(s.unique_clickers) unique_clickers from s left join public.marketing_campaigns c on c.id = s.campaign_id group by 1) x), '[]'),
    'by_day', coalesce((select jsonb_agg(x order by x.day) from (select day, sum(impressions) impressions, sum(clicks) clicks from s group by day) x), '[]'),
    'link_visitors', (select count(distinct visitor) from public.campaign_events e
        where e.utm_campaign in (select code from codes) and (e.created_at at time zone 'Africa/Johannesburg')::date between p_from and p_to),
    'registrations_first_touch', (select count(*) from signups where first_campaign in (select code from codes) and created_at - first_at <= make_interval(days => p_window_days)),
    'registrations_last_touch', (select count(*) from signups where last_campaign in (select code from codes) and created_at - last_at <= make_interval(days => p_window_days)),
    'confirmed', coalesce((select jsonb_agg(jsonb_build_object('period_start', period_start, 'period_end', period_end, 'sub_id', sub_id, 'registrations', registrations, 'qualified', qualified, 'revenue_share_zar', revenue_share_zar, 'source', source_reference) order by period_start)
        from public.partner_conversions where partner_id = p_partner and period_start <= p_to and period_end >= p_from and (p_campaign is null or campaign_id = p_campaign)), '[]')
  ) into v;
  return v;
end;
$$;
create or replace function public.admin_partner_report(
  p_partner uuid, p_from date, p_to date, p_campaign uuid default null, p_placement text default null, p_window_days integer default 30
) returns jsonb language sql security invoker set search_path = public, private, pg_temp
as $$ select private.admin_partner_report($1,$2,$3,$4,$5,$6) $$;
revoke all on function private.admin_partner_report(uuid,date,date,uuid,text,integer), public.admin_partner_report(uuid,date,date,uuid,text,integer), private.log_partner_action(text,uuid,jsonb), public.log_partner_action(text,uuid,jsonb) from public, anon;
grant execute on function private.admin_partner_report(uuid,date,date,uuid,text,integer), public.admin_partner_report(uuid,date,date,uuid,text,integer), private.log_partner_action(text,uuid,jsonb), public.log_partner_action(text,uuid,jsonb) to authenticated, service_role;

-- Drafts only. Nothing is sent to an operator automatically.
create or replace function private.create_partner_report_drafts() returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into public.partner_reports (partner_id, month)
  select id, (date_trunc('month', now() at time zone 'Africa/Johannesburg') - interval '1 month')::date
    from public.affiliate_partners where status = 'live' and category = 'bookmaker'
  on conflict (partner_id, month) do nothing;
$$;
revoke all on function private.create_partner_report_drafts() from public, anon, authenticated;
select cron.schedule('partner-stats-rollup', '25 * * * *', 'select private.refresh_partner_stats()');
select cron.schedule('partner-report-drafts', '10 4 1 * *', 'select private.create_partner_report_drafts()');

do $$
declare t text;
begin
  foreach t in array array['partner_placements','partner_daily_stats','partner_conversions','partner_reports','admin_audit_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_admin())', t || '_admin_read', t);
  end loop;
  foreach t in array array['partner_placements','partner_conversions','partner_reports'] loop
    execute format('grant insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t || '_admin_write', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function private.audit_partner_row()', t || '_audit', t);
  end loop;
end $$;
create trigger marketing_campaigns_partner_audit after insert or update or delete on public.marketing_campaigns
  for each row execute function private.audit_partner_row();
