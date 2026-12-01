-- 1 Dec 2026: Kickoff Pass onboarding, verified quest rewards and admin delivery tracking.
-- The existing quest ledger remains the sole PuntPoints source of truth.

alter table public.member_preferences
  add column if not exists preferred_bookmaker text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.member_preferences'::regclass
      and conname = 'member_preferences_preferred_bookmaker_check'
  ) then
    alter table public.member_preferences
      add constraint member_preferences_preferred_bookmaker_check
      check (preferred_bookmaker is null or preferred_bookmaker in (
        'betway','hollywoodbets','supabets','sportingbet','playabets','betfair','10bet','worldsportsbetting'
      ));
  end if;
end $$;

insert into public.quests
  (code,title,description,category,verification,points,action_url,sort,active,coming_soon)
values
  ('follow_team','Follow your team','Follow at least one club to personalise your matchday feed and alerts.','account','auto',100,'/teams',101,true,false),
  ('select_bookmaker','Set preferred bookmaker','Choose a bookmaker to tailor odds comparisons. No account creation or registration is required.','account','auto',50,'/account',102,true,false),
  ('first_prediction','Lock your first pick','Submit your first match prediction and start building your record.','account','auto',150,'/discover',103,true,false),
  ('duel_vote','Cast a community duel vote','Vote in an active community Head-to-Head Duel Showdown.','account','auto',50,'/duels',104,true,false),
  ('kickoff_install_pwa','Add Puntr to your home screen','Install Puntr and open it from your home screen.','app','device',100,null,105,true,false)
on conflict (code) do update set
  title = excluded.title,
  description = excluded.description,
  category = excluded.category,
  verification = excluded.verification,
  points = excluded.points,
  action_url = excluded.action_url,
  sort = excluded.sort,
  active = true,
  coming_soon = false,
  updated_at = now();

create or replace function public.kickoff_quests_sync_user(p_user uuid)
returns integer
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_total integer := 0;
begin
  if p_user is null then return 0; end if;

  if exists (select 1 from public.team_follows where user_id = p_user) then
    v_total := v_total + public.quest_award(p_user, 'follow_team', null);
  end if;

  if exists (
    select 1 from public.member_preferences
    where user_id = p_user and preferred_bookmaker is not null
  ) then
    v_total := v_total + public.quest_award(p_user, 'select_bookmaker', null);
  end if;

  if exists (select 1 from public.predictions where user_id = p_user) then
    v_total := v_total + public.quest_award(p_user, 'first_prediction', null);
  end if;

  if exists (select 1 from public.duel_votes where user_id = p_user) then
    v_total := v_total + public.quest_award(p_user, 'duel_vote', null);
  end if;

  return v_total;
end;
$$;

create or replace function public.kickoff_quests_sync()
returns integer
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  return public.kickoff_quests_sync_user(auth.uid());
end;
$$;

create or replace function public.kickoff_quest_after_action()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  perform public.kickoff_quests_sync_user(new.user_id);
  return new;
end;
$$;

drop trigger if exists kickoff_follow_quest_award on public.team_follows;
create trigger kickoff_follow_quest_award
after insert on public.team_follows
for each row execute function public.kickoff_quest_after_action();

drop trigger if exists kickoff_prediction_quest_award on public.predictions;
create trigger kickoff_prediction_quest_award
after insert on public.predictions
for each row execute function public.kickoff_quest_after_action();

drop trigger if exists kickoff_duel_vote_quest_award on public.duel_votes;
create trigger kickoff_duel_vote_quest_award
after insert on public.duel_votes
for each row execute function public.kickoff_quest_after_action();

drop trigger if exists kickoff_bookmaker_quest_award on public.member_preferences;
create trigger kickoff_bookmaker_quest_award
after insert or update of preferred_bookmaker on public.member_preferences
for each row
when (new.preferred_bookmaker is not null)
execute function public.kickoff_quest_after_action();

revoke all on function public.kickoff_quests_sync_user(uuid) from public, anon, authenticated;
revoke all on function public.kickoff_quests_sync() from public, anon;
revoke all on function public.kickoff_quest_after_action() from public, anon, authenticated;
grant execute on function public.kickoff_quests_sync() to authenticated;
grant execute on function public.kickoff_quests_sync_user(uuid) to service_role;

-- Platform Updates: one live-tracked workstream per implementation layer.
with work(title, description, category, priority, sort_order) as (
  values
    ('Kickoff Pass — verified quest foundation','Create the five server-verified quests, bookmaker preference storage, idempotent reward awarding and realtime progress refresh.','Onboarding', 'critical', 910),
    ('Kickoff Pass — interactive dock and mobile experience','Build the responsive quest cards, rewards, completion feedback, collapsed floating dock and completion celebration.','Onboarding', 'high', 911),
    ('Discover — first-time welcome and personalisation','Replace the generic first-visit hero with a personalised welcome, prioritise the followed club and suppress secondary modules until key activation steps are complete.','Onboarding', 'high', 912),
    ('PWA — event-driven install milestone engine','Remove the timed install prompt and trigger the drawer from high-intent milestones with overlay, focus and seven-day dismissal guards.','PWA', 'high', 913),
    ('Onboarding — A/B experiment and retention cohorts','Persist deterministic onboarding variants and consent-gated D1, D7 and D30 cohort telemetry.','Analytics', 'high', 914),
    ('Onboarding — release verification and rollout','Validate SSR, accessibility, rewards idempotency, consent behaviour, lint, typecheck, tests and production preview.','QA', 'critical', 915)
)
insert into public.platform_implementation_tasks
  (title, description, category, status, priority, progress, sort_order)
select title, description, category,
  case when title like 'Onboarding — release verification%' then 'planned' else 'in_progress' end,
  priority,
  case
    when title = 'Kickoff Pass — verified quest foundation' then 75
    when title = 'Kickoff Pass — interactive dock and mobile experience' then 65
    when title = 'Discover — first-time welcome and personalisation' then 70
    when title = 'PWA — event-driven install milestone engine' then 75
    when title = 'Onboarding — A/B experiment and retention cohorts' then 70
    else 0
  end,
  sort_order
from work w
where not exists (
  select 1 from public.platform_implementation_tasks t where t.title = w.title
);

insert into public.platform_implementation_task_events (task_id, event_type, detail)
select t.id, 'implementation_started',
  jsonb_build_object('feature', 'kickoff_pass_onboarding', 'source', 'implementation_spec', 'status', t.status, 'progress', t.progress, 'category', t.category)
from public.platform_implementation_tasks t
where (
    t.title like 'Kickoff Pass — %'
    or t.title like 'Discover — first-time%'
    or t.title like 'PWA — event-driven%'
    or t.title like 'Onboarding — %'
  )
  and not exists (
    select 1 from public.platform_implementation_task_events e
    where e.task_id = t.id and e.event_type = 'implementation_started'
  );
