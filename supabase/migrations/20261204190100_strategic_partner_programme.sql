-- Strategic partner programme: authorisation register, creative requests, operator portal and data quarantine.

create table public.data_authorizations (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.affiliate_partners(id) on delete restrict,
  data_provider text not null check (length(trim(data_provider)) between 2 and 200),
  data_source text not null check (length(trim(data_source)) between 2 and 300),
  data_categories text[] not null default '{}' check (data_categories <@ array['outcome','historical_stat','pre_match','odds','derived']),
  permitted_fields text[] not null default '{}',
  authorised_purposes text not null default '' check (length(authorised_purposes) <= 2000),
  rights_evidence text not null default '' check (length(rights_evidence) <= 2000),
  allow_ingest boolean not null default false,
  allow_normalise boolean not null default false,
  allow_training boolean not null default false,
  allow_evaluation boolean not null default false,
  allow_combine boolean not null default false,
  allow_derived boolean not null default false,
  allow_commercial boolean not null default false,
  allow_retention_after boolean not null default false,
  allow_redistribution boolean not null default false,
  redistribution_restrictions text not null default '' check (length(redistribution_restrictions) <= 2000),
  territory text not null default '' check (length(territory) <= 200),
  retention_days integer check (retention_days is null or retention_days between 1 and 3650),
  effective_date date,
  expiry_date date,
  agreement_document_id uuid references public.partnership_documents(id) on delete restrict,
  agreement_version text not null default '' check (length(agreement_version) <= 60),
  status text not null default 'not_requested' check (status in ('not_requested','requested','under_legal_review','pending_signature','authorized','active_integration','suspended','expired','revoked')),
  revoked_at timestamptz,
  revocation_reason text not null default '' check (length(revocation_reason) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expiry_date is null or effective_date is null or expiry_date >= effective_date),
  -- No authorisation without a signed agreement on file, rights evidence, fields, categories and a start date.
  check (status not in ('authorized','active_integration') or (
    agreement_document_id is not null and length(trim(agreement_version)) > 0 and length(trim(rights_evidence)) > 0
    and effective_date is not null and cardinality(permitted_fields) > 0 and cardinality(data_categories) > 0 and allow_ingest)),
  check (status <> 'revoked' or length(trim(revocation_reason)) > 0)
);
create index data_authorizations_partner on public.data_authorizations(partner_id, status);

create table public.creative_requests (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.affiliate_partners(id) on delete restrict,
  campaign_id uuid references public.marketing_campaigns(id) on delete set null,
  title text not null check (length(trim(title)) between 3 and 160),
  brief text not null default '' check (length(brief) <= 4000),
  formats text not null default '' check (length(formats) <= 1000),
  billing text not null default 'included' check (billing in ('included','chargeable')),
  quote_zar numeric(12,2) check (quote_zar is null or quote_zar >= 0),
  quote_approved_on date,
  status text not null default 'briefed' check (status in ('briefed','in_production','awaiting_approval','approved','delivered','cancelled')),
  delivery_date date,
  files text not null default '' check (length(files) <= 2000),
  usage_rights text not null default '' check (length(usage_rights) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Chargeable work starts only after a written approval of the quote.
  check (billing = 'included' or status in ('briefed','cancelled') or (quote_zar is not null and quote_approved_on is not null))
);
create index creative_requests_partner on public.creative_requests(partner_id, status);

create table public.partner_interactions (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.affiliate_partners(id) on delete cascade,
  kind text not null check (kind in ('meeting','communication','planning','review','action_item','note')),
  happened_on date not null default current_date,
  summary text not null check (length(trim(summary)) between 3 and 4000),
  due_date date,
  done boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index partner_interactions_partner on public.partner_interactions(partner_id, happened_on desc);

create table public.partner_users (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  partner_id uuid not null references public.affiliate_partners(id) on delete cascade,
  created_at timestamptz not null default now(),
  disabled_at timestamptz
);
create index partner_users_partner on public.partner_users(partner_id);

do $$
declare t text;
begin
  foreach t in array array['data_authorizations','creative_requests','partner_interactions','partner_users'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t || '_admin_all', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function private.audit_partner_row()', t || '_audit', t);
  end loop;
end $$;
-- Authorisation history is kept.
revoke delete on public.data_authorizations from authenticated;

create table private.partner_ingest_keys (
  id uuid primary key default gen_random_uuid(),
  authorization_id uuid not null references public.data_authorizations(id) on delete cascade,
  key_hash text not null unique,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create table private.partner_data_batches (
  id uuid primary key default gen_random_uuid(),
  authorization_id uuid not null references public.data_authorizations(id) on delete restrict,
  partner_id uuid not null,
  provider text not null,
  source text not null,
  agreement_version text not null,
  received_at timestamptz not null default now(),
  accepted integer not null default 0,
  rejected integer not null default 0,
  duplicates integer not null default 0,
  reasons jsonb not null default '[]'
);
create table private.partner_data_records (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references private.partner_data_batches(id) on delete cascade,
  authorization_id uuid not null references public.data_authorizations(id) on delete restrict,
  data_class text not null,
  event_time timestamptz,
  payload jsonb not null,
  content_hash text not null,
  verification text not null check (verification in ('agrees','conflicts','unmatched','not_checked')),
  quality smallint not null check (quality between 0 and 100),
  excluded boolean not null default false,
  excluded_reason text,
  received_at timestamptz not null default now(),
  unique (authorization_id, content_hash)
);
create index partner_data_records_batch on private.partner_data_records(batch_id);
revoke all on private.partner_ingest_keys, private.partner_data_batches, private.partner_data_records from public, anon, authenticated;

-- Strategic Data Partner exists only while an authorisation does.
create or replace function private.guard_data_tier() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.tier = 'strategic_data' and not exists (select 1 from public.data_authorizations
      where partner_id = new.partner_id and status in ('authorized','active_integration')
        and (expiry_date is null or expiry_date >= current_date)) then
    raise exception 'Strategic Data Partner needs a signed, authorised data agreement';
  end if;
  return new;
end $$;
create trigger partnership_profiles_data_tier before insert or update of tier on public.partnership_profiles
  for each row execute function private.guard_data_tier();

create or replace function private.after_authorization_change() returns trigger
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if new.status in ('revoked','expired','suspended') then
    update private.partner_ingest_keys set revoked_at = now() where authorization_id = new.id and revoked_at is null;
  end if;
  if new.status = 'revoked' or (new.status = 'expired' and not new.allow_retention_after) then
    update private.partner_data_records set excluded = true, excluded_reason = 'authorisation ' || new.status
     where authorization_id = new.id and not excluded;
  end if;
  if new.status not in ('authorized','active_integration') and not exists (select 1 from public.data_authorizations
      where partner_id = new.partner_id and status in ('authorized','active_integration')) then
    update public.partnership_profiles set tier = 'sponsored', updated_at = now()
     where partner_id = new.partner_id and tier = 'strategic_data';
  end if;
  return null;
end $$;
create trigger data_authorizations_after after update on public.data_authorizations
  for each row execute function private.after_authorization_change();

create or replace function private.stamp_authorization() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at := now();
  if new.status = 'revoked' then new.revoked_at := coalesce(new.revoked_at, now()); end if;
  if tg_op = 'UPDATE' and old.status = 'revoked' and new.status <> 'revoked' then
    raise exception 'a revoked authorisation cannot be reopened; record a new one';
  end if;
  return new;
end $$;
create trigger data_authorizations_stamp before insert or update on public.data_authorizations
  for each row execute function private.stamp_authorization();

create or replace function private.admin_issue_ingest_key(p_authorization uuid) returns text
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare a public.data_authorizations; k text;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  select * into a from public.data_authorizations where id = p_authorization;
  if not found or a.status not in ('authorized','active_integration') then raise exception 'the authorisation is not authorised'; end if;
  k := 'pfk_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  update private.partner_ingest_keys set revoked_at = now() where authorization_id = a.id and revoked_at is null;
  insert into private.partner_ingest_keys (authorization_id, key_hash) values (a.id, encode(sha256(convert_to(k, 'UTF8')), 'hex'));
  perform private.log_partner_action('issue_ingest_key', a.partner_id, jsonb_build_object('authorization', a.id));
  return k;
end $$;

create or replace function private.partner_ingest(p_key_hash text, p_records jsonb) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare
  a public.data_authorizations; v_batch uuid; r jsonb; f jsonb; v_class text; v_reason text; v_hash text; v_check text; v_quality int;
  v_time timestamptz; v_fix record; ok int := 0; bad int := 0; dup int := 0; v_reasons jsonb := '[]'; i int := 0;
  today date := (now() at time zone 'Africa/Johannesburg')::date;
begin
  select d.* into a from private.partner_ingest_keys k join public.data_authorizations d on d.id = k.authorization_id
   where k.key_hash = p_key_hash and k.revoked_at is null;
  if not found then return jsonb_build_object('ok', false, 'error', 'unauthorised'); end if;
  if a.status <> 'active_integration' or not a.allow_ingest or not a.allow_normalise
     or a.effective_date > today or (a.expiry_date is not null and a.expiry_date < today) then
    return jsonb_build_object('ok', false, 'error', 'authorisation_not_active');
  end if;
  if jsonb_typeof(p_records) is distinct from 'array' or jsonb_array_length(p_records) not between 1 and 500 then
    return jsonb_build_object('ok', false, 'error', 'send 1 to 500 records');
  end if;
  if (select count(*) from private.partner_data_batches where authorization_id = a.id and received_at > now() - interval '1 hour') >= 60 then
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;
  insert into private.partner_data_batches (authorization_id, partner_id, provider, source, agreement_version)
  values (a.id, a.partner_id, a.data_provider, a.data_source, a.agreement_version) returning id into v_batch;
  for r in select value from jsonb_array_elements(p_records) loop
    i := i + 1; v_reason := null; v_check := 'not_checked'; v_quality := 50; v_time := null;
    v_class := r ->> 'class'; f := r -> 'fields';
    if v_class is null or not (v_class = any (a.data_categories)) then v_reason := 'data class not authorised';
    elsif jsonb_typeof(f) is distinct from 'object' or f = '{}'::jsonb or length(f::text) > 4000 then v_reason := 'invalid fields';
    elsif exists (select 1 from jsonb_each(f) e where not (e.key = any (a.permitted_fields))) then v_reason := 'field not permitted';
    elsif exists (select 1 from jsonb_each(f) e where jsonb_typeof(e.value) in ('object','array')) then v_reason := 'nested values are not accepted';
    elsif exists (select 1 from jsonb_each_text(f) e where e.key ~* '(email|phone|msisdn|account|stake|wager|payment|customer|user|id_number|address)' or e.value ~ '[^ @]+@[^ @]+\.[a-z]{2,}') then v_reason := 'personal or betting data is not accepted';
    else
      begin v_time := (r ->> 'event_time')::timestamptz; exception when others then v_reason := 'invalid event_time'; end;
      if v_reason is null and v_time is null then v_reason := 'event_time is required'; end if;
    end if;
    if v_reason is null and v_class = 'outcome' then
      if coalesce(f ->> 'home','') = '' or coalesce(f ->> 'away','') = '' or coalesce(f ->> 'home_score','') !~ '^[0-9]{1,2}$' or coalesce(f ->> 'away_score','') !~ '^[0-9]{1,2}$' or v_time > now() then
        v_reason := 'an outcome needs home, away, scores and a past event_time';
      else
        -- A comparison with verified results. A contributed score never changes a fixture.
        select home_score, away_score into v_fix from public.fixtures
         where status = 'finished' and lower(home) = lower(f ->> 'home') and lower(away) = lower(f ->> 'away')
           and kickoff_at between v_time - interval '36 hours' and v_time + interval '36 hours' limit 1;
        if not found then v_check := 'unmatched';
        elsif v_fix.home_score = (f ->> 'home_score')::int and v_fix.away_score = (f ->> 'away_score')::int then v_check := 'agrees'; v_quality := 100;
        else v_check := 'conflicts'; v_quality := 0; end if;
      end if;
    end if;
    if v_reason is not null then
      bad := bad + 1;
      if jsonb_array_length(v_reasons) < 50 then v_reasons := v_reasons || jsonb_build_object('record', i, 'reason', v_reason); end if;
      continue;
    end if;
    v_hash := encode(sha256(convert_to(v_class || '|' || v_time::text || '|' || f::text, 'UTF8')), 'hex');
    insert into private.partner_data_records (batch_id, authorization_id, data_class, event_time, payload, content_hash, verification, quality, excluded, excluded_reason)
    values (v_batch, a.id, v_class, v_time, f, v_hash, v_check, v_quality, v_check = 'conflicts', case when v_check = 'conflicts' then 'conflicts with a verified result' end)
    on conflict (authorization_id, content_hash) do nothing;
    if found then ok := ok + 1; else dup := dup + 1; end if;
  end loop;
  update private.partner_data_batches set accepted = ok, rejected = bad, duplicates = dup, reasons = v_reasons where id = v_batch;
  return jsonb_build_object('ok', true, 'batch', v_batch, 'accepted', ok, 'rejected', bad, 'duplicates', dup, 'reasons', v_reasons);
end $$;

create or replace function private.admin_data_batches(p_partner uuid) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  return coalesce((select jsonb_agg(x order by x.received_at desc) from (
    select b.id, b.authorization_id, b.provider, b.source, b.agreement_version, b.received_at, b.accepted, b.rejected, b.duplicates, b.reasons,
           (select count(*) from private.partner_data_records r where r.batch_id = b.id and r.excluded) as excluded,
           (select round(avg(quality)) from private.partner_data_records r where r.batch_id = b.id) as quality
      from private.partner_data_batches b where b.partner_id = p_partner order by b.received_at desc limit 50) x), '[]');
end $$;

create or replace function private.admin_purge_partner_data(p_authorization uuid) returns integer
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare p uuid; n integer;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  select partner_id into p from public.data_authorizations where id = p_authorization and status in ('revoked','expired');
  if not found then raise exception 'only revoked or expired data can be purged'; end if;
  delete from private.partner_data_records where authorization_id = p_authorization;
  get diagnostics n = row_count;
  perform private.log_partner_action('purge_partner_data', p, jsonb_build_object('authorization', p_authorization, 'records', n));
  return n;
end $$;

create or replace function private.admin_link_partner_user(p_partner uuid, p_email text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare u uuid;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  select p.id into u from auth.users x join public.profiles p on p.id = x.id where lower(x.email) = lower(trim(p_email));
  if u is null then raise exception 'no Puntr account uses that email yet; ask them to register first'; end if;
  if exists (select 1 from public.partner_users where user_id = u and partner_id <> p_partner) then raise exception 'that account already belongs to another operator'; end if;
  insert into public.partner_users (user_id, partner_id) values (u, p_partner)
  on conflict (user_id) do update set disabled_at = null;
end $$;

-- The operator portal. The operator is taken from the signed-in user only; no partner id is accepted.
create or replace function private.partner_portal(p_from date, p_to date) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_partner uuid; pr public.partnership_profiles; v_name text; v_signups int; out jsonb;
  today date := (now() at time zone 'Africa/Johannesburg')::date;
begin
  select partner_id into v_partner from public.partner_users where user_id = auth.uid() and disabled_at is null;
  if v_partner is null then return jsonb_build_object('state', 'not_linked'); end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then return jsonb_build_object('state', 'mfa_required'); end if;
  select * into pr from public.partnership_profiles where partner_id = v_partner;
  if not found or pr.tier not in ('sponsored','strategic_data') or pr.agreement_status <> 'signed'
     or (pr.contract_start is not null and pr.contract_start > today) or (pr.contract_end is not null and pr.contract_end < today) then
    return jsonb_build_object('state', 'not_entitled');
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then raise exception 'invalid period'; end if;
  select name into v_name from public.affiliate_partners where id = v_partner;
  out := jsonb_build_object('state', 'ok', 'partner', v_name, 'tier', pr.tier, 'from', p_from, 'to', p_to, 'contract_end', pr.contract_end,
    'campaigns', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'status', status, 'starts_at', starts_at, 'ends_at', ends_at) order by created_at desc)
        from public.marketing_campaigns where partner_id = v_partner), '[]'));
  if pr.portal_analytics then
    select count(*) into v_signups from public.signup_attribution a join public.profiles p on p.id = a.user_id
     where (p.created_at at time zone 'Africa/Johannesburg')::date between p_from and p_to
       and a.last_campaign in (select code from public.marketing_campaigns where partner_id = v_partner and code is not null)
       and a.last_at >= p.created_at - interval '30 days';
    out := out || jsonb_build_object(
      'totals', (select jsonb_build_object('impressions', coalesce(sum(impressions),0), 'clicks', coalesce(sum(clicks),0), 'unique_clickers', coalesce(sum(unique_clickers),0))
          from public.partner_daily_stats where partner_id = v_partner and day between p_from and p_to),
      'daily', coalesce((select jsonb_agg(x order by x.day) from (select day, sum(impressions) impressions, sum(clicks) clicks from public.partner_daily_stats
          where partner_id = v_partner and day between p_from and p_to group by day) x), '[]'),
      'registrations', case when v_signups between 1 and 4 then '<5' else v_signups::text end,
      'confirmed', (select jsonb_build_object('registrations', sum(registrations), 'periods', count(*)) from public.partner_conversions
          where partner_id = v_partner and period_start >= p_from and period_end <= p_to));
  end if;
  if pr.portal_reports then
    out := out || jsonb_build_object('reports', coalesce((select jsonb_agg(month order by month desc) from public.partner_reports where partner_id = v_partner and status = 'sent'), '[]'));
  end if;
  if pr.portal_intelligence then
    out := out || jsonb_build_object('standings', coalesce((select jsonb_agg(x) from (select competition, position, team, played, points, goal_diff from public.league_standings order by competition, position limit 400) x), '[]'));
  end if;
  insert into public.admin_audit_log (actor_id, action, partner_id, detail) values (auth.uid(), 'partner_portal_view', v_partner, jsonb_build_object('from', p_from, 'to', p_to));
  return out;
end $$;

create or replace function public.admin_issue_ingest_key(p_authorization uuid) returns text language sql security invoker set search_path = public, private, pg_temp as $$ select private.admin_issue_ingest_key($1) $$;
create or replace function public.admin_data_batches(p_partner uuid) returns jsonb language sql security invoker set search_path = public, private, pg_temp as $$ select private.admin_data_batches($1) $$;
create or replace function public.admin_purge_partner_data(p_authorization uuid) returns integer language sql security invoker set search_path = public, private, pg_temp as $$ select private.admin_purge_partner_data($1) $$;
create or replace function public.admin_link_partner_user(p_partner uuid, p_email text) returns void language sql security invoker set search_path = public, private, pg_temp as $$ select private.admin_link_partner_user($1,$2) $$;
create or replace function public.partner_portal(p_from date, p_to date) returns jsonb language sql security invoker set search_path = public, private, pg_temp as $$ select private.partner_portal($1,$2) $$;
create or replace function public.partner_ingest(p_key_hash text, p_records jsonb) returns jsonb language sql security invoker set search_path = public, private, pg_temp as $$ select private.partner_ingest($1,$2) $$;

revoke all on function
  private.admin_issue_ingest_key(uuid), public.admin_issue_ingest_key(uuid), private.admin_data_batches(uuid), public.admin_data_batches(uuid),
  private.admin_purge_partner_data(uuid), public.admin_purge_partner_data(uuid), private.admin_link_partner_user(uuid,text), public.admin_link_partner_user(uuid,text),
  private.partner_portal(date,date), public.partner_portal(date,date), private.partner_ingest(text,jsonb), public.partner_ingest(text,jsonb),
  private.guard_data_tier(), private.after_authorization_change(), private.stamp_authorization()
from public, anon, authenticated;
grant execute on function
  private.admin_issue_ingest_key(uuid), public.admin_issue_ingest_key(uuid), private.admin_data_batches(uuid), public.admin_data_batches(uuid),
  private.admin_purge_partner_data(uuid), public.admin_purge_partner_data(uuid), private.admin_link_partner_user(uuid,text), public.admin_link_partner_user(uuid,text),
  private.partner_portal(date,date), public.partner_portal(date,date)
to authenticated, service_role;
grant execute on function private.partner_ingest(text,jsonb), public.partner_ingest(text,jsonb) to service_role;

-- Daily: lapse expired authorisations and apply each agreement's raw-data retention period.
create or replace function private.expire_data_authorizations() returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  update public.data_authorizations set status = 'expired'
   where status in ('authorized','active_integration','suspended') and expiry_date < (now() at time zone 'Africa/Johannesburg')::date;
  delete from private.partner_data_records r using public.data_authorizations a
   where a.id = r.authorization_id and a.retention_days is not null and r.received_at < now() - make_interval(days => a.retention_days);
end $$;
revoke all on function private.expire_data_authorizations() from public, anon, authenticated;
select cron.schedule('partner-data-expiry', '40 1 * * *', 'select private.expire_data_authorizations()');
