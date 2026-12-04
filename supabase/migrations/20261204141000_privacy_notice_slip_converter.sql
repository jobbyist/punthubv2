-- Apply when the matching /privacy text is deployed.
insert into public.notice_versions (kind, version, effective_at, url)
values ('privacy', '2026-12-04-slip-converter', now(), '/privacy')
on conflict (kind, version) do nothing;
