-- Rolls back. Passes when it ends with AMBASSADOR_SECURITY_TESTS_PASSED.
do $$
declare t text; f text;
begin
  foreach t in array array['ambassador_payouts','ambassador_audit_log','ambassador_messages'] loop
    assert (select relrowsecurity from pg_class where oid = ('public.' || t)::regclass), t || ' rls';
    assert not has_table_privilege('anon', 'public.' || t, 'select'), t || ' anon';
    assert not has_table_privilege('authenticated', 'public.' || t, 'insert,update,delete'), t || ' write';
  end loop;
  foreach f in array array['ambassador_enqueue(uuid,text,text,jsonb)','ambassador_claim_messages(integer)',
    'ambassador_scheduled_messages()','ambassador_dashboard_extra(uuid)'] loop
    assert not has_function_privilege('anon', 'public.' || f, 'execute'), f;
    assert not has_function_privilege('authenticated', 'public.' || f, 'execute'), f;
  end loop;
  foreach f in array array['admin_set_ambassador_state(uuid,text,text)','admin_link_ambassador(uuid,text)',
    'admin_add_ambassador_adjustment(uuid,numeric,text)','admin_record_ambassador_payout(uuid,text,boolean)',
    'admin_set_ambassador_programme(integer,text,boolean)','admin_ambassador_programme()',
    'admin_send_ambassador_welcome(uuid)','admin_retry_ambassador_message(uuid)','ambassador_materials()'] loop
    assert not has_function_privilege('anon', 'public.' || f, 'execute'), f;
  end loop;
  perform set_config('test.admin', 'off', true);
  begin perform public.admin_set_ambassador_programme(1, '', true); assert false, 'non-admin';
  exception when raise_exception then null; end;
  begin perform public.admin_link_ambassador(gen_random_uuid(), 'x'); assert false, 'non-admin link';
  exception when raise_exception then null; end;
  assert (select count(*) from public.ambassador_materials()) = 0;
  set local role authenticated;
  assert (select count(*) from public.ambassador_audit_log) = 0;
  assert (select count(*) from public.ambassador_payouts) = 0;
  raise exception 'AMBASSADOR_SECURITY_TESTS_PASSED';
end $$;
