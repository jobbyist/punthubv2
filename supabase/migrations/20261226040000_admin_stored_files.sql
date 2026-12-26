-- Admin document pages: one small list query, no link until a file is opened (26 Dec 2026).
--
-- Internal documents asked storage for every folder and then for a signed link per file, about 330 requests each time
-- the page opened or a file was added. This reads the names from storage.objects once, a page at a time. Links are made
-- by storage for the one file an admin opens, and storage's own access rules still decide.
create or replace function public.admin_stored_files(
  p_library text,
  p_folders text[],
  p_query text default '',
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 500);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_query text := lower(btrim(coalesce(p_query, '')));
begin
  if not public.is_admin() then
    raise exception 'Administrators only' using errcode = '42501';
  end if;
  if p_library not in ('internal', 'arena') then
    raise exception 'Unknown library' using errcode = '22023';
  end if;
  return (
    with found as materialized (
      -- internal: <folder>/<file>. arena: fantasy-arena/<folder>/<file>, public and not yet published.
      select o.bucket_id, o.name, o.created_at, (o.metadata ->> 'size')::bigint as size,
             split_part(o.name, '/', case p_library when 'internal' then 1 else 2 end) as folder,
             split_part(o.name, '/', case p_library when 'internal' then 2 else 3 end) as file
        from storage.objects o
       where (p_library = 'internal' and o.bucket_id = 'puntr-internal-documents' and o.name ~ '^[^/]+/[^/]+$')
          or (p_library = 'arena' and o.bucket_id in ('puntr-fantasy-arena-public', 'puntr-internal-documents')
              and o.name ~ '^fantasy-arena/[^/]+/[^/]+$')
    ), kept as (
      select f.*, array_position(p_folders, f.folder) as place
        from found f
       where f.folder = any (p_folders) and left(f.file, 1) <> '.'
         and (v_query = '' or strpos(lower(f.file), v_query) > 0)
    )
    select jsonb_build_object(
      'total', (select count(*) from kept),
      'folders', coalesce((select jsonb_object_agg(c.folder, c.n) from (select folder, count(*) as n from kept group by folder) c), '{}'::jsonb),
      'files', coalesce((select jsonb_agg(jsonb_build_object('bucket', p.bucket_id, 'path', p.name, 'folder', p.folder,
                 'file', p.file, 'created_at', p.created_at, 'size', p.size) order by p.place, p.file, p.bucket_id)
          from (select * from kept order by place, file, bucket_id limit v_limit offset v_offset) p), '[]'::jsonb))
  );
end;
$$;
revoke all on function public.admin_stored_files(text, text[], text, integer, integer) from public, anon;
grant execute on function public.admin_stored_files(text, text[], text, integer, integer) to authenticated;
