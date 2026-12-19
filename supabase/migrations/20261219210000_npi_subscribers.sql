-- NO PUNT INTENDED. as a channel for the email list (owner, 19 Dec 2026). Readers can ask, on any issue, the archive
-- page or the PDF form, for an email each time a new volume is out and, separately and optionally, for Puntr news and
-- offers. Both boxes start unticked. Members turn on Puntr emails through their own account consent instead.
-- Written only by the server (service role); admins can read and export. Unsubscribes use waitlist_unsubscribes,
-- which every Puntr email to an address without an account already checks.

create table if not exists public.npi_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (char_length(email) <= 254 and email = lower(email)),
  -- Email when a new volume of NO PUNT INTENDED. is out.
  weekly boolean not null default false,
  -- Separate, optional consent to Puntr news and offers by email.
  marketing boolean not null default false,
  source text not null check (source in ('issue', 'landing', 'pdf')),
  first_slug text check (first_slug is null or first_slug ~ '^[a-z0-9-]{3,80}$'),
  notice_version text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.npi_subscribers enable row level security;
create policy npi_subscribers_admin_read on public.npi_subscribers
  for select to authenticated using (public.is_admin());
grant select on public.npi_subscribers to authenticated;
grant all on public.npi_subscribers to service_role;

-- Flood guard, as on npi_downloads: at most 60 new addresses a minute across the site.
create or replace function public.npi_subscribers_guard() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.npi_subscribers where created_at > now() - interval '1 minute') >= 60 then
    raise exception 'slow_down';
  end if;
  return new;
end;
$$;
revoke all on function public.npi_subscribers_guard() from public, anon, authenticated;

-- Readers who already asked for new-volume emails on the PDF form join the list as weekly subscribers.
insert into public.npi_subscribers (email, weekly, marketing, source, first_slug, notice_version, created_at)
select distinct on (d.email) d.email, true, false, 'pdf', i.slug, d.notice_version, d.created_at
from public.npi_downloads d join public.npi_issues i on i.id = d.issue_id
where d.alerts_opt_in
order by d.email, d.created_at
on conflict (email) do nothing;

-- The guard starts after the backfill so the one-time copy is never slowed.
create trigger npi_subscribers_guard before insert on public.npi_subscribers
  for each row execute function public.npi_subscribers_guard();

insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-19-npi-subscribe', now(), '/privacy')
on conflict (kind, version) do nothing;

-- A member who turns on Puntr emails from an issue is recorded like Account > Privacy, with its own source.
alter table public.consent_records drop constraint if exists consent_records_source_check;
alter table public.consent_records add constraint consent_records_source_check
  check (source = any (array['join', 'banner', 'account', 'pwa_prompt', 'npi']));
