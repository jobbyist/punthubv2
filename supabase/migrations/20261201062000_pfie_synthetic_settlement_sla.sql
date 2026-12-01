-- Record synthetic settlement SLA experiments separately from real prediction and settlement ledgers.
alter table public.synthetic_sessions
  drop constraint if exists synthetic_sessions_session_type_check;

alter table public.synthetic_sessions
  add constraint synthetic_sessions_session_type_check
  check (
    session_type = any (
      array[
        'read_only_browser',
        'read_only_route_check',
        'forecast_research',
        'settlement_sla'
      ]::text[]
    )
  );

create index if not exists synthetic_sessions_settlement_sla_idx
  on public.synthetic_sessions (experiment_id, created_at desc)
  where session_type = 'settlement_sla';

comment on column public.synthetic_sessions.metadata is
  'Synthetic test metadata only. Settlement SLA test rows must be explicitly marked synthetic and excluded from real-user learning and product analytics.';
