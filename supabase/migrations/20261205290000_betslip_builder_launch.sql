-- Betslip Builder announcement for Monday 7 December 2026, 08:00 SAST (owner, 5 December 2026).
-- The article, its pop-up (the only bell notification) and the email are prepared now; one job sends them.
insert into public.newsroom_articles
  (slug, title, excerpt, body, cover_image_url, og_image_url, category, status, published_at, seo_title, seo_description)
values ('betslip-builder', 'The Betslip Builder is here',
  'Pick up to 10 football matches and get a PUNT AI read of the whole slip and each pick. 18+. T&Cs apply.',
  E'## One read of your whole slip\nPick up to 10 upcoming football matches. PUNT AI reads public sources and writes what it finds about the slip and each pick: how much evidence supports it, how the picks connect and what could change. It lists its sources. It can be wrong, it is not betting advice and it does not predict that a pick will come off. Puntr never places bets.\n\n## Where to find it\nOpen it on the [Toolkit page](/tools), on a match page, after you lock a pick, or from Discover, Fixtures and Slips.\n\n## What it costs\nAn analysis uses 4 Pay-As-You-Go credits (up to 10 analyses in 24 hours) or your Puntr Pro allowance (2 in 24 hours, 30 in 30 days). Nothing is used if it fails. It is closed during a break or self-exclusion.\n\n## Also new: points and rewards\nA pick is now worth 5 to 10 PuntPoints depending on the fixture, on up to 10 picks a day. Two new rewards are open to eligible, verified members: 5 Pay-As-You-Go credits for 1,500 PuntPoints and an R10 OTT voucher for 3,000. PuntPoints have no cash value. See [Rewards](/rewards).\n\n18+ only. T&Cs apply. National Responsible Gambling Programme helpline: 0800 006 008.',
  'https://puntr.co.za/newsroom/betslip-builder.png', 'https://puntr.co.za/newsroom/betslip-builder.png',
  'product', 'SCHEDULED', '2026-12-07 08:00:00+02', 'The Betslip Builder is here | Puntr',
  'Pick up to 10 football matches and get a PUNT AI read of the whole slip and each pick. 18+. T&Cs apply.')
on conflict (slug) do nothing;

insert into public.notifications (title, message, category, target_url, newsroom_article_id, audience, published_at, popup_until)
select a.title, a.excerpt, 'Product Development', '/newsroom/betslip-builder', a.id, 'all', a.published_at, a.published_at + interval '14 days'
from public.newsroom_articles a where a.slug = 'betslip-builder'
on conflict (newsroom_article_id) do nothing;

-- It sells a paid feature, so the email is marketing: opted-in, eligible members only.
insert into public.marketing_email_campaigns (name, kind, audience, provider, subject, heading, content, cta_label, cta_url, status, notes)
select 'Launch: Betslip Builder', 'marketing', 'all', 'resend', 'New on Puntr: the Betslip Builder', 'Build your slip. Read the evidence.',
  E'The Betslip Builder is open.\n\n• Pick up to 10 upcoming football matches\n\n• PUNT AI reads public sources and writes what it finds about the whole slip and each pick, with its sources\n\n• An analysis uses 4 Pay-As-You-Go credits or your Puntr Pro allowance. Nothing is used if it fails\n\n• Also new: a pick is worth 5 to 10 PuntPoints by fixture, and rewards now start at 1,500 PuntPoints\n\nIt can be wrong, it is not betting advice and Puntr never places bets.',
  'Open the Betslip Builder', 'https://puntr.co.za/tools?utm_source=email&utm_medium=lifecycle&utm_campaign=betslip_builder', 'draft',
  'Sends by itself on 7 December at 08:00 SAST. Do not send by hand.'
where not exists (select 1 from public.marketing_email_campaigns where name = 'Launch: Betslip Builder');

create or replace function private.announce_betslip_builder()
returns void language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_campaign public.marketing_email_campaigns;
  m record;
  v_event uuid;
begin
  if now() < timestamptz '2026-12-07 07:59:00+02' then return; end if;

  update public.newsroom_articles set status = 'PUBLISHED' where slug = 'betslip-builder' and status = 'SCHEDULED';

  -- Claimed from draft, so a second run queues nothing. A cancelled campaign stays cancelled.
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
    on conflict (campaign_id, user_id) do nothing;
  end if;

  -- Push only: the pop-up above is already the bell notification.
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
end $fn$;

revoke all on function private.announce_betslip_builder() from public, anon, authenticated;

select cron.schedule('announce-betslip-builder', '0 6 7 12 *', 'select private.announce_betslip_builder()');
