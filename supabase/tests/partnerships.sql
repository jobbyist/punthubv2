-- Acceptance test for bookmaker attribution and partnership management. Everything is rolled back.
begin;
do $$
declare a uuid; b uuid; c uuid; admin_id uuid; r jsonb; k uuid := gen_random_uuid(); v text := 'test-visitor-0001'; today date := (now() at time zone 'Africa/Johannesburg')::date;
begin
  insert into public.affiliate_partners (slug,name,category,status,licence_checked_at) values ('zz-test-a','ZZ Test A','bookmaker','live',today) returning id into a;
  insert into public.affiliate_partners (slug,name,category,status,licence_checked_at) values ('zz-test-b','ZZ Test B','bookmaker','live',today) returning id into b;
  insert into public.marketing_campaigns (name,channel,campaign_type,objective,status,partner_id,code,notes) values ('ZZ campaign','website','partner','Test','active',a,'zz_test_a','') returning id into c;
  insert into public.partner_placements (partner_id,campaign_id,placement,starts_on,ends_on) values (a,c,'home-banner',today,today);

  perform set_config('request.headers','{"user-agent":"Mozilla/5.0"}',true);
  perform public.record_ad_event_v2(a,null,'home-banner','impression',gen_random_uuid(),v);
  perform public.record_ad_event_v2(a,null,'home-banner','click',k,v);
  perform public.record_ad_event_v2(a,null,'home-banner','click',k,'test-visitor-0002'); -- same key
  perform public.record_ad_event_v2(a,null,'home-banner','click',gen_random_uuid(),v);   -- double tap
  perform public.record_ad_event_v2(b,null,'bookmaker-profile','impression',gen_random_uuid(),v);
  perform set_config('request.headers','{"user-agent":"Googlebot/2.1"}',true);
  perform public.record_ad_event_v2(a,null,'home-banner','impression',gen_random_uuid(),'bot-visitor-01');

  select id into admin_id from public.profiles where role='admin' and not is_banned limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub',admin_id,'role','authenticated','aal','aal1')::text, true);
  r := public.admin_partner_report(a, today, today);
  assert (r->'totals'->>'impressions')::int = 1, 'impressions: ' || r::text;
  assert (r->'totals'->>'clicks')::int = 1, 'clicks deduplicated';
  assert (r->'totals'->>'unique_clickers')::int = 1, 'unique';
  assert r->'by_campaign'->0->>'campaign' = 'ZZ campaign', 'campaign attribution';
  assert position('bookmaker-profile' in r::text) = 0, 'operator isolation';
  begin perform public.admin_partner_report(b, today, today, c); assert false, 'cross-operator campaign accepted';
  exception when raise_exception then null; end;

  -- registration attribution, using the admin profile as a stand-in and a 30 day window
  update public.profiles set created_at = now() where id = admin_id;
  perform public.record_signup_attribution(
    jsonb_build_object('campaign','zz_test_a','at',now() - interval '40 days'),
    jsonb_build_object('campaign','zz_test_a','at',now() - interval '1 day'));
  r := public.admin_partner_report(a, today, today);
  assert (r->>'registrations_first_touch')::int = 0, 'first touch outside window';
  assert (r->>'registrations_last_touch')::int = 1, 'last touch inside window';

  insert into public.partner_conversions (partner_id,period_start,period_end,registrations,source_reference) values (a,today,today,3,'test file');
  begin insert into public.partner_conversions (partner_id,period_start,period_end,registrations,source_reference) values (a,today,today,3,'test file'); assert false, 'duplicate import';
  exception when unique_violation then null; end;

  insert into public.partnership_revenue (partner_id,stream,amount_zar,revenue_month,reference) values (a,'campaign',100,date_trunc('month',today)::date,'INV-TEST');
  assert (select count(*) from public.admin_audit_log where partner_id = a) >= 4, 'audit';

  -- a member who is not an admin sees nothing
  perform set_config('request.jwt.claims', json_build_object('sub',gen_random_uuid(),'role','authenticated')::text, true);
  begin perform public.admin_partner_report(a, today, today); assert false, 'non-admin report';
  exception when raise_exception then null; end;
  set local role authenticated;
  assert (select count(*) from public.partnership_profiles) = 0, 'non-admin CRM';
  assert (select count(*) from public.partner_conversions) = 0, 'non-admin conversions';
  assert (select count(*) from public.partnership_revenue) = 0, 'non-admin revenue';
  assert (select count(*) from public.admin_audit_log) = 0, 'non-admin audit';
  begin perform 1 from public.signup_attribution; assert false, 'attribution readable';
  exception when insufficient_privilege then null; end;
  reset role;
end $$;
select 'passed' as result;
rollback;
