-- Monthly Mini-League giveaway: retail vouchers (owner decision, 19 Dec 2026).
-- The winner picks one voucher from the giveaway's retailers (OTT, Takealot or Mr D by default), worth the
-- giveaway's value (R250). An admin sends the code from Admin > Mini-Leagues & Growth > Giveaway; the winner
-- gets it in the app and by email. Puntr funds the voucher. Rules are on /terms (version 2026-12-19-giveaway-vouchers).

-- 1. Retailers per giveaway.
alter table public.giveaways add column if not exists prize_options text[] not null default array['ott','takealot','mrd'];
alter table public.giveaways drop constraint if exists giveaways_prize_options_check;
alter table public.giveaways add constraint giveaways_prize_options_check
  check (cardinality(prize_options) >= 1 and prize_options <@ array['ott','takealot','mrd']::text[]);
alter table public.giveaways alter column prize_label set default 'OTT, Takealot or Mr D voucher';

update public.giveaways
   set prize_options = array['ott','takealot','mrd'],
       prize_label = 'OTT, Takealot or Mr D voucher',
       title = 'January 2027 Mini-League voucher',
       note = 'Puntr-funded. Winner picks a R250 OTT, Takealot or Mr D voucher (owner, 19 Dec 2026).',
       updated_at = now()
 where month_start = date '2027-01-01' and status <> 'drawn';

-- 2. The winner's pick and the code sent.
alter table public.giveaway_draws
  add column if not exists voucher_choice text check (voucher_choice is null or voucher_choice in ('ott','takealot','mrd')),
  add column if not exists chosen_at timestamptz,
  add column if not exists voucher_code text check (voucher_code is null or char_length(voucher_code) between 4 and 120),
  add column if not exists voucher_sent_at timestamptz,
  add column if not exists voucher_sent_by uuid references public.profiles(id) on delete set null;

create or replace function public.giveaway_voucher_label(p_choice text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select case p_choice when 'ott' then 'OTT' when 'takealot' then 'Takealot' when 'mrd' then 'Mr D' else p_choice end;
$$;

-- 3. The draw now tells the winner (in the app and by email) and asks them to pick their voucher.
create or replace function public.admin_run_giveaway_draw(p_giveaway uuid, p_witness text, p_note text default null)
returns jsonb language plpgsql security definer set search_path to 'public','auth' as $$
declare g giveaways; v_legal text; v_total int; v_snap jsonb; v_winner uuid; v_name text; v_email text; v_month text;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if length(trim(coalesce(p_witness,''))) < 2 then raise exception 'witness_required'; end if;
  select * into g from giveaways where id = p_giveaway for update;
  if not found then raise exception 'not_found'; end if;
  if g.status = 'drawn' then raise exception 'already_drawn'; end if;
  if g.status not in ('open','closed') then raise exception 'not_open'; end if;
  select status into v_legal from legal_review_items where id = g.legal_item_id;
  if v_legal is distinct from 'approved' then raise exception 'legal_not_approved'; end if;
  if now() < (g.month_start + interval '1 month')::timestamptz then raise exception 'month_not_over'; end if;

  select coalesce(sum(c.entries),0)::int, coalesce(jsonb_agg(jsonb_build_object('user_id',c.user_id,'username',c.username,'picks',c.settled_picks,'league_size',c.best_league_size,'entries',c.entries)),'[]'::jsonb)
    into v_total, v_snap from public.giveaway_entries_calc(p_giveaway) c where not c.excluded;
  if v_total = 0 then raise exception 'no_entries'; end if;

  -- Weighted random draw (Efraimidis-Spirakis): smallest -ln(u)/entries wins.
  select c.user_id, c.username into v_winner, v_name from public.giveaway_entries_calc(p_giveaway) c
    where not c.excluded order by -ln(1.0 - random()) / c.entries limit 1;
  select u.email into v_email from auth.users u where u.id = v_winner;

  insert into giveaway_draws (giveaway_id, witness, note, entries_total, snapshot, winner_user_id)
    values (p_giveaway, trim(p_witness), nullif(trim(coalesce(p_note,'')),''), v_total, v_snap, v_winner);
  update giveaways set status = 'drawn', updated_at = now() where id = p_giveaway;

  v_month := to_char(g.month_start, 'FMMonth YYYY');
  perform public.enqueue_personalized_notification(
    v_winner, 'giveaway-win:' || p_giveaway, 'giveaway_win', 'account',
    format('You won the %s Mini-League giveaway', v_month),
    format('Pick your R%s voucher on Mini-Leagues and we will send you the code.', g.prize_value_cap_rand),
    '/leagues#giveaway-win',
    jsonb_build_object('email_cta_label', 'Pick my voucher', 'source', 'giveaway'), now(),
    format('You won the %s Mini-League giveaway', v_month),
    concat_ws(E'\n\n',
      format('Congratulations! You were drawn as the winner of the %s Mini-League giveaway.', v_month),
      '![Monthly Mini-League giveaway: the winner picks a R250 OTT, Takealot or Mr D voucher](/newsroom/sections/giveaway-voucher-1.png)',
      format('Your prize is one R%s voucher from %s. Open Mini-Leagues on Puntr and pick the one you want. We send the code once you have picked.',
        g.prize_value_cap_rand,
        (select string_agg(public.giveaway_voucher_label(o), ', ' order by ord) from unnest(g.prize_options) with ordinality as x(o, ord))),
      '![How the voucher reaches you: pick it on Mini-Leagues, then get the code in the app and by email](/newsroom/sections/giveaway-voucher-2.png)',
      'Vouchers have no cash value from Puntr and are used under the retailer''s own terms. Puntr never takes bets.'));
  return jsonb_build_object('winner_user_id', v_winner, 'username', v_name, 'email', v_email, 'entries_total', v_total);
end $$;
revoke all on function public.admin_run_giveaway_draw(uuid, text, text) from public, anon;
grant execute on function public.admin_run_giveaway_draw(uuid, text, text) to authenticated, service_role;

-- 4. Winner view: the winner's latest draw. Nothing for anyone else.
create or replace function public.my_giveaway_win()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'draw_id', d.id, 'month_start', g.month_start, 'value_rand', g.prize_value_cap_rand,
    'options', to_jsonb(g.prize_options), 'choice', d.voucher_choice,
    'status', case when d.voucher_sent_at is not null then 'sent' when d.voucher_choice is not null then 'chosen' else 'pick' end,
    'voucher_code', case when d.voucher_sent_at is not null then d.voucher_code end)
  from public.giveaway_draws d join public.giveaways g on g.id = d.giveaway_id
  where d.winner_user_id = auth.uid() and d.drawn_at > now() - interval '120 days'
  order by d.drawn_at desc limit 1;
$$;
revoke all on function public.my_giveaway_win() from public, anon;
grant execute on function public.my_giveaway_win() to authenticated;

create or replace function public.choose_giveaway_voucher(p_draw uuid, p_choice text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare d public.giveaway_draws; g public.giveaways; v_first boolean;
begin
  select * into d from public.giveaway_draws where id = p_draw for update;
  if d.id is null or d.winner_user_id is distinct from auth.uid() then return jsonb_build_object('status', 'not_winner'); end if;
  select * into g from public.giveaways where id = d.giveaway_id;
  if not (p_choice = any(g.prize_options)) then return jsonb_build_object('status', 'invalid'); end if;
  if d.voucher_sent_at is not null then return jsonb_build_object('status', 'sent'); end if;
  v_first := d.voucher_choice is null;
  update public.giveaway_draws set voucher_choice = p_choice, chosen_at = now() where id = p_draw;
  if v_first then
    insert into public.admin_notifications (kind, dedupe_key, title, body, severity, target_tab)
    values ('giveaway', 'giveaway-choice:' || p_draw,
      'Giveaway: voucher picked',
      format('@%s picked a R%s %s voucher. Send the code in Admin > Mini-Leagues & Growth > Giveaway.',
        (select username::text from public.profiles where id = d.winner_user_id), g.prize_value_cap_rand,
        public.giveaway_voucher_label(p_choice)),
      'info', 'growth')
    on conflict do nothing;
  end if;
  return jsonb_build_object('status', 'saved', 'choice', p_choice);
end;
$$;
revoke all on function public.choose_giveaway_voucher(uuid, text) from public, anon;
grant execute on function public.choose_giveaway_voucher(uuid, text) to authenticated;

-- 5. Admin sends the code. p_choice lets an admin record the pick when the winner told us another way.
create or replace function public.admin_giveaway_send_voucher(p_draw uuid, p_code text, p_choice text default null)
returns jsonb language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare d public.giveaway_draws; g public.giveaways; v_code text := btrim(coalesce(p_code, '')); v_choice text; v_label text;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select * into d from public.giveaway_draws where id = p_draw for update;
  if d.id is null or d.winner_user_id is null then return jsonb_build_object('status', 'not_found'); end if;
  if d.voucher_sent_at is not null then return jsonb_build_object('status', 'already_sent'); end if;
  select * into g from public.giveaways where id = d.giveaway_id;
  v_choice := coalesce(nullif(p_choice, ''), d.voucher_choice);
  if v_choice is null then return jsonb_build_object('status', 'no_choice'); end if;
  if not (v_choice = any(g.prize_options)) then return jsonb_build_object('status', 'invalid'); end if;
  if char_length(v_code) not between 4 and 120 then return jsonb_build_object('status', 'invalid_code'); end if;
  update public.giveaway_draws
     set voucher_choice = v_choice, chosen_at = coalesce(chosen_at, now()),
         voucher_code = v_code, voucher_sent_at = now(), voucher_sent_by = auth.uid()
   where id = p_draw;
  v_label := public.giveaway_voucher_label(v_choice);
  perform public.enqueue_personalized_notification(
    d.winner_user_id, 'giveaway-voucher:' || p_draw, 'giveaway_voucher', 'account',
    format('Your R%s %s voucher is here', g.prize_value_cap_rand, v_label),
    'Your giveaway voucher code is in your email and on Mini-Leagues.',
    '/leagues#giveaway-win',
    jsonb_build_object('email_cta_label', 'Open Mini-Leagues', 'source', 'giveaway'), now(),
    format('Your R%s %s voucher from Puntr', g.prize_value_cap_rand, v_label),
    concat_ws(E'\n\n',
      'Here is your prize from the monthly Mini-League giveaway.',
      '![Monthly Mini-League giveaway: the winner picks a R250 OTT, Takealot or Mr D voucher](/newsroom/sections/giveaway-voucher-1.png)',
      format('Your R%s %s voucher code: %s', g.prize_value_cap_rand, v_label, v_code),
      '![How the voucher reaches you: pick it on Mini-Leagues, then get the code in the app and by email](/newsroom/sections/giveaway-voucher-2.png)',
      format('Use it on %s''s own site or app under their voucher terms. Keep the code private: anyone with it can use it.', v_label),
      'Vouchers have no cash value from Puntr. Puntr never takes bets.'));
  return jsonb_build_object('status', 'sent');
end;
$$;
revoke all on function public.admin_giveaway_send_voucher(uuid, text, text) from public, anon;
grant execute on function public.admin_giveaway_send_voucher(uuid, text, text) to authenticated;

-- 6. Public summaries carry the retailers so the site can name them.
drop function if exists public.festive_campaign_public();
create function public.festive_campaign_public()
returns table(name text, invite_code text, members integer, starts_at timestamptz, ends_at timestamptz,
  giveaway_open boolean, prize_label text, prize_value_cap_rand integer,
  min_picks integer, tier2_members integer, tier3_members integer, prize_options text[])
language sql stable security definer set search_path = public as $$
  select f.name, f.invite_code, f.members, f.starts_at, f.ends_at,
    (g.month_start is not null), g.prize_label, g.prize_value_cap_rand,
    g.min_picks, g.tier2_members, g.tier3_members, g.prize_options
  from public.festive_league_public() f
  left join lateral (select * from public.giveaways x where x.status = 'open' order by x.month_start desc limit 1) g on true;
$$;
revoke all on function public.festive_campaign_public() from public;
grant execute on function public.festive_campaign_public() to anon, authenticated, service_role;

drop function if exists public.giveaway_public();
create function public.giveaway_public()
returns table(month_start date, prize_label text, prize_value_cap_rand integer, min_picks integer, tier2_members integer, tier3_members integer, prize_options text[])
language sql stable security definer set search_path to 'public' as $$
  select g.month_start, g.prize_label, g.prize_value_cap_rand, g.min_picks, g.tier2_members, g.tier3_members, g.prize_options
  from giveaways g where g.status = 'open' order by g.month_start desc limit 1;
$$;
revoke all on function public.giveaway_public() from public, anon;
grant execute on function public.giveaway_public() to authenticated, service_role;

-- 7. Terms version and counsel review.
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-19-giveaway-vouchers', now(), '/terms'),
  ('privacy', '2026-12-19-giveaway-vouchers', now(), '/privacy')
on conflict (kind, version) do nothing;

insert into public.legal_review_items (title, area, detail, source_ref, priority, status, sort_order)
select 'Monthly giveaway: retail vouchers (OTT, Takealot or Mr D, R250) and published rules',
  'Giveaway',
  'Owner decision 19 Dec 2026: the winner picks one R250 OTT, Takealot or Mr D voucher, funded by Puntr. Rules now on /terms (EN and AF, version 2026-12-19-giveaway-vouchers). Confirm CPA s36 and regulations (rules available, prize described, how and when the winner is told, 3-year records, no fee to enter), naming retailers without their endorsement, whether OTT should stay given it can fund betting accounts, and whether Simple score leagues should count.',
  'docs/legal-changelog.md 19 Dec 2026', 'high', 'open', 0
where not exists (select 1 from public.legal_review_items where title like 'Monthly giveaway: retail vouchers%');
