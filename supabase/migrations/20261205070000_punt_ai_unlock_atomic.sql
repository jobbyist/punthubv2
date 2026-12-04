-- A write-up unlock and its payment succeed or fail together.
create or replace function public.unlock_match_writeup(p_fixture uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_receipt jsonb;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.punt_ai_writeups where fixture_id = p_fixture) then
    raise exception 'not_available' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('writeup:' || v_uid::text));
  if exists (select 1 from public.punt_ai_writeup_unlocks where user_id = v_uid and fixture_id = p_fixture) then
    return jsonb_build_object('charged', 0, 'balance', public.credit_balance(v_uid));
  end if;
  v_receipt := public.spend_credits('punt_ai_writeup', 'writeup:' || p_fixture::text);
  insert into public.punt_ai_writeup_unlocks (user_id, fixture_id) values (v_uid, p_fixture);
  return v_receipt;
end;
$$;
revoke all on function public.unlock_match_writeup(uuid) from public, anon;
grant execute on function public.unlock_match_writeup(uuid) to authenticated, service_role;
