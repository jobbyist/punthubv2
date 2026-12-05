-- Owner (5 December 2026): the R500 OTT voucher draw is open to all members, Founding Members included, with one way
-- to enter: share the referral link and register the entry. Winners: the two members with the most qualified referrals,
-- and one picked at random from the other valid entries. No entries existed on either old track when this changed.
alter table public.practice_draw_log drop constraint if exists practice_draw_log_track_check;
alter table public.practice_draw_log add constraint practice_draw_log_track_check
  check (track in ('founding', 'referral', 'random'));

create or replace function public.submit_giveaway_referral_entry(p_platform text, p_proof text)
returns jsonb language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_p public.profiles%rowtype;
  v_proof text := btrim(coalesce(p_proof, ''));
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_p from public.profiles where id = v_uid;
  if not found or v_p.role = 'admin' or v_p.is_banned or coalesce(v_p.is_ai_participant, false) then
    return jsonb_build_object('status', 'not_eligible');
  end if;
  if now() > timestamptz '2026-12-14 23:59:59+02' then
    return jsonb_build_object('status', 'closed');
  end if;
  if p_platform not in ('instagram', 'tiktok', 'both') or char_length(v_proof) not between 3 and 300 then
    return jsonb_build_object('status', 'invalid');
  end if;
  insert into public.giveaway_referral_entries (user_id, platform, proof)
  values (v_uid, p_platform, v_proof)
  on conflict (user_id) do update
    set platform = excluded.platform, proof = excluded.proof
    where public.giveaway_referral_entries.status = 'submitted';
  return jsonb_build_object('status', 'entered', 'referrals', public.giveaway_referral_count(v_uid));
end;
$$;

create or replace function public.my_giveaway_referral_status()
returns jsonb language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_e public.giveaway_referral_entries%rowtype;
begin
  if v_uid is null then return jsonb_build_object('status', 'signed_out'); end if;
  select * into v_e from public.giveaway_referral_entries where user_id = v_uid;
  if not found then return jsonb_build_object('status', 'not_entered'); end if;
  return jsonb_build_object('status', v_e.status, 'platform', v_e.platform,
                            'referrals', public.giveaway_referral_count(v_uid));
end;
$$;

create or replace function public.admin_referral_draw_entries()
returns table(user_id uuid, username text, email text, phone text, platform text, proof text,
              referrals integer, entered_at timestamptz)
language sql stable security definer set search_path = public, auth, pg_temp as $$
  select p.id, p.username::text, u.email::text, md.phone::text, e.platform, e.proof,
         public.giveaway_referral_count(p.id), e.created_at
  from public.giveaway_referral_entries e
  join public.profiles p on p.id = e.user_id
  join auth.users u on u.id = p.id
  left join public.member_details md on md.user_id = p.id
  where e.status = 'submitted'
    and p.role <> 'admin'
    and not p.is_banned
    and coalesce(p.is_ai_participant, false) = false
    and public.giveaway_referral_count(p.id) >= 1
  order by public.giveaway_referral_count(p.id) desc, e.created_at;
$$;

create or replace function public.admin_practice_draw_run(p_witness text, p_note text default null)
returns table(winner_rank smallint, winner_user_id uuid, winner_username text, winner_founding_number integer,
              winner_email text, winner_phone text, entries integer, drawn_at timestamptz, draw_group_id uuid,
              track text)
language plpgsql security definer
set search_path to 'public', 'auth', 'pg_temp'
as $function$
declare
  v_n integer;
  v_at timestamptz := now();
  v_id uuid := gen_random_uuid();
  v_rank smallint := 0;
  v_win record;
begin
  perform pg_advisory_xact_lock(hashtext('puntr_ott_voucher_2026_draw'));
  if v_at < timestamptz '2026-12-14 23:59:59+02' then
    raise exception 'not_closed' using errcode = 'P0001';
  end if;
  if p_witness is null or btrim(p_witness) = '' then
    raise exception 'witness_required' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.practice_draw_log) then
    raise exception 'already_drawn' using errcode = 'P0001';
  end if;
  select count(*) into v_n from public.admin_referral_draw_entries();
  if v_n = 0 then raise exception 'no_entries' using errcode = 'P0001'; end if;
  if v_n < 3 then raise exception 'not_enough_entries' using errcode = 'P0001'; end if;

  create temporary table _draw_winners (track text, user_id uuid, username text, email text, phone text)
    on commit drop;
  insert into _draw_winners
  select 'referral', r.user_id, r.username, r.email, r.phone
  from public.admin_referral_draw_entries() r
  order by r.referrals desc, random()
  limit 2;
  insert into _draw_winners
  select 'random', r.user_id, r.username, r.email, r.phone
  from public.admin_referral_draw_entries() r
  where r.user_id not in (select w.user_id from _draw_winners w)
  order by random()
  limit 1;

  for v_win in
    select w.*, p.founding_number from _draw_winners w join public.profiles p on p.id = w.user_id
    order by (w.track = 'referral') desc, random()
  loop
    v_rank := v_rank + 1;
    insert into public.practice_draw_log (
      draw_group_id, winner_rank, drawn_by, witness, entries,
      winner_user_id, winner_founding_number, note, track
    ) values (
      v_id, v_rank, auth.uid(), btrim(p_witness), v_n,
      v_win.user_id, v_win.founding_number, nullif(btrim(coalesce(p_note, '')), ''), v_win.track
    );
    return query select v_rank, v_win.user_id, v_win.username, v_win.founding_number, v_win.email,
                        v_win.phone, v_n, v_at, v_id, v_win.track;
  end loop;
end;
$function$;

insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-05-r30-draw-all-members', now(), '/terms')
on conflict (kind, version) do nothing;
