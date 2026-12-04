-- Apply when the matching /terms text is deployed.
insert into public.notice_versions (kind, version, effective_at, url)
values ('terms', '2026-12-04-r28-betslip-paid-access', now(), '/terms')
on conflict (kind, version) do nothing;
