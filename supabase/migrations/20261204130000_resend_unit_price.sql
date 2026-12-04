-- The budget guard refuses any provider without a unit price. Resend is on the free plan (US$0 per email);
-- its limits stay the daily and monthly call caps in api_quota_limits.
insert into public.api_unit_prices (provider, usd_per_unit, note)
values ('resend', 0, 'free plan: limited by call caps, not spend')
on conflict (provider) do nothing;

delete from public.api_provider_backoff where scope_key in ('resend', 'resend:general');
