-- Complete personalized notifications: quiet-hour scheduling, verified event producers and push queue support.
alter table public.notification_channel_deliveries
  add column if not exists attempt_count integer not null default 0,
  add column if not exists last_error text,
  add column if not exists claimed_at timestamptz;

alter table public.notification_channel_deliveries
  drop constraint if exists notification_channel_deliveries_status_check;
alter table public.notification_channel_deliveries
  add constraint notification_channel_deliveries_status_check
  check (status in ('queued','sending','sent','failed','suppressed','unsupported'));

create or replace function public.notification_next_delivery_at(
  p_user_id uuid,
  p_requested_at timestamptz default now()
)
returns timestamptz
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_pref public.notification_preferences%rowtype;
  v_requested timestamptz := greatest(coalesce(p_requested_at, now()), now());
  v_local timestamp;
  v_candidate timestamp;
  v_tz text;
begin
  select * into v_pref from public.notification_preferences where user_id = p_user_id;
  if not found or v_pref.quiet_hours_start is null or v_pref.quiet_hours_end is null
     or v_pref.quiet_hours_start = v_pref.quiet_hours_end then
    return v_requested;
  end if;

  select name into v_tz from pg_timezone_names where name = v_pref.timezone;
  if v_tz is null then v_tz := 'Africa/Johannesburg'; end if;
  v_local := v_requested at time zone v_tz;

  if v_pref.quiet_hours_start < v_pref.quiet_hours_end then
    if v_local::time >= v_pref.quiet_hours_start and v_local::time < v_pref.quiet_hours_end then
      v_candidate := v_local::date + v_pref.quiet_hours_end;
    end if;
  elsif v_local::time >= v_pref.quiet_hours_start then
    v_candidate := (v_local::date + 1) + v_pref.quiet_hours_end;
  elsif v_local::time < v_pref.quiet_hours_end then
    v_candidate := v_local::date + v_pref.quiet_hours_end;
  end if;

  if v_candidate is not null then
    return greatest(v_requested, v_candidate at time zone v_tz);
  end if;
  return v_requested;
end;
$$;
revoke all on function public.notification_next_delivery_at(uuid,timestamptz) from public, anon, authenticated;
grant execute on function public.notification_next_delivery_at(uuid,timestamptz) to service_role;

create or replace function public.enqueue_personalized_notification(
  p_user_id uuid,
  p_event_key text,
  p_event_type text,
  p_category text,
  p_title text,
  p_message text,
  p_target_url text default null,
  p_payload jsonb default '{}'::jsonb,
  p_scheduled_at timestamptz default now(),
  p_email_subject text default null,
  p_email_body text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_event_id uuid;
  v_preferences public.notification_preferences%rowtype;
  v_email_consent boolean := false;
  v_whatsapp_consent boolean := false;
  v_marketing_opt_in boolean := false;
  v_has_push_subscription boolean := false;
  v_schedule timestamptz := coalesce(p_scheduled_at, now());
  v_category text := lower(coalesce(p_category, 'service'));
begin
  if p_user_id is null
    or coalesce(length(trim(p_event_key)), 0) not between 1 and 240
    or coalesce(length(trim(p_event_type)), 0) not between 1 and 80
    or v_category not in ('account','service','matchday','product','marketing')
    or coalesce(length(trim(p_title)), 0) not between 1 and 140
    or coalesce(length(trim(p_message)), 0) not between 1 and 400 then
    raise exception 'Invalid personalized notification event.';
  end if;

  if p_target_url is not null and (
    p_target_url !~ '^/' or p_target_url ~ '^//'
    or p_target_url ~* '^/(auth|admin|api)(/|$)'
    or p_target_url ~* '%2f|%5c|\\\\'
  ) then
    raise exception 'Notification destination must be a safe internal path.';
  end if;

  if not exists (select 1 from public.profiles where id = p_user_id and is_banned = false) then
    return null;
  end if;

  insert into public.notification_preferences(user_id) values (p_user_id)
  on conflict (user_id) do nothing;
  select * into v_preferences from public.notification_preferences where user_id = p_user_id;
  v_schedule := public.notification_next_delivery_at(p_user_id, v_schedule);

  insert into public.personalized_notification_events(
    user_id,event_key,event_type,category,title,message,target_url,payload,scheduled_at
  ) values (
    p_user_id,trim(p_event_key),trim(p_event_type),v_category,trim(p_title),trim(p_message),
    p_target_url,coalesce(p_payload,'{}'::jsonb),v_schedule
  )
  on conflict (user_id,event_key) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    select id into v_event_id from public.personalized_notification_events
    where user_id = p_user_id and event_key = trim(p_event_key);
    return v_event_id;
  end if;

  if v_category = 'marketing' then
    select coalesce(marketing_opt_in,false) into v_marketing_opt_in from public.profiles where id = p_user_id;
    select coalesce((select granted from public.consent_records
      where user_id = p_user_id and purpose = 'marketing_email' order by seq desc limit 1),false)
      into v_email_consent;
    select coalesce((select granted from public.consent_records
      where user_id = p_user_id and purpose = 'marketing_whatsapp' order by seq desc limit 1),false)
      into v_whatsapp_consent;
  else
    v_email_consent := true;
    v_whatsapp_consent := false;
  end if;

  if v_preferences.in_app_enabled and v_category = any(v_preferences.categories) then
    insert into public.notifications(title,message,category,target_url,recipient_id,audience,published_at,source_event_id)
    values (trim(p_title),trim(p_message),v_category,p_target_url,p_user_id,'all',v_schedule,v_event_id)
    on conflict (source_event_id) where source_event_id is not null do nothing;
    insert into public.notification_channel_deliveries(event_id,user_id,channel,status,scheduled_at)
    values (v_event_id,p_user_id,'in_app',case when v_schedule <= now() then 'sent' else 'queued' end,v_schedule)
    on conflict (event_id,channel) do nothing;
  else
    insert into public.notification_channel_deliveries(event_id,user_id,channel,status,scheduled_at)
    values (v_event_id,p_user_id,'in_app','suppressed',v_schedule)
    on conflict (event_id,channel) do nothing;
  end if;

  if v_preferences.email_enabled and v_category = any(v_preferences.categories)
    and (v_category <> 'marketing' or (v_marketing_opt_in and v_email_consent))
    and coalesce(length(trim(p_email_subject)),0) between 3 and 140
    and coalesce(length(trim(p_email_body)),0) between 3 and 5000 then
    insert into public.email_outbox(user_id,kind,subject,body,priority,status,not_before,event_key)
    values (p_user_id,'service',left(trim(p_email_subject),140),left(trim(p_email_body),5000),4,'queued',v_schedule,'personalized:'||v_event_id::text)
    on conflict (event_key) where event_key is not null do nothing;
    insert into public.notification_channel_deliveries(event_id,user_id,channel,status,scheduled_at)
    values (v_event_id,p_user_id,'email','queued',v_schedule)
    on conflict (event_id,channel) do nothing;
  else
    insert into public.notification_channel_deliveries(event_id,user_id,channel,status,scheduled_at)
    values (v_event_id,p_user_id,'email','suppressed',v_schedule)
    on conflict (event_id,channel) do nothing;
  end if;

  if v_preferences.push_enabled and v_category = any(v_preferences.categories)
    and exists (select 1 from public.consent_records c
      where c.user_id=p_user_id and c.purpose='push_notifications' and c.granted=true
        and c.seq=(select max(c2.seq) from public.consent_records c2
                   where c2.user_id=p_user_id and c2.purpose='push_notifications')) then
    select exists(select 1 from public.push_subscriptions where user_id=p_user_id and enabled=true)
      into v_has_push_subscription;
    insert into public.notification_channel_deliveries(event_id,user_id,channel,status,scheduled_at,error_code)
    values (v_event_id,p_user_id,'push',
      case when v_has_push_subscription then 'queued' else 'suppressed' end,
      v_schedule,case when v_has_push_subscription then null else 'no_active_subscription' end)
    on conflict (event_id,channel) do nothing;
  else
    insert into public.notification_channel_deliveries(event_id,user_id,channel,status,scheduled_at)
    values (v_event_id,p_user_id,'push','suppressed',v_schedule)
    on conflict (event_id,channel) do nothing;
  end if;

  if v_preferences.whatsapp_enabled and v_category='marketing' and v_marketing_opt_in and v_whatsapp_consent
    and v_category=any(v_preferences.categories) then
    insert into public.notification_channel_deliveries(event_id,user_id,channel,status,scheduled_at,error_code)
    values (v_event_id,p_user_id,'whatsapp','unsupported',v_schedule,'provider_not_configured')
    on conflict (event_id,channel) do nothing;
  else
    insert into public.notification_channel_deliveries(event_id,user_id,channel,status,scheduled_at)
    values (v_event_id,p_user_id,'whatsapp','suppressed',v_schedule)
    on conflict (event_id,channel) do nothing;
  end if;
  return v_event_id;
end;
$$;
revoke all on function public.enqueue_personalized_notification(uuid,text,text,text,text,text,text,jsonb,timestamptz,text,text)
  from public, anon, authenticated;
grant execute on function public.enqueue_personalized_notification(uuid,text,text,text,text,text,text,jsonb,timestamptz,text,text)
  to service_role;


create or replace function public.claim_personalized_push_deliveries(p_limit integer default 20)
returns table (
  id bigint,
  event_id uuid,
  user_id uuid,
  attempt_count integer,
  title text,
  message text,
  target_url text,
  category text
)
language sql
security definer
set search_path = public, pg_temp
as $$
  with candidates as (
    select d.id
    from public.notification_channel_deliveries d
    where d.channel='push'
      and (
        (d.status='queued' and d.scheduled_at<=now())
        or (d.status='sending' and d.claimed_at<=now()-interval '5 minutes')
      )
    order by d.scheduled_at, d.id
    limit least(greatest(coalesce(p_limit,20),1),50)
    for update skip locked
  ), claimed as (
    update public.notification_channel_deliveries d
       set status='sending', attempt_count=d.attempt_count+1,
           claimed_at=now(), updated_at=now()
      from candidates c where d.id=c.id
    returning d.id,d.event_id,d.user_id,d.attempt_count
  )
  select c.id,c.event_id,c.user_id,c.attempt_count,
         e.title,e.message,e.target_url,e.category
  from claimed c
  left join public.personalized_notification_events e on e.id=c.event_id;
$$;
revoke all on function public.claim_personalized_push_deliveries(integer) from public, anon, authenticated;
grant execute on function public.claim_personalized_push_deliveries(integer) to service_role;

-- A pick settlement is a verified domain event; no client-side prediction of outcomes is trusted.
create or replace function public.notify_personalized_pick_settlement()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_pick record;
  v_title text;
  v_message text;
  v_subject text;
begin
  select p.user_id,p.id,f.home,f.away,f.home_score,f.away_score
    into v_pick
  from public.predictions p join public.fixtures f on f.id=p.fixture_id
  where p.id=new.prediction_id;
  if not found then return new; end if;
  v_title := case new.result when 'won' then 'Your pick won' when 'lost' then 'Your pick settled' else 'Your pick was voided' end;
  v_message := coalesce(v_pick.home,'Home')||' '||coalesce(v_pick.home_score::text,'?')||'-'
    ||coalesce(v_pick.away_score::text,'?')||' '||coalesce(v_pick.away,'Away')
    ||' — your pick was '||new.result||'.';
  v_subject := v_title||' on Puntr';
  perform public.enqueue_personalized_notification(
    v_pick.user_id,'pick_settled:'||new.prediction_id::text,'pick_settled','service',
    v_title,left(v_message,400),'/predictions',
    jsonb_build_object('prediction_id',new.prediction_id,'result',new.result),
    now(),v_subject,left(v_message||E'\n\nOpen Puntr to review your pick.',5000)
  );
  return new;
end;
$$;
drop trigger if exists personalized_pick_settlement on public.settlement_events;
create trigger personalized_pick_settlement
after insert on public.settlement_events
for each row execute function public.notify_personalized_pick_settlement();
revoke all on function public.notify_personalized_pick_settlement() from public, anon, authenticated;

-- Replace the legacy duel-only in-app write with the same preference-aware, idempotent event pipeline.
create or replace function public.duel_notify(p_user uuid,p_title text,p_message text,p_url text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.enqueue_personalized_notification(
    p_user,
    'duel_settled:'||md5(coalesce(p_url,'')),
    'duel_settled','service',left(p_title,140),left(p_message,400),
    p_url,jsonb_build_object('source','duel_settlement'),
    now(),left(p_title,130)||' on Puntr',left(p_message||E'\n\nOpen Puntr to view the result.',5000)
  );
end;
$$;
revoke all on function public.duel_notify(uuid,text,text,text) from public, anon, authenticated;

-- Matchday reminders are generated from verified fixtures and the member's explicit followed-team list.
create or replace function public.enqueue_followed_team_matchday_notifications()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r record;
  v_count integer := 0;
  v_event_id uuid;
  v_body text;
begin
  for r in
    select distinct tf.user_id, f.id as fixture_id, f.home, f.away, f.competition, f.kickoff_at
    from public.team_follows tf
    join public.fixtures f on f.sport='soccer'
      and (lower(btrim(tf.team_name))=lower(btrim(f.home))
        or lower(btrim(tf.team_name))=lower(btrim(f.away)))
    join public.profiles p on p.id=tf.user_id and p.is_banned=false and p.is_ai_participant=false
    where tf.sport='soccer'
      and f.status='scheduled'
      and f.kickoff_at > now()+interval '2 hours 40 minutes'
      and f.kickoff_at <= now()+interval '3 hours 10 minutes'
  loop
    v_body := r.home||' vs '||r.away||' starts in about 3 hours.';
    v_event_id := public.enqueue_personalized_notification(
      r.user_id,'matchday_3h:'||r.fixture_id::text,'followed_team_matchday','matchday',
      'Your followed team plays soon',left(v_body,400),'/predictions',
      jsonb_build_object('fixture_id',r.fixture_id,'competition',r.competition,'kickoff_at',r.kickoff_at),
      r.kickoff_at-interval '3 hours',
      left('Matchday reminder: '||r.home||' vs '||r.away,140),
      left(v_body||E'\n\nOpen Puntr for the fixture and your matchday hub.',5000)
    );
    if v_event_id is not null then v_count := v_count+1; end if;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.enqueue_followed_team_matchday_notifications() from public, anon, authenticated;
grant execute on function public.enqueue_followed_team_matchday_notifications() to service_role;

-- Reconcile scheduled in-app rows and schedule the followed-team producer.
update public.notification_channel_deliveries
set status='sent',updated_at=now()
where channel='in_app' and status='queued' and scheduled_at<=now();

select cron.unschedule(jobid) from cron.job where jobname='personalized-matchday-notifications';
select cron.schedule('personalized-matchday-notifications','*/15 * * * *',
  'select public.enqueue_followed_team_matchday_notifications();');
select cron.unschedule(jobid) from cron.job where jobname='personalized-push-delivery';
select cron.schedule('personalized-push-delivery','* * * * *',
  'select public.invoke_cron(''/api/cron/personalized-push'');');
