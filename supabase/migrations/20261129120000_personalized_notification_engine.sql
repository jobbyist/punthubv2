-- Personalized, event-driven notifications: preference-aware delivery fan-out and idempotent event ledger.
-- This is an additive foundation. Existing newsroom broadcasts and manual admin campaigns remain separate.

create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  in_app_enabled boolean not null default true,
  push_enabled boolean not null default false,
  email_enabled boolean not null default true,
  whatsapp_enabled boolean not null default false,
  categories text[] not null default array['account','service','matchday']::text[],
  quiet_hours_start time,
  quiet_hours_end time,
  timezone text not null default 'Africa/Johannesburg',
  updated_at timestamptz not null default now(),
  constraint notification_preferences_categories_check
    check (categories <@ array['account','service','matchday','product','marketing']::text[]),
  constraint notification_preferences_timezone_check
    check (char_length(timezone) between 1 and 64)
);

alter table public.notification_preferences enable row level security;
drop policy if exists notification_preferences_read_own on public.notification_preferences;
create policy notification_preferences_read_own on public.notification_preferences
  for select to authenticated using (user_id = auth.uid());
drop policy if exists notification_preferences_insert_own on public.notification_preferences;
create policy notification_preferences_insert_own on public.notification_preferences
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists notification_preferences_update_own on public.notification_preferences;
create policy notification_preferences_update_own on public.notification_preferences
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.notification_preferences from anon;
grant select, insert, update on public.notification_preferences to authenticated;
grant all on public.notification_preferences to service_role;

create table if not exists public.personalized_notification_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_key text not null,
  event_type text not null,
  category text not null check (category in ('account','service','matchday','product','marketing')),
  title text not null check (char_length(title) between 1 and 140),
  message text not null check (char_length(message) between 1 and 400),
  target_url text,
  payload jsonb not null default '{}'::jsonb,
  scheduled_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, event_key)
);
create index if not exists personalized_notification_events_user_created_idx
  on public.personalized_notification_events (user_id, created_at desc);
alter table public.personalized_notification_events enable row level security;
revoke all on public.personalized_notification_events from anon, authenticated;
grant all on public.personalized_notification_events to service_role;

alter table public.notifications
  add column if not exists source_event_id uuid
    references public.personalized_notification_events(id) on delete set null;
create unique index if not exists notifications_source_event_unique
  on public.notifications(source_event_id) where source_event_id is not null;

create unique index if not exists email_outbox_event_key_unique
  on public.email_outbox(event_key) where event_key is not null;

create table if not exists public.notification_channel_deliveries (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.personalized_notification_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  channel text not null check (channel in ('in_app','push','email','whatsapp')),
  status text not null check (status in ('queued','sent','failed','suppressed','unsupported')),
  scheduled_at timestamptz not null default now(),
  provider_message_id text,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, channel)
);
create index if not exists notification_channel_deliveries_pending_idx
  on public.notification_channel_deliveries(channel, scheduled_at)
  where status = 'queued';
create index if not exists notification_channel_deliveries_user_idx
  on public.notification_channel_deliveries(user_id, created_at desc);
alter table public.notification_channel_deliveries enable row level security;
revoke all on public.notification_channel_deliveries from anon, authenticated;
grant all on public.notification_channel_deliveries to service_role;

-- Single trusted entry point for server-side event producers. Duplicate event keys are harmless.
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
set search_path = public, auth, pg_temp
as $$
declare
  v_event_id uuid;
  v_preferences public.notification_preferences%rowtype;
  v_push_consent boolean := false;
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
    p_target_url !~ '^/'
    or p_target_url ~ '^//'
    or p_target_url ~* '^/(auth|admin|api)(/|$)'
    or p_target_url ~* '%2f|%5c|\\'
  ) then
    raise exception 'Notification destination must be a safe internal path.';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = p_user_id and is_banned = false
  ) then
    return null;
  end if;

  insert into public.notification_preferences(user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  select * into v_preferences
  from public.notification_preferences
  where user_id = p_user_id;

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
    select coalesce(marketing_opt_in,false) into v_marketing_opt_in
    from public.profiles where id = p_user_id;
    select coalesce((
      select granted from public.consent_records
      where user_id = p_user_id and purpose = 'marketing_email'
      order by seq desc limit 1
    ),false) into v_email_consent;
    select coalesce((
      select granted from public.consent_records
      where user_id = p_user_id and purpose = 'marketing_whatsapp'
      order by seq desc limit 1
    ),false) into v_whatsapp_consent;
  else
    v_email_consent := true;
    v_whatsapp_consent := false;
  end if;

  if v_preferences.in_app_enabled and v_category = any(v_preferences.categories) then
    insert into public.notifications(
      title,message,category,target_url,recipient_id,audience,published_at,source_event_id
    ) values (
      trim(p_title),trim(p_message),v_category,p_target_url,p_user_id,'all',v_schedule,v_event_id
    ) on conflict (source_event_id) where source_event_id is not null do nothing;

    insert into public.notification_channel_deliveries(event_id,user_id,channel,status,scheduled_at)
    values (v_event_id,p_user_id,'in_app',case when v_schedule <= now() then 'sent' else 'queued' end,v_schedule)
    on conflict (event_id,channel) do nothing;
  else
    insert into public.notification_channel_deliveries(event_id,user_id,channel,status,scheduled_at)
    values (v_event_id,p_user_id,'in_app','suppressed',v_schedule)
    on conflict (event_id,channel) do nothing;
  end if;

  if v_preferences.email_enabled
    and v_category = any(v_preferences.categories)
    and (v_category <> 'marketing' or (v_marketing_opt_in and v_email_consent))
    and coalesce(length(trim(p_email_subject)),0) between 1 and 180
    and coalesce(length(trim(p_email_body)),0) between 1 and 8000 then
    insert into public.email_outbox(user_id,kind,subject,body,priority,status,not_before,event_key)
    values (p_user_id,'personalized_notification',trim(p_email_subject),trim(p_email_body),4,'queued',v_schedule,'personalized:'||v_event_id::text)
    on conflict (event_key) where event_key is not null do nothing;

    insert into public.notification_channel_deliveries(event_id,user_id,channel,status,scheduled_at)
    values (v_event_id,p_user_id,'email','queued',v_schedule)
    on conflict (event_id,channel) do nothing;
  else
    insert into public.notification_channel_deliveries(event_id,user_id,channel,status,scheduled_at)
    values (v_event_id,p_user_id,'email','suppressed',v_schedule)
    on conflict (event_id,channel) do nothing;
  end if;

  if v_preferences.push_enabled
    and v_category = any(v_preferences.categories)
    and exists (
      select 1 from public.consent_records
      where user_id = p_user_id and purpose = 'push_notifications' and granted = true
        and seq = (select max(seq) from public.consent_records
                   where user_id = p_user_id and purpose = 'push_notifications')
    ) then
    select exists (
      select 1 from public.push_subscriptions
      where user_id = p_user_id and enabled = true
    ) into v_has_push_subscription;

    insert into public.notification_channel_deliveries(event_id,user_id,channel,status,scheduled_at,error_code)
    values (
      v_event_id,p_user_id,'push',
      case when v_has_push_subscription then 'queued' else 'suppressed' end,
      v_schedule,case when v_has_push_subscription then null else 'no_active_subscription' end
    ) on conflict (event_id,channel) do nothing;
  else
    insert into public.notification_channel_deliveries(event_id,user_id,channel,status,scheduled_at)
    values (v_event_id,p_user_id,'push','suppressed',v_schedule)
    on conflict (event_id,channel) do nothing;
  end if;

  if v_preferences.whatsapp_enabled and v_category = any(v_preferences.categories)
    and v_category = 'marketing' and v_marketing_opt_in and v_whatsapp_consent then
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

-- Preference defaults are created lazily when a user first receives an automated event.
