-- Owner decision (19 Dec 2026): the phantom "Motherwell v Dundee United" fixture came from a mis-spelled feed row;
-- the real match was Motherwell v Dundee. Picks are hash-chained and are never repointed, so the fixture is cancelled:
-- the settlement cron then voids each pick (0 units) and the duel is voided with its stake returned.
-- Members with a pick or the duel on it get an in-app notification. Only this fixture is touched.
do $$
declare
  v_fixture constant uuid := 'ba4f675f-539b-4232-9f59-c2b2a0b191e1';
  v_count integer;
begin
  if not exists (select 1 from public.fixtures where id = v_fixture and status = 'scheduled') then
    return;
  end if;

  update public.fixtures set status = 'cancelled', updated_at = now() where id = v_fixture;

  insert into public.notifications (title, message, category, target_url, recipient_id, audience, visibility)
  select 'Your pick on Motherwell v Dundee United was voided',
         'That fixture was listed in error (the match was Motherwell v Dundee). Your pick is void: no points won or lost, and any duel stake is returned.',
         'matchday', '/discover', u.id, 'all', 'members'
  from (
    select user_id as id from public.predictions where fixture_id = v_fixture
    union
    select challenger from public.duels where fixture_id = v_fixture
    union
    select opponent from public.duels where fixture_id = v_fixture and opponent is not null
  ) u
  join public.profiles p on p.id = u.id and coalesce(p.is_ai_participant, false) = false;
  get diagnostics v_count = row_count;

  insert into public.admin_audit_log (actor_id, action, detail)
  values (null, 'fixture_voided_phantom',
          jsonb_build_object('fixture_id', v_fixture, 'notified', v_count,
                             'reason', 'phantom Motherwell v Dundee United; picks void, duel stake returned'));
end $$;
