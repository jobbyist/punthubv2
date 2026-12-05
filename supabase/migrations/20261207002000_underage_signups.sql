-- Owner (5 December 2026): an under-18 sign-up is blocked and shown as "Underage" in Admin > Users. Only the account
-- id and the time are kept (never the date of birth). Rows and their accounts are removed after 12 months.
create table if not exists public.underage_signups (
  user_id uuid primary key references auth.users (id) on delete cascade,
  flagged_at timestamptz not null default now()
);
alter table public.underage_signups enable row level security;
revoke all on public.underage_signups from public, anon, authenticated;
grant select, insert, delete on public.underage_signups to service_role;

-- A flagged account can never create a profile, whatever date it sends next.
create or replace function private.block_underage_profile()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.underage_signups where user_id = new.id) then
    raise exception 'under_18' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists block_underage_profile on public.profiles;
create trigger block_underage_profile before insert on public.profiles
  for each row execute function private.block_underage_profile();

select cron.schedule(
  'purge-underage-signups',
  '23 2 * * *',
  $$delete from auth.users u using public.underage_signups s
    where u.id = s.user_id and s.flagged_at < now() - interval '12 months'
      and not exists (select 1 from public.profiles p where p.id = u.id)$$
);
