-- NO PUNT INTENDED waiting list: one email when Vol. 1 is out (18 December 2026).
create table if not exists public.npi_waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (char_length(email) <= 254 and email = lower(email)),
  source text not null default 'popup' check (source ~ '^[a-z_]{1,32}$'),
  consented_at timestamptz not null default now(),
  alerted_at timestamptz
);
alter table public.npi_waitlist enable row level security;
-- Writes go through the server (service role). Only admins can read.
create policy npi_waitlist_admin_read on public.npi_waitlist for select to authenticated using (public.is_admin());

-- Flood guard for the public form.
create or replace function public.npi_waitlist_guard() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.npi_waitlist where consented_at > now() - interval '1 minute') >= 60 then
    raise exception 'slow_down';
  end if;
  return new;
end;
$$;
revoke all on function public.npi_waitlist_guard() from public, anon, authenticated;
create trigger npi_waitlist_guard before insert on public.npi_waitlist
  for each row execute function public.npi_waitlist_guard();

-- Retention: 30 days after the alert; if no alert is ever sent, nothing is kept past 31 March 2027.
select cron.schedule('npi-waitlist-retention', '20 2 * * *', $$
  delete from public.npi_waitlist
  where alerted_at < now() - interval '30 days' or (alerted_at is null and now() >= timestamptz '2027-04-01 00:00+02')
$$);

insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-05-npi', now(), '/privacy'),
  ('cookies', '2026-12-05-npi', now(), '/cookies')
on conflict (kind, version) do nothing;

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, due_date, sort_order)
select 'B6 NO PUNT INTENDED waiting-list pop-up', 'Branded pop-up for guests and members that collects an email for one Vol. 1 alert, until 18 December. Admin sees the list.',
  'Task B: 14 December release', 'completed', 'high', 100, date '2026-12-05', -695
where not exists (select 1 from public.platform_implementation_tasks where title = 'B6 NO PUNT INTENDED waiting-list pop-up');
