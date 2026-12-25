-- Session 6 (owner delegated, 25 Dec 2026): direct messages (DMs).
--
-- Two opt-in channels, both OFF by default and switched on by each member in Account > Privacy:
--   1. Puntr Pro members <-> members whose Tipster Support is active (either side may start).
--   2. Members of the same Mini-League, private or public.
-- A pair can talk only when BOTH have the channel on, neither has blocked the other, and both are human, 18+ attested,
-- in good standing and not on a responsible-play break. One thread per pair of members.
--
-- Safety, in the database so the browser can never skip it: every write goes through a security definer function.
-- Message length 1 to 1000, no links, no email or phone numbers, no bookmaker or partner names, no gambling promotion;
-- rate limits per hour, per thread and per day of new conversations; block, mute, hide and report (reports keep a
-- snapshot of the message so the evidence survives the sender deleting it); three reporters in a week pause DMs for
-- the reported member for 7 days. In-app notification only: no email, no SMS, no push. The notification never carries
-- the message text. Retention: messages are deleted after `dm_retention_days` (90). Account deletion removes the
-- messages the member sent and their DM settings. Data export includes the member's own messages.
-- No message text is sent to any AI service.
--
-- The whole feature is behind `dm_enabled` (default false). The owner switches it on after approving the screens and
-- the release comms (Admin > System).

-- 1. Settings. ------------------------------------------------------------------------------------------------
insert into public.app_settings (key, value) values
  ('dm_enabled', 'false'),
  ('dm_msgs_per_hour', '60'),
  ('dm_msgs_per_thread_hour', '30'),
  ('dm_new_threads_per_day', '10'),
  ('dm_retention_days', '90'),
  ('dm_report_autopause_reporters', '3')
on conflict (key) do nothing;

-- 2. Tables. -------------------------------------------------------------------------------------------------
create table if not exists public.dm_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  allow_pro_tipster boolean not null default false,
  allow_league boolean not null default false,
  paused_until timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.dm_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint dm_blocks_not_self check (blocker_id <> blocked_id)
);
create index if not exists dm_blocks_blocked_idx on public.dm_blocks (blocked_id);

create table if not exists public.dm_threads (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  constraint dm_threads_ordered check (user_a < user_b),
  constraint dm_threads_pair unique (user_a, user_b)
);
create index if not exists dm_threads_b_idx on public.dm_threads (user_b);

create table if not exists public.dm_thread_state (
  thread_id uuid not null references public.dm_threads (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  muted boolean not null default false,
  hidden_at timestamptz,
  primary key (thread_id, user_id)
);
create index if not exists dm_thread_state_user_idx on public.dm_thread_state (user_id);

create table if not exists public.dm_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.dm_threads (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint dm_messages_body check (
    (deleted_at is null and char_length(body) between 1 and 1000) or (deleted_at is not null and body = ''))
);
create index if not exists dm_messages_thread_idx on public.dm_messages (thread_id, created_at desc);
create index if not exists dm_messages_sender_idx on public.dm_messages (sender_id, created_at desc);

create table if not exists public.dm_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  message_id uuid,
  snapshot text not null check (char_length(snapshot) between 1 and 1000),
  reason text not null check (reason in ('abuse', 'spam', 'promotion', 'personal_info', 'other')),
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id) on delete set null,
  constraint dm_reports_not_self check (reporter_id <> reported_id),
  constraint dm_reports_one_per_message unique (reporter_id, message_id)
);
create index if not exists dm_reports_open_idx on public.dm_reports (created_at) where resolved_at is null;
create index if not exists dm_reports_reported_idx on public.dm_reports (reported_id, created_at desc);

-- 3. Row-level security: members read only their own rows; every write is a function below. -----------------
alter table public.dm_settings enable row level security;
alter table public.dm_blocks enable row level security;
alter table public.dm_threads enable row level security;
alter table public.dm_thread_state enable row level security;
alter table public.dm_messages enable row level security;
alter table public.dm_reports enable row level security;

revoke all on public.dm_settings, public.dm_blocks, public.dm_threads, public.dm_thread_state,
  public.dm_messages, public.dm_reports from anon, authenticated;
grant select on public.dm_settings, public.dm_blocks, public.dm_threads, public.dm_thread_state,
  public.dm_messages, public.dm_reports to authenticated;
grant all on public.dm_settings, public.dm_blocks, public.dm_threads, public.dm_thread_state,
  public.dm_messages, public.dm_reports to service_role;

drop policy if exists dm_settings_own on public.dm_settings;
create policy dm_settings_own on public.dm_settings for select to authenticated using (user_id = auth.uid());

drop policy if exists dm_blocks_own on public.dm_blocks;
create policy dm_blocks_own on public.dm_blocks for select to authenticated using (blocker_id = auth.uid());

drop policy if exists dm_threads_participant on public.dm_threads;
create policy dm_threads_participant on public.dm_threads for select to authenticated
  using (auth.uid() in (user_a, user_b));

drop policy if exists dm_thread_state_own on public.dm_thread_state;
create policy dm_thread_state_own on public.dm_thread_state for select to authenticated using (user_id = auth.uid());

drop policy if exists dm_messages_participant on public.dm_messages;
create policy dm_messages_participant on public.dm_messages for select to authenticated
  using (deleted_at is null and exists (
    select 1 from public.dm_threads t where t.id = thread_id and auth.uid() in (t.user_a, t.user_b)));

drop policy if exists dm_reports_own_or_admin on public.dm_reports;
create policy dm_reports_own_or_admin on public.dm_reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin());

drop policy if exists dm_reports_admin_update on public.dm_reports;
create policy dm_reports_admin_update on public.dm_reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant update (resolved_at, resolved_by) on public.dm_reports to authenticated;

-- 4. Helpers (private: callable only from the functions below). -----------------------------------------------
-- Is this member allowed to use DMs at all? Human, 18+, in good standing, not on a break, not paused.
create or replace function private.dm_member_ok(p_user uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((
    select not coalesce(p.is_ai_participant, false)
       and not p.is_banned
       and coalesce(p.is_18_attested, false)
       and not coalesce(p.responsible_play_locked, false)
       and (p.suspended_until is null or p.suspended_until <= now())
       and (p.posting_paused_until is null or p.posting_paused_until <= now())
       and coalesce((select s.paused_until from public.dm_settings s where s.user_id = p.id), now() - interval '1 second') <= now()
    from public.profiles p where p.id = p_user), false);
$$;

create or replace function private.dm_blocked_between(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.dm_blocks
                  where (blocker_id = p_a and blocked_id = p_b) or (blocker_id = p_b and blocked_id = p_a));
$$;

-- Do two members have a reason to talk? Returns the two links (ignoring opt-ins) as flags.
create or replace function private.dm_links(p_a uuid, p_b uuid)
returns table (pro_tipster boolean, league boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select
    (   (   (public.has_entitlement(p_a, 'pro') or exists (select 1 from public.profiles x where x.id = p_a and x.account_type = 'pro'))
        and exists (select 1 from public.tipster_profiles t where t.user_id = p_b and t.status = 'active'))
     or (   (public.has_entitlement(p_b, 'pro') or exists (select 1 from public.profiles x where x.id = p_b and x.account_type = 'pro'))
        and exists (select 1 from public.tipster_profiles t where t.user_id = p_a and t.status = 'active'))),
    exists (select 1 from public.league_members ma
              join public.league_members mb on mb.league_id = ma.league_id
              join public.leagues l on l.id = ma.league_id and l.archived_at is null
             where ma.user_id = p_a and mb.user_id = p_b and ma.left_at is null and mb.left_at is null);
$$;

-- Words and shapes DMs never carry. A short, honest filter: reports are the backstop.
create or replace function private.dm_content_problem(p_body text)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  b text := lower(p_body);
  digits text := regexp_replace(lower(p_body), '[\s().\-]', '', 'g');
begin
  if b ~ '(https?://|www\.|://)'
     or b ~ '\m[a-z0-9-]+\.(com|co\.za|co|net|org|bet|io|me|ly|gl|app|za|info|xyz|link|click|tv|gg)\M' then
    return 'dm_blocked_links';
  end if;
  if b ~ '[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}' or digits ~ '[0-9]{9,}' then
    return 'dm_blocked_contact';
  end if;
  if exists (select 1 from public.affiliate_partners ap where char_length(ap.name) >= 5 and strpos(b, lower(ap.name)) > 0)
     or b ~ '(hollywoodbets|betway|yesplay|supabets|playbet|sportingbet|sunbet|bet365|10bet|lulabet|gbets|easybet|betfred|betfair|1xbet|betano|world sports betting|zarbet|tab ?bet)' then
    return 'dm_blocked_partner';
  end if;
  if b ~ '(promo ?code|bonus ?code|free ?bet|sign.?up (bonus|offer)|deposit|odds ?boost|use my (code|link)|refer(ral)? (code|link)|guaranteed|sure ?(win|bet|thing)|risk.?free|fixed match|cannot lose|can''t lose)' then
    return 'dm_blocked_promo';
  end if;
  return null;
end $$;

-- 5. Public status and settings. ------------------------------------------------------------------------------
create or replace function public.dm_status()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('enabled', public.setting_bool('dm_enabled', false),
                            'max_chars', 1000,
                            'retention_days', public.setting_int('dm_retention_days', 90));
$$;
revoke all on function public.dm_status() from public;
grant execute on function public.dm_status() to anon, authenticated;

-- Turning a channel ON needs a member who may use DMs. Turning it off is always allowed.
create or replace function public.dm_set_settings(p_pro_tipster boolean, p_league boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_old public.dm_settings;
begin
  if auth.uid() is null then raise exception 'dm_not_signed_in'; end if;
  select * into v_old from public.dm_settings where user_id = auth.uid();
  if (coalesce(p_pro_tipster, false) and not coalesce(v_old.allow_pro_tipster, false)
      or coalesce(p_league, false) and not coalesce(v_old.allow_league, false))
     and not private.dm_member_ok(auth.uid()) then
    raise exception 'dm_not_allowed';
  end if;
  insert into public.dm_settings (user_id, allow_pro_tipster, allow_league, updated_at)
  values (auth.uid(), coalesce(p_pro_tipster, false), coalesce(p_league, false), now())
  on conflict (user_id) do update
    set allow_pro_tipster = excluded.allow_pro_tipster, allow_league = excluded.allow_league, updated_at = now();
end $$;
revoke all on function public.dm_set_settings(boolean, boolean) from public, anon;
grant execute on function public.dm_set_settings(boolean, boolean) to authenticated;

-- 6. Can I message this member? ('ok' or a reason the screen can explain without revealing blocks.) --------------
create or replace function public.dm_can_message(p_user uuid)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  me uuid := auth.uid();
  v_links record;
  v_mine public.dm_settings;
  v_theirs public.dm_settings;
begin
  if me is null then return 'not_allowed'; end if;
  if p_user is null or p_user = me then return 'unavailable'; end if;
  if not public.setting_bool('dm_enabled', false) then return 'disabled'; end if;
  if not private.dm_member_ok(me) then return 'not_allowed'; end if;
  if private.dm_blocked_between(me, p_user) or not private.dm_member_ok(p_user) then return 'unavailable'; end if;
  select * into v_links from private.dm_links(me, p_user);
  if not (coalesce(v_links.pro_tipster, false) or coalesce(v_links.league, false)) then return 'unavailable'; end if;
  select * into v_mine from public.dm_settings where user_id = me;
  select * into v_theirs from public.dm_settings where user_id = p_user;
  if (coalesce(v_links.pro_tipster, false) and coalesce(v_mine.allow_pro_tipster, false) and coalesce(v_theirs.allow_pro_tipster, false))
     or (coalesce(v_links.league, false) and coalesce(v_mine.allow_league, false) and coalesce(v_theirs.allow_league, false)) then
    return 'ok';
  end if;
  -- A link exists but my own switch is off: the screen can point me at Account > Privacy.
  if (coalesce(v_links.pro_tipster, false) and not coalesce(v_mine.allow_pro_tipster, false))
     or (coalesce(v_links.league, false) and not coalesce(v_mine.allow_league, false)) then
    return 'my_setting_off';
  end if;
  return 'unavailable';
end $$;
revoke all on function public.dm_can_message(uuid) from public, anon;
grant execute on function public.dm_can_message(uuid) to authenticated;

-- 7. Send. ----------------------------------------------------------------------------------------------------
create or replace function public.dm_send(p_user uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  me uuid := auth.uid();
  v_body text := btrim(coalesce(p_body, ''));
  v_status text;
  v_problem text;
  v_a uuid; v_b uuid; v_thread uuid;
  v_name text; v_muted boolean;
begin
  if me is null then raise exception 'dm_not_signed_in'; end if;
  if not public.setting_bool('dm_enabled', false) then raise exception 'dm_disabled'; end if;
  if char_length(v_body) = 0 then raise exception 'dm_empty'; end if;
  if char_length(v_body) > 1000 then raise exception 'dm_too_long'; end if;

  v_status := public.dm_can_message(p_user);
  if v_status = 'not_allowed' then raise exception 'dm_not_allowed'; end if;
  if v_status = 'my_setting_off' then raise exception 'dm_my_setting_off'; end if;
  if v_status <> 'ok' then raise exception 'dm_unavailable'; end if;

  v_problem := private.dm_content_problem(v_body);
  if v_problem is not null then raise exception '%', v_problem; end if;

  v_a := least(me, p_user); v_b := greatest(me, p_user);
  select id into v_thread from public.dm_threads where user_a = v_a and user_b = v_b;

  -- Rate limits (the browser never decides).
  if (select count(*) from public.dm_messages where sender_id = me and created_at > now() - interval '1 hour')
       >= public.setting_int('dm_msgs_per_hour', 60) then
    raise exception 'dm_limit_hour';
  end if;
  if v_thread is not null and (select count(*) from public.dm_messages
       where sender_id = me and thread_id = v_thread and created_at > now() - interval '1 hour')
       >= public.setting_int('dm_msgs_per_thread_hour', 30) then
    raise exception 'dm_limit_thread';
  end if;
  if v_thread is null and (select count(*) from public.dm_threads t
       join public.dm_messages m on m.thread_id = t.id and m.sender_id = me
      where m.created_at > now() - interval '24 hours'
        and m.created_at = (select min(m2.created_at) from public.dm_messages m2 where m2.thread_id = t.id))
       >= public.setting_int('dm_new_threads_per_day', 10) then
    raise exception 'dm_limit_new_threads';
  end if;
  if (select count(*) from public.dm_messages
       where sender_id = me and created_at > now() - interval '10 minutes' and lower(btrim(body)) = lower(v_body)) >= 3 then
    raise exception 'dm_duplicate';
  end if;

  if v_thread is null then
    insert into public.dm_threads (user_a, user_b) values (v_a, v_b)
    on conflict (user_a, user_b) do update set last_message_at = now()
    returning id into v_thread;
  end if;
  insert into public.dm_thread_state (thread_id, user_id, last_read_at)
  values (v_thread, v_a, 'epoch'), (v_thread, v_b, 'epoch')
  on conflict do nothing;

  insert into public.dm_messages (thread_id, sender_id, body) values (v_thread, me, v_body);
  update public.dm_threads set last_message_at = now() where id = v_thread;
  update public.dm_thread_state set last_read_at = now(), hidden_at = null where thread_id = v_thread and user_id = me;
  update public.dm_thread_state set hidden_at = null where thread_id = v_thread and user_id = p_user;

  -- In-app notification only. It never carries the message text, is skipped when the thread is muted, and
  -- at most one is sent every 10 minutes per conversation.
  select muted into v_muted from public.dm_thread_state where thread_id = v_thread and user_id = p_user;
  if not coalesce(v_muted, false)
     and not exists (select 1 from public.notifications n
                      where n.recipient_id = p_user and n.category = 'Messages'
                        and n.target_url = '/messages/' || v_thread and n.created_at > now() - interval '10 minutes') then
    select username into v_name from public.profiles where id = me;
    insert into public.notifications (title, message, category, target_url, recipient_id, audience, visibility)
    values (coalesce(v_name, 'A member') || ' sent you a message',
            'Open Messages to read and reply. You can mute this conversation at any time.',
            'Messages', '/messages/' || v_thread, p_user, 'all', 'members');
  end if;
  return v_thread;
end $$;
revoke all on function public.dm_send(uuid, text) from public, anon;
grant execute on function public.dm_send(uuid, text) to authenticated;

-- 8. Reading. -------------------------------------------------------------------------------------------------
create or replace function public.dm_my_threads()
returns table (thread_id uuid, other_id uuid, other_username text, other_avatar_url text, last_body text,
               last_at timestamptz, last_from_me boolean, unread boolean, muted boolean, status text)
language sql stable security definer set search_path = public, pg_temp as $$
  select t.id, o.id, o.username, o.avatar_url,
         lm.body, t.last_message_at, (lm.sender_id = auth.uid()),
         (lm.sender_id <> auth.uid() and lm.created_at > s.last_read_at),
         s.muted,
         public.dm_can_message(o.id)
    from public.dm_threads t
    join public.dm_thread_state s on s.thread_id = t.id and s.user_id = auth.uid()
    join public.profiles o on o.id = case when t.user_a = auth.uid() then t.user_b else t.user_a end
    left join lateral (select m.body, m.sender_id, m.created_at from public.dm_messages m
                        where m.thread_id = t.id and m.deleted_at is null order by m.created_at desc limit 1) lm on true
   where auth.uid() in (t.user_a, t.user_b) and s.hidden_at is null and lm.body is not null
     and not private.dm_blocked_between(auth.uid(), o.id)
   order by t.last_message_at desc
   limit 100;
$$;
revoke all on function public.dm_my_threads() from public, anon;
grant execute on function public.dm_my_threads() to authenticated;

create or replace function public.dm_thread_with(p_user uuid)
returns uuid language sql stable security definer set search_path = public, pg_temp as $$
  select id from public.dm_threads
   where user_a = least(auth.uid(), p_user) and user_b = greatest(auth.uid(), p_user)
     and not private.dm_blocked_between(auth.uid(), p_user);
$$;
revoke all on function public.dm_thread_with(uuid) from public, anon;
grant execute on function public.dm_thread_with(uuid) to authenticated;

create or replace function public.dm_thread_info(p_thread uuid)
returns table (other_id uuid, other_username text, other_avatar_url text, muted boolean, status text)
language sql stable security definer set search_path = public, pg_temp as $$
  select o.id, o.username, o.avatar_url, s.muted, public.dm_can_message(o.id)
    from public.dm_threads t
    join public.dm_thread_state s on s.thread_id = t.id and s.user_id = auth.uid()
    join public.profiles o on o.id = case when t.user_a = auth.uid() then t.user_b else t.user_a end
   where t.id = p_thread and auth.uid() in (t.user_a, t.user_b)
     and not private.dm_blocked_between(auth.uid(), o.id);
$$;
revoke all on function public.dm_thread_info(uuid) from public, anon;
grant execute on function public.dm_thread_info(uuid) to authenticated;

create or replace function public.dm_thread_messages(p_thread uuid, p_before timestamptz default null)
returns table (id uuid, sender_id uuid, body text, created_at timestamptz, mine boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select * from (
    select m.id, m.sender_id, m.body, m.created_at, (m.sender_id = auth.uid())
      from public.dm_messages m
      join public.dm_threads t on t.id = m.thread_id
     where m.thread_id = p_thread and m.deleted_at is null and auth.uid() in (t.user_a, t.user_b)
       and not private.dm_blocked_between(t.user_a, t.user_b)
       and (p_before is null or m.created_at < p_before)
     order by m.created_at desc
     limit 50) page
  order by created_at asc;
$$;
revoke all on function public.dm_thread_messages(uuid, timestamptz) from public, anon;
grant execute on function public.dm_thread_messages(uuid, timestamptz) to authenticated;

create or replace function public.dm_unread_count()
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select count(*)::integer from public.dm_threads t
    join public.dm_thread_state s on s.thread_id = t.id and s.user_id = auth.uid()
   where auth.uid() in (t.user_a, t.user_b) and s.hidden_at is null and not s.muted
     and not private.dm_blocked_between(t.user_a, t.user_b)
     and exists (select 1 from public.dm_messages m where m.thread_id = t.id and m.deleted_at is null
                  and m.sender_id <> auth.uid() and m.created_at > s.last_read_at);
$$;
revoke all on function public.dm_unread_count() from public, anon;
grant execute on function public.dm_unread_count() to authenticated;

-- 9. Read state, mute, hide, delete. -------------------------------------------------------------------------
create or replace function public.dm_mark_read(p_thread uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.dm_thread_state set last_read_at = now() where thread_id = p_thread and user_id = auth.uid();
$$;
revoke all on function public.dm_mark_read(uuid) from public, anon;
grant execute on function public.dm_mark_read(uuid) to authenticated;

create or replace function public.dm_set_muted(p_thread uuid, p_muted boolean)
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.dm_thread_state set muted = coalesce(p_muted, false) where thread_id = p_thread and user_id = auth.uid();
$$;
revoke all on function public.dm_set_muted(uuid, boolean) from public, anon;
grant execute on function public.dm_set_muted(uuid, boolean) to authenticated;

-- Hides the conversation from my list. When both members have hidden it, it is deleted for good.
create or replace function public.dm_hide_thread(p_thread uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.dm_thread_state set hidden_at = now() where thread_id = p_thread and user_id = auth.uid();
  if not found then return; end if;
  if not exists (select 1 from public.dm_thread_state where thread_id = p_thread and hidden_at is null) then
    delete from public.dm_threads where id = p_thread;
  end if;
end $$;
revoke all on function public.dm_hide_thread(uuid) from public, anon;
grant execute on function public.dm_hide_thread(uuid) to authenticated;

-- A sender deletes their own message: the text is erased at once.
create or replace function public.dm_delete_message(p_message uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.dm_messages set body = '', deleted_at = now()
   where id = p_message and sender_id = auth.uid() and deleted_at is null;
$$;
revoke all on function public.dm_delete_message(uuid) from public, anon;
grant execute on function public.dm_delete_message(uuid) to authenticated;

-- 10. Block and unblock. ---------------------------------------------------------------------------------------
create or replace function public.dm_block(p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'dm_not_signed_in'; end if;
  if p_user is null or p_user = auth.uid() then raise exception 'dm_unavailable'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'dm_unavailable'; end if;
  insert into public.dm_blocks (blocker_id, blocked_id) values (auth.uid(), p_user) on conflict do nothing;
end $$;
revoke all on function public.dm_block(uuid) from public, anon;
grant execute on function public.dm_block(uuid) to authenticated;

create or replace function public.dm_unblock(p_user uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  delete from public.dm_blocks where blocker_id = auth.uid() and blocked_id = p_user;
$$;
revoke all on function public.dm_unblock(uuid) from public, anon;
grant execute on function public.dm_unblock(uuid) to authenticated;

create or replace function public.dm_my_blocks()
returns table (user_id uuid, username text, avatar_url text, blocked_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select p.id, p.username, p.avatar_url, b.created_at
    from public.dm_blocks b join public.profiles p on p.id = b.blocked_id
   where b.blocker_id = auth.uid() order by b.created_at desc limit 200;
$$;
revoke all on function public.dm_my_blocks() from public, anon;
grant execute on function public.dm_my_blocks() to authenticated;

-- 11. Report a message. Keeps a snapshot; three different reporters in 7 days pause DMs for the reported member. ----
create or replace function public.dm_report_message(p_message uuid, p_reason text, p_note text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  m public.dm_messages;
  t public.dm_threads;
  v_reported uuid;
  v_n integer;
begin
  if auth.uid() is null then raise exception 'dm_not_signed_in'; end if;
  select * into m from public.dm_messages where id = p_message and deleted_at is null;
  if m.id is null then raise exception 'dm_not_found'; end if;
  select * into t from public.dm_threads where id = m.thread_id;
  if auth.uid() not in (t.user_a, t.user_b) or m.sender_id = auth.uid() then raise exception 'dm_not_found'; end if;
  v_reported := m.sender_id;
  insert into public.dm_reports (reporter_id, reported_id, message_id, snapshot, reason, note)
  values (auth.uid(), v_reported, m.id, m.body, p_reason, nullif(btrim(coalesce(p_note, '')), ''))
  on conflict (reporter_id, message_id) do nothing;
  select count(distinct reporter_id) into v_n from public.dm_reports
   where reported_id = v_reported and created_at > now() - interval '7 days';
  if v_n >= public.setting_int('dm_report_autopause_reporters', 3) then
    insert into public.dm_settings (user_id, paused_until) values (v_reported, now() + interval '7 days')
    on conflict (user_id) do update set paused_until = greatest(coalesce(public.dm_settings.paused_until, now()), now() + interval '7 days');
  end if;
end $$;
revoke all on function public.dm_report_message(uuid, text, text) from public, anon;
grant execute on function public.dm_report_message(uuid, text, text) to authenticated;

-- 12. Retention. ----------------------------------------------------------------------------------------------
create or replace function public.dm_purge_expired()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v_n integer; v_days integer := greatest(public.setting_int('dm_retention_days', 90), 7);
begin
  delete from public.dm_messages where created_at < now() - make_interval(days => v_days);
  get diagnostics v_n = row_count;
  delete from public.dm_threads t
   where not exists (select 1 from public.dm_messages m where m.thread_id = t.id) and t.created_at < now() - interval '1 day';
  -- Resolved reports (and their message snapshots) are kept for a year.
  delete from public.dm_reports where resolved_at is not null and resolved_at < now() - interval '12 months';
  return v_n;
end $$;
revoke all on function public.dm_purge_expired() from public, anon, authenticated;
grant execute on function public.dm_purge_expired() to service_role;

do $cron$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('dm-purge-expired', '25 1 * * *', 'select public.dm_purge_expired()');
  end if;
end $cron$;

-- 13. Account deletion: anonymise_account renames the member 'Deleted user'; that change erases their DMs. ----------
create or replace function private.dm_erase_member(p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from public.dm_messages where sender_id = p_user;
  delete from public.dm_thread_state where user_id = p_user;
  delete from public.dm_blocks where blocker_id = p_user or blocked_id = p_user;
  delete from public.dm_settings where user_id = p_user;
  -- Conversations that now hold no messages go too.
  delete from public.dm_threads t where (t.user_a = p_user or t.user_b = p_user)
    and not exists (select 1 from public.dm_messages m where m.thread_id = t.id);
end $$;

create or replace function private.dm_profile_erased()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.display_name = 'Deleted user' and old.display_name is distinct from 'Deleted user' then
    perform private.dm_erase_member(new.id);
  end if;
  return new;
end $$;
drop trigger if exists dm_profile_erased on public.profiles;
create trigger dm_profile_erased after update of display_name on public.profiles
  for each row execute function private.dm_profile_erased();

-- 14. Data export (POPIA access): the member's own messages, settings and blocks. -------------------------------
create or replace function private.export_my_data()
returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $function$
declare
  v_uid uuid := auth.uid();
  v_clicks jsonb := null;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if to_regclass('public.affiliate_clicks') is not null then
    execute 'select coalesce(jsonb_agg(to_jsonb(c)), ''[]''::jsonb) from public.affiliate_clicks c where c.user_id = $1'
      into v_clicks using v_uid;
  end if;

  return jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) - 'role' from public.profiles p where p.id = v_uid),
    'consents', coalesce((select jsonb_agg(to_jsonb(c) order by c.seq) from public.consent_records c where c.user_id = v_uid), '[]'::jsonb),
    'predictions', coalesce((select jsonb_agg(to_jsonb(pr) order by pr.seq) from public.predictions pr where pr.user_id = v_uid), '[]'::jsonb),
    'league_score_picks', coalesce((select jsonb_agg(jsonb_build_object('fixture_id', s.fixture_id, 'home_goals', s.home_goals,
        'away_goals', s.away_goals, 'created_at', s.created_at, 'updated_at', s.updated_at) order by s.created_at)
      from public.league_score_picks s where s.user_id = v_uid), '[]'::jsonb),
    'reports', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at) from public.reports r where r.reporter_id = v_uid), '[]'::jsonb),
    'affiliate_clicks', v_clicks,
    'following', coalesce((select jsonb_agg(jsonb_build_object('member', pp.username, 'status', f.status, 'since', f.created_at) order by f.created_at)
      from public.member_follows f join public.profiles pp on pp.id = f.followee_id where f.follower_id = v_uid), '[]'::jsonb),
    'follow_requests_received', coalesce((select jsonb_agg(jsonb_build_object('member', pp.username, 'since', f.created_at) order by f.created_at)
      from public.member_follows f join public.profiles pp on pp.id = f.follower_id where f.followee_id = v_uid and f.status = 'pending'), '[]'::jsonb),
    'approve_followers', coalesce((select s.require_approval from public.member_follow_settings s where s.user_id = v_uid), false),
    'league_invitations', coalesce((select jsonb_agg(jsonb_build_object('league_id', i.league_id,
        'role', case when i.inviter_id = v_uid then 'inviter' else 'invitee' end,
        'other_member', pp.username, 'status', i.status, 'invited_at', i.created_at, 'responded_at', i.responded_at) order by i.created_at)
      from public.league_invitations i
      join public.profiles pp on pp.id = case when i.inviter_id = v_uid then i.invitee_id else i.inviter_id end
      where i.inviter_id = v_uid or i.invitee_id = v_uid), '[]'::jsonb),
    'community_badges', coalesce((select jsonb_agg(jsonb_build_object('badge', b.badge_key, 'week', b.period_key, 'rank', b.rank,
        'source', b.source, 'earned_at', b.awarded_at) order by b.awarded_at)
      from public.member_badges b where b.user_id = v_uid and b.revoked_at is null), '[]'::jsonb),
    'direct_messages', jsonb_build_object(
      'settings', (select jsonb_build_object('pro_and_tipster_support', s.allow_pro_tipster, 'mini_league_members', s.allow_league)
                     from public.dm_settings s where s.user_id = v_uid),
      'blocked_members', coalesce((select jsonb_agg(jsonb_build_object('member', pp.username, 'blocked_at', b.created_at) order by b.created_at)
        from public.dm_blocks b join public.profiles pp on pp.id = b.blocked_id where b.blocker_id = v_uid), '[]'::jsonb),
      'conversations', coalesce((select jsonb_agg(jsonb_build_object(
          'with', pp.username, 'muted', st.muted,
          'messages', coalesce((select jsonb_agg(jsonb_build_object('from', case when m.sender_id = v_uid then 'you' else pp.username end,
              'sent_at', m.created_at, 'text', m.body) order by m.created_at)
            from public.dm_messages m where m.thread_id = t.id and m.deleted_at is null), '[]'::jsonb)) order by t.created_at)
        from public.dm_threads t
        join public.dm_thread_state st on st.thread_id = t.id and st.user_id = v_uid
        join public.profiles pp on pp.id = case when t.user_a = v_uid then t.user_b else t.user_a end
        where v_uid in (t.user_a, t.user_b)), '[]'::jsonb),
      'reports_made', coalesce((select jsonb_agg(jsonb_build_object('reason', r.reason, 'note', r.note, 'reported_at', r.created_at) order by r.created_at)
        from public.dm_reports r where r.reporter_id = v_uid), '[]'::jsonb))
  );
end;
$function$;

-- 15. Legal notice version. ----------------------------------------------------------------------------------
insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-25-direct-messages', now(), '/privacy')
on conflict (kind, version) do nothing;
