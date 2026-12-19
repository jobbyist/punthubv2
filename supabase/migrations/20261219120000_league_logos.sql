-- 19 Dec 2026: official league and cup logos for every covered competition (owner request).
-- The job (/api/cron/league-logos) mirrors each competition's logo to the public `media` bucket
-- (leagues/<key>.<ext>) so visitors' browsers never call third parties, and records it here.
-- The app shows the stored logo first, then the bundled /leagues/<key>.webp, then the monogram.

create table if not exists public.league_logos (
  competition_key text primary key check (competition_key ~ '^[a-z0-9-]{2,40}$'),
  competition_name text not null check (char_length(competition_name) between 1 and 120),
  logo_url text not null check (logo_url ~ '^https://'),
  source_page text,
  source_image text,
  method text not null check (method in ('sofascore_known', 'parallel_sofascore', 'manual')),
  checked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.league_logos enable row level security;

drop policy if exists league_logos_public_read on public.league_logos;
create policy league_logos_public_read on public.league_logos
  for select to anon, authenticated
  using (true);

revoke all on public.league_logos from anon, authenticated;
grant select on public.league_logos to anon, authenticated;
grant select, insert, update, delete on public.league_logos to service_role;

create or replace function public.league_logos_touch()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists league_logos_touch on public.league_logos;
create trigger league_logos_touch before update on public.league_logos
  for each row execute function public.league_logos_touch();

-- Weekly (Mondays 03:17 UTC): picks up newly covered competitions. Stored logos are kept unless ?force=1.
do $$
begin
  perform cron.unschedule('league-logos');
exception when others then null;
end $$;
select cron.schedule('league-logos', '17 3 * * 1', $$select public.invoke_cron('/api/cron/league-logos')$$);
