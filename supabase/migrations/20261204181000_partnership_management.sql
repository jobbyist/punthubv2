-- Bookmaker partnership management (prompt 5). The operator record stays in affiliate_partners;
-- these tables only add what it does not hold.

create table public.partnership_profiles (
  partner_id uuid primary key references public.affiliate_partners(id) on delete cascade,
  stage text not null default 'prospect' check (stage in ('prospect','initial_contact','interested','information_requested','proposal_sent','negotiation','agreement_pending','active_partner','renewal_due','declined_inactive')),
  tier text not null default 'none' check (tier in ('none','standard','featured','strategic')),
  licence_progress text not null default 'not_checked' check (licence_progress in ('not_checked','requested','under_review','not_accepted')),
  agreement_status text not null default 'none' check (agreement_status in ('none','drafting','sent','signed','expired','terminated')),
  contact_position text not null default '' check (length(contact_position) <= 120),
  objectives text[] not null default '{}',
  interests text[] not null default '{}',
  contract_start date,
  contract_end date,
  next_action text not null default '' check (length(next_action) <= 500),
  follow_up_date date,
  account_manager uuid references public.profiles(id) on delete set null,
  proposed_value_zar numeric(12,2) check (proposed_value_zar is null or proposed_value_zar >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (contract_end is null or contract_start is null or contract_end >= contract_start)
);
create index partnership_profiles_stage on public.partnership_profiles(stage);
create index partnership_profiles_manager on public.partnership_profiles(account_manager);

-- Files live in the private puntr-internal-documents bucket; a row may point at an Internal Docs file.
create table public.partnership_documents (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null default gen_random_uuid(),
  version integer not null default 1 check (version >= 1),
  partner_id uuid references public.affiliate_partners(id) on delete restrict,
  doc_type text not null check (doc_type in ('audience_report','media_kit','rate_card','inventory','affiliate_agreement','proposal','licence','signed_contract','campaign_report','invoice')),
  title text not null check (length(trim(title)) between 3 and 160),
  visibility text not null default 'internal' check (visibility in ('internal','external')),
  storage_path text not null check (length(storage_path) <= 300 and storage_path not like '%..%'),
  file_name text not null,
  file_size bigint,
  uploaded_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (group_id, version)
);
create index partnership_documents_partner on public.partnership_documents(partner_id, doc_type);

alter table public.marketing_campaigns
  add column if not exists commercial_value_zar numeric(12,2) check (commercial_value_zar is null or commercial_value_zar >= 0),
  add column if not exists value_status text not null default 'proposed' check (value_status in ('proposed','agreed')),
  add column if not exists renewal_reminder_date date;

-- Realised money only: an invoice or receipt reference is required. Proposed values never appear here.
create table public.partnership_revenue (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.affiliate_partners(id) on delete restrict,
  campaign_id uuid references public.marketing_campaigns(id) on delete set null,
  stream text not null check (stream in ('partnership','campaign','affiliate')),
  amount_zar numeric(12,2) not null check (amount_zar > 0),
  revenue_month date not null check (extract(day from revenue_month) = 1),
  status text not null default 'invoiced' check (status in ('invoiced','received','reversed')),
  reference text not null check (length(trim(reference)) between 3 and 120),
  recorded_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (partner_id, stream, reference)
);
create index partnership_revenue_month on public.partnership_revenue(revenue_month);
create index partnership_revenue_campaign on public.partnership_revenue(campaign_id);

do $$
declare t text;
begin
  foreach t in array array['partnership_profiles','partnership_documents','partnership_revenue'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t || '_admin_all', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function private.audit_partner_row()', t || '_audit', t);
  end loop;
end $$;

-- Playbet prospect, from information supplied by the owner. No surname, email, licence or terms.
update public.affiliate_partners set contact_name = 'Skhumbuzo', updated_at = now()
 where slug = 'playbet' and contact_name is null;
insert into public.partnership_profiles (partner_id, stage, contact_position, objectives, interests, next_action)
select id, 'information_requested', 'Marketing Manager',
       array['Brand awareness','South African market presence','Customer acquisition'],
       array['Directory listing','Sponsored placements','Performance marketing','Affiliate opportunities'],
       'Prepare verified media kit and tailored commercial proposal.'
  from public.affiliate_partners where slug = 'playbet'
on conflict (partner_id) do nothing;
