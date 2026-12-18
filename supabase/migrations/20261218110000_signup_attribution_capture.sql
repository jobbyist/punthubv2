-- Campaign Manager 1 (strategy report s8, 18 Dec 2026): make signup_attribution capture a row for EVERY sign-up.
-- Extends signup_attribution, marketing_links and campaign_events; no new tables.
-- Why the table had 0 rows: the old capture ran in the browser after sign-up, needed Analytics consent, and only
-- fired when utm_campaign was present. The new write happens on the server inside the sign-up request.
--
-- What is stored per sign-up (all public ad tags or coarse labels, never personal information):
--   first-touch and last-touch utm_source / medium / campaign / content / term, the marketing_links short code,
--   landing path (no query string), league invite code (resolved to a league id), referral code (resolved to the
--   referrer member and/or ambassador), and device type (mobile / tablet / desktop). No IP address, user agent,
--   or device ID is stored.

-- ---------------------------------------------------------------- signup_attribution
alter table public.signup_attribution
  add column if not exists first_content text,
  add column if not exists first_term text,
  add column if not exists last_content text,
  add column if not exists last_term text,
  add column if not exists first_landing text,
  add column if not exists last_landing text,
  add column if not exists first_link_id uuid references public.marketing_links(id) on delete set null,
  add column if not exists last_link_id uuid references public.marketing_links(id) on delete set null,
  add column if not exists league_id uuid references public.leagues(id) on delete set null,
  add column if not exists referrer_user_id uuid references public.profiles(id) on delete set null,
  add column if not exists ambassador_id uuid references public.marketing_ambassadors(id) on delete set null,
  add column if not exists device_type text,
  add column if not exists capture_method text not null default 'server';

alter table public.signup_attribution drop constraint if exists signup_attribution_device_type_check;
alter table public.signup_attribution add constraint signup_attribution_device_type_check
  check (device_type is null or device_type in ('mobile','tablet','desktop','unknown'));
alter table public.signup_attribution drop constraint if exists signup_attribution_capture_method_check;
alter table public.signup_attribution add constraint signup_attribution_capture_method_check
  check (capture_method in ('server','client','backfill'));

create index if not exists signup_attribution_created_idx on public.signup_attribution (created_at desc);
create index if not exists signup_attribution_first_source_idx on public.signup_attribution (first_source, first_campaign);
alter table public.signup_attribution enable row level security; -- no policies: service role and security-definer functions only
revoke all on public.signup_attribution from anon, authenticated;

-- ---------------------------------------------------------------- marketing_links: short codes
alter table public.marketing_links
  add column if not exists short_code text,
  add column if not exists content text,
  add column if not exists term text;
alter table public.marketing_links drop constraint if exists marketing_links_short_code_check;
alter table public.marketing_links add constraint marketing_links_short_code_check
  check (short_code is null or short_code ~ '^[a-z0-9]{4,12}$');
create unique index if not exists marketing_links_short_code_key on public.marketing_links (short_code) where short_code is not null;

update public.marketing_links
   set short_code = substr(md5(id::text), 1, 7)
 where short_code is null;
update public.marketing_links
   set content = substring(tracking_url from 'utm_content=([a-z0-9_.-]+)')
 where content is null and tracking_url is not null;

-- Auto short code for new links created in Admin > Marketing.
create or replace function private.marketing_links_short_code() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if new.short_code is null then
    new.short_code := substr(md5(new.id::text || clock_timestamp()::text), 1, 7);
  end if;
  new.short_code := lower(new.short_code);
  return new;
end $$;
drop trigger if exists marketing_links_short_code on public.marketing_links;
create trigger marketing_links_short_code before insert or update of short_code on public.marketing_links
  for each row execute function private.marketing_links_short_code();

-- Public: resolves /go/<code>. Counts the click (a counter, no visitor data) and returns where to send the visitor.
create or replace function public.resolve_marketing_link(p_code text)
returns table (link_id uuid, destination text, utm_source text, utm_medium text, utm_campaign text, utm_content text, utm_term text)
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_code is null or lower(p_code) !~ '^[a-z0-9]{4,12}$' then return; end if;
  return query
    update public.marketing_links l set clicks = l.clicks + 1
     where l.short_code = lower(p_code) and l.active
    returning l.id, l.destination_url, l.source, l.medium, l.campaign, l.content, l.term;
end $$;
revoke all on function public.resolve_marketing_link(text) from public;
grant execute on function public.resolve_marketing_link(text) to anon, authenticated, service_role;

-- ---------------------------------------------------------------- server-side capture
create or replace function private.attr_tag(j jsonb, k text) returns text
language sql immutable set search_path = pg_temp as $$
  select case when j ->> k ~ '^[a-z0-9_.-]{1,64}$' then j ->> k end
$$;

create or replace function private.attr_at(j jsonb) returns timestamptz
language plpgsql stable set search_path = pg_temp as $$
declare t timestamptz;
begin
  t := (j ->> 'at')::timestamptz;
  if t is null or t > now() + interval '5 minutes' or t < now() - interval '90 days' then return null; end if;
  return t;
exception when others then return null;
end $$;

-- Called by the sign-up server function (service role) right after complete_signup succeeds.
-- Always writes exactly one row for a human profile; a visitor with no tags is recorded as source 'direct'.
create or replace function public.record_signup_attribution_server(p_user uuid, p_payload jsonb, p_device text)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare
  f jsonb := case when jsonb_typeof(p_payload -> 'first') = 'object' then p_payload -> 'first' else '{}'::jsonb end;
  l jsonb := case when jsonb_typeof(p_payload -> 'last') = 'object' then p_payload -> 'last' else null end;
  v_ref text := case when p_payload ->> 'ref' ~ '^[A-Za-z0-9_-]{3,32}$' then p_payload ->> 'ref' end;
  v_league_code text := case when upper(p_payload ->> 'league') ~ '^[A-Z0-9]{4,12}$' then upper(p_payload ->> 'league') end;
  v_f_link uuid; v_l_link uuid; v_league uuid; v_referrer uuid; v_amb uuid; v_link_amb uuid;
  v_device text := case when p_device in ('mobile','tablet','desktop') then p_device else 'unknown' end;
  v_f_src text; v_l_src text; f_land text; l_land text;
begin
  if p_user is null then return; end if;
  if not exists (select 1 from public.profiles where id = p_user and not is_ai_participant) then return; end if;
  if exists (select 1 from public.signup_attribution where user_id = p_user) then return; end if;
  l := coalesce(l, f);

  select id, ambassador_id into v_f_link, v_link_amb from public.marketing_links where short_code = lower(f ->> 'lc');
  select id into v_l_link from public.marketing_links where short_code = lower(l ->> 'lc');
  if v_league_code is not null then select id into v_league from public.leagues where invite_code = v_league_code; end if;
  if v_ref is not null then
    select id into v_amb from public.marketing_ambassadors where upper(referral_code) = upper(v_ref) limit 1;
    select id into v_referrer from public.profiles where upper(referral_code) = upper(v_ref) and id <> p_user and not is_ai_participant limit 1;
  end if;
  v_amb := coalesce(v_amb, v_link_amb);

  f_land := case when f ->> 'landing' ~ '^/[A-Za-z0-9/_.-]{0,120}$' then f ->> 'landing' end;
  l_land := case when l ->> 'landing' ~ '^/[A-Za-z0-9/_.-]{0,120}$' then l ->> 'landing' end;
  -- Never store a league invite code or a referral code inside a landing path.
  if f_land like '/l/%' then f_land := '/l'; end if;
  if l_land like '/l/%' then l_land := '/l'; end if;

  v_f_src := coalesce(private.attr_tag(f, 'utm_source'), case when v_amb is not null or v_referrer is not null then 'referral' when v_league is not null then 'league_invite' else 'direct' end);
  v_l_src := coalesce(private.attr_tag(l, 'utm_source'), case when v_amb is not null or v_referrer is not null then 'referral' when v_league is not null then 'league_invite' else v_f_src end);

  insert into public.signup_attribution (
    user_id,
    first_source, first_medium, first_campaign, first_content, first_term, first_landing, first_link_id, first_at,
    last_source, last_medium, last_campaign, last_content, last_term, last_landing, last_link_id, last_at,
    league_id, referrer_user_id, ambassador_id, device_type, capture_method)
  values (
    p_user,
    v_f_src, private.attr_tag(f, 'utm_medium'), private.attr_tag(f, 'utm_campaign'), private.attr_tag(f, 'utm_content'), private.attr_tag(f, 'utm_term'), f_land, v_f_link, coalesce(private.attr_at(f), now()),
    v_l_src, private.attr_tag(l, 'utm_medium'), private.attr_tag(l, 'utm_campaign'), private.attr_tag(l, 'utm_content'), private.attr_tag(l, 'utm_term'), l_land, v_l_link, coalesce(private.attr_at(l), now()),
    v_league, v_referrer, v_amb, v_device, 'server')
  on conflict (user_id) do nothing;

  if v_f_link is not null then
    update public.marketing_links set conversions = conversions + 1 where id = v_f_link;
  end if;

  -- Extends campaign_events with a consent-independent sign-up record: no user id, no visitor id, tags only.
  insert into public.campaign_events (event, visitor, utm_source, utm_medium, utm_campaign, utm_content, utm_term, path, detail)
  values ('signup_attributed', 'server-signup', v_f_src, private.attr_tag(f, 'utm_medium'), private.attr_tag(f, 'utm_campaign'),
          private.attr_tag(f, 'utm_content'), private.attr_tag(f, 'utm_term'), f_land, v_device);
end $$;
revoke all on function public.record_signup_attribution_server(uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.record_signup_attribution_server(uuid, jsonb, text) to service_role;

-- ---------------------------------------------------------------- backfill: every existing human gets a row
insert into public.signup_attribution (user_id, first_source, last_source, capture_method, created_at)
select p.id, 'unknown', 'unknown', 'backfill', p.created_at
  from public.profiles p
 where not p.is_ai_participant
   and not exists (select 1 from public.signup_attribution a where a.user_id = p.id)
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------- admin summary (Admin > Marketing)
create or replace function public.admin_signup_attribution_summary(p_days int default 30)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)));
        v_out jsonb;
begin
  if not public.is_admin() then raise exception 'not_authorised'; end if;
  select jsonb_build_object(
    'days', greatest(1, least(coalesce(p_days, 30), 365)),
    'human_signups', (select count(*) from public.profiles p where not p.is_ai_participant and p.created_at >= v_since),
    'attributed', (select count(*) from public.signup_attribution a join public.profiles p on p.id = a.user_id
                    where not p.is_ai_participant and p.created_at >= v_since and a.capture_method <> 'backfill'),
    'by_source', coalesce((select jsonb_agg(r order by (r ->> 'signups')::int desc) from (
        select jsonb_build_object('source', a.first_source, 'medium', coalesce(a.first_medium, ''), 'campaign', coalesce(a.first_campaign, ''),
                                  'signups', count(*), 'last_touch_differs', count(*) filter (where a.last_source is distinct from a.first_source or a.last_campaign is distinct from a.first_campaign)) r
          from public.signup_attribution a join public.profiles p on p.id = a.user_id
         where not p.is_ai_participant and p.created_at >= v_since
         group by a.first_source, a.first_medium, a.first_campaign) s), '[]'::jsonb),
    'by_device', coalesce((select jsonb_object_agg(coalesce(device_type, 'unknown'), n) from (
        select a.device_type, count(*) n from public.signup_attribution a join public.profiles p on p.id = a.user_id
         where not p.is_ai_participant and p.created_at >= v_since group by a.device_type) d), '{}'::jsonb),
    'via_league_invite', (select count(*) from public.signup_attribution a join public.profiles p on p.id = a.user_id
                           where not p.is_ai_participant and p.created_at >= v_since and a.league_id is not null),
    'via_referral', (select count(*) from public.signup_attribution a join public.profiles p on p.id = a.user_id
                      where not p.is_ai_participant and p.created_at >= v_since and (a.referrer_user_id is not null or a.ambassador_id is not null)),
    'via_tracked_link', (select count(*) from public.signup_attribution a join public.profiles p on p.id = a.user_id
                          where not p.is_ai_participant and p.created_at >= v_since and a.first_link_id is not null)
  ) into v_out;
  return v_out;
end $$;
revoke all on function public.admin_signup_attribution_summary(int) from public, anon;
grant execute on function public.admin_signup_attribution_summary(int) to authenticated, service_role;

-- Platform Updates: CM1 is now in progress (completed by the release migration once verified end to end).
update public.platform_implementation_tasks
   set status = 'in_progress', progress = 60, updated_at = now()
 where title like 'Campaign Manager 1:%' and status = 'planned';
