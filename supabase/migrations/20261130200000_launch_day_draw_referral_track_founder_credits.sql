-- Launch day (30 Nov 2026). Owner decisions, in one migration:
-- 1. Founding Member sign-ups close at go-live (launch_at, 1 Dec 00:00 SAST). Only an email already holding a reserved
--    number can still be given one after that.
-- 2. The OTT voucher draw closes 23:59 SAST on 14 Dec 2026 (the draw function still said 31 Dec). Pro is NOT required to
--    enter: Pro opens on 14 Dec, so a Pro-only draw could not have had a single entry.
-- 3. Two entry tracks. Founding track: sign up, make a Practice pick, submit the feedback survey (random). Referral track
--    (members without a Founding number): share your referral link on an Instagram and/or TikTok story and register the
--    entry; ranked by qualified new members referred. Three winners (owner decision, 30 Nov): the two top referrers plus one
--    random Founding entry; a track that cannot fill its places hands them to the other track.
-- 4. Founding Members receive 30 Pay-As-You-Go credits on the 1st of every month at 00:00 SAST, from 1 Dec 2026.
-- [attorney review] the split of the three prizes, the definition of a qualified referral and the tie-break are product
-- defaults chosen on launch day; they are one function to change (admin_referral_draw_entries / admin_practice_draw_run).

-- ---------------------------------------------------------------------------
-- 1. Founding sign-ups close at go-live.
-- ---------------------------------------------------------------------------
create or replace function public.profiles_assign_founding()
returns trigger language plpgsql security definer
set search_path to 'public', 'auth', 'pg_temp'
as $$
declare
  v_n integer;
  v_taken integer;
  v_reserved boolean := false;
  v_held integer;
begin
  if new.founding_number is not null or new.role = 'admin' then
    return new;
  end if;

  perform pg_advisory_xact_lock(7001001);

  select true, e.founding_number into v_reserved, v_held
  from auth.users u
  join public.early_access e on lower(e.email) = lower(u.email)
  where u.id = new.id and e.founding_reserved and u.email_confirmed_at is not null;
  v_reserved := coalesce(v_reserved, false);

  if v_reserved and v_held is not null then
    new.founding_number := v_held;
    return new;
  end if;

  -- Sign-ups for new Founding numbers end at go-live. A reserved email above still claims its held number.
  if now() >= public.launch_at() and not v_reserved then
    return new;
  end if;

  v_n := public.next_founding_number();
  select count(founding_number) into v_taken from public.profiles;

  if v_n <= 100 and (v_reserved or (100 - v_taken) > public.founding_spots_held()) then
    new.founding_number := v_n;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Referral track entries.
-- ---------------------------------------------------------------------------
create table if not exists public.giveaway_referral_entries (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('instagram', 'tiktok', 'both')),
  proof text not null check (char_length(proof) between 3 and 300),
  status text not null default 'submitted' check (status in ('submitted', 'disqualified')),
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now()
);
alter table public.giveaway_referral_entries enable row level security;
drop policy if exists giveaway_referral_entries_select_own on public.giveaway_referral_entries;
create policy giveaway_referral_entries_select_own on public.giveaway_referral_entries
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke all on public.giveaway_referral_entries from anon, authenticated;
grant select on public.giveaway_referral_entries to authenticated;
grant all on public.giveaway_referral_entries to service_role;

-- A qualified referral: a new member who signed up with the referrer's link between go-live and the draw close, confirmed
-- their email, is not banned, is not a synthetic account and is not an admin. Self-referral is blocked by the table check.
create or replace function public.giveaway_referral_count(p_user uuid)
returns integer language sql stable security definer set search_path = public, auth, pg_temp as $$
  select count(*)::integer
  from public.profiles r
  join auth.users u on u.id = r.id
  where r.referred_by = p_user
    and r.role <> 'admin'
    and not r.is_banned
    and coalesce(r.is_ai_participant, false) = false
    and u.email_confirmed_at is not null
    and r.created_at >= public.launch_at()
    and r.created_at <= timestamptz '2026-12-14 23:59:59+02';
$$;
revoke all on function public.giveaway_referral_count(uuid) from public, anon, authenticated;
grant execute on function public.giveaway_referral_count(uuid) to service_role;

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
  if v_p.founding_number is not null then
    return jsonb_build_object('status', 'founding_member');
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
revoke all on function public.submit_giveaway_referral_entry(text, text) from public, anon;
grant execute on function public.submit_giveaway_referral_entry(text, text) to authenticated;

create or replace function public.my_giveaway_referral_status()
returns jsonb language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_e public.giveaway_referral_entries%rowtype;
  v_founding boolean;
begin
  if v_uid is null then return jsonb_build_object('status', 'signed_out'); end if;
  select founding_number is not null into v_founding from public.profiles where id = v_uid;
  if coalesce(v_founding, false) then return jsonb_build_object('status', 'founding_member'); end if;
  select * into v_e from public.giveaway_referral_entries where user_id = v_uid;
  if not found then return jsonb_build_object('status', 'not_entered'); end if;
  return jsonb_build_object('status', v_e.status, 'platform', v_e.platform,
                            'referrals', public.giveaway_referral_count(v_uid));
end;
$$;
revoke all on function public.my_giveaway_referral_status() from public, anon;
grant execute on function public.my_giveaway_referral_status() to authenticated;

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
    and p.founding_number is null
    and p.role <> 'admin'
    and not p.is_banned
    and coalesce(p.is_ai_participant, false) = false
    and public.giveaway_referral_count(p.id) >= 1
  order by public.giveaway_referral_count(p.id) desc, e.created_at;
$$;
revoke all on function public.admin_referral_draw_entries() from public, anon, authenticated;
grant execute on function public.admin_referral_draw_entries() to service_role;

-- ---------------------------------------------------------------------------
-- 3. Draw: no Pro requirement, closes 14 Dec, two tracks (2 referral winners + 1 Founding winner).
-- ---------------------------------------------------------------------------
alter table public.practice_draw_log add column if not exists track text not null default 'founding'
  check (track in ('founding', 'referral'));

create or replace function public.admin_practice_draw_entries()
returns table(user_id uuid, username text, founding_number integer, email text, phone text,
              practice_picks bigint, entered_at timestamptz)
language plpgsql stable security definer
set search_path to 'public', 'auth', 'pg_temp'
as $function$
begin
  return query
  select p.id, p.username::text, p.founding_number, u.email::text, md.phone::text,
         (select count(*) from public.practice_predictions x where x.user_id = p.id),
         s.created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  join public.survey_responses s on s.user_id = p.id and s.draw_entry
  left join public.member_details md on md.user_id = p.id
  where p.founding_number is not null
    and p.role <> 'admin'
    and not p.is_banned
    and coalesce(p.is_ai_participant, false) = false
    and exists (select 1 from public.practice_predictions x where x.user_id = p.id)
  order by s.created_at;
end;
$function$;

drop function if exists public.admin_practice_draw_run(text, text);

create function public.admin_practice_draw_run(p_witness text, p_note text default null)
returns table(winner_rank smallint, winner_user_id uuid, winner_username text, winner_founding_number integer,
              winner_email text, winner_phone text, entries integer, drawn_at timestamptz, draw_group_id uuid,
              track text)
language plpgsql security definer
set search_path to 'public', 'auth', 'pg_temp'
as $function$
declare
  v_f integer;
  v_r integer;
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

  select count(*) into v_f from public.admin_practice_draw_entries();
  select count(*) into v_r from public.admin_referral_draw_entries();
  if v_f + v_r = 0 then
    raise exception 'no_entries' using errcode = 'P0001';
  end if;
  if v_f + v_r < 3 then
    raise exception 'not_enough_entries' using errcode = 'P0001';
  end if;

  create temporary table _draw_winners (
    track text, user_id uuid, username text, founding_number integer, email text, phone text
  ) on commit drop;

  -- Referral track: the two members with the most qualified referrals; a tie is settled at random.
  insert into _draw_winners
  select 'referral', r.user_id, r.username, null::integer, r.email, r.phone
  from public.admin_referral_draw_entries() r
  order by r.referrals desc, random()
  limit 2;

  -- Founding track: one random winner, plus any place the referral track could not fill.
  insert into _draw_winners
  select 'founding', e.user_id, e.username, e.founding_number, e.email, e.phone
  from public.admin_practice_draw_entries() e
  order by random()
  limit greatest(1, 3 - (select count(*) from _draw_winners));

  -- Still short (the Founding track had too few entries): the next-ranked referrers fill the remaining places.
  insert into _draw_winners
  select 'referral', r.user_id, r.username, null::integer, r.email, r.phone
  from public.admin_referral_draw_entries() r
  where r.user_id not in (select w.user_id from _draw_winners w)
  order by r.referrals desc, random()
  limit greatest(0, 3 - (select count(*) from _draw_winners));

  if (select count(*) from _draw_winners) <> 3 then
    raise exception 'not_enough_entries' using errcode = 'P0001';
  end if;

  for v_win in select * from _draw_winners w order by (w.track = 'referral') desc, random() loop
    v_rank := v_rank + 1;
    insert into public.practice_draw_log (
      draw_group_id, winner_rank, drawn_by, witness, entries,
      winner_user_id, winner_founding_number, note, track
    ) values (
      v_id, v_rank, auth.uid(), btrim(p_witness), v_f + v_r,
      v_win.user_id, v_win.founding_number, nullif(btrim(coalesce(p_note, '')), ''), v_win.track
    );
    return query select v_rank, v_win.user_id, v_win.username, v_win.founding_number, v_win.email,
                        v_win.phone, v_f + v_r, v_at, v_id, v_win.track;
  end loop;
end;
$function$;

revoke all on function public.admin_practice_draw_entries() from public, anon, authenticated;
grant execute on function public.admin_practice_draw_entries() to service_role;
revoke all on function public.admin_practice_draw_run(text, text) from public, anon, authenticated;
grant execute on function public.admin_practice_draw_run(text, text) to service_role;

-- ---------------------------------------------------------------------------
-- 4. Founding Member credits: 30 on the 1st of every month at 00:00 SAST, from 1 Dec 2026.
-- The job runs daily at 22:00 UTC (00:00 SAST) and grants once per member per SAST calendar month, so a missed run
-- catches up the next day and a repeat run changes nothing.
-- ---------------------------------------------------------------------------
create unique index if not exists credit_ledger_founding_monthly_once
  on public.credit_ledger (user_id, ref_id) where kind = 'grant' and ref_id like 'founding_monthly:%';

create or replace function public.grant_founding_monthly_credits()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_month text := to_char(now() at time zone 'Africa/Johannesburg', 'YYYY-MM');
  v_n integer;
begin
  if now() < timestamptz '2026-12-01 00:00:00+02' then return 0; end if;
  insert into public.credit_ledger (user_id, kind, credits, feature, ref_id, reason)
  select p.id, 'grant', 30, null, 'founding_monthly:' || v_month, 'Founding Member monthly credits'
  from public.profiles p
  where p.founding_number is not null
    and p.role <> 'admin'
    and not p.is_banned
    and coalesce(p.is_ai_participant, false) = false
  on conflict (user_id, ref_id) where kind = 'grant' and ref_id like 'founding_monthly:%' do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.grant_founding_monthly_credits() from public, anon, authenticated;
grant execute on function public.grant_founding_monthly_credits() to service_role;

select cron.unschedule('founding-monthly-credits') where exists (select 1 from cron.job where jobname = 'founding-monthly-credits');
select cron.schedule('founding-monthly-credits', '0 22 * * *', $$select public.grant_founding_monthly_credits()$$);

-- ---------------------------------------------------------------------------
-- 5. Launch-day email: 09:00 SAST (07:00 UTC) on 1 Dec, a retry, and a next-day pass for anyone the free-plan cap held back.
-- ---------------------------------------------------------------------------
select cron.unschedule('founding-launch-day-email') where exists (select 1 from cron.job where jobname = 'founding-launch-day-email');
select cron.schedule('founding-launch-day-email', '0,10,20,30 7 1 12 *',
  $$select public.invoke_cron('/api/cron/founding-sequence?campaign=founding-launch-day-1&limit=90')$$);
select cron.unschedule('founding-launch-day-email-rest') where exists (select 1 from cron.job where jobname = 'founding-launch-day-email-rest');
select cron.schedule('founding-launch-day-email-rest', '0 7 2 12 *',
  $$select public.invoke_cron('/api/cron/founding-sequence?campaign=founding-launch-day-1&limit=90')$$);

insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-11-30-r27-launch-day-draw-referral', now(), '/terms'),
  ('privacy', '2026-11-30-r27-launch-day-draw-referral', now(), '/privacy')
on conflict (kind, version) do nothing;

-- Launch-day email recipients: every Founding Member (a message about their own membership), minus unsubscribes and
-- privacy requests, minus anyone already sent this campaign. [attorney review] sent regardless of marketing_opt_in.
create or replace function public.founding_launch_recipients(p_campaign text)
returns table (recipient_email text, recipient_name text, is_member boolean)
language sql stable security definer set search_path = public, auth, pg_temp as $$
  select lower(u.email), coalesce(nullif(p.display_name, ''), p.username), true
  from public.profiles p join auth.users u on u.id = p.id
  where p.founding_number is not null
    and p.role <> 'admin'
    and not p.is_banned
    and coalesce(p.is_ai_participant, false) = false
    and u.email is not null
    and not exists (select 1 from public.waitlist_unsubscribes w where w.email = lower(u.email))
    and not exists (select 1 from public.privacy_requests r where lower(r.email) = lower(u.email))
    and not exists (select 1 from public.founding_campaign_sends s
                    where s.email = lower(u.email) and s.campaign = p_campaign and s.status = 'sent')
  order by p.founding_number;
$$;
revoke all on function public.founding_launch_recipients(text) from public, anon, authenticated;
grant execute on function public.founding_launch_recipients(text) to service_role;
