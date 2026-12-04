-- Apply when the matching /terms text is deployed.
insert into public.notice_versions (kind, version, effective_at, url)
values ('terms', '2026-12-04-r29-payments-on-sale', now(), '/terms')
on conflict (kind, version) do nothing;
