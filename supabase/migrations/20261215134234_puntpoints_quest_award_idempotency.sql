-- 15 Dec 2026: enforce one-time quest awards at the award function boundary.
-- The ledger unique index remains the final duplicate-insert guard; this lock and
-- verified-progress check also prevent repeat completion writes from concurrent
-- triggers, device claims, and repeated sync calls.

create or replace function public.quest_award(
  p_user uuid,
  p_code text,
  p_reviewer uuid default null
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_q public.quests;
  v_n integer := 0;
begin
  if p_user is null or p_code is null then
    return 0;
  end if;

  -- Serialize award attempts for this member + quest across every caller.
  perform pg_advisory_xact_lock(hashtext('quest-award:' || p_user::text || ':' || p_code));

  -- A verified quest is permanently complete. Never re-award it, even if the
  -- same completion check or device claim is submitted again.
  if exists (
    select 1
    from public.quest_progress
    where user_id = p_user
      and quest_code = p_code
      and status = 'verified'
  ) then
    return 0;
  end if;

  select *
    into v_q
  from public.quests
  where code = p_code
    and active
    and not coming_soon
    and rewarded;

  if not found then
    return 0;
  end if;

  if public.reward_setting('points_enabled') and public.quest_member_ok(p_user) then
    insert into public.puntpoints_ledger (user_id, kind, rule_code, points, ref_id, reason)
    values (p_user, 'award', 'quest', v_q.points, p_code, v_q.title)
    on conflict (user_id, rule_code, ref_id) where kind = 'award' do nothing;

    get diagnostics v_n = row_count;
  end if;

  insert into public.quest_progress (
    user_id, quest_code, status, verified_at, reviewed_by, points_awarded
  )
  values (
    p_user, p_code, 'verified', now(), p_reviewer,
    case when v_n = 1 then v_q.points else 0 end
  )
  on conflict (user_id, quest_code) do update
    set status = 'verified',
        verified_at = coalesce(quest_progress.verified_at, excluded.verified_at),
        reviewed_by = coalesce(excluded.reviewed_by, quest_progress.reviewed_by),
        points_awarded = quest_progress.points_awarded + excluded.points_awarded;

  return case when v_n = 1 then v_q.points else 0 end;
end;
$$;

revoke all on function public.quest_award(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.quest_award(uuid, text, uuid) to service_role;
