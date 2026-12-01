-- Puntr Marketing Command Centre: admin-managed marketing operations and ambassador programme.
create table if not exists public.marketing_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  channel text not null check (channel in ('instagram','facebook','x','whatsapp','youtube','telegram','website','email','other')),
  campaign_type text not null default 'organic',
  objective text not null default '',
  status text not null default 'draft' check (status in ('draft','scheduled','active','paused','completed','archived')),
  budget_amount numeric(12,2),
  budget_currency text not null default 'ZAR',
  starts_at timestamptz,
  ends_at timestamptz,
  destination_url text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  notes text not null default '',
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists marketing_campaigns_status_idx on public.marketing_campaigns(status, starts_at desc);

create table if not exists public.marketing_assets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  asset_type text not null default 'creative',
  channel text not null default 'all',
  storage_path text,
  external_url text,
  mime_type text,
  file_size bigint,
  attribution text not null default '',
  usage_instructions text not null default '',
  campaign_id uuid references public.marketing_campaigns(id) on delete set null,
  tags text[] not null default '{}',
  uploaded_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists marketing_assets_type_idx on public.marketing_assets(asset_type, created_at desc);

create table if not exists public.marketing_ambassadors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  email text,
  x_handle text,
  status text not null default 'prospect' check (status in ('prospect','invited','trial','active','paused','declined','completed')),
  source text not null default 'manual',
  trial_started_at date,
  trial_ends_at date,
  recurring_pro_commission numeric(5,2) not null default 15 check (recurring_pro_commission between 0 and 100),
  payg_commission numeric(5,2) not null default 10 check (payg_commission between 0 and 100),
  discount_code text,
  discount_max_redemptions integer not null default 100 check (discount_max_redemptions > 0),
  discount_redemptions integer not null default 0 check (discount_redemptions >= 0),
  referral_code text unique,
  payout_threshold_zar numeric(12,2) not null default 250,
  goals jsonb not null default '{"posts_per_month":12,"qualified_registrations":20,"pro_conversions":5,"community_contributions_per_week":5,"helpful_replies_per_week":10,"community_days_per_week":3}'::jsonb,
  notes text not null default '',
  agreement_status text not null default 'not_sent' check (agreement_status in ('not_sent','sent','accepted','declined')),
  activated_at timestamptz,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists marketing_ambassadors_status_idx on public.marketing_ambassadors(status, trial_ends_at);

create table if not exists public.marketing_ambassador_activity (
  id uuid primary key default gen_random_uuid(),
  ambassador_id uuid not null references public.marketing_ambassadors(id) on delete cascade,
  activity_date date not null default current_date,
  activity_type text not null check (activity_type in ('community_post','helpful_reply','discussion_started','event_participation','moderation_support','social_post','campaign_share','referral','other')),
  platform text not null default 'puntr_community',
  description text not null,
  evidence_url text,
  verified boolean not null default false,
  verified_by uuid,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists marketing_ambassador_activity_ambassador_date_idx on public.marketing_ambassador_activity(ambassador_id, activity_date desc);

create table if not exists public.marketing_links (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  link_type text not null default 'campaign',
  destination_url text not null,
  tracking_url text,
  campaign_id uuid references public.marketing_campaigns(id) on delete set null,
  ambassador_id uuid references public.marketing_ambassadors(id) on delete cascade,
  source text,
  medium text,
  campaign text,
  clicks bigint not null default 0,
  conversions bigint not null default 0,
  revenue_zar numeric(12,2) not null default 0,
  active boolean not null default true,
  notes text not null default '',
  created_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.marketing_email_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  audience text not null default 'consented_marketing_contacts',
  subject text not null default '',
  preview_text text not null default '',
  content text not null default '',
  status text not null default 'draft' check (status in ('draft','scheduled','sending','sent','paused','cancelled')),
  scheduled_at timestamptz,
  brevo_campaign_id text,
  sent_count integer not null default 0,
  open_count integer not null default 0,
  click_count integer not null default 0,
  notes text not null default '',
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketing_integrations (
  id uuid primary key default gen_random_uuid(),
  provider text not null unique,
  purpose text not null,
  status text not null default 'not_connected' check (status in ('not_connected','configured','connected','attention','not_applicable')),
  account_label text,
  last_checked_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  notes text not null default '',
  updated_by uuid,
  updated_at timestamptz not null default now()
);

create table if not exists public.marketing_work_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'marketing',
  status text not null default 'todo' check (status in ('todo','in_progress','blocked','done')),
  priority text not null default 'medium' check (priority in ('low','medium','high','critical')),
  due_date date,
  details text not null default '',
  completed_at timestamptz,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketing_keyword_research (
  id uuid primary key default gen_random_uuid(),
  keyword text not null,
  intent text not null default 'informational',
  topic_cluster text not null default '',
  target_url text,
  priority text not null default 'medium',
  status text not null default 'research',
  search_volume text,
  difficulty text,
  notes text not null default '',
  researched_at timestamptz not null default now(),
  created_by uuid
);

create table if not exists public.marketing_lighthouse_reports (
  id uuid primary key default gen_random_uuid(),
  report_month date not null,
  page_url text not null,
  performance_score integer,
  accessibility_score integer,
  best_practices_score integer,
  seo_score integer,
  report_url text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique(report_month,page_url)
);

-- Seed the core integration registry. No credentials or tokens are stored in this table.
insert into public.marketing_integrations(provider,purpose,status,notes) values
('meta_pixel','Meta Pixel events and conversion attribution','not_connected','Requires Pixel ID and consent-aware browser/server event implementation. Keep access tokens server-side.'),
('meta_ads','Instagram and Facebook campaign performance','not_connected','Use Meta Marketing API where approved; do not assume ad account API access from Pixel access.'),
('x','X profile, link and campaign analytics','not_connected','Use supported X API scopes or manually import campaign metrics; avoid scraping.'),
('brevo','Marketing email campaigns, lists and automation','not_connected','Marketing only. Consent, unsubscribe and suppression must be enforced.'),
('resend','Transactional and internal email','configured','Retained for transactional and internal operational email; separate from marketing consent.'),
('google_lighthouse','Monthly site quality reports','not_connected','Schedule Lighthouse CI or PageSpeed Insights checks and persist monthly results.'),
('keyword_ai','Keyword research assistant','not_connected','Connect a free-tier AI model through a server-side function with quotas, caching and audit logging.')
on conflict(provider) do nothing;

-- Keep all internal marketing records administrator-only.
do $$
declare t text;
begin
  foreach t in array array[
    'marketing_campaigns','marketing_assets','marketing_ambassadors','marketing_ambassador_activity',
    'marketing_links','marketing_email_campaigns','marketing_integrations','marketing_work_items',
    'marketing_keyword_research','marketing_lighthouse_reports'
  ] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon, authenticated',t);
    execute format('grant select, insert, update, delete on public.%I to authenticated',t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())',
      t || '_admin_all',t);
  end loop;
end $$;

-- Private marketing asset bucket; only admins may list/read/write.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('puntr-marketing','puntr-marketing',false,52428800,
  array['image/png','image/jpeg','image/webp','image/svg+xml','application/pdf','text/plain','text/markdown','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation','video/mp4'])
on conflict(id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists puntr_marketing_admin_select on storage.objects;
create policy puntr_marketing_admin_select on storage.objects for select to authenticated
using (bucket_id='puntr-marketing' and public.is_admin());
drop policy if exists puntr_marketing_admin_insert on storage.objects;
create policy puntr_marketing_admin_insert on storage.objects for insert to authenticated
with check (bucket_id='puntr-marketing' and public.is_admin());
drop policy if exists puntr_marketing_admin_update on storage.objects;
create policy puntr_marketing_admin_update on storage.objects for update to authenticated
using (bucket_id='puntr-marketing' and public.is_admin())
with check (bucket_id='puntr-marketing' and public.is_admin());
drop policy if exists puntr_marketing_admin_delete on storage.objects;
create policy puntr_marketing_admin_delete on storage.objects for delete to authenticated
using (bucket_id='puntr-marketing' and public.is_admin());

-- Any meaningful marketing record change creates an event against the Marketing Admin task,
-- which is already subscribed to by the Platform Updates realtime tracker.
create or replace function public.log_marketing_platform_update()
returns trigger language plpgsql security definer set search_path=public as $
declare task uuid := '3161d681-fbfe-4fb6-9677-e47449cc6ddd';
declare row_id text;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  row_id := coalesce(to_jsonb(new)->>'id',to_jsonb(old)->>'id');
  insert into public.platform_implementation_task_events(task_id,actor_id,event_type,detail)
  values(task,auth.uid(),'marketing_'||tg_table_name,
    jsonb_build_object('table',tg_table_name,'operation',tg_op,'record_id',row_id,'at',now()));
  update public.platform_implementation_tasks set updated_at=now() where id=task;
  if tg_op = 'DELETE' then return old; else return new; end if;
end $;
revoke all on function public.log_marketing_platform_update() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'marketing_campaigns','marketing_assets','marketing_ambassadors','marketing_ambassador_activity',
    'marketing_links','marketing_email_campaigns','marketing_integrations','marketing_work_items',
    'marketing_keyword_research','marketing_lighthouse_reports'
  ] loop
    execute format('drop trigger if exists %I on public.%I',t||'_platform_update',t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.log_marketing_platform_update()',t||'_platform_update',t);
  end loop;
end $$;

-- Realtime invalidation for the Marketing workspace.
do $$
declare t text;
begin
  foreach t in array array[
    'marketing_campaigns','marketing_assets','marketing_ambassadors','marketing_ambassador_activity',
    'marketing_links','marketing_email_campaigns','marketing_integrations','marketing_work_items',
    'marketing_keyword_research','marketing_lighthouse_reports'
  ] loop
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I',t);
    end if;
  end loop;
end $$;

grant usage, select on all sequences in schema public to authenticated;
