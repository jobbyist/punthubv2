-- Purchase receipts (owner, 5 December 2026): one numbered receipt per paid purchase, an in-app and push
-- notification for it, and an email with the PDF once receipt emails are approved.
create sequence if not exists public.payment_receipt_seq start 1001;

create table if not exists public.payment_receipts (
  id uuid primary key default gen_random_uuid(),
  receipt_no text not null unique default ('PR-' || lpad(nextval('public.payment_receipt_seq')::text, 6, '0')),
  user_id uuid not null references public.profiles (id) on delete restrict,
  source text not null check (source in ('credit_pack', 'pro', 'annual_pass')),
  source_ref text not null,
  item text not null,
  credits integer check (credits is null or credits > 0),
  amount_cents integer not null check (amount_cents >= 0),
  provider_ref text,
  paid_at timestamptz not null,
  email_status text not null default 'pending' check (email_status in ('pending', 'sending', 'sent', 'failed', 'skipped')),
  email_attempts integer not null default 0,
  email_claimed_at timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (source, source_ref)
);
create index if not exists payment_receipts_user_idx on public.payment_receipts (user_id, paid_at desc);
create index if not exists payment_receipts_email_idx on public.payment_receipts (email_status, created_at);
alter table public.payment_receipts enable row level security;
drop policy if exists payment_receipts_own_select on public.payment_receipts;
create policy payment_receipts_own_select on public.payment_receipts
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke all on public.payment_receipts from anon, authenticated;
grant select on public.payment_receipts to authenticated;
grant select, insert, update on public.payment_receipts to service_role;
grant usage on sequence public.payment_receipt_seq to service_role;

-- Receipt emails stay off until the owner has approved a screenshot of the email.
insert into public.app_settings (key, value) values ('receipt_emails_enabled', 'false')
on conflict (key) do nothing;

create or replace function public.record_payment_receipt(
  p_user uuid, p_source text, p_ref text, p_item text, p_credits integer,
  p_amount_cents integer, p_provider_ref text, p_paid_at timestamptz
) returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid;
begin
  insert into public.payment_receipts (user_id, source, source_ref, item, credits, amount_cents, provider_ref, paid_at)
  values (p_user, p_source, p_ref, p_item, p_credits, p_amount_cents, p_provider_ref, coalesce(p_paid_at, now()))
  on conflict (source, source_ref) do nothing
  returning id into v_id;
  if v_id is null then return null; end if;
  begin
    perform public.enqueue_personalized_notification(
      p_user, 'receipt:' || v_id, 'purchase_receipt', 'account', 'Payment received',
      p_item || ': R' || to_char(p_amount_cents / 100.0, 'FM999990.00') || '. Your receipt is in your Wallet.',
      '/wallet'
    );
  exception when others then
    raise warning 'receipt notification failed for %: %', v_id, sqlerrm;
  end;
  return v_id;
end;
$$;
revoke all on function public.record_payment_receipt(uuid, text, text, text, integer, integer, text, timestamptz) from public, anon, authenticated;
grant execute on function public.record_payment_receipt(uuid, text, text, text, integer, integer, text, timestamptz) to service_role;

-- A failing receipt must never undo a paid purchase, so every trigger swallows and logs its own errors.
create or replace function public.receipt_from_payment_order()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'paid' and old.status is distinct from 'paid' then
    begin
      perform public.record_payment_receipt(new.user_id, 'credit_pack', new.id::text,
        case new.pack when 'starter' then 'Starter Pack' when 'matchday' then 'Standard Pack' else 'Season Pack' end
          || ' (' || new.credits || ' credits)',
        new.credits, new.amount_cents, new.pf_payment_id, new.paid_at);
    exception when others then raise warning 'receipt failed for order %: %', new.id, sqlerrm;
    end;
  end if;
  return new;
end;
$$;
drop trigger if exists payment_orders_receipt on public.payment_orders;
create trigger payment_orders_receipt after update of status on public.payment_orders
  for each row execute function public.receipt_from_payment_order();

create or replace function public.receipt_from_pro_payment()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_user uuid;
begin
  begin
    select user_id into v_user from public.pro_subscriptions where id = new.subscription_id;
    perform public.record_payment_receipt(v_user, 'pro', new.pf_payment_id, 'Puntr Pro (one month)',
      null, new.amount_cents, new.pf_payment_id, new.paid_at);
  exception when others then raise warning 'receipt failed for pro payment %: %', new.pf_payment_id, sqlerrm;
  end;
  return new;
end;
$$;
drop trigger if exists pro_payments_receipt on public.pro_payments;
create trigger pro_payments_receipt after insert on public.pro_payments
  for each row execute function public.receipt_from_pro_payment();

create or replace function public.receipt_from_annual_pass()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'paid' and (tg_op = 'INSERT' or old.status is distinct from 'paid') and coalesce(new.amount_cents, 0) > 0 then
    begin
      perform public.record_payment_receipt(new.user_id, 'annual_pass', new.user_id::text, 'Annual Pass (12 months of Puntr Pro)',
        null, new.amount_cents, new.payment_reference, new.paid_at);
    exception when others then raise warning 'receipt failed for annual pass %: %', new.user_id, sqlerrm;
    end;
  end if;
  return new;
end;
$$;
drop trigger if exists annual_pass_receipt on public.annual_pass_claims;
create trigger annual_pass_receipt after insert or update of status on public.annual_pass_claims
  for each row execute function public.receipt_from_annual_pass();

-- Claim pending receipt emails; a claim older than 15 minutes is retried, at most 5 times.
create or replace function public.claim_receipt_emails(p_limit integer)
returns setof public.payment_receipts language sql security definer set search_path = public, pg_temp as $$
  update public.payment_receipts r set email_status = 'sending', email_claimed_at = now(), email_attempts = r.email_attempts + 1
  where r.id in (
    select id from public.payment_receipts
    where coalesce((select value = 'true' from public.app_settings where key = 'receipt_emails_enabled'), false)
      and email_attempts < 5
      and (email_status in ('pending', 'failed') or (email_status = 'sending' and email_claimed_at < now() - interval '15 minutes'))
    order by created_at limit greatest(1, least(coalesce(p_limit, 10), 25))
    for update skip locked)
  returning r.*;
$$;
revoke all on function public.claim_receipt_emails(integer) from public, anon, authenticated;
grant execute on function public.claim_receipt_emails(integer) to service_role;

select cron.unschedule('receipt-emails') where exists (select 1 from cron.job where jobname = 'receipt-emails');
select cron.schedule('receipt-emails', '*/10 * * * *', $$select public.invoke_cron('/api/cron/receipt-emails')$$);

-- Past paid purchases get their receipt now (owner approved, 5 December 2026).
select public.record_payment_receipt(o.user_id, 'credit_pack', o.id::text,
  case o.pack when 'starter' then 'Starter Pack' when 'matchday' then 'Standard Pack' else 'Season Pack' end || ' (' || o.credits || ' credits)',
  o.credits, o.amount_cents, o.pf_payment_id, o.paid_at)
from public.payment_orders o where o.status = 'paid';
select public.record_payment_receipt(s.user_id, 'pro', p.pf_payment_id, 'Puntr Pro (one month)', null, p.amount_cents, p.pf_payment_id, p.paid_at)
from public.pro_payments p join public.pro_subscriptions s on s.id = p.subscription_id;
select public.record_payment_receipt(c.user_id, 'annual_pass', c.user_id::text, 'Annual Pass (12 months of Puntr Pro)', null, c.amount_cents, c.payment_reference, c.paid_at)
from public.annual_pass_claims c where c.status = 'paid' and coalesce(c.amount_cents, 0) > 0;
