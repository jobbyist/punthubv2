-- Tipster Support: Puntr Pro members unlock at 5 wins in a row, and win-streak alerts (owner, 19 Dec 2026).
--
-- 1. The streak target is per member: Puntr Pro members (an active 'pro' entitlement) need
--    `tipster_streak_length_pro` (5) wins in a row, everyone else `tipster_streak_length` (10). AI participants keep
--    the standard target. Identity verification is still required to unlock, as before. A member who unlocked
--    while on Pro keeps Tipster Support if Pro later ends.
-- 2. Streak alerts: when a settled pick takes a member's streak past a milestone in
--    `tipster_streak_alert_milestones` (default 3 and 5, only below their own target), they get an in-app
--    notification, a push (if they switched push on) and an email. One alert per milestone per streak.
--    Held behind `tipster_streak_alerts_enabled` (false) until the owner confirms the milestones.
-- 3. Unlock and "verify your ID" alerts move from the in-app-only `tipster_notify` to the personalised engine
--    (in-app, push, email). Emails stay off (`tipster_support_email_enabled` = false) until the owner approves
--    the email screenshots. Members' notification preferences apply (category 'account').
-- 4. Release drafts (newsroom article + service email) are DRAFTS ONLY: nothing is published or sent here.

insert into public.app_settings (key, value) values
  ('tipster_streak_length_pro', '5'),
  ('tipster_streak_alert_milestones', '3,5'),
  ('tipster_streak_alerts_enabled', 'false'),
  ('tipster_support_email_enabled', 'false')
on conflict (key) do nothing;

-- The number of wins in a row this member needs.
create or replace function public.tipster_target(p_user uuid)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when coalesce((select p.is_ai_participant from public.profiles p where p.id = p_user), false)
      then public.setting_int('tipster_streak_length', 10)
    when public.has_entitlement(p_user, 'pro')
      then least(public.setting_int('tipster_streak_length_pro', 5), public.setting_int('tipster_streak_length', 10))
    else public.setting_int('tipster_streak_length', 10)
  end;
$$;

-- Same streak rules as before; the target is now the member's own, and the result says what Pro needs and where
-- the current run started (so an alert is sent once per milestone per run).
create or replace function public.tipster_streak(p_user uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with firsts as (
    select distinct on (p.fixture_id) p.id, p.fixture_id, p.created_at
    from public.predictions p
    where p.user_id = p_user
    order by p.fixture_id, p.created_at
  ), q as (
    select f.id, fx.kickoff_at, r.result, st.settle_odds,
           (r.result = 'won' and st.settle_odds >= public.tipster_setting_numeric('tipster_streak_min_odds', 1.40)) as counts
    from firsts f
    join public.fixtures fx on fx.id = f.fixture_id
    join public.prediction_results r on r.prediction_id = f.id
    join public.prediction_odds_state st on st.prediction_id = f.id
    where r.result in ('won', 'lost')
      and fx.kickoff_at > now() - make_interval(days => public.setting_int('tipster_streak_window_days', 30))
      and not exists (select 1 from public.hidden_predictions h where h.prediction_id = f.id)
  ), ordered as (
    select q.*, sum(case when result = 'lost' then 1 else 0 end)
             over (order by kickoff_at desc, id rows unbounded preceding) as losses_so_far,
           row_number() over (order by kickoff_at desc, id) as rn
    from q
  )
  select jsonb_build_object(
    'streak', coalesce((select count(*) from ordered where losses_so_far = 0 and counts), 0),
    'target', public.tipster_target(p_user),
    'standard_target', public.setting_int('tipster_streak_length', 10),
    'pro_target', least(public.setting_int('tipster_streak_length_pro', 5), public.setting_int('tipster_streak_length', 10)),
    'window_days', public.setting_int('tipster_streak_window_days', 30),
    'min_odds', public.tipster_setting_numeric('tipster_streak_min_odds', 1.40),
    'run_start', (select id from ordered where losses_so_far = 0 and counts order by rn desc limit 1),
    'recent', coalesce((select jsonb_agg(case when result = 'lost' then 'L' when counts then 'W' else 'S' end
                                          order by rn desc)
                        from ordered where rn <= 10), '[]'::jsonb));
$$;

-- One Tipster Support alert through the personalised engine (in-app, push, email by the member's preferences).
-- Email goes only while `tipster_support_email_enabled` is on. Never fails the settlement that called it.
create or replace function public.tipster_alert(
  p_user uuid, p_key text, p_type text, p_title text, p_message text, p_url text, p_cta text,
  p_email_subject text, p_email_body text)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_email boolean := public.setting_bool('tipster_support_email_enabled', false);
begin
  return public.enqueue_personalized_notification(
    p_user, p_key, p_type, 'account', left(p_title, 140), left(p_message, 400), p_url,
    jsonb_build_object('email_cta_label', p_cta, 'source', 'tipster_support'), now(),
    case when v_email then p_email_subject end,
    case when v_email then p_email_body end);
exception when others then
  raise warning 'tipster alert failed: %', sqlerrm;
  return null;
end;
$$;

-- The closing line every Tipster Support email carries (the shared layout adds 18+ and the helpline).
create or replace function public.tipster_email_footer()
returns text language sql immutable set search_path = public, pg_temp as $$
  select E'PuntPoints have no cash value and can''t be withdrawn, and Tipster Support never pays money. Puntr never takes bets.';
$$;

-- Streak milestone alert: the highest milestone the member has reached in this run, below their own target.
create or replace function public.tipster_streak_alert(p_user uuid, p_streak jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_streak integer := coalesce((p_streak->>'streak')::integer, 0);
  v_target integer := coalesce((p_streak->>'target')::integer, 10);
  v_pro_target integer := coalesce((p_streak->>'pro_target')::integer, v_target);
  v_days integer := coalesce((p_streak->>'window_days')::integer, 30);
  v_odds text := to_char(coalesce((p_streak->>'min_odds')::numeric, 1.40), 'FM0.00');
  v_milestones text;
  v_m integer;
  v_left integer;
  v_pro boolean;
  v_verified boolean;
  v_pro_line text := '';
  v_verify_line text := '';
begin
  if not public.setting_bool('tipster_streak_alerts_enabled', false) then return; end if;
  if v_streak < 1 or v_streak >= v_target then return; end if;
  select value into v_milestones from public.app_settings where key = 'tipster_streak_alert_milestones';
  select max(x::integer) into v_m
    from unnest(string_to_array(coalesce(v_milestones, '3,5'), ',')) as raw(v)
    cross join lateral (select btrim(raw.v) as x) t
    where t.x ~ '^\d{1,2}$' and t.x::integer between 1 and v_streak and t.x::integer < v_target;
  if v_m is null then return; end if;

  v_left := v_target - v_streak;
  v_pro := public.has_entitlement(p_user, 'pro');
  v_verified := public.tipster_is_verified(p_user);
  if not v_pro and v_pro_target < v_target then
    v_pro_line := format('Puntr Pro members unlock Tipster Support at %s wins in a row.', v_pro_target);
  end if;
  if not v_verified then
    v_verify_line := 'You''ll also need to verify your ID before it unlocks.';
  end if;

  perform public.tipster_alert(
    p_user,
    format('tipster-streak:%s:%s', v_m, coalesce(p_streak->>'run_start', 'none')),
    'tipster_streak',
    format('%s in a row: you''re on a winning streak', v_streak),
    btrim(format('Win %s more in a row to unlock Tipster Support, where members can back you with PuntPoints. %s',
      v_left, v_pro_line)),
    '/tipster-support',
    'See my streak',
    format('You''re on a %s-pick winning streak', v_streak),
    concat_ws(E'\n\n',
      format('You''ve won %s picks in a row on Puntr. Nice work.', v_streak),
      format('Win %s more in a row and Tipster Support unlocks on your account. You set a price in PuntPoints, and members can back you to get your picks copied to their list the moment you post them.', v_left),
      nullif(v_pro_line, ''),
      nullif(v_verify_line, ''),
      format('How the streak counts: one pick per match, on matches played in the last %s days. Wins at odds below %s don''t count, any loss resets the streak, and voids are skipped.', v_days, v_odds),
      public.tipster_email_footer()));
end;
$$;

-- Records a qualifying streak and unlocks the tipster once they are verified and in good standing. Now uses the
-- member's own target (5 for Pro) and sends streak, verify and unlock alerts through the personalised engine.
create or replace function public.tipster_check_unlock(p_user uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_tp public.tipster_profiles;
  v_profile public.profiles;
  v_progress jsonb;
  v_streak integer;
  v_target integer;
  v_pro boolean;
  v_fee integer;
begin
  if p_user is null then return null; end if;
  select * into v_tp from public.tipster_profiles where user_id = p_user;
  if found and v_tp.status in ('active', 'paused', 'revoked') then return v_tp.status; end if;
  select * into v_profile from public.profiles where id = p_user;
  if not found then return null; end if;
  if v_profile.is_ai_participant and (v_profile.is_banned or not public.setting_bool('tipster_ai_enabled', false)) then
    return null;
  end if;

  if v_tp.user_id is null then
    v_progress := public.tipster_streak(p_user);
    v_streak := (v_progress->>'streak')::integer;
    v_target := (v_progress->>'target')::integer;
    if v_streak < v_target then
      if not v_profile.is_ai_participant and not v_profile.is_banned then
        perform public.tipster_streak_alert(p_user, v_progress);
      end if;
      return null;
    end if;
    insert into public.tipster_profiles (user_id, status, qualified_at, streak_at_unlock)
    values (p_user, 'qualified', now(), v_streak)
    on conflict (user_id) do nothing;
    select * into v_tp from public.tipster_profiles where user_id = p_user;
  end if;

  if v_tp.status = 'qualified' and v_profile.is_ai_participant then
    update public.tipster_profiles set status = 'active', unlocked_at = now(), accepting = true,
      price_pick = public.setting_int('tipster_price_pick_min', 5), updated_at = now() where user_id = p_user;
    return 'active';
  end if;

  if v_tp.status = 'qualified' and public.tipster_is_verified(p_user) and public.member_can_transact(v_profile) is null then
    update public.tipster_profiles set status = 'active', unlocked_at = now(), updated_at = now() where user_id = p_user;
    v_pro := public.has_entitlement(p_user, 'pro');
    v_fee := public.setting_int('tipster_fee_pct', 10);
    perform public.tipster_alert(
      p_user, 'tipster-unlocked:' || p_user::text, 'tipster_unlocked',
      'Tipster Support is unlocked',
      format('You won %s in a row. Set your prices in Tipster Support so members can back you and get your picks copied.',
        coalesce(v_tp.streak_at_unlock, 0)),
      '/tipster-support?tab=tipster',
      'Set up Tipster Support',
      'Tipster Support is unlocked',
      concat_ws(E'\n\n',
        format('You won %s picks in a row, so Tipster Support is now unlocked on your account.', coalesce(v_tp.streak_at_unlock, 0)),
        'Set it up in two steps: choose a price in PuntPoints per copied pick, per week or per month (or any mix), add a short pitch, and switch on taking supporters.',
        'When members back you, each new pick you post is copied to their list with an alert. Their PuntPoints are held until your pick settles, and returned if the match is void.',
        case when v_pro then 'As a Puntr Pro member you keep 100% of the support you receive.'
             else format('Puntr keeps a %s%% platform fee on the free plan. Puntr Pro tipsters keep 100%%.', v_fee) end,
        'Your picks stay public and permanent on your record, and copied picks never count on anyone else''s.',
        public.tipster_email_footer()));
    return 'active';
  elsif v_tp.status = 'qualified' and v_tp.qualified_at > now() - interval '1 minute' then
    perform public.tipster_alert(
      p_user, 'tipster-verify:' || p_user::text || ':' || extract(epoch from v_tp.qualified_at)::bigint::text,
      'tipster_verify',
      'Streak complete: verify your ID to unlock Tipster Support',
      format('You won %s in a row. Verify your identity to unlock Tipster Support.', coalesce(v_tp.streak_at_unlock, 0)),
      '/account#identity',
      'Verify my ID',
      'Your streak is complete: verify your ID to unlock Tipster Support',
      concat_ws(E'\n\n',
        format('You won %s picks in a row on Puntr. That''s the streak that unlocks Tipster Support.', coalesce(v_tp.streak_at_unlock, 0)),
        'One step is left: verify your identity in your account. Upload your ID once; it is deleted after review. Tipster Support unlocks as soon as your verification is approved.',
        public.tipster_email_footer()));
  end if;
  return v_tp.status;
end;
$$;

revoke all on function public.tipster_target(uuid) from public, anon, authenticated;
revoke all on function public.tipster_alert(uuid, text, text, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.tipster_email_footer() from public, anon, authenticated;
revoke all on function public.tipster_streak_alert(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.tipster_streak(uuid) from public, anon, authenticated;
revoke all on function public.tipster_check_unlock(uuid) from public, anon, authenticated;

-- Release drafts: DRAFTS ONLY. Publish the article and send the email only after the owner approves the screenshot.
insert into public.newsroom_articles
  (slug, title, excerpt, body, cover_image_url, og_image_url, category, status, seo_title, seo_description)
values (
  'tipster-support-pro-unlocks-at-5',
  E'Tipster Support: Puntr Pro members now unlock it at 5 wins in a row',
  E'Puntr Pro members now unlock Tipster Support after 5 correct picks in a row, and every member gets streak alerts on the way. Points, not cash. 18+.',
  E'## What changed\nTipster Support lets proven tipsters set a price in PuntPoints, so other members can back them and get their picks copied the moment they post. From today, Puntr Pro members unlock it after **5 correct picks in a row**. Everyone else still unlocks it at 10 in a row.\n\n## Streak alerts on the way\nWhen you are on a winning streak, Puntr now lets you know how close you are, in the app, by email and by push if you switched push on. You also get a message the moment Tipster Support unlocks, with a link to set your prices.\n\n## How the streak counts\n- One pick per match counts, on matches played in the last 30 days.\n- Wins at odds below 1.40 don''t count, any loss resets the streak, and voids are skipped.\n- You need a verified identity to unlock Tipster Support. Upload your ID once; it is deleted after review.\n\n## Once it is unlocked\n1. Open Tipster Support and choose a price per copied pick, per week or per month.\n2. Add a short pitch and switch on taking supporters.\n3. Keep predicting. Your picks stay public and permanent on your record.\n\nSupporters'' PuntPoints are held until your pick settles and returned if the match is void. Puntr Pro tipsters keep 100% of the support they receive.\n\n[See your streak](/tipster-support)\n\nPuntPoints have no cash value and can''t be withdrawn, and Tipster Support never pays money. Puntr never takes bets. 18+ only. National Responsible Gambling Programme helpline: 0800 006 008.',
  'https://puntr.co.za/newsroom/tipster-support-pro.png', 'https://puntr.co.za/newsroom/tipster-support-pro.png',
  'product', 'DRAFT',
  'Tipster Support: Puntr Pro unlocks at 5 wins in a row | Puntr',
  'Puntr Pro members now unlock Tipster Support after 5 correct picks in a row, with streak alerts in the app, by email and by push. Points, not cash. 18+.'
)
on conflict (slug) do nothing;

insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status)
select 'Tipster Support: Pro unlocks at 5 and streak alerts', 'service', 'all', 'resend',
  'Tipster Support now unlocks at 5 wins in a row for Puntr Pro',
  E'Puntr Pro unlocks Tipster Support at 5 in a row',
  E'From today, Puntr Pro members unlock Tipster Support after 5 correct picks in a row. Everyone else still unlocks it at 10 in a row.\n\nTipster Support lets you set a price in PuntPoints, so members can back you and get your picks copied the moment you post them.\n\nWe will also let you know when you are on a winning streak and how close you are, in the app, by email and by push if you switched push on, plus a message the moment Tipster Support unlocks.\n\nThe streak counts one pick per match on matches played in the last 30 days. Wins at odds below 1.40 don''t count, any loss resets it, and you need a verified identity to unlock.\n\nPuntPoints have no cash value and can''t be withdrawn. Puntr never takes bets. 18+ only. National Responsible Gambling Programme helpline: 0800 006 008.',
  'Take a look', 'https://puntr.co.za/newsroom/tipster-support-pro-unlocks-at-5', 'draft'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Tipster Support: Pro unlocks at 5 and streak alerts');

insert into public.notice_versions (kind, version, effective_at, url)
values ('terms', '2026-12-19-tipster-pro-5', now(), '/terms')
on conflict (kind, version) do nothing;
