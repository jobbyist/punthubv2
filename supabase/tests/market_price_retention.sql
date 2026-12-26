-- Local throwaway database only: run this file on an empty database, with the migration's path as :migration.
--   psql -v migration=supabase/migrations/20261226213000_market_price_retention.sql -f supabase/tests/market_price_retention.sql
-- Passes when it ends with MARKET_PRICE_RETENTION_TESTS_PASSED.
\set ON_ERROR_STOP on
do $$ declare r text; begin foreach r in array array['anon','authenticated','service_role'] loop if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I', r); end if; end loop; end $$;
create schema private; create schema cron;
create table cron.job(jobid serial, jobname text, schedule text, command text);
create function cron.schedule(n text, s text, c text) returns bigint language sql as $$insert into cron.job(jobname,schedule,command) values(n,s,c) returning jobid$$;
create function cron.unschedule(i integer) returns boolean language sql as $$delete from cron.job where jobid=i returning true$$;
create table public.pfie_market_observations(id bigint generated always as identity primary key, market_outcome_id uuid, source_timestamp timestamptz, observed_at timestamptz default now(), note text);
create index pfie_market_observations_latest_idx on pfie_market_observations(market_outcome_id, source_timestamp desc, observed_at desc);
create index pfie_market_observations_latest_tiebreak_idx on pfie_market_observations(market_outcome_id, source_timestamp desc, observed_at desc, id desc);
insert into pfie_market_observations(market_outcome_id, source_timestamp, observed_at, note)
select o, t, t, n from (values
  ('00000000-0000-0000-0000-000000000001'::uuid, now()-interval '9 days', 'old'),
  ('00000000-0000-0000-0000-000000000001', now()-interval '8 days', 'old'),
  ('00000000-0000-0000-0000-000000000001', now()-interval '6 days', 'recent'),
  ('00000000-0000-0000-0000-000000000001', now(), 'recent'),
  ('00000000-0000-0000-0000-000000000002', now()-interval '20 days', 'old'),
  ('00000000-0000-0000-0000-000000000002', now()-interval '10 days', 'newest of a quiet market')) v(o, t, n);
\i :migration
\i :migration
create function ok(b boolean, m text) returns void language plpgsql as $$begin if b is not true then raise exception 'FAILED: %', m; end if; end$$;
select ok((select count(*) from cron.job where jobname='market-observations-retention')=1, 'one job');
select ok(to_regclass('public.pfie_market_observations_latest_idx') is null, 'spare index gone');
select ok(private.prune_market_observations(p_limit => 1)=1, 'limit holds');
select ok(private.prune_market_observations()=2, 'the other old rows go');
select ok((select count(*) from pfie_market_observations where note='old')=0 and (select count(*) from pfie_market_observations)=3, 'recent and newest rows stay');
select ok(private.prune_market_observations()=0, 'nothing more');
do $$ begin perform private.prune_market_observations(interval '1 day'); raise exception 'FAILED: short keep'; exception when raise_exception then if sqlerrm <> 'keep_at_least_seven_days' then raise; end if; end $$;
select ok(not has_function_privilege('authenticated','private.prune_market_observations(interval,integer)','execute'), 'members cannot run it');
select 'MARKET_PRICE_RETENTION_TESTS_PASSED';
