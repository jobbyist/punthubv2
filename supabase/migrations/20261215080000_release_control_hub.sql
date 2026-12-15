-- Admin > Release control: a daily health read-out and a comms calendar (owner request, 15 Dec 2026).
-- Admin-only. No member data is shown beyond counts.

create table if not exists public.release_comms (
  id uuid primary key default gen_random_uuid(),
  release text not null,
  channel text not null check (channel in ('popup','email','newsroom','legal','social')),
  title text not null,
  status text not null default 'todo' check (status in ('todo','ready','scheduled','sent','skipped')),
  scheduled_for timestamptz,
  notes text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.release_comms enable row level security;

create policy release_comms_admin_all on public.release_comms
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.release_comms to authenticated;
grant all on public.release_comms to service_role;

insert into public.release_comms (release, channel, title, status, notes, sort_order) values
  ('Weekly top-predictor bonus', 'popup', 'Pop-up: weekly PuntPoints bonus for the top 10', 'todo', 'Owner activates manually from Admin > Notifications. Not sent yet.', 10),
  ('Weekly top-predictor bonus', 'email', 'Email update: weekly top-predictor bonus', 'todo', 'Owner sends manually from Admin > Emails after approving the screenshot.', 11),
  ('Weekly top-predictor bonus', 'newsroom', 'Newsroom article (Product development) with cover image', 'todo', 'Publishing creates its own bell notification: keep only the pop-up one.', 12),
  ('Festive League, Mini-Leagues nav and entry points', 'popup', 'Festive League pop-up (Admin > Pop-ups)', 'sent', 'Live for signed-out visitors and members not yet in the league.', 20),
  ('Festive League, Mini-Leagues nav and entry points', 'email', 'Email: Festive League and monthly giveaway', 'todo', 'Owner sends manually from Admin > Emails ("Email is good", 15 Dec).', 21),
  ('Festive League, Mini-Leagues nav and entry points', 'social', 'Festive League giveaway reel, feed and story assets', 'ready', 'Assets approved by counsel wording on 15 Dec. Post when ready.', 22),
  ('R500 OTT voucher draw', 'legal', 'Decide: extend or retire the draw (closed 23:59 SAST, 14 Dec, 0 valid entries)', 'todo', 'Owner decision. Extending changes published rules and needs counsel.', 30)
on conflict do nothing;

-- One call for the daily health card. Admin-only; returns counts, never member details.
create or replace function public.admin_release_health()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public','pg_temp'
as $$
declare
  today date := (now() at time zone 'Africa/Johannesburg')::date;
  out jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select jsonb_build_object(
    'signups_24h', (select count(*) from public.profiles where created_at > now() - interval '24 hours'),
    'signups_7d',  (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'wap_7d',      (select count(distinct user_id) from public.predictions where created_at > now() - interval '7 days'),
    'picks_24h',   (select count(*) from public.predictions where created_at > now() - interval '24 hours'),
    'failed_jobs_24h', (select count(*) from cron.job_run_details where status = 'failed' and start_time > now() - interval '24 hours'),
    'resend_today', coalesce((select sum(calls) from public.content_api_usage where provider = 'resend' and day = today), 0),
    'resend_daily_cap', coalesce((select daily_cap from public.api_quota_limits where provider = 'resend'), 0),
    'brevo_today',  coalesce((select sum(calls) from public.content_api_usage where provider = 'brevo' and day = today), 0),
    'brevo_daily_cap', coalesce((select daily_cap from public.api_quota_limits where provider = 'brevo'), 0),
    'legal_open',   (select count(*) from public.legal_review_items where status in ('open','sent_to_counsel','in_review','changes_required')),
    'legal_overdue',(select count(*) from public.legal_review_items where status in ('open','sent_to_counsel','in_review','changes_required') and due_date is not null and due_date < today),
    'tasks_open',   (select count(*) from public.platform_implementation_tasks where status in ('planned','in_progress')),
    'tasks_blocked',(select count(*) from public.platform_implementation_tasks where status = 'blocked'),
    'popups_on',    (select count(*) from public.popup_settings where enabled and key <> 'global'),
    'popups_total', (select count(*) from public.popup_settings where key <> 'global'),
    'popups_master_on', coalesce((select enabled from public.popup_settings where key = 'global'), true)
  ) into out;
  return out;
end;
$$;

revoke all on function public.admin_release_health() from public, anon;
grant execute on function public.admin_release_health() to authenticated, service_role;
