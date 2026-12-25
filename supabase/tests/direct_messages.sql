-- Plain SQL assertions for Puntr Messages: 20261225060000_direct_messages.sql, 20261225190000_dm_resolve_report.sql and
-- 20261225223000_direct_messages_admin.sql. Every member here is invented. One transaction, rolled back at the end, so
-- nothing is sent to anyone and nothing stays. Failures start with "ASSERT FAILED".
-- Members: 1 Sipho and 2 Thabo share a Mini-League, 3 shares nothing with them, 4 is the admin.

begin;

create temp table t_u (n int, id uuid);
insert into t_u select n, gen_random_uuid() from generate_series(1, 4) n;
insert into auth.users (id, email, email_confirmed_at)
  select id, 'dmtest' || n || '@example.invalid', now() from t_u;
insert into public.profiles (id, username, display_name, is_18_attested, birth_year, popia_consent_at)
  select id, 'dmtest_' || n, 'DM test ' || n, true, 1990, now() from t_u;
update public.profiles set role = 'admin' where username = 'dmtest_4';
grant select on t_u to authenticated, service_role;

create temp table t_ids (k text primary key, id uuid);
grant select, insert, update on t_ids to authenticated;

create or replace function pg_temp.act_as(p_n int) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', (select id from t_u where n = p_n), 'role', 'authenticated')::text, true);
$$;
create or replace function pg_temp.u(p_n int) returns uuid language sql as $$ select id from t_u where n = p_n $$;
-- The error a member gets when they send p_body, or 'sent'.
create or replace function pg_temp.try_send(p_to int, p_body text) returns text language plpgsql as $$
begin
  perform public.dm_send(pg_temp.u(p_to), p_body);
  return 'sent';
exception when others then return sqlerrm;
end $$;

insert into public.app_settings (key, value) values ('dm_enabled', 'true')
  on conflict (key) do update set value = excluded.value;

do $$
declare v_l uuid;
begin
  insert into public.leagues (name, slug, owner_id, invite_code, created_at)
  values ('DM test league', 'dm-test-' || substr(md5(random()::text), 1, 10), pg_temp.u(1),
          upper(substr(md5(random()::text), 1, 8)), now() - interval '2 days')
  returning id into v_l;
  insert into public.league_members (league_id, user_id, role) values
    (v_l, pg_temp.u(1), 'captain'), (v_l, pg_temp.u(2), 'member');
end $$;

-- 1. Off by default: league mates can't write until both have switched it on.
do $$
declare v text;
begin
  perform pg_temp.act_as(1);
  set local role authenticated;
  v := pg_temp.try_send(2, 'Morning');
  if v <> 'dm_my_setting_off' then raise exception 'ASSERT FAILED: sent with my own switch off: %', v; end if;
  perform public.dm_set_settings(false, true);
  v := pg_temp.try_send(2, 'Morning');
  if v <> 'dm_unavailable' then raise exception 'ASSERT FAILED: sent before the other member opted in: %', v; end if;
  perform pg_temp.act_as(2);
  perform public.dm_set_settings(false, true);
  perform pg_temp.act_as(3);
  perform public.dm_set_settings(true, true);
  v := pg_temp.try_send(1, 'Hello stranger');
  if v <> 'dm_unavailable' then raise exception 'ASSERT FAILED: a member outside the league could write: %', v; end if;
  reset role;
end $$;

-- 2. Member 1 writes, member 2 sees one unread chat and a bell notification without the text, and replies.
do $$
declare v_t uuid; r record; v_n int;
begin
  perform pg_temp.act_as(1);
  set local role authenticated;
  v_t := public.dm_send(pg_temp.u(2), 'Who are you backing in the late kick-off?');
  insert into t_ids values ('thread', v_t);
  reset role;
  update public.dm_messages set created_at = now() - interval '5 minutes' where thread_id = v_t;

  perform pg_temp.act_as(2);
  set local role authenticated;
  if public.dm_unread_count() <> 1 then raise exception 'ASSERT FAILED: unread count %', public.dm_unread_count(); end if;
  select * into r from public.dm_my_threads();
  if r.thread_id is distinct from v_t or not r.unread or r.last_from_me or r.other_username <> 'dmtest_1' then
    raise exception 'ASSERT FAILED: chat list %', row_to_json(r);
  end if;
  perform public.dm_mark_read(v_t);
  if public.dm_unread_count() <> 0 then raise exception 'ASSERT FAILED: still unread after opening'; end if;
  if public.dm_send(pg_temp.u(1), 'Away side.') <> v_t then raise exception 'ASSERT FAILED: a reply opened a second chat'; end if;
  reset role;

  select count(*) into v_n from public.notifications where recipient_id = pg_temp.u(2) and target_url = '/messages/' || v_t;
  if v_n <> 1 then raise exception 'ASSERT FAILED: % bell notifications', v_n; end if;
  if exists (select 1 from public.notifications where target_url = '/messages/' || v_t
              and (title || message) ilike any (array['%kick-off%', '%away side%'])) then
    raise exception 'ASSERT FAILED: a notification carries the message text';
  end if;
end $$;

-- 3. Nobody else can read the chat: not another member, not a visitor, not even an admin.
do $$
declare v_t uuid := (select id from t_ids where k = 'thread'); n int; v text := 'read';
begin
  foreach n in array array[3, 4] loop
    perform pg_temp.act_as(n);
    set local role authenticated;
    if exists (select 1 from public.dm_messages where thread_id = v_t)
       or exists (select 1 from public.dm_thread_messages(v_t)) or exists (select 1 from public.dm_thread_info(v_t)) then
      raise exception 'ASSERT FAILED: member % can read a chat they are not in', n;
    end if;
    reset role;
  end loop;
  set local role anon;
  begin perform 1 from public.dm_messages; exception when insufficient_privilege then v := 'refused'; end;
  reset role;
  if v <> 'refused' then raise exception 'ASSERT FAILED: a visitor can read messages'; end if;
end $$;

-- 4. What messages never carry.
do $$
declare r record; v text;
begin
  perform pg_temp.act_as(1);
  set local role authenticated;
  for r in select * from (values
    ('Look at www.example.com', 'dm_blocked_links'), ('Call me on 082 123 4567', 'dm_blocked_contact'),
    ('Mail me at a@example.invalid', 'dm_blocked_contact'), ('Betway has this one', 'dm_blocked_partner'),
    ('Use my promo code', 'dm_blocked_promo'), ('   ', 'dm_empty'), (repeat('a', 1001), 'dm_too_long')) x(body, err) loop
    v := pg_temp.try_send(2, r.body);
    if v <> r.err then raise exception 'ASSERT FAILED: "%" gave %', left(r.body, 40), v; end if;
  end loop;
  reset role;
end $$;

-- 5. A long chat comes back 50 at a time, newest page first, and "Show earlier messages" finds the rest without gaps.
do $$
declare v_t uuid := (select id from t_ids where k = 'thread'); v_first timestamptz; n1 int; n2 int; n3 int;
begin
  insert into public.dm_messages (thread_id, sender_id, body, created_at)
    select v_t, pg_temp.u(1 + g % 2), 'Old message ' || g, now() - interval '2 days' - g * interval '1 minute'
      from generate_series(1, 70) g;
  perform pg_temp.act_as(1);
  set local role authenticated;
  select count(*), min(created_at) into n1, v_first from public.dm_thread_messages(v_t);
  select count(*), min(created_at) into n2, v_first from public.dm_thread_messages(v_t, v_first);
  select count(*) into n3 from public.dm_thread_messages(v_t, v_first);
  reset role;
  if n1 <> 50 or n2 <> 22 or n3 <> 0 then raise exception 'ASSERT FAILED: pages of %, % and %', n1, n2, n3; end if;
end $$;

-- 6. A sender can delete their own message, and only their own.
do $$
declare v_t uuid := (select id from t_ids where k = 'thread'); v_m uuid;
begin
  select id into v_m from public.dm_messages where thread_id = v_t and body = 'Old message 70';
  perform pg_temp.act_as(2);
  set local role authenticated;
  perform public.dm_delete_message(v_m);
  reset role;
  if (select body from public.dm_messages where id = v_m) <> 'Old message 70' then
    raise exception 'ASSERT FAILED: a member deleted the other member''s message';
  end if;
  perform pg_temp.act_as(1);
  set local role authenticated;
  perform public.dm_delete_message(v_m);
  reset role;
  if (select body from public.dm_messages where id = v_m) <> '' then raise exception 'ASSERT FAILED: deleted text was kept'; end if;
end $$;

-- 7. Report: the team gets a copy, admins get a bell, the reported member isn't told. Only an admin sees the queue.
do $$
declare v_t uuid := (select id from t_ids where k = 'thread'); v_m uuid; r record; v text := 'read';
begin
  select id into v_m from public.dm_messages where thread_id = v_t and body = 'Away side.';
  perform pg_temp.act_as(1);
  set local role authenticated;
  perform public.dm_report_message(v_m, 'abuse', 'Test report');
  begin perform public.admin_dm_reports(true); exception when insufficient_privilege then v := 'refused'; end;
  reset role;
  if v <> 'refused' then raise exception 'ASSERT FAILED: a member read the reports queue'; end if;
  if not exists (select 1 from public.notifications where recipient_id = pg_temp.u(4) and title = 'A message was reported') then
    raise exception 'ASSERT FAILED: the admin got no bell';
  end if;
  if exists (select 1 from public.notifications where recipient_id = pg_temp.u(2) and title ilike '%report%') then
    raise exception 'ASSERT FAILED: the reported member was told';
  end if;
  perform pg_temp.act_as(4);
  set local role authenticated;
  select * into r from public.admin_dm_reports(true) q where q.reported_username = 'dmtest_2';
  if r.snapshot is distinct from 'Away side.' or r.reporter_username <> 'dmtest_1' or r.reporters_30d <> 1 then
    raise exception 'ASSERT FAILED: queue row %', row_to_json(r);
  end if;
  insert into t_ids values ('report', r.id);
  reset role;
end $$;

-- 8. The admin closes it with a 7 day pause. It leaves the queue, is logged, and member 2 can't write until it is lifted.
do $$
declare v_r uuid := (select id from t_ids where k = 'report'); v text; r public.dm_reports;
begin
  perform pg_temp.act_as(4);
  set local role authenticated;
  perform public.admin_dm_resolve(v_r, 7);
  if exists (select 1 from public.admin_dm_reports(true) q where q.id = v_r) then raise exception 'ASSERT FAILED: closed report still open'; end if;
  perform pg_temp.act_as(2);
  v := pg_temp.try_send(1, 'Can I still write?');
  if v <> 'dm_not_allowed' then raise exception 'ASSERT FAILED: a paused member wrote: %', v; end if;
  perform pg_temp.act_as(4);
  perform public.admin_dm_set_pause(pg_temp.u(2), 0);
  perform pg_temp.act_as(2);
  v := pg_temp.try_send(1, 'Back again');
  if v <> 'sent' then raise exception 'ASSERT FAILED: still paused after the lift: %', v; end if;
  reset role;
  select * into r from public.dm_reports where id = v_r;
  if r.outcome <> 'paused' or r.resolved_by <> pg_temp.u(4) or r.resolved_at is null then
    raise exception 'ASSERT FAILED: report row %', row_to_json(r);
  end if;
  if (select count(*) from public.admin_actions where admin_id = pg_temp.u(4) and action in ('dm_report_closed', 'dm_pause_lifted')) <> 2 then
    raise exception 'ASSERT FAILED: the admin log is incomplete';
  end if;
end $$;

-- 9. The first release's "close report" call still works and is logged too.
do $$
declare v_t uuid := (select id from t_ids where k = 'thread'); v_r uuid;
begin
  perform pg_temp.act_as(1);
  set local role authenticated;
  perform public.dm_report_message((select id from public.dm_messages where thread_id = v_t and body = 'Back again'), 'spam');
  reset role;
  select id into v_r from public.dm_reports where reporter_id = pg_temp.u(1) and resolved_at is null;
  perform pg_temp.act_as(4);
  set local role authenticated;
  perform public.dm_resolve_report(v_r);
  reset role;
  if (select outcome from public.dm_reports where id = v_r) is distinct from 'no_action' then
    raise exception 'ASSERT FAILED: the old close button did not close the report';
  end if;
end $$;

-- 10. Block: the chat goes from both lists and neither can write. Unblock brings it back.
do $$
declare v text; n int;
begin
  perform pg_temp.act_as(1);
  set local role authenticated;
  perform public.dm_block(pg_temp.u(2));
  foreach n in array array[1, 2] loop
    perform pg_temp.act_as(n);
    if exists (select 1 from public.dm_my_threads()) then raise exception 'ASSERT FAILED: a blocked chat is listed for %', n; end if;
    v := pg_temp.try_send(3 - n, 'Hello?');
    if v <> 'dm_unavailable' then raise exception 'ASSERT FAILED: member % wrote past a block: %', n, v; end if;
  end loop;
  perform pg_temp.act_as(1);
  perform public.dm_unblock(pg_temp.u(2));
  if not exists (select 1 from public.dm_my_threads()) then raise exception 'ASSERT FAILED: unblocking lost the chat'; end if;
  reset role;
end $$;

-- 11. The platform switch stops everything at once.
do $$
declare v text;
begin
  perform pg_temp.act_as(4);
  set local role authenticated;
  perform public.admin_dm_set_enabled(false);
  perform pg_temp.act_as(1);
  v := pg_temp.try_send(2, 'Anyone there?');
  reset role;
  if v <> 'dm_disabled' then raise exception 'ASSERT FAILED: sent while Messages is off: %', v; end if;
end $$;

-- 12. Deleting an account erases that member's messages, and a report about them stays without their name.
do $$
declare v_t uuid := (select id from t_ids where k = 'thread');
begin
  update public.profiles set display_name = 'Deleted user' where id = pg_temp.u(2);
  if exists (select 1 from public.dm_messages where thread_id = v_t and sender_id = pg_temp.u(2)) then
    raise exception 'ASSERT FAILED: a deleted member''s messages stayed';
  end if;
  if not exists (select 1 from public.dm_reports where id = (select id from t_ids where k = 'report')) then
    raise exception 'ASSERT FAILED: the report went with the account';
  end if;
end $$;

select 'direct_messages: all assertions passed' as result;
rollback;
