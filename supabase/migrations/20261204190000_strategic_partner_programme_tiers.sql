-- Strategic partner programme (prompt 6, plan approved 4 December 2026). Adds the authorisation register,
-- creative requests, account notes, an operator portal and a quarantine for contributed data.
-- Nothing here writes to PFIE facts, observations or the learning corpus.

alter table public.partnership_profiles drop constraint if exists partnership_profiles_tier_check;
update public.partnership_profiles set tier = 'sponsored' where tier = 'strategic';
alter table public.partnership_profiles
  add constraint partnership_profiles_tier_check check (tier in ('none','standard','featured','sponsored','strategic_data')),
  add column if not exists portal_analytics boolean not null default true,
  add column if not exists portal_reports boolean not null default true,
  add column if not exists portal_intelligence boolean not null default false;

