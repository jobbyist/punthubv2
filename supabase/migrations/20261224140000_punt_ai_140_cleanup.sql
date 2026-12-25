-- Functions only the code before PUNT AI 1.4.0 called.
drop function if exists public.pro_cap(uuid);
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as f from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname = 'claim_slip_analysis' and p.pronargs = 9
  loop execute format('drop function %s', r.f); end loop;
end $$;
