-- Plain SQL assertions for supabase/migrations/20261225213000_one_festive_league.sql. Rolled back at the end.
begin;
do $$
declare v_u uuid := gen_random_uuid(); v_l uuid; v text; v_code text;
begin
  insert into auth.users (id, email, email_confirmed_at) values (v_u, 'festive1@example.invalid', now());
  insert into profiles (id, username, display_name, is_18_attested, birth_year, popia_consent_at, role)
    values (v_u, 'festive_1', 'Festive 1', true, 1990, now(), 'admin') on conflict (id) do nothing;
  perform set_config('request.jwt.claims', json_build_object('sub', v_u, 'role', 'authenticated', 'aal', 'aal2')::text, true);

  begin perform public.create_league('Festive mates', 'festive-2026'); exception when others then v := sqlerrm; end;
  if v is distinct from 'festive_closed' then raise exception 'ASSERT FAILED: a member started one: %', v; end if;
  v := null;
  begin perform public.admin_create_public_league('Festive two', 'festive-2026', now(), now() + interval '9 days', 2000);
  exception when others then v := sqlerrm; end;
  if v is distinct from 'festive_closed' then raise exception 'ASSERT FAILED: an admin started one: %', v; end if;

  select id into v_l from public.create_league('Ongoing mates', 'ongoing');
  if v_l is null then raise exception 'ASSERT FAILED: an ongoing league was refused'; end if;
  v := null;
  begin update leagues set season_key = 'Festive-2027' where id = v_l; exception when others then v := sqlerrm; end;
  if v is distinct from 'festive_closed' then raise exception 'ASSERT FAILED: a league was turned into a festive one'; end if;

  -- The league Puntr runs can still be edited, and is the one the public card shows.
  update leagues set max_members = max_members, season_key = season_key where public_key = 'festive-2026';
  select invite_code into v_code from leagues where public_key = 'festive-2026' and archived_at is null
    and (ends_at is null or ends_at > now());
  if (select invite_code from public.festive_league_public()) is distinct from v_code then
    raise exception 'ASSERT FAILED: the card shows another league'; end if;
end $$;
rollback;
select 'one_festive_league: all assertions passed' as result;
