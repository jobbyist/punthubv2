-- 1xBet's match-result prices on the match cards (owner, 26 Dec 2026: "Turn on 1xbet odds now").
--
-- 1. odds_api_reads + odds_api_claim(): the free plan of The Odds API is 500 credits a month. Every read claims its
--    credits here first. At most 14 a day (South African days), so at most 434 in a 31-day month. The job also asks
--    the provider how many credits are left before it starts and stops at 50 (src/lib/odds/odds-api.ts).
-- 2. bookmaker_prices(): what the "Bookmakers" part of a match card reads. Only complete match results, only the
--    newest read, only while it is under six hours old, only for a live partner the register approves in full. It
--    returns nothing to Puntr Pro members or to a member on a break. market_odds itself stays closed.
-- 3. The job runs at 07:15, 12:15 and 17:15 (South Africa) instead of once a day.
--
-- To switch the prices off: set the bookmaker's row in Admin > Bookmaker compliance to not enabled, or pause the
-- partner in Admin > Affiliates. Picks never use these prices.

create table if not exists public.odds_api_reads (
  id bigint generated always as identity primary key,
  read_at timestamptz not null default now(),
  scope text not null check (char_length(scope) between 1 and 80),
  credits smallint not null check (credits between 1 and 20)
);
create index if not exists odds_api_reads_read_at_idx on public.odds_api_reads (read_at desc);
alter table public.odds_api_reads enable row level security;
revoke all on public.odds_api_reads from anon, authenticated;
grant select on public.odds_api_reads to authenticated;
grant select, insert, delete on public.odds_api_reads to service_role;
drop policy if exists odds_api_reads_admin_read on public.odds_api_reads;
create policy odds_api_reads_admin_read on public.odds_api_reads
  for select to authenticated using (public.is_admin());

create or replace function public.odds_api_claim(p_scope text, p_credits integer default 1)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_day timestamptz := date_trunc('day', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg';
  v_used integer;
begin
  if p_credits is null or p_credits < 1 or p_credits > 20 then
    raise exception 'bad_credits' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('odds_api_claim'));
  select coalesce(sum(credits), 0) into v_used from public.odds_api_reads where read_at >= v_day;
  if v_used + p_credits > 14 then
    return false;
  end if;
  insert into public.odds_api_reads (scope, credits) values (p_scope, p_credits);
  return true;
end;
$$;
revoke all on function public.odds_api_claim(text, integer) from public, anon, authenticated;
grant execute on function public.odds_api_claim(text, integer) to service_role;

create index if not exists market_odds_captured_idx on public.market_odds (captured_at desc);

create or replace function public.bookmaker_prices()
returns table (fixture_id uuid, partner_slug text, prices jsonb, read_at timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with latest as (
    select m.fixture_id, m.source_domain, p.affiliate_partner_slug as slug, max(m.captured_at) as at
    from public.market_odds m
    join public.fixtures f on f.id = m.fixture_id and f.status = 'scheduled' and f.kickoff_at > now()
    join public.bookmaker_odds_permissions p on p.domain = m.source_domain
      and p.enabled and p.licence_status = 'verified' and p.data_rights_status = 'approved'
      and p.automated_access_allowed and p.collection_approved and p.storage_approved
      and p.display_approved and p.attribution_approved and p.retention_approved
      and p.redistribution_approved
    join public.affiliate_partners a on a.slug = p.affiliate_partner_slug
      and a.status = 'live' and a.tracking_link is not null
    where m.market = '1X2' and m.captured_at > now() - interval '6 hours'
      and not (auth.uid() is not null and coalesce(public.is_ad_free(), false))
      and not exists (
        select 1 from public.profiles me
        where me.id = auth.uid() and me.posting_paused_until > now()
      )
    group by m.fixture_id, m.source_domain, p.affiliate_partner_slug
  )
  select l.fixture_id, l.slug, jsonb_object_agg(m.selection, m.price), l.at
  from latest l
  join public.market_odds m
    on m.fixture_id = l.fixture_id and m.source_domain = l.source_domain
   and m.market = '1X2' and m.captured_at = l.at
  group by l.fixture_id, l.slug, l.at
  having count(distinct m.selection) = 3
$$;
revoke all on function public.bookmaker_prices() from public;
grant execute on function public.bookmaker_prices() to anon, authenticated, service_role;

select cron.unschedule('sync-odds-api') where exists (select 1 from cron.job where jobname = 'sync-odds-api');
select cron.schedule('sync-odds-api', '15 5,10,15 * * *',
  $$select public.invoke_cron('/api/cron/sync-odds-api')$$);

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Match cards: 1xBet''s prices, marked as an ad',
       'Upcoming football match cards show 1xBet''s match-result prices with the time Puntr read them, linked with Puntr''s tracking link and labelled as an ad. Not for Pro members, members on a break or before 18+ is confirmed. Reads stay inside The Odds API''s free plan: 14 credits a day, nothing at 50 left.',
       'feature', 'in_progress', 'high', 90,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + 10
where not exists (
  select 1 from public.platform_implementation_tasks t where t.title = 'Match cards: 1xBet''s prices, marked as an ad'
);
