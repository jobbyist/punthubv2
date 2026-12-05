-- Run after the migration. Creates throwaway rows and always raises at the end, so nothing is kept.
do $t$
declare
  m uuid[]; amb uuid; demo uuid; sub uuid; sub2 uuid; q jsonb; d jsonb; amt numeric;
begin
  select array_agg(id) into m from (select id from public.profiles p where role <> 'admin' and not is_ai_participant
    and id not in (select user_id from public.marketing_ambassadors where user_id is not null)
    and id not in (select user_id from public.pro_subscriptions)
    and id not in (select referred_user_id from public.ambassador_referrals)
    order by created_at desc limit 3) x;
  insert into public.marketing_ambassadors(full_name, user_id, status, referral_code, discount_code, discount_max_redemptions)
    values ('__test', m[1], 'active', '__TD', '__TD25', 1) returning id into amb;
  insert into public.pro_subscriptions(user_id, amount_cents) values (m[1], 9900) returning id into sub;
  assert public.reserve_ambassador_discount(m[1], sub, '__td25')->>'status' = 'self', 'self';
  insert into public.pro_subscriptions(user_id, amount_cents) values (m[2], 9900) returning id into sub;
  assert public.reserve_ambassador_discount(m[2], sub, 'nope')->>'status' = 'invalid', 'unknown code';
  q := public.reserve_ambassador_discount(m[2], sub, '__td25');
  assert q->>'status' = 'ok' and (q->>'firstCents')::int = 7425, q::text;
  insert into public.pro_subscriptions(user_id, amount_cents) values (m[3], 9900) returning id into sub2;
  assert public.reserve_ambassador_discount(m[3], sub2, '__td25')->>'status' = 'used_up', 'limit';
  assert public.grant_pro_payment(sub, '__d0', 't', 9900) = 'amount_mismatch', 'full first payment refused';
  assert public.grant_pro_payment(sub, '__d1', 't', 7425) = 'granted', 'discounted first';
  assert public.grant_pro_payment(sub, '__d1', 't', 7425) = 'already_paid', 'repeat';
  assert public.grant_pro_payment(sub, '__d2', 't', 7425) = 'amount_mismatch', 'discount twice';
  assert public.grant_pro_payment(sub, '__d3', 't', 9900) = 'granted', 'renewal';
  assert (select discount_redemptions from public.marketing_ambassadors where id = amb) = 1, 'count';
  assert (select ambassador_id from public.ambassador_referrals where referred_user_id = m[2]) = amb, 'attributed by code';
  select sum(commission_amount) into amt from public.marketing_ambassador_commissions where ambassador_id = amb;
  assert amt = 11.14 + 14.85, format('commission on paid amounts %s', amt);
  insert into public.pro_subscriptions(user_id, amount_cents) values (m[2], 9900) returning id into sub;
  assert public.reserve_ambassador_discount(m[2], sub, '__td25')->>'status' = 'not_first', 'returning member';
  update public.marketing_ambassadors set discount_max_redemptions = 5 where id = amb;
  -- Two checkouts, the earlier one paid: still counted.
  insert into public.pro_subscriptions(user_id, amount_cents) values (m[3], 9900) returning id into sub;
  assert public.reserve_ambassador_discount(m[3], sub, '__td25')->>'status' = 'ok', 'first checkout';
  assert public.reserve_ambassador_discount(m[3], sub2, '__td25')->>'status' = 'ok', 'second checkout';
  assert public.grant_pro_payment(sub, '__e1', 't', 7425) = 'granted', 'earlier paid';
  assert (select discount_redemptions from public.marketing_ambassadors where id = amb) = 2, 'earlier counted';
  -- A redeemed member without a payment row is still refused.
  delete from public.pro_payments where pf_payment_id = '__e1';
  assert public.reserve_ambassador_discount(m[3], sub2, '__td25')->>'status' = 'not_first', 'redeemed row';
  update public.marketing_ambassadors set discount_active = false where id = amb;
  assert public.reserve_ambassador_discount(m[3], sub2, '__td25')->>'status' = 'invalid', 'disabled';
  update public.marketing_ambassadors set discount_active = true, discount_expires_at = current_date - 1 where id = amb;
  assert public.reserve_ambassador_discount(m[3], sub2, '__td25')->>'status' = 'invalid', 'expired';
  select id into demo from public.marketing_ambassadors where is_demo;
  begin
    insert into public.marketing_ambassador_commissions(ambassador_id, commission_type, period_start, period_end, qualifying_revenue, commission_rate, commission_amount, currency, status)
    values (demo, 'pro_recurring', current_date, current_date, 99, 15, 14.85, 'ZAR', 'approved');
    assert false, 'demo approved';
  exception when raise_exception then null; end;
  perform set_config('request.jwt.claims', json_build_object('sub', m[3])::text, true);
  begin perform public.admin_ambassador_preview(amb); assert false, 'member preview';
  exception when raise_exception then null; end;
  perform set_config('request.jwt.claims', json_build_object('sub', m[1])::text, true);
  d := public.my_ambassador_dashboard();
  assert (d->'totals'->>'registrations')::int = 2 and (d->'profile'->>'payoutMinimum')::numeric = 250, d::text;
  perform set_config('test.admin', 'on', true);
  assert public.admin_ambassador_preview()->'profile'->>'referralCode' = 'PUNTRDEMO', 'demo preview';
  raise exception 'AMBASSADOR_DISCOUNT_TESTS_PASSED';
end $t$;
