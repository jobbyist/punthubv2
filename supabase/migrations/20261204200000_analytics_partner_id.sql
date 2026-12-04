-- G1-01: keep partner_id (a Puntr partner record id, never a person) on partner click events.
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
      'variant','error_code','screen','flow','action','method','step','device_type','partner_id'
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
