-- PUNT AI v2 (owner, 4 December 2026): unlimited AI access for the owner's admin account, a data notice that
-- every member accepts before using PUNT AI, and an event for the free "your numbers" cards.
alter table public.user_entitlements drop constraint if exists user_entitlements_entitlement_check;
alter table public.user_entitlements add constraint user_entitlements_entitlement_check
  check (entitlement in ('early_access', 'pro', 'tools', 'beta_tester', 'unlimited_ai'));

insert into public.user_entitlements (user_id, entitlement, note)
select u.id, e.entitlement, 'owner admin account: unlimited access (4 Dec 2026)'
from auth.users u
join public.profiles p on p.id = u.id and p.role = 'admin'
cross join (values ('pro'), ('unlimited_ai')) as e(entitlement)
where lower(u.email) = 'support@puntr.co.za'
  and not exists (select 1 from public.user_entitlements x
                  where x.user_id = u.id and x.entitlement = e.entitlement and x.revoked_at is null);

-- Unlimited accounts skip the daily and monthly question caps. The provider spend ceiling still applies.
do $do$
declare v_def text;
begin
  select pg_get_functiondef('public.punt_ai_claim(uuid,text,text)'::regprocedure) into v_def;
  if position('unlimited_ai' in v_def) = 0 then
    v_def := replace(v_def,
      'if v_daily_count >= v_daily_limit or v_monthly_count >= v_monthly_limit then',
      'if not coalesce(public.has_entitlement(p_user, ''unlimited_ai''), false)
     and (v_daily_count >= v_daily_limit or v_monthly_count >= v_monthly_limit) then');
    if position('unlimited_ai' in v_def) = 0 then raise exception 'punt_ai_claim shape changed'; end if;
    execute v_def;
  end if;
end $do$;

alter table public.punt_ai_events drop constraint if exists punt_ai_events_kind_check;
alter table public.punt_ai_events add constraint punt_ai_events_kind_check
  check (kind in ('upgrade_shown', 'upgrade_click', 'harm_response', 'history_deleted', 'insight_view'));

insert into public.notice_versions (kind, version, effective_at, url) values
  ('privacy', '2026-12-04-punt-ai-v2', now(), '/privacy'),
  ('terms', '2026-12-04-punt-ai-v2', now(), '/terms')
on conflict do nothing;
