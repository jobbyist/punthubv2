-- Owner decision, 5 December 2026: two new rewards, and 5 to 10 PuntPoints per pick depending on the fixture.

-- 1. Points value per fixture: 5 to 10 from the competition and how big the teams are. Never from results or odds.
create or replace function public.fixture_pick_points(p_sport text, p_competition text, p_home text, p_away text)
returns smallint language sql immutable set search_path = pg_catalog as $fn$
  with big as (
    select count(*)::int as n from unnest(array[p_home, p_away]) as t(name)
    where lower(t.name) !~ '\y(women|ladies|u[0-9]{2}|reserves)\y'
      and lower(t.name) ~ '^(arsenal|chelsea|liverpool|manchester city|man city|manchester united|man united|man utd|tottenham|spurs|real madrid|barcelona|atletico madrid|atlético madrid|bayern|borussia dortmund|paris saint[- ]germain|paris sg|psg|inter|inter milan|ac milan|milan|juventus|napoli|kaizer chiefs|orlando pirates|mamelodi sundowns|south africa|bafana bafana)( fc| münchen| munich| hotspur)?$'
  ), base as (
    select case
      when p_competition = 'UEFA Champions League' then 7
      when p_competition in ('Premier League', 'Betway Premiership', 'La Liga', 'Serie A', 'Bundesliga', 'Ligue 1',
        'UEFA Europa League', 'CAF Champions League', 'FA Cup', 'Bafana Bafana friendlies') then 6
      else 5
    end as v
  )
  select (case
    when p_sport <> 'soccer' then 5
    when big.n >= 2 then 10
    else least(10, base.v + big.n)
  end)::smallint
  from big, base
$fn$;

alter table public.fixtures add column if not exists pick_points smallint not null default 5
  check (pick_points between 5 and 10);

create or replace function private.set_fixture_pick_points()
returns trigger language plpgsql set search_path = public, pg_temp as $fn$
begin
  new.pick_points := public.fixture_pick_points(new.sport, new.competition, new.home, new.away);
  return new;
end $fn$;

drop trigger if exists fixtures_set_pick_points on public.fixtures;
create trigger fixtures_set_pick_points before insert or update of sport, competition, home, away, pick_points
  on public.fixtures for each row execute function private.set_fixture_pick_points();

update public.fixtures set pick_points = public.fixture_pick_points(sport, competition, home, away)
where pick_points is distinct from public.fixture_pick_points(sport, competition, home, away);

-- 2. A pick earns 2 when locked and (fixture value - 2) when it settles, won or lost. The settlement part only
-- follows a pick that earned the lock award, so the limit of 10 picks a day covers both.
create or replace function public.settlement_award_points()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_user uuid;
  v_value smallint;
begin
  if new.result in ('won', 'lost') then
    begin
      select p.user_id, f.pick_points into v_user, v_value
      from public.predictions p join public.fixtures f on f.id = p.fixture_id
      where p.id = new.prediction_id;
      if exists (select 1 from public.puntpoints_ledger l
                 where l.user_id = v_user and l.rule_code = 'pick_locked' and l.kind = 'award'
                   and l.ref_id = new.prediction_id::text) then
        perform public.award_points(v_user, 'pick_settled', new.prediction_id::text, v_value - 2);
      end if;
    exception when others then
      raise warning 'puntpoints award failed: %', sqlerrm;
    end;
  end if;
  return new;
end $fn$;

-- 3. New rewards, and credit rewards now add the credits when the redemption is fulfilled.
alter table public.rewards add column if not exists credit_amount integer check (credit_amount between 1 and 500);
update public.rewards set credit_amount = case code when 'credits-10' then 10 when 'credits-25' then 25 when 'credits-50' then 50 end
where code in ('credits-10', 'credits-25', 'credits-50');

insert into public.rewards (code, title, description, kind, category, points_cost, face_value_cents, credit_amount,
  active, requires_approval, fulfilment, sort, terms, funded_by)
values
  ('ott-r10', 'OTT voucher R10', 'R10 OTT voucher, emailed as a code you can use at participating OTT merchants.',
   'retail_voucher', 'ott_voucher', 3000, 1000, null, true, true, 'code', 9,
   'Delivered by email within 2 working days. OTT terms apply. No cash value from Puntr.', 'puntr'),
  ('credits-5', '5 Pay-As-You-Go credits', 'Five Puntr credits.', 'perk', 'credit_pack', 1500, null, 5, true, true,
   'credits', 19, 'Added to your wallet. Credits cannot be sent to others or exchanged for cash.', 'puntr')
on conflict (code) do nothing;

create or replace function private.grant_redeemed_credits()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $fn$
declare
  v_amount integer;
begin
  select credit_amount into v_amount from public.rewards where id = new.reward_id and fulfilment = 'credits';
  if v_amount is not null and not exists (
    select 1 from public.credit_ledger where user_id = new.user_id and ref_id = 'redemption:' || new.id::text
  ) then
    insert into public.credit_ledger (user_id, kind, credits, ref_id, reason, admin_id)
    values (new.user_id, 'grant', v_amount, 'redemption:' || new.id::text, 'PuntPoints reward', new.admin_id);
  end if;
  return new;
end $fn$;

drop trigger if exists redemptions_grant_credits on public.redemptions;
create trigger redemptions_grant_credits after update of status on public.redemptions
  for each row when (new.status = 'fulfilled' and old.status is distinct from 'fulfilled')
  execute function private.grant_redeemed_credits();

insert into public.notice_versions (kind, version, effective_at, url)
values ('terms', '2026-12-05-pick-points', now(), '/terms'), ('privacy', '2026-12-05-pick-points', now(), '/privacy')
on conflict (kind, version) do nothing;
