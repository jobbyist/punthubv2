-- PFIE multi-source deterministic Match Card model.
-- All writes/reads are server-side through the Supabase service role; no member-level inputs are stored.

create table if not exists public.pfie_match_model_runs (
  id uuid primary key default gen_random_uuid(),
  model_version text not null,
  status text not null default 'running'
    check (status in ('running', 'succeeded', 'partial', 'failed')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  errors text[] not null default '{}'::text[]
);

create index if not exists pfie_match_model_runs_started_idx
  on public.pfie_match_model_runs (started_at desc);

create table if not exists public.pfie_match_model_features (
  id uuid primary key default gen_random_uuid(),
  fixture_id uuid not null references public.fixtures(id) on delete cascade,
  model_version text not null,
  feature_hash text not null check (length(feature_hash) = 64),
  writeup_hash text,
  features jsonb not null default '{}'::jsonb,
  evidence jsonb not null default '[]'::jsonb,
  coverage_score smallint not null default 0 check (coverage_score between 0 and 100),
  source_observed_at jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint pfie_match_model_features_fixture_version_hash_key
    unique (fixture_id, model_version, feature_hash)
);

create index if not exists pfie_match_model_features_fixture_created_idx
  on public.pfie_match_model_features (fixture_id, created_at desc);

create table if not exists public.pfie_match_model_predictions (
  id uuid primary key default gen_random_uuid(),
  fixture_id uuid not null references public.fixtures(id) on delete cascade,
  feature_id uuid not null references public.pfie_match_model_features(id) on delete cascade,
  model_version text not null,
  probabilities jsonb not null,
  expected_goals jsonb not null,
  algorithmic_read text not null check (algorithmic_read in ('home', 'draw', 'away', 'even')),
  confidence_score smallint not null check (confidence_score between 0 and 100),
  confidence_components jsonb not null default '{}'::jsonb,
  prediction_metadata jsonb not null default '{}'::jsonb,
  predicted_at timestamptz not null default now(),
  constraint pfie_match_model_predictions_fixture_feature_key
    unique (fixture_id, model_version, feature_id)
);

create index if not exists pfie_match_model_predictions_fixture_latest_idx
  on public.pfie_match_model_predictions (fixture_id, model_version, predicted_at desc);

create table if not exists public.pfie_match_model_evaluations (
  id uuid primary key default gen_random_uuid(),
  prediction_id uuid not null references public.pfie_match_model_predictions(id) on delete cascade,
  fixture_id uuid not null references public.fixtures(id) on delete cascade,
  actual_home_score smallint not null check (actual_home_score >= 0),
  actual_away_score smallint not null check (actual_away_score >= 0),
  actual_result text not null check (actual_result in ('home', 'draw', 'away')),
  brier_score numeric(10, 8) not null check (brier_score between 0 and 2),
  log_loss numeric(10, 8) not null check (log_loss >= 0),
  evaluated_at timestamptz not null default now(),
  label_provenance jsonb not null default '{}'::jsonb,
  constraint pfie_match_model_evaluations_prediction_key unique (prediction_id)
);

create index if not exists pfie_match_model_evaluations_fixture_idx
  on public.pfie_match_model_evaluations (fixture_id, evaluated_at desc);

alter table public.pfie_match_model_runs enable row level security;
alter table public.pfie_match_model_features enable row level security;
alter table public.pfie_match_model_predictions enable row level security;
alter table public.pfie_match_model_evaluations enable row level security;

revoke all on public.pfie_match_model_runs from public, anon, authenticated;
revoke all on public.pfie_match_model_features from public, anon, authenticated;
revoke all on public.pfie_match_model_predictions from public, anon, authenticated;
revoke all on public.pfie_match_model_evaluations from public, anon, authenticated;

grant select, insert, update, delete on public.pfie_match_model_runs to service_role;
grant select, insert, update, delete on public.pfie_match_model_features to service_role;
grant select, insert, update, delete on public.pfie_match_model_predictions to service_role;
grant select, insert, update, delete on public.pfie_match_model_evaluations to service_role;

comment on table public.pfie_match_model_features is
  'Versioned, reproducible match feature snapshots from PFIE verified results/standings, sourced PUNT AI match write-ups, consented aggregate member consensus and eligible Polymarket signals. No chat or member identifiers.';
comment on table public.pfie_match_model_predictions is
  'Versioned deterministic Puntr Model predictions. Confidence is evidence strength, not a guaranteed outcome or calibrated win probability.';
comment on table public.pfie_match_model_evaluations is
  'Outcome evaluation ledger for model calibration, populated only from independently verified PFIE result labels.';
