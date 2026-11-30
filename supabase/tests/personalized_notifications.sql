-- Standalone SQL assertions for the personalized notification engine.
-- Uses DO/RAISE rather than pgTAP so it also runs in environments without the pgTAP extension.
begin;

do $$
declare
  v_uid uuid := gen_random_uuid();
begin
  if to_regclass('public.notification_preferences') is null then
    raise exception 'notification_preferences table missing';
  end if;
  if to_regclass('public.personalized_notification_events') is null then
    raise exception 'personalized_notification_events table missing';
  end if;
  if to_regclass('public.notification_channel_deliveries') is null then
    raise exception 'notification_channel_deliveries table missing';
  end if;

  if not (select relrowsecurity from pg_class where oid='public.notification_preferences'::regclass) then
    raise exception 'notification_preferences RLS is not enabled';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.personalized_notification_events'::regclass) then
    raise exception 'personalized_notification_events RLS is not enabled';
  end if;

  if not exists(select 1 from pg_indexes where schemaname='public' and indexname='notifications_source_event_unique') then
    raise exception 'in-app source event dedupe index missing';
  end if;
  if not exists(select 1 from pg_indexes where schemaname='public' and indexname='email_outbox_event_key_uidx') then
    raise exception 'email outbox event dedupe index missing';
  end if;

  if has_function_privilege('anon','public.enqueue_personalized_notification(uuid,text,text,text,text,text,text,jsonb,timestamptz,text,text)','EXECUTE')
     or has_function_privilege('authenticated','public.enqueue_personalized_notification(uuid,text,text,text,text,text,text,jsonb,timestamptz,text,text)','EXECUTE') then
    raise exception 'untrusted roles can execute the event enqueue RPC';
  end if;
  if not has_function_privilege('service_role','public.enqueue_personalized_notification(uuid,text,text,text,text,text,text,jsonb,timestamptz,text,text)','EXECUTE') then
    raise exception 'service_role cannot execute the event enqueue RPC';
  end if;

  if to_regprocedure('public.notification_next_delivery_at(uuid,timestamp with time zone)') is null
     or to_regprocedure('public.claim_personalized_push_deliveries(integer)') is null
     or to_regprocedure('public.enqueue_followed_team_matchday_notifications()') is null then
    raise exception 'notification worker or event producer function missing';
  end if;

  if not exists(select 1 from pg_trigger where tgrelid='public.settlement_events'::regclass and tgname='personalized_pick_settlement') then
    raise exception 'verified pick settlement trigger missing';
  end if;
  if not exists(select 1 from cron.job where jobname='personalized-matchday-notifications' and active) then
    raise exception 'followed-team reminder schedule missing';
  end if;
  if not exists(select 1 from cron.job where jobname='personalized-push-delivery' and active) then
    raise exception 'push worker schedule missing';
  end if;

  if public.notification_next_delivery_at(v_uid,now()) is null then
    raise exception 'quiet-hour scheduler returned null for a user without preferences';
  end if;
end
$$;

rollback;
