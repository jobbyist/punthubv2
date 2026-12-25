-- Publish the revised Privacy notice before using opt-in public 1X2 picks as Match Card model consensus.
insert into public.notice_versions (kind, version, effective_at, url)
select 'privacy', '2026-12-20-pfie-match-model', now(), '/privacy'
where not exists (
  select 1 from public.notice_versions
  where kind = 'privacy' and version = '2026-12-20-pfie-match-model'
);
