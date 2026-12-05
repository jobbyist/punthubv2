-- Run after the migration. Creates throwaway rows and always raises at the end, so nothing is kept.
do $t$
declare
  m uuid[]; amb uuid; clk uuid; r text; sub uuid; ord uuid; n int; amt numeric; d jsonb;
begin
  select array_agg(id) into m from (select id from public.profiles where role <> 'admin' and not is_ai_participant
    and id not in (select user_id from public.marketing_ambassadors where user_id is not null) order by created_at desc limit 2) q;
  insert into public.marketing_ambassadors(full_name, user_id, status, referral_code) values ('__test', m[1], 'active', '__TEST') returning id into amb;
  clk := public.record_ambassador_click('__test', 'v1', '/');
  assert clk is not null, 'click';
  assert public.record_ambassador_click('__test', 'v1', '/') = clk, 'click dedupe';
  -- make the second member "new"
  update public.profiles set created_at = now() where id = any(m);
  delete from public.ambassador_referrals where referred_user_id = any(m);
  perform set_config('request.jwt.claims', json_build_object('sub', m[1])::text, true);
  update public.profiles set created_at = now() where id = m[1];
  r := public.claim_ambassador_referral(clk); assert r = 'self_referral', r;
  perform set_config('request.jwt.claims', json_build_object('sub', m[2])::text, true);
  r := public.claim_ambassador_referral(clk); assert r = 'attributed', r;
  r := public.claim_ambassador_referral(clk); assert r = 'already_attributed', r;
  insert into public.pro_subscriptions(user_id, amount_cents) values (m[2], 9900) returning id into sub;
  assert public.grant_pro_payment(sub, '__pf1', 't', 9900) = 'granted', 'pro grant';
  perform public.grant_pro_payment(sub, '__pf1', 't', 9900);
  perform public.accrue_ambassador_commission('pro_payment', '__pf1', m[2], 9900, now());
  select count(*), sum(commission_amount) into n, amt from public.marketing_ambassador_commissions where ambassador_id = amb;
  assert n = 1 and amt = 14.85, format('pro %s %s', n, amt);
  assert public.grant_pro_payment(sub, '__pf2', 't', 9900) = 'granted', 'renewal';
  insert into public.payment_orders(user_id, pack, credits, amount_cents) values (m[2], 'starter', 25, 2500) returning id into ord;
  assert public.grant_credit_purchase(ord, '__pf3', 2500) = 'granted', 'payg grant';
  perform public.grant_credit_purchase(ord, '__pf3', 2500);
  select count(*), sum(commission_amount) into n, amt from public.marketing_ambassador_commissions where ambassador_id = amb;
  assert n = 3 and amt = 32.20, format('total %s %s', n, amt);
  begin update public.marketing_ambassador_commissions set commission_amount = 999 where ambassador_id = amb; assert false, 'edit allowed';
  exception when raise_exception then null; end;
  begin update public.marketing_ambassador_commissions set status = 'paid' where ambassador_id = amb; assert false, 'unapproved paid';
  exception when raise_exception then null; end;
  update public.payment_orders set status = 'cancelled' where id = ord;
  assert (select status from public.marketing_ambassador_commissions where transaction_id = ord::text) = 'reversed', 'reversal';
  perform set_config('request.jwt.claims', json_build_object('sub', m[1])::text, true);
  d := public.my_ambassador_dashboard();
  assert (d->'totals'->>'registrations')::int = 1 and (d->'totals'->>'pending')::numeric = 29.70, d->>'totals';
  perform set_config('request.jwt.claims', json_build_object('sub', m[2])::text, true);
  assert public.my_ambassador_dashboard() is null, 'other member sees dashboard';
  raise exception 'AMBASSADOR_TESTS_PASSED';
end $t$;
