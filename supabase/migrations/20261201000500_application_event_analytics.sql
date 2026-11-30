-- Application-wide, consented first-party event analytics.
-- Extends the existing campaign event store without exposing raw event rows to clients.
ALTER TABLE public.campaign_events
  ADD COLUMN IF NOT EXISTS event_id uuid NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS session_id text,
  ADD COLUMN IF NOT EXISTS event_category text NOT NULL DEFAULT 'engagement',
  ADD COLUMN IF NOT EXISTS properties jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS campaign_events_event_id_uidx
  ON public.campaign_events(event_id);
CREATE INDEX IF NOT EXISTS campaign_events_user_created_idx
  ON public.campaign_events(user_id, created_at DESC) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS campaign_events_session_created_idx
  ON public.campaign_events(session_id, created_at DESC) WHERE session_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS campaign_events_category_created_idx
  ON public.campaign_events(event_category, created_at DESC);
CREATE INDEX IF NOT EXISTS campaign_events_event_created_idx
  ON public.campaign_events(event, created_at DESC);

CREATE OR REPLACE FUNCTION private.log_application_event(
  p_event text,
  p_visitor text,
  p_session_id text DEFAULT NULL,
  p_route text DEFAULT NULL,
  p_properties jsonb DEFAULT '{}'::jsonb,
  p_utm_source text DEFAULT NULL,
  p_utm_medium text DEFAULT NULL,
  p_utm_campaign text DEFAULT NULL,
  p_utm_content text DEFAULT NULL,
  p_utm_term text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_global_recent integer;
  v_visitor_recent integer;
  v_properties jsonb;
  v_category text;
  v_detail text;
BEGIN
  IF p_event IS NULL OR p_event !~ '^[a-z][a-z0-9_]{1,47}$' THEN RETURN; END IF;
  IF p_visitor IS NULL OR char_length(p_visitor) NOT BETWEEN 8 AND 64 THEN RETURN; END IF;
  IF p_session_id IS NOT NULL AND p_session_id !~ '^[a-zA-Z0-9_-]{8,80}$' THEN p_session_id := NULL; END IF;

  SELECT count(*) INTO v_global_recent
  FROM public.campaign_events WHERE created_at > now() - interval '1 minute';
  IF v_global_recent >= 1200 THEN RETURN; END IF;

  SELECT count(*) INTO v_visitor_recent
  FROM public.campaign_events
  WHERE visitor = p_visitor AND created_at > now() - interval '10 minutes';
  IF v_visitor_recent >= 240 THEN RETURN; END IF;

  -- Strict property allowlist. Never store credentials, contact details, free text,
  -- payment amounts, odds, selections, or other sensitive user-entered content.
  SELECT coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
    INTO v_properties
  FROM (
    SELECT key, value
    FROM jsonb_each(
      CASE WHEN jsonb_typeof(coalesce(p_properties, '{}'::jsonb)) = 'object'
           THEN coalesce(p_properties, '{}'::jsonb) ELSE '{}'::jsonb END
    )
    WHERE key = ANY (ARRAY[
      'source','category','feature','placement','plan','status','sport','competition',
      'channel','provider','result','duration_ms','count','item_type','surface','cta',
      'variant','error_code','screen','flow','action','method','step','device_type'
    ])
      AND jsonb_typeof(value) IN ('string','number','boolean')
      AND char_length(value::text) <= 96
    LIMIT 16
  ) safe_properties;

  v_category := CASE
    WHEN p_event ~ '^(signup|login|logout|otp|mfa|profile_created|join_)' THEN 'authentication'
    WHEN p_event ~ '^(pick_|prediction_|slip_)' THEN 'picks_and_slips'
    WHEN p_event ~ '^(duel_|fantasy_)' THEN 'fantasy_and_duels'
    WHEN p_event ~ '^(wallet_|payment_|credit_|puntpoints_|reward_|redemption_)' THEN 'wallet_and_rewards'
    WHEN p_event ~ '^(referral_|invite_|founding_|pricing_|subscription_)' THEN 'acquisition_and_revenue'
    WHEN p_event ~ '^(forum_|community_|team_follow|share_|comment_|reaction_)' THEN 'community'
    WHEN p_event ~ '^(newsroom_|article_|search_|notification_)' THEN 'content_and_discovery'
    WHEN p_event ~ '^(feedback_|report_|support_)' THEN 'support'
    WHEN p_event IN ('page_viewed','session_started') THEN 'traffic'
    ELSE 'engagement'
  END;

  v_detail := coalesce(
    v_properties ->> 'source',
    v_properties ->> 'plan',
    v_properties ->> 'feature',
    v_properties ->> 'category'
  );

  INSERT INTO public.campaign_events (
    event, visitor, utm_source, utm_medium, utm_campaign, utm_content, utm_term,
    path, detail, user_id, session_id, event_category, properties
  ) VALUES (
    p_event, p_visitor,
    nullif(left(lower(trim(p_utm_source)), 64), ''),
    nullif(left(lower(trim(p_utm_medium)), 64), ''),
    nullif(left(lower(trim(p_utm_campaign)), 64), ''),
    nullif(left(lower(trim(p_utm_content)), 64), ''),
    nullif(left(lower(trim(p_utm_term)), 64), ''),
    nullif(left(split_part(coalesce(p_route, ''), '?', 1), 200), ''),
    nullif(left(v_detail, 64), ''),
    auth.uid(),
    nullif(p_session_id, ''),
    v_category,
    v_properties
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.log_application_event(text,text,text,text,jsonb,text,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.log_application_event(text,text,text,text,jsonb,text,text,text,text,text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.log_application_event(
  p_event text,
  p_visitor text,
  p_session_id text DEFAULT NULL,
  p_route text DEFAULT NULL,
  p_properties jsonb DEFAULT '{}'::jsonb,
  p_utm_source text DEFAULT NULL,
  p_utm_medium text DEFAULT NULL,
  p_utm_campaign text DEFAULT NULL,
  p_utm_content text DEFAULT NULL,
  p_utm_term text DEFAULT NULL
)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path TO public, private, pg_temp
AS $function$
  SELECT private.log_application_event($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
$function$;

REVOKE ALL ON FUNCTION public.log_application_event(text,text,text,text,jsonb,text,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_application_event(text,text,text,text,jsonb,text,text,text,text,text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.admin_analytics_enhanced(p_days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
DECLARE
  v_since timestamptz := now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 180));
  v_base jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'not_admin' USING ERRCODE = '42501';
  END IF;

  v_base := private.admin_analytics(p_days);

  RETURN v_base || jsonb_build_object(
    'tracking', jsonb_build_object(
      'events', (SELECT count(*) FROM public.campaign_events WHERE created_at >= v_since),
      'visitors', (SELECT count(DISTINCT visitor) FROM public.campaign_events WHERE created_at >= v_since),
      'active_users', (SELECT count(DISTINCT user_id) FROM public.campaign_events WHERE created_at >= v_since AND user_id IS NOT NULL),
      'sessions', (SELECT count(DISTINCT session_id) FROM public.campaign_events WHERE created_at >= v_since AND session_id IS NOT NULL)
    ),
    'categories', coalesce((
      SELECT jsonb_agg(jsonb_build_object('category', event_category, 'count', n) ORDER BY n DESC)
      FROM (
        SELECT event_category, count(*) n
        FROM public.campaign_events
        WHERE created_at >= v_since
        GROUP BY event_category
        ORDER BY n DESC
      ) c
    ), '[]'::jsonb),
    'funnel', jsonb_build_array(
      jsonb_build_object('stage','Signup completed','event','signup_completed','users',
        (SELECT count(DISTINCT coalesce(user_id::text, visitor)) FROM public.campaign_events WHERE created_at >= v_since AND event='signup_completed')),
      jsonb_build_object('stage','Profile created','event','profile_created','users',
        (SELECT count(DISTINCT coalesce(user_id::text, visitor)) FROM public.campaign_events WHERE created_at >= v_since AND event='profile_created')),
      jsonb_build_object('stage','Activated','event','user_activated','users',
        (SELECT count(DISTINCT coalesce(user_id::text, visitor)) FROM public.campaign_events WHERE created_at >= v_since AND event='user_activated')),
      jsonb_build_object('stage','First pick','event','pick_posted','users',
        (SELECT count(DISTINCT coalesce(user_id::text, visitor)) FROM public.campaign_events WHERE created_at >= v_since AND event='pick_posted')),
      jsonb_build_object('stage','Slip published','event','slip_published','users',
        (SELECT count(DISTINCT coalesce(user_id::text, visitor)) FROM public.campaign_events WHERE created_at >= v_since AND event='slip_published')),
      jsonb_build_object('stage','Duel created','event','duel_created','users',
        (SELECT count(DISTINCT coalesce(user_id::text, visitor)) FROM public.campaign_events WHERE created_at >= v_since AND event='duel_created'))
    ),
    'event_health', jsonb_build_object(
      'last_event_at', (SELECT max(created_at) FROM public.campaign_events WHERE created_at >= v_since),
      'events_without_session', (SELECT count(*) FROM public.campaign_events WHERE created_at >= v_since AND session_id IS NULL),
      'events_without_user', (SELECT count(*) FROM public.campaign_events WHERE created_at >= v_since AND user_id IS NULL)
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.admin_analytics_enhanced(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.admin_analytics_enhanced(integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_analytics_enhanced(p_days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO public, private, pg_temp
AS $function$
  SELECT private.admin_analytics_enhanced($1);
$function$;

REVOKE ALL ON FUNCTION public.admin_analytics_enhanced(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_analytics_enhanced(integer) TO authenticated, service_role;
