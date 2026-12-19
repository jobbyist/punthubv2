-- The winner email names the retailers as "OTT, Takealot or Mr D" (not "OTT, Takealot, Mr D").
create or replace function public.giveaway_voucher_list(p_options text[])
returns text language sql immutable set search_path = public, pg_temp as $$
  select regexp_replace(string_agg(public.giveaway_voucher_label(o), ', ' order by ord), ', ([^,]*)$', ' or \1')
  from unnest(p_options) with ordinality as x(o, ord);
$$;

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
        public.giveaway_voucher_list(g.prize_options)),
      '![How the voucher reaches you: pick it on Mini-Leagues, then get the code in the app and by email](/newsroom/sections/giveaway-voucher-2.png)',
      'Vouchers have no cash value from Puntr and are used under the retailer''s own terms. Puntr never takes bets.'));
  return jsonb_build_object('winner_user_id', v_winner, 'username', v_name, 'email', v_email, 'entries_total', v_total);
end $$;
revoke all on function public.admin_run_giveaway_draw(uuid, text, text) from public, anon;
grant execute on function public.admin_run_giveaway_draw(uuid, text, text) to authenticated, service_role;
