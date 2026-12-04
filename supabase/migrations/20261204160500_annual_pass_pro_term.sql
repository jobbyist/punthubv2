-- Annual Pass: Pro is on from 1 Dec 2026 (or when paid) and its 12 months are counted from 14 Dec 2026.
create or replace function public.grant_annual_pass_pro(p_user uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.user_entitlements where user_id = p_user and entitlement = 'pro'
             and note = 'annual_pass' and revoked_at is null) then
    return;
  end if;
  insert into public.user_entitlements (user_id, entitlement, note, starts_at, expires_at)
  values (p_user, 'pro', 'annual_pass', '2026-12-01 00:00:00+02', '2027-12-14 00:00:00+02');
end;
$$;
revoke all on function public.grant_annual_pass_pro(uuid) from public, anon, authenticated;
grant execute on function public.grant_annual_pass_pro(uuid) to service_role;

update public.user_entitlements set expires_at = '2027-12-14 00:00:00+02'
where note = 'annual_pass' and entitlement = 'pro' and revoked_at is null
  and expires_at = '2027-12-01 00:00:00+02';
