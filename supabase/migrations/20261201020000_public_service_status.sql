create table if not exists public.service_status (
 id uuid primary key default gen_random_uuid(), service_key text not null unique, name text not null, category text not null,
 status text not null default 'maintenance' check(status in ('online','maintenance','offline')), description text,
 is_coming_soon boolean not null default false, manual_status text check(manual_status in ('online','maintenance','offline')),
 manual_message text, last_checked_at timestamptz, updated_at timestamptz not null default now(), check_details jsonb not null default '{}'::jsonb
);
create table if not exists public.service_status_events (
 id uuid primary key default gen_random_uuid(), service_key text not null,
 previous_status text check(previous_status in ('online','maintenance','offline')),
 new_status text not null check(new_status in ('online','maintenance','offline')), message text,
 changed_by uuid references auth.users(id) on delete set null,
 source text not null check(source in ('automated','admin')), created_at timestamptz not null default now()
);
create index if not exists service_status_events_created_idx on public.service_status_events(created_at desc);
create index if not exists service_status_events_service_idx on public.service_status_events(service_key,created_at desc);
alter table public.service_status enable row level security;
alter table public.service_status_events enable row level security;
drop policy if exists "Public can read service status" on public.service_status;
create policy "Public can read service status" on public.service_status for select to anon, authenticated using(true);
drop policy if exists "Public can read service status events" on public.service_status_events;
create policy "Public can read service status events" on public.service_status_events for select to anon, authenticated using(true);
grant select on public.service_status,public.service_status_events to anon,authenticated;
grant select,insert,update,delete on public.service_status,public.service_status_events to service_role;
insert into public.service_status(service_key,name,category,status,description,is_coming_soon) values
('platform','Puntr Platform','Core','maintenance','Awaiting first automated audit',false),
('pfie','PFIE Intelligence Engine','Data & intelligence','maintenance','Awaiting first automated audit',false),
('fixtures','Fixtures','Data & intelligence','maintenance','Awaiting first automated audit',false),
('results','Results & settlement','Data & intelligence','maintenance','Awaiting first automated audit',false),
('standings','Standings & tables','Data & intelligence','maintenance','Awaiting first automated audit',false),
('leaderboards','Leaderboards','Community','maintenance','Awaiting first automated audit',false),
('duels','Head-to-head duels','Community','maintenance','Awaiting first automated audit',false),
('pro','Puntr Pro','Accounts & billing','maintenance','Awaiting first automated audit',false),
('wallet','PAYG wallet & credits','Accounts & billing','maintenance','Awaiting first automated audit',false),
('payments','Payments','Accounts & billing','maintenance','Awaiting first automated audit',false),
('puntpoints','PuntPoints & rewards','Community','maintenance','Awaiting first automated audit',false),
('punt-ai','PUNT AI','Data & intelligence','maintenance','Awaiting first automated audit',false),
('odds-pre-match','Pre-match odds','Data & intelligence','maintenance','Coming soon',true),
('odds-in-play','In-play odds','Data & intelligence','maintenance','Coming soon',true),
('odds-comparison','Odds comparison','Data & intelligence','maintenance','Coming soon',true),
('match-stats','Match statistics','Data & intelligence','maintenance','Coming soon',true),
('live-scores','Live scores','Data & intelligence','maintenance','Coming soon',true),
('newsroom','Newsroom','Content','maintenance','Awaiting first automated audit',false)
on conflict(service_key) do nothing;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='service_status') THEN ALTER PUBLICATION supabase_realtime ADD TABLE public.service_status; END IF; END; $$;
