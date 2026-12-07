-- The 7 December announcement failed: ON CONFLICT on email_outbox needs the partial index predicate.
create or replace function private.announce_betslip_builder() returns void
language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare
  v_campaign public.marketing_email_campaigns;
  m record;
  v_event uuid;
begin
  if now() < timestamptz '2026-12-07 07:59:00+02' then return; end if;
  update public.newsroom_articles set status = 'PUBLISHED' where slug = 'betslip-builder' and status = 'SCHEDULED';
  update public.marketing_email_campaigns set status = 'sending'
  where name = 'Launch: Betslip Builder' and status = 'draft'
  returning * into v_campaign;
  if v_campaign.id is not null then
    insert into public.email_outbox (user_id, kind, subject, body, priority, campaign_id)
    select p.id, 'marketing', v_campaign.subject, v_campaign.content, 7, v_campaign.id
    from public.profiles p
    where p.marketing_opt_in and p.is_18_attested and not p.is_banned
      and coalesce(p.is_ai_participant, false) = false and p.username::text not like 'deleted-%'
      and not coalesce(p.responsible_play_locked, false)
      and not exists (select 1 from public.responsible_play_restrictions r
                      where r.user_id = p.id and r.status in ('active', 'reinstatement_requested'))
      and (select c.granted from public.consent_records c
           where c.user_id = p.id and c.purpose = 'marketing_email' order by c.seq desc limit 1)
    on conflict (campaign_id, user_id) where campaign_id is not null do nothing;
  end if;
  for m in
    select p.id from public.profiles p
    join public.notification_preferences n on n.user_id = p.id and n.push_enabled and 'product' = any (n.categories)
    where p.is_18_attested and not p.is_banned and coalesce(p.is_ai_participant, false) = false
      and not coalesce(p.responsible_play_locked, false)
      and not exists (select 1 from public.responsible_play_restrictions r
                      where r.user_id = p.id and r.status in ('active', 'reinstatement_requested'))
      and (select c.granted from public.consent_records c
           where c.user_id = p.id and c.purpose = 'push_notifications' order by c.seq desc limit 1)
      and exists (select 1 from public.push_subscriptions s where s.user_id = p.id and s.enabled)
  loop
    v_event := null;
    insert into public.personalized_notification_events
      (user_id, event_key, event_type, category, title, message, target_url, scheduled_at)
    values (m.id, 'release:betslip-builder', 'release', 'product', 'The Betslip Builder is open',
      'Up to 10 football picks, one PUNT AI read. 18+.', '/newsroom/betslip-builder',
      public.notification_next_delivery_at(m.id, now()))
    on conflict (user_id, event_key) do nothing
    returning id into v_event;
    if v_event is not null then
      insert into public.notification_channel_deliveries (event_id, user_id, channel, status, scheduled_at)
      values (v_event, m.id, 'push', 'queued', public.notification_next_delivery_at(m.id, now()))
      on conflict (event_id, channel) do nothing;
    end if;
  end loop;
end $function$;
select private.announce_betslip_builder();
