-- Register the public market-data disclosure versions for English and Afrikaans legal pages.
-- No confidential approval document, title, contents, or document identifier is stored here.

insert into public.notice_versions (kind, version, effective_at, url)
select 'terms', '2026-12-20-market-data', now(), '/terms'
where not exists (
  select 1 from public.notice_versions
  where kind = 'terms' and version = '2026-12-20-market-data'
);

insert into public.notice_versions (kind, version, effective_at, url)
select 'privacy', '2026-12-20-market-data', now(), '/privacy'
where not exists (
  select 1 from public.notice_versions
  where kind = 'privacy' and version = '2026-12-20-market-data'
);

notify pgrst, 'reload schema';
