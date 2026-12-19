-- PSL hub: recent Betway Premiership headlines from trusted South African and international football sites
-- (owner request, 19 Dec 2026). Only the headline, the site's name, the publish time and the link are stored;
-- readers open the article on the publisher's own site. No member data is involved.

create table if not exists public.competition_news (
  id uuid primary key default gen_random_uuid(),
  competition_key text not null,
  url text not null,
  title text not null check (char_length(title) between 1 and 300),
  source_domain text not null,
  published_at timestamptz,
  fetched_at timestamptz not null default now(),
  unique (competition_key, url)
);

create index if not exists competition_news_recent_idx
  on public.competition_news (competition_key, published_at desc nulls last, fetched_at desc);

alter table public.competition_news enable row level security;

drop policy if exists competition_news_public_read on public.competition_news;
create policy competition_news_public_read on public.competition_news
  for select to anon, authenticated using (true);

grant select on public.competition_news to anon, authenticated;
grant all on public.competition_news to service_role;

-- Every 3 hours. One Parallel search per run (about US$0.005), behind the shared API budget guard.
select cron.unschedule('psl-news') where exists (select 1 from cron.job where jobname = 'psl-news');
select cron.schedule('psl-news', '40 */3 * * *', $$select public.invoke_cron('/api/cron/psl-news', 60000)$$);

-- Terms: the PSL hub now shows third-party headlines and league statistics.
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-19-psl-news-stats', now(), '/terms')
on conflict (kind, version) do nothing;
