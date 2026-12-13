-- PuntPicks background drafting (owner test, 13 Dec 2026): Deep research takes 65 to 100 seconds a fixture, so a run no
-- longer drafts inside the member's web request. A run is queued, drafted by /api/cron/puntpicks-worker (nudged at
-- once, and by pg_cron every minute), and the member gets a bell notification when the drafts are ready.
-- Credits are still taken only on delivery, in one idempotent transaction; a failed run costs nothing.

alter table public.puntpicks_runs drop constraint if exists puntpicks_runs_status_check;
alter table public.puntpicks_runs add constraint puntpicks_runs_status_check
  check (status in ('queued', 'drafting', 'delivered', 'failed'));
alter table public.puntpicks_runs alter column status set default 'queued';
alter table public.puntpicks_runs
  add column if not exists fixture_ids uuid[] not null default '{}',
  add column if not exists done integer not null default 0,
  add column if not exists error_code text,
  add column if not exists started_at timestamptz,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists notified_at timestamptz;
create index if not exists puntpicks_runs_open on public.puntpicks_runs (status, updated_at) where status in ('queued', 'drafting');

-- The run left behind by the first owner test (timed out, nothing charged).
update public.puntpicks_runs set status = 'failed', error_code = 'unavailable' where status = 'drafting' and fixture_ids = '{}';

-- Delivery on a member's behalf, for the background worker (service role only). puntpicks_deliver and spend_credits
-- read the member from auth.uid(), so the worker sets it for this transaction only.
create or replace function public.puntpicks_deliver_as(p_run uuid, p_user uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from public.puntpicks_runs where id = p_run and user_id = p_user) then
    raise exception 'not_available' using errcode = 'P0001';
  end if;
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_user::text, 'role', 'authenticated')::text, true);
  return public.puntpicks_deliver(p_run);
end;
$$;
revoke all on function public.puntpicks_deliver_as(uuid, uuid) from public, anon, authenticated;
grant execute on function public.puntpicks_deliver_as(uuid, uuid) to service_role;

-- Backstop: every minute, pick up queued or abandoned runs.
select cron.unschedule('puntpicks-worker') where exists (select 1 from cron.job where jobname = 'puntpicks-worker');
select cron.schedule('puntpicks-worker', '* * * * *', $$select public.invoke_cron('/api/cron/puntpicks-worker')$$);
