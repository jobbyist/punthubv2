-- PuntPicks (owner-approved name, 13 Dec 2026): PUNT AI drafts picks, the member reviews and locks each one.
-- Nothing is placed without the member's own tap: locking goes through the normal create_prediction path.
-- Ships OFF (app_settings.puntpicks_enabled = 'false'); the owner switches it on in Admin > PUNT AI.

-- 1. Settings and prices ---------------------------------------------------------------------------------------------
insert into public.app_settings (key, value) values
  ('puntpicks_enabled', 'false'),
  ('puntpicks_max_fixtures_per_run', '5'),
  ('puntpicks_daily_fixtures_per_member', '10'),
  ('puntpicks_daily_deep_researches', '12')
on conflict (key) do nothing;

-- Credits per fixture drafted. Quick: algorithmic read plus research already cached (no new Parallel call).
-- Deep: a fresh Parallel Task (core) run, shared by every member for the same fixture (US$0.025, about R0.46).
insert into public.credit_prices (feature, title, credits, active) values
  ('puntpicks_quick', 'PuntPicks Quick draft (per fixture)', 1, true),
  ('puntpicks_deep', 'PuntPicks Deep draft (per fixture)', 3, true)
on conflict (feature) do nothing;

-- 2. Tables ----------------------------------------------------------------------------------------------------------
create table if not exists public.puntpicks_research (
  fixture_id uuid primary key references public.fixtures(id) on delete cascade,
  lean text check (lean in ('home', 'draw', 'away', 'none')),
  strength integer check (strength between 0 and 100),
  summary text not null,
  sources jsonb not null default '[]'::jsonb,
  model text not null,
  researched_at timestamptz not null default now()
);

create table if not exists public.puntpicks_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null check (mode in ('selected', 'top5', 'surprise')),
  tier text not null check (tier in ('quick', 'deep')),
  status text not null default 'drafting' check (status in ('drafting', 'delivered', 'failed')),
  fixtures_requested integer not null default 0,
  credits_charged integer not null default 0,
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);
create index if not exists puntpicks_runs_user_day on public.puntpicks_runs (user_id, created_at desc);

create table if not exists public.puntpicks_drafts (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.puntpicks_runs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  fixture_id uuid not null references public.fixtures(id) on delete cascade,
  tier text not null check (tier in ('quick', 'deep')),
  market text not null default '1X2' check (market = '1X2'),
  selection text not null check (selection in ('home', 'draw', 'away')),
  confidence integer not null check (confidence between 1 and 5),
  -- Coded reasoning, so every member-facing sentence is translated in the app: the code picks the sentence and
  -- facts holds its numbers. summary is the sourced research summary (third-party wording, shown as quoted).
  reasoning_code text not null check (reasoning_code in ('model', 'research', 'agree', 'disagree')),
  facts jsonb not null default '{}'::jsonb,
  summary text,
  sources jsonb not null default '[]'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'ready', 'locked', 'skipped')),
  prediction_id uuid references public.predictions(id),
  created_at timestamptz not null default now(),
  unique (run_id, fixture_id)
);
create index if not exists puntpicks_drafts_user on public.puntpicks_drafts (user_id, created_at desc);
-- One locked PuntPicks draft per pick: the "PuntPicks" tag on a pick is read from here, never from the pick log.
create unique index if not exists puntpicks_drafts_prediction_key on public.puntpicks_drafts (prediction_id) where prediction_id is not null;

alter table public.puntpicks_research enable row level security;
alter table public.puntpicks_runs enable row level security;
alter table public.puntpicks_drafts enable row level security;
revoke all on public.puntpicks_research, public.puntpicks_runs, public.puntpicks_drafts from anon, authenticated;
grant select, insert, update, delete on public.puntpicks_research, public.puntpicks_runs, public.puntpicks_drafts to service_role;
-- Members read their own runs and delivered drafts; the research cache stays server-side.
grant select on public.puntpicks_runs, public.puntpicks_drafts to authenticated;
drop policy if exists puntpicks_runs_own on public.puntpicks_runs;
create policy puntpicks_runs_own on public.puntpicks_runs for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists puntpicks_drafts_own on public.puntpicks_drafts;
create policy puntpicks_drafts_own on public.puntpicks_drafts for select to authenticated
  using ((user_id = auth.uid() and status <> 'pending') or public.is_admin());

-- The assisted tag: which of a member's picks began as a PuntPicks draft. A public read of fixture and pick ids only.
create or replace function public.puntpicks_assisted(p_prediction_ids uuid[])
returns uuid[] language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(array_agg(prediction_id), '{}') from public.puntpicks_drafts
   where prediction_id = any(p_prediction_ids) and status = 'locked';
$$;
revoke all on function public.puntpicks_assisted(uuid[]) from public;
grant execute on function public.puntpicks_assisted(uuid[]) to anon, authenticated, service_role;

-- 3. Charge on delivery ----------------------------------------------------------------------------------------------
-- Drafts are written as 'pending' (invisible). This one transaction takes the credits for every pending draft and
-- opens them. spend_credits is idempotent per ref, so a retry never charges twice, and any failure (for example
-- insufficient credits) rolls the whole thing back: no draft opens and nothing is charged.
create or replace function public.puntpicks_deliver(p_run uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_run public.puntpicks_runs;
  v_draft record;
  v_receipt jsonb;
  v_charged integer := 0;
  v_opened integer := 0;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext('puntpicks:' || v_uid::text));
  select * into v_run from public.puntpicks_runs where id = p_run and user_id = v_uid;
  if not found then raise exception 'not_available' using errcode = 'P0001'; end if;
  if v_run.status = 'delivered' then
    return jsonb_build_object('charged', v_run.credits_charged, 'drafts', (select count(*) from public.puntpicks_drafts where run_id = p_run and status <> 'pending'), 'balance', public.credit_balance(v_uid));
  end if;
  if v_run.status <> 'drafting' then raise exception 'not_available' using errcode = 'P0001'; end if;
  for v_draft in select id, tier, fixture_id from public.puntpicks_drafts where run_id = p_run and status = 'pending' order by created_at loop
    v_receipt := public.spend_credits('puntpicks_' || v_draft.tier, 'puntpicks:' || v_draft.id::text);
    v_charged := v_charged + coalesce((v_receipt ->> 'charged')::integer, 0);
    v_opened := v_opened + 1;
  end loop;
  if v_opened = 0 then raise exception 'not_available' using errcode = 'P0001'; end if;
  update public.puntpicks_drafts set status = 'ready' where run_id = p_run and status = 'pending';
  update public.puntpicks_runs set status = 'delivered', credits_charged = v_charged, delivered_at = now() where id = p_run;
  return jsonb_build_object('charged', v_charged, 'drafts', v_opened, 'balance', public.credit_balance(v_uid));
end;
$$;
revoke all on function public.puntpicks_deliver(uuid) from public, anon;
grant execute on function public.puntpicks_deliver(uuid) to authenticated, service_role;

-- 4. Parallel budget: its own family, carved out of core (sum stays US$200) ------------------------------------------
-- Provider key 'parallel-task:core:picks' is Task core priced as usual but counted in the 'parallel-picks' family,
-- so every PuntPicks research call is gated by api_budget_claim_context, the family ceiling and the US$200 hard stop.
create or replace function public.api_provider_family(p_provider text)
returns text language sql immutable set search_path to 'public', 'pg_temp' as $function$
  select case
    when p_provider = 'parallel-chat:medium' then 'parallel-newsroom'
    when p_provider = 'parallel-task:core:picks' then 'parallel-picks'
    when p_provider = 'parallel-task:core' then 'parallel'
    when p_provider in ('parallel-chat:low', 'parallel-monitor:lite', 'parallel-task:lite', 'parallel-chat:low:settlement')
      then 'parallel-aux'
    else split_part(split_part(p_provider, ':', 1), '-', 1)
  end;
$function$;

insert into public.api_unit_prices (provider, usd_per_unit, note)
values ('parallel-task:core:picks', 0.025, 'PuntPicks Deep research: Task API core, counted in the parallel-picks family')
on conflict (provider) do nothing;
insert into public.api_quota_limits (provider, daily_cap, monthly_cap, note)
values ('parallel-task:core:picks', 12, 360, 'PuntPicks Deep research, one fresh run per fixture, shared by members (12 a day, 360 a month: at most US$9 a month)')
on conflict (provider) do nothing;

update public.api_budgets set monthly_usd = 140, updated_at = now(),
  note = 'Core Parallel: all PFIE Search, Extract and Responses plus team badges. US$140 monthly (US$10 carved out for PuntPicks, owner brief 13 Dec 2026); the general lane stops US$10 below so settlement keeps headroom.'
  where family = 'parallel';
insert into public.api_budgets (family, monthly_usd, note, updated_at)
values ('parallel-picks', 10, 'PuntPicks Deep research (Task core, US$0.025 a fixture, cached once per fixture and shared). US$10 monthly, carved from core on 13 Dec 2026; the sum of all families stays US$200.', now())
on conflict (family) do update set monthly_usd = excluded.monthly_usd, note = excluded.note, updated_at = now();

-- 5. Legal notice versions and tracking ------------------------------------------------------------------------------
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-13-puntpicks', now(), '/terms'),
  ('privacy', '2026-12-13-puntpicks', now(), '/privacy')
on conflict (kind, version) do nothing;

insert into public.platform_implementation_tasks (sort_order, title, description, status, progress, updated_at)
select 1160, 'Job 5: PuntPicks (PUNT AI drafts, you review and lock)',
  'Quick (1 credit a fixture) and Deep (3 credits a fixture, shared Parallel research) drafts for member-chosen, Today''s top 5 or Surprise me fixtures. Charged only on delivery. Own parallel-picks budget family (US$10 carved from core). Ships OFF; switch on in Admin > PUNT AI after the end-to-end check.',
  'in_progress', 80, now()
where not exists (select 1 from public.platform_implementation_tasks where sort_order = 1160);
