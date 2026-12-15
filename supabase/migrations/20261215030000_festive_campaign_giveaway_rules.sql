-- The public festive campaign summary also carries the open giveaway's entry rules, so the page can explain them.
drop function if exists public.festive_campaign_public();
create or replace function public.festive_campaign_public()
returns table(name text, invite_code text, members integer, starts_at timestamptz, ends_at timestamptz,
  giveaway_open boolean, prize_label text, prize_value_cap_rand integer,
  min_picks integer, tier2_members integer, tier3_members integer)
language sql stable security definer set search_path = public as $$
  select f.name, f.invite_code, f.members, f.starts_at, f.ends_at,
    (g.month_start is not null), g.prize_label, g.prize_value_cap_rand,
    g.min_picks, g.tier2_members, g.tier3_members
  from public.festive_league_public() f
  left join lateral (select * from public.giveaways x where x.status = 'open' order by x.month_start desc limit 1) g on true;
$$;
revoke all on function public.festive_campaign_public() from public;
grant execute on function public.festive_campaign_public() to anon, authenticated, service_role;
