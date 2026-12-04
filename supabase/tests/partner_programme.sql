-- Acceptance test for the strategic partner programme. Everything is rolled back.
begin;
do $$
declare a uuid; b uuid; adm uuid; mem uuid; doc uuid; au uuid; key text; h text; r jsonb; fx record; recs jsonb; n int;
  today date := (now() at time zone 'Africa/Johannesburg')::date;
begin
  insert into public.affiliate_partners (slug,name,category,status) values ('zz-p-a','ZZ A','bookmaker','applied') returning id into a;
  insert into public.affiliate_partners (slug,name,category,status) values ('zz-p-b','ZZ B','bookmaker','applied') returning id into b;
  select id into adm from public.profiles where role='admin' and not is_banned limit 1;
  select id into mem from public.profiles where role<>'admin' and not is_banned limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub',adm,'role','authenticated','aal','aal2')::text, true);
  insert into public.partnership_profiles (partner_id,tier,agreement_status) values (a,'sponsored','signed'), (b,'sponsored','signed');
  begin update public.partnership_profiles set tier='strategic_data' where partner_id=a; assert false,'data tier without authorisation';
  exception when raise_exception then null; end;
  begin insert into public.data_authorizations (partner_id,data_provider,data_source,status) values (a,'ZZ','ZZ feed','active_integration'); assert false,'active without agreement';
  exception when check_violation then null; end;
  insert into public.partnership_documents (partner_id,doc_type,title,storage_path,file_name) values (a,'signed_contract','ZZ agreement','partnerships/zz/a.pdf','a.pdf') returning id into doc;
  insert into public.data_authorizations (partner_id,data_provider,data_source,data_categories,permitted_fields,rights_evidence,allow_ingest,allow_normalise,effective_date,agreement_document_id,agreement_version,status)
  values (a,'ZZ','ZZ feed',array['outcome','odds'],array['home','away','home_score','away_score','price','user_ref'],'test',true,true,today,doc,'t1','authorized') returning id into au;
  key := public.admin_issue_ingest_key(au); h := encode(sha256(convert_to(key,'UTF8')),'hex');
  recs := '[{"class":"odds","event_time":"2026-01-01T10:00:00Z","fields":{"price":"2.10"}}]';
  assert public.partner_ingest(h,recs)->>'error' = 'authorisation_not_active','authorised is not yet active';
  update public.data_authorizations set status='active_integration' where id=au;
  update public.partnership_profiles set tier='strategic_data' where partner_id=a;
  select home,away,home_score,away_score,kickoff_at into fx from public.fixtures where status='finished' and home_score is not null order by kickoff_at desc limit 1;
  recs := jsonb_build_array(
    jsonb_build_object('class','outcome','event_time',fx.kickoff_at,'fields',jsonb_build_object('home',fx.home,'away',fx.away,'home_score',fx.home_score,'away_score',fx.away_score)),
    jsonb_build_object('class','outcome','event_time',fx.kickoff_at,'fields',jsonb_build_object('home',fx.home,'away',fx.away,'home_score',fx.home_score+1,'away_score',fx.away_score)),
    jsonb_build_object('class','odds','event_time',fx.kickoff_at,'fields',jsonb_build_object('price','2.10')),
    jsonb_build_object('class','pre_match','event_time',fx.kickoff_at,'fields',jsonb_build_object('home','x')),
    jsonb_build_object('class','odds','event_time',fx.kickoff_at,'fields',jsonb_build_object('stake','5')),
    jsonb_build_object('class','odds','event_time',fx.kickoff_at,'fields',jsonb_build_object('user_ref','abc')));
  r := public.partner_ingest(h,recs);
  assert (r->>'accepted')::int = 3 and (r->>'rejected')::int = 3, r::text;
  r := public.partner_ingest(h,recs); assert (r->>'duplicates')::int = 3, 'dedupe';
  assert (select count(*) from private.partner_data_records where authorization_id=au and excluded) = 1, 'conflict excluded';
  assert (select home_score from public.fixtures where home=fx.home and away=fx.away and kickoff_at=fx.kickoff_at limit 1) = fx.home_score, 'fixture untouched';
  assert jsonb_array_length(public.admin_data_batches(b)) = 0, 'batch isolation';
  update public.data_authorizations set status='revoked', revocation_reason='test' where id=au;
  assert public.partner_ingest(h,recs)->>'error' = 'unauthorised','revoked key';
  assert (select count(*) from private.partner_data_records where authorization_id=au and not excluded) = 0, 'revocation excludes';
  assert (select tier from public.partnership_profiles where partner_id=a) = 'sponsored','tier drops';
  begin update public.data_authorizations set status='active_integration' where id=au; assert false,'reopened';
  exception when raise_exception then null; end;
  assert public.admin_purge_partner_data(au) = 3, 'purge';

  -- portal isolation
  insert into public.partner_users (user_id,partner_id) values (mem,a);
  insert into public.marketing_campaigns (name,channel,campaign_type,objective,status,partner_id,notes) values ('ZZ B secret','website','partner','t','active',b,'');
  perform set_config('request.jwt.claims', json_build_object('sub',mem,'role','authenticated','aal','aal1')::text, true);
  assert public.partner_portal(today-30,today)->>'state' = 'mfa_required','mfa';
  begin perform public.admin_data_batches(b); assert false,'member admin call'; exception when raise_exception then null; end;
  perform set_config('request.jwt.claims', json_build_object('sub',mem,'role','authenticated','aal','aal2')::text, true);
  r := public.partner_portal(today-30,today);
  assert r->>'state'='ok' and r->>'partner'='ZZ A' and position('secret' in r::text)=0 and not (r ? 'standings'), r::text;
  update public.partnership_profiles set contract_end = today-1 where partner_id=a;
  assert public.partner_portal(today-30,today)->>'state'='not_entitled','expired contract';
  assert not has_function_privilege('authenticated','public.partner_ingest(text,jsonb)','execute'),'ingest is server only';
  assert not has_table_privilege('authenticated','private.partner_data_records','select'),'quarantine private';
end $$;
-- RLS: a signed-in non-admin sees none of the programme tables.
select set_config('request.jwt.claims', json_build_object('sub',(select id from public.profiles where role<>'admin' limit 1),'role','authenticated')::text, true);
set local role authenticated;
do $$ begin
  assert (select count(*) from public.data_authorizations)=0 and (select count(*) from public.partner_users)=0 and (select count(*) from public.creative_requests)=0, 'rls';
end $$;
rollback;
select 'partner programme acceptance passed' as result;
