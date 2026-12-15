-- Pop-up controls (admin on/off, audience, pages, timing), pop-up event counts, the public festive campaign
-- summary, and the Brevo daily quota (Brevo is the overflow when Resend's daily cap is reached).

create table if not exists public.popup_settings (
  key text primary key,
  label text not null,
  description text,
  enabled boolean not null default true,
  audience text not null default 'all' check (audience in ('all','guests','members')),
  paths text[] not null default '{}',
  exclude_paths text[] not null default '{}',
  delay_seconds integer not null default 8 check (delay_seconds between 0 and 300),
  frequency text not null default 'daily' check (frequency in ('once','session','daily','every_visit')),
  cooldown_hours integer not null default 24 check (cooldown_hours between 0 and 720),
  starts_at timestamptz,
  ends_at timestamptz,
  priority integer not null default 100,
  max_per_day integer not null default 1 check (max_per_day between 0 and 20),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.popup_settings enable row level security;
drop policy if exists popup_settings_admin_all on public.popup_settings;
create policy popup_settings_admin_all on public.popup_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.popup_settings from anon, authenticated;
grant select, insert, update, delete on public.popup_settings to authenticated;
grant all on public.popup_settings to service_role;

insert into public.popup_settings (key, label, description, enabled, audience, delay_seconds, frequency, cooldown_hours, priority, max_per_day) values
 ('global','All pop-ups (master switch)','Off hides every pop-up. max_per_day is the most pop-ups one person sees in a day.',true,'all',0,'every_visit',0,0,1),
 ('festive_league','Festive League invite','Invites visitors and members to join the public Festive League. Hidden once they are in.',true,'all',8,'daily',24,10,1),
 ('whats_new','What''s new (release notices)','Short release notices for signed-in members, sent from Admin > Notifications.',true,'members',0,'every_visit',0,50,1),
 ('npi','Matchday newsletter invite','Paused for the Festive League campaign.',false,'all',20,'daily',72,80,1),
 ('exit_promos','Exit and survey promotions','Paused for the Festive League campaign.',false,'all',20,'daily',72,90,1)
on conflict (key) do nothing;

create table if not exists public.popup_events (
  id bigint generated always as identity primary key,
  popup_key text not null,
  event text not null check (event in ('shown','clicked','dismissed')),
  signed_in boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists popup_events_key_day on public.popup_events (popup_key, created_at desc);
alter table public.popup_events enable row level security;
drop policy if exists popup_events_admin_read on public.popup_events;
create policy popup_events_admin_read on public.popup_events for select to authenticated using (public.is_admin());
revoke all on public.popup_events from anon, authenticated;
grant select on public.popup_events to authenticated;
grant all on public.popup_events to service_role;

create or replace function public.popup_settings_public()
returns setof public.popup_settings language sql stable security definer set search_path = public as $$
  select * from public.popup_settings;
$$;
revoke all on function public.popup_settings_public() from public;
grant execute on function public.popup_settings_public() to anon, authenticated, service_role;

create or replace function public.popup_event(p_key text, p_event text, p_signed_in boolean default false)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_event not in ('shown','clicked','dismissed') then return; end if;
  if not exists (select 1 from public.popup_settings where key = p_key) then return; end if;
  insert into public.popup_events (popup_key, event, signed_in) values (p_key, p_event, coalesce(p_signed_in, false));
end $$;
revoke all on function public.popup_event(text, text, boolean) from public;
grant execute on function public.popup_event(text, text, boolean) to anon, authenticated, service_role;

create or replace function public.admin_popup_stats(p_days integer default 14)
returns table(popup_key text, shown bigint, clicked bigint, dismissed bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select e.popup_key,
    count(*) filter (where e.event = 'shown'), count(*) filter (where e.event = 'clicked'),
    count(*) filter (where e.event = 'dismissed')
  from public.popup_events e
  where e.created_at > now() - make_interval(days => greatest(1, least(p_days, 90)))
  group by e.popup_key;
end $$;
revoke all on function public.admin_popup_stats(integer) from public, anon;
grant execute on function public.admin_popup_stats(integer) to authenticated, service_role;

-- Public summary for the homepage card and the pop-up. The giveaway shows only while an admin has it open.
create or replace function public.festive_campaign_public()
returns table(name text, invite_code text, members integer, starts_at timestamptz, ends_at timestamptz,
  giveaway_open boolean, prize_label text, prize_value_cap_rand integer)
language sql stable security definer set search_path = public as $$
  select f.name, f.invite_code, f.members, f.starts_at, f.ends_at,
    (g.month_start is not null), g.prize_label, g.prize_value_cap_rand
  from public.festive_league_public() f
  left join lateral (select * from public.giveaways x where x.status = 'open' order by x.month_start desc limit 1) g on true;
$$;
revoke all on function public.festive_campaign_public() from public;
grant execute on function public.festive_campaign_public() to anon, authenticated, service_role;

-- Brevo daily quota: Brevo's free plan allows 300 a day. Puntr stops at 295.
insert into public.api_quota_limits (provider, daily_cap, monthly_cap, note)
values ('brevo', 295, 9000, 'free plan: 300 a day; takes email overflow once Resend''s daily cap is reached')
on conflict (provider) do nothing;
insert into public.api_unit_prices (provider, usd_per_unit, note)
select 'brevo', 0, 'free plan' where not exists (select 1 from public.api_unit_prices where provider = 'brevo');
