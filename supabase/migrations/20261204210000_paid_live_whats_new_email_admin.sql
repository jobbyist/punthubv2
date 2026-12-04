-- Paid features live now, Pro entitlements, "What's new" pop-ups and Admin email settings (4 Dec 2026).

-- 1. "What's new" pop-up: a bell notification that is also shown once on screen until popup_until. ---------------
alter table public.notifications add column if not exists popup_until timestamptz;
alter table public.user_notifications add column if not exists popup_seen_at timestamptz;

-- 2. Per-email provider and wording overrides (service role only: no policies on purpose). ----------------------
create table if not exists public.email_templates (
  key text primary key check (key ~ '^[a-z0-9_]{2,40}$'),
  provider text not null default 'resend' check (provider in ('resend', 'brevo')),
  subject text check (subject is null or char_length(subject) between 3 and 140),
  heading text check (heading is null or char_length(heading) between 3 and 140),
  body text check (body is null or char_length(body) between 3 and 5000),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.email_templates enable row level security;
revoke all on public.email_templates from anon, authenticated;

-- 3. Campaigns: reuse marketing_email_campaigns; the outbox renders from the campaign row. ---------------------
alter table public.marketing_email_campaigns
  add column if not exists kind text not null default 'marketing' check (kind in ('service', 'marketing')),
  add column if not exists provider text not null default 'resend' check (provider in ('resend', 'brevo')),
  add column if not exists heading text,
  add column if not exists cta_label text,
  add column if not exists cta_url text;
alter table public.email_outbox
  add column if not exists campaign_id uuid references public.marketing_email_campaigns(id) on delete cascade;
create unique index if not exists email_outbox_campaign_once on public.email_outbox (campaign_id, user_id)
  where campaign_id is not null;

-- 4. Pro badge on public profiles: a yes/no only. --------------------------------------------------------------
create or replace function public.public_pro_badge(p_user uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select not coalesce(p.is_ai_participant, false) and not p.is_banned
    and (p.account_type = 'pro' or public.has_entitlement(p.id, 'pro'))
    from public.profiles p where p.id = p_user), false);
$$;
revoke all on function public.public_pro_badge(uuid) from public;
grant execute on function public.public_pro_badge(uuid) to anon, authenticated, service_role;

-- 5. Advanced tipster analytics: included in Pro; otherwise 'tipster_deep_stats' credits unlock one tipster for
--    the South African day. Figures come from the same public picks and results as the free record. ------------
create or replace function public.tipster_breakdown(p_tipster uuid, p_unlock boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_pro boolean;
  v_price integer;
  v_ref text;
  v_open boolean;
  v_charged integer := 0;
  v_rows jsonb;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.public_profiles where id = p_tipster) then
    raise exception 'unknown_tipster' using errcode = 'P0001';
  end if;
  select public.has_entitlement(v_uid, 'pro') or p.account_type = 'pro' into v_pro
    from public.profiles p where p.id = v_uid;
  v_pro := coalesce(v_pro, false);
  select credits into v_price from public.credit_prices where feature = 'tipster_deep_stats' and active;
  v_ref := 'deepstats:' || p_tipster::text || ':' || to_char(now() at time zone 'Africa/Johannesburg', 'YYYYMMDD');
  v_open := v_pro or exists (select 1 from public.credit_ledger
    where user_id = v_uid and kind = 'spend' and ref_id = v_ref);
  if not v_open and p_unlock then
    v_charged := coalesce((public.spend_credits('tipster_deep_stats', v_ref) ->> 'charged')::integer, 0);
    v_open := true;
  end if;
  if not v_open then
    return jsonb_build_object('locked', true, 'price', v_price, 'balance', public.credit_balance(v_uid));
  end if;
  with base as (
    select p.market, f.sport,
      case when p.odds < 1.5 then 'under_1_50' when p.odds < 2 then '1_50_to_1_99'
           when p.odds < 3 then '2_00_to_2_99' else '3_00_plus' end as band,
      r.result, r.units
    from public.predictions p
    join public.prediction_results r on r.prediction_id = p.id
    join public.fixtures f on f.id = p.fixture_id
    where p.user_id = p_tipster and r.result in ('won', 'lost')
  ), grouped as (
    select 'market' as dim, market as key, result, units from base
    union all select 'sport', sport, result, units from base
    union all select 'odds', band, result, units from base
  ), agg as (
    select dim, key, count(*)::integer as settled, count(*) filter (where result = 'won')::integer as wins,
      round(coalesce(sum(units), 0), 2) as units, round(coalesce(sum(units), 0) / count(*), 4) as roi
    from grouped group by dim, key
  )
  select coalesce(jsonb_agg(to_jsonb(agg) order by dim, settled desc, key), '[]'::jsonb) into v_rows from agg;
  return jsonb_build_object('locked', false, 'pro', v_pro, 'charged', v_charged,
    'balance', public.credit_balance(v_uid), 'rows', v_rows);
end $$;
revoke all on function public.tipster_breakdown(uuid, boolean) from public, anon;
grant execute on function public.tipster_breakdown(uuid, boolean) to authenticated, service_role;

-- 6. No product spends 'match_insight', so it must not be able to take credits. --------------------------------
update public.credit_prices set active = false where feature = 'match_insight';

-- 7. Legal notice versions. Apply when the matching copy is deployed. ------------------------------------------
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-04-r30-paid-features-live', now(), '/terms'),
  ('privacy', '2026-12-04-email-providers', now(), '/privacy')
on conflict (kind, version) do nothing;

-- 8. This release's announcement: bell plus a pop-up after sign-in for 14 days. --------------------------------
insert into public.notifications (title, message, category, target_url, audience, published_at, popup_until)
select 'Credits and Puntr Pro are live',
  'AI betslip reads and advanced tipster analytics now work with Pay-As-You-Go credits or Puntr Pro. 18+. T&Cs apply.',
  'Product', '/pricing', 'all', now(), now() + interval '14 days'
where not exists (select 1 from public.notifications where title = 'Credits and Puntr Pro are live');

-- 9. The matching email, saved as a draft: it is sent from Admin > Emails only after the owner approves it. -----
insert into public.marketing_email_campaigns
  (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status)
select 'Release: credits and Puntr Pro are live', 'service', 'all', 'resend',
  'Update: Puntr credits and Puntr Pro now work',
  'Credits and Puntr Pro are live',
  E'This is a service update about changes to your Puntr account.\n\nFrom 4 December 2026, Pay-As-You-Go credits can be used straight away, including credits already in your Wallet. An AI betslip read uses 3 credits and only when the read succeeds. Opening one tipster''s advanced analytics uses 2 credits for the day.\n\nPuntr Pro (R99 a month, cancel any time) includes 10 AI betslip reads a day, advanced tipster analytics, ad-free browsing, a Pro badge and Tipster Support extras.\n\nWhat changes for free members: pasted and photographed betslips now need credits or Puntr Pro. Typing a slip in stays free, and so do picks, records and leaderboards.\n\nWe have updated our Terms, Refunds and Privacy pages to match. Past results never predict future ones.',
  'See what is included', 'https://puntr.co.za/pricing', 'draft'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Release: credits and Puntr Pro are live');
