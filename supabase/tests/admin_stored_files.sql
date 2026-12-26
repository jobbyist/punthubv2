-- Rolls back. Passes when it ends with ADMIN_STORED_FILES_TESTS_PASSED. Local database only (stubs is_admin).
do $$
declare v jsonb; v_all text[] := array['reports', 'design', 'other'];
begin
  perform set_config('test.admin', 'on', true);
  insert into storage.buckets (id, name, public) values ('puntr-internal-documents', 'puntr-internal-documents', false),
    ('puntr-fantasy-arena-public', 'puntr-fantasy-arena-public', true) on conflict (id) do nothing;
  delete from storage.objects;
  insert into storage.objects (bucket_id, name, metadata)
    select 'puntr-internal-documents', 'design/file-' || lpad(n::text, 3, '0') || '.pdf', '{"size": 2048}'::jsonb from generate_series(1, 330) n;
  insert into storage.objects (bucket_id, name, metadata) values
    ('puntr-internal-documents', 'reports/Audit_100%.pdf', '{"size": 10}'), ('puntr-internal-documents', 'other/.keep', '{}'),
    ('puntr-internal-documents', 'partnerships/general/x/v1-secret.pdf', '{}'), ('puntr-internal-documents', 'fantasy-arena/design/old.pdf', '{}'),
    ('puntr-fantasy-arena-public', 'fantasy-arena/design/kit.zip', '{"size": 5}'), ('puntr-fantasy-arena-public', 'elsewhere.txt', '{}');

  v := public.admin_stored_files('internal', v_all);
  assert (v ->> 'total')::int = 331, v ->> 'total';
  assert jsonb_array_length(v -> 'files') = 50;
  assert v -> 'files' -> 0 ->> 'path' = 'reports/Audit_100%.pdf', 'folders keep the page order';
  assert v -> 'folders' = '{"design": 330, "reports": 1}'::jsonb, v ->> 'folders';
  assert (v -> 'files' -> 1 ->> 'size')::int = 2048;
  v := public.admin_stored_files('internal', v_all, '', 50, 300);
  assert jsonb_array_length(v -> 'files') = 31, 'last page';
  assert (select count(distinct f ->> 'path') from generate_series(0, 6) g, jsonb_array_elements(public.admin_stored_files('internal', v_all, '', 50, g * 50) -> 'files') f) = 331, 'no gaps or repeats';
  assert (public.admin_stored_files('internal', v_all, ' 100% ') ->> 'total')::int = 1, 'search is plain text';
  assert (public.admin_stored_files('internal', array['reports']) ->> 'total')::int = 1;
  assert jsonb_array_length(public.admin_stored_files('internal', v_all, '', 9999) -> 'files') = 331;
  assert (public.admin_stored_files('internal', v_all, 'zzz')) = '{"total": 0, "folders": {}, "files": []}'::jsonb;
  assert (public.admin_stored_files('arena', array['design']) ->> 'total')::int = 2;

  begin perform public.admin_stored_files('slips', v_all); raise exception 'other bucket';
  exception when others then assert sqlerrm = 'Unknown library', sqlerrm; end;
  perform set_config('test.admin', 'off', true);
  begin perform public.admin_stored_files('internal', v_all); raise exception 'not admin';
  exception when others then assert sqlerrm = 'Administrators only', sqlerrm; end;
  assert not has_function_privilege('anon', 'public.admin_stored_files(text,text[],text,integer,integer)', 'execute');
  raise exception 'ADMIN_STORED_FILES_TESTS_PASSED';
end $$;
