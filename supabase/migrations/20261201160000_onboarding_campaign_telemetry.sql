-- 1 Dec 2026: retain consented onboarding experiment properties in first-party campaign analytics.
alter table public.campaign_events
  add column if not exists properties jsonb not null default '{}'::jsonb;

create or replace function public.log_campaign_event_v2(
  p_event text,
  p_visitor text,
  p_utm_source text default null,
  p_utm_medium text default null,
  p_utm_campaign text default null,
  p_utm_content text default null,
  p_utm_term text default null,
  p_path text default null,
  p_detail text default null,
  p_properties jsonb default '{}'::jsonb
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  recent integer;
  allowed_keys text[];
  safe_properties jsonb;
  v_user uuid := auth.uid();
begin
  -- Campaign writes are for signed-in members only. Rate limits are keyed to the
  -- authenticated user, never the client-controlled visitor token.
  if v_user is null then return; end if;
  if p_event is null or p_event !~ '^[a-z][a-z0-9_]{1,47}

  allowed_keys := case p_event
    when 'onboarding_experiment_assigned' then array['experiment','variant']
    when 'kickoff_quest_completed' then array['quest_code','points_awarded','time_to_complete_sec','variant']
    when 'pwa_prompt_triggered' then array['trigger_reason','variant']
    when 'pwa_prompt_action' then array['outcome','variant']
    when 'first_pick_locked' then array['fixture_id','time_from_signup_sec','variant']
    when 'retention_ping' then array['cohort_day','variant']
    else array[]::text[]
  end;

  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
    into safe_properties
    from jsonb_each(
      case
        when jsonb_typeof(coalesce(p_properties, '{}'::jsonb)) = 'object'
          then coalesce(p_properties, '{}'::jsonb)
        else '{}'::jsonb
      end
    )
   where key = any(allowed_keys);

  select count(*) into recent
    from public.campaign_events
   where user_id = v_user and created_at > now() - interval '10 minutes';
  if recent >= 120 then return; end if;

  insert into public.campaign_events
    (event, visitor, utm_source, utm_medium, utm_campaign, utm_content, utm_term, path, detail, properties, user_id)
  values (
    p_event, p_visitor,
    nullif(left(lower(trim(p_utm_source)), 64), ''),
    nullif(left(lower(trim(p_utm_medium)), 64), ''),
    nullif(left(lower(trim(p_utm_campaign)), 64), ''),
    nullif(left(lower(trim(p_utm_content)), 64), ''),
    nullif(left(lower(trim(p_utm_term)), 64), ''),
    nullif(left(split_part(p_path, '?', 1), 200), ''),
    nullif(left(p_detail, 64), ''),
    safe_properties,
    v_user
  );
end;
$$;

revoke all on function public.log_campaign_event_v2(text,text,text,text,text,text,text,text,text,jsonb) from public, anon;
grant execute on function public.log_campaign_event_v2(text,text,text,text,text,text,text,text,text,jsonb) to authenticated;
 then return; end if;
  if p_visitor is null or char_length(p_visitor) not between 8 and 64 then return; end if;

  allowed_keys := case p_event
    when 'onboarding_experiment_assigned' then array['experiment','variant']
    when 'kickoff_quest_completed' then array['quest_code','points_awarded','time_to_complete_sec','variant']
    when 'pwa_prompt_triggered' then array['trigger_reason','variant']
    when 'pwa_prompt_action' then array['outcome','variant']
    when 'first_pick_locked' then array['fixture_id','time_from_signup_sec','variant']
    when 'retention_ping' then array['cohort_day','variant']
    else array[]::text[]
  end;

  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
    into safe_properties
    from jsonb_each(coalesce(p_properties, '{}'::jsonb))
   where key = any(allowed_keys);

  select count(*) into recent
    from public.campaign_events
   where visitor = p_visitor and created_at > now() - interval '10 minutes';
  if recent >= 120 then return; end if;

  insert into public.campaign_events
    (event, visitor, utm_source, utm_medium, utm_campaign, utm_content, utm_term, path, detail, properties)
  values (
    p_event, p_visitor,
    nullif(left(lower(trim(p_utm_source)), 64), ''),
    nullif(left(lower(trim(p_utm_medium)), 64), ''),
    nullif(left(lower(trim(p_utm_campaign)), 64), ''),
    nullif(left(lower(trim(p_utm_content)), 64), ''),
    nullif(left(lower(trim(p_utm_term)), 64), ''),
    nullif(left(split_part(p_path, '?', 1), 200), ''),
    nullif(left(p_detail, 64), ''),
    safe_properties
  );
end;
$$;

revoke all on function public.log_campaign_event_v2(text,text,text,text,text,text,text,text,text,jsonb) from public, anon;
grant execute on function public.log_campaign_event_v2(text,text,text,text,text,text,text,text,text,jsonb) to authenticated;
