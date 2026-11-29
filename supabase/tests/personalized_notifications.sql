-- Personalized notification engine schema and safety regression checks.
begin;

select plan(8);

select has_table('public','notification_preferences','member notification preferences exist');
select has_table('public','personalized_notification_events','personalized event ledger exists');
select has_table('public','notification_channel_deliveries','per-channel delivery ledger exists');
select has_function('public','enqueue_personalized_notification',array[
  'uuid','text','text','text','text','text','text','jsonb','timestamp with time zone','text','text'
],'trusted event enqueue RPC exists');

select ok(
  (select relrowsecurity from pg_class where oid='public.notification_preferences'::regclass),
  'notification preferences use row level security'
);
select ok(
  (select relrowsecurity from pg_class where oid='public.personalized_notification_events'::regclass),
  'event ledger uses row level security'
);
select ok(
  exists(select 1 from pg_indexes where schemaname='public' and indexname='notifications_source_event_unique'),
  'in-app materialization is idempotent per source event'
);
select ok(
  exists(select 1 from pg_indexes where schemaname='public' and indexname='email_outbox_event_key_unique'),
  'email outbox event keys are deduplicated'
);

select * from finish();
rollback;
