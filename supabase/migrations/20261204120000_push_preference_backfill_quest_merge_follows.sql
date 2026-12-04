-- 4 Dec 2026: push preference backfill, one set of Kickoff Quests, followed teams as the only team list.

-- 1. Members who subscribed a device and consented, but whose preference was never switched on.
insert into public.notification_preferences (user_id, push_enabled)
select distinct s.user_id, true
from public.push_subscriptions s
join public.profiles p on p.id = s.user_id and not p.is_banned
where s.enabled
  and exists (
    select 1 from public.current_consents c
    where c.user_id = s.user_id and c.purpose = 'push_notifications' and c.granted
  )
on conflict (user_id) do update set push_enabled = true, updated_at = now();

-- 2. Quests: retire the duplicate install quest and remove the odds-comparison wording.
update public.quests set active = false, updated_at = now() where code = 'install_app';
update public.quests
set description = 'Tell us which bookmaker you already use. No account creation or registration needed.',
    action_url = '/account#get-started',
    updated_at = now()
where code = 'select_bookmaker';
update public.quests set action_url = '/account#details', updated_at = now()
where code = 'complete_profile';
update public.quests set action_url = '/fixtures', updated_at = now()
where code = 'first_prediction';

-- 3. Carry earlier favourite teams over to follows so nothing a member picked is lost.
-- The follow trigger awards the "follow your team" quest once to eligible members.
with favourite as (
  select m.user_id, btrim(t.name) as name
  from public.member_preferences m
  cross join lateral unnest(m.teams) as t(name)
  join public.profiles p on p.id = m.user_id and not p.is_banned
  where char_length(btrim(t.name)) between 2 and 60
),
keyed as (
  select f.user_id, f.name,
    coalesce(
      (select x.team_key from public.team_follows x
        where x.sport = 'soccer' and lower(x.team_name) = lower(f.name) limit 1),
      case f.name
        when 'Bayern München' then 'bayern munich'
        when 'Pyramids FC' then 'pyramids'
        else lower(f.name)
      end
    ) as team_key
  from favourite f
  where not exists (
    select 1 from public.team_follows x
    where x.user_id = f.user_id and x.sport = 'soccer' and lower(x.team_name) = lower(f.name)
  )
)
insert into public.team_follows (user_id, sport, team_key, team_name)
select user_id, 'soccer', team_key, name from keyed
on conflict do nothing;
