-- "Notify me when it's ready" (owner, 5 December 2026). Members ask to be told when a feature is released.
create table if not exists public.feature_interest (
  user_id uuid not null references public.profiles (id) on delete cascade,
  feature text not null check (feature in ('fantasy_arena')),
  created_at timestamptz not null default now(),
  notified_at timestamptz,
  primary key (user_id, feature)
);
alter table public.feature_interest enable row level security;
revoke all on public.feature_interest from public, anon, authenticated;
grant select, delete on public.feature_interest to authenticated;
grant insert (user_id, feature) on public.feature_interest to authenticated;
grant all on public.feature_interest to service_role;
create policy "own interest read" on public.feature_interest
  for select to authenticated using (user_id = auth.uid());
create policy "own interest add" on public.feature_interest
  for insert to authenticated with check (user_id = auth.uid());
create policy "own interest remove" on public.feature_interest
  for delete to authenticated using (user_id = auth.uid());

-- Run by the feature's release migration: select private.announce_feature('fantasy_arena');
-- Sends each person who asked one personalised in-app notification, push and email. A second run sends nothing.
create or replace function private.announce_feature(p_feature text)
returns integer language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  m record;
  v_event uuid;
  v_sent integer := 0;
  v_title text;
  v_url text;
begin
  if p_feature = 'fantasy_arena' then v_title := 'Fantasy Arena is ready'; v_url := '/fantasy-arena';
  else raise exception 'unknown_feature'; end if;

  for m in
    select p.id, coalesce(nullif(trim(d.first_name), ''), p.username::text) as name,
           coalesce(n.push_enabled, false) as push
    from public.feature_interest i
    join public.profiles p on p.id = i.user_id
    left join public.member_details d on d.user_id = p.id
    left join public.notification_preferences n on n.user_id = p.id
    where i.feature = p_feature and i.notified_at is null and p.is_18_attested and not p.is_banned
      and not coalesce(p.responsible_play_locked, false)
      and not exists (select 1 from public.responsible_play_restrictions r
                      where r.user_id = p.id and r.status in ('active', 'reinstatement_requested'))
  loop
    insert into public.notifications (title, message, category, target_url, recipient_id)
    values (v_title, left('Hey ' || m.name || ', you asked us to tell you: ' || v_title || '. 18+.', 400),
            'Product Development', v_url, m.id);
    insert into public.email_outbox (user_id, kind, subject, body, priority)
    values (m.id, 'service', v_title,
            'Hey ' || m.name || E',\n\nYou asked us to tell you when it was ready. ' || v_title
            || E'.\n\nOpen it: https://puntr.co.za' || v_url
            || E'\n\n18+ only. National Responsible Gambling Programme helpline: 0800 006 008.', 5);
    if m.push then
      insert into public.personalized_notification_events
        (user_id, event_key, event_type, category, title, message, target_url, scheduled_at)
      values (m.id, 'release:' || p_feature, 'release', 'product', v_title,
              'You asked to be told. Take a look. 18+.', v_url, public.notification_next_delivery_at(m.id, now()))
      on conflict (user_id, event_key) do nothing returning id into v_event;
      if v_event is not null then
        insert into public.notification_channel_deliveries (event_id, user_id, channel, status, scheduled_at)
        values (v_event, m.id, 'push', 'queued', public.notification_next_delivery_at(m.id, now()))
        on conflict (event_id, channel) do nothing;
      end if;
    end if;
    update public.feature_interest set notified_at = now() where user_id = m.id and feature = p_feature;
    v_sent := v_sent + 1;
  end loop;
  return v_sent;
end $fn$;
revoke all on function private.announce_feature(text) from public, anon, authenticated;
