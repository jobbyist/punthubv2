-- Newsroom: pin an article to the top of /newsroom and the homepage "From the Newsroom" section, and attach a
-- self-hosted explainer video to an article (19 Dec 2026, "Your guide to Puntr").
--
-- pinned_at: when set, the article is listed before every unpinned one (newest pin first). Null = not pinned.
-- video_url / video_poster_url: same-origin paths only (served from puntr.co.za/public), so an article can never
-- load a third-party player, tracker or cookie. The article page renders the video with preload="none".

alter table public.newsroom_articles
  add column if not exists pinned_at timestamptz,
  add column if not exists video_url text,
  add column if not exists video_poster_url text;

alter table public.newsroom_articles
  drop constraint if exists newsroom_articles_video_url_same_origin,
  add constraint newsroom_articles_video_url_same_origin
    check (video_url is null or video_url ~ '^/[A-Za-z0-9_-][A-Za-z0-9/_.-]*\.(mp4|webm)$' and video_url !~ '(//|\.\.)'),
  drop constraint if exists newsroom_articles_video_poster_same_origin,
  add constraint newsroom_articles_video_poster_same_origin
    check (video_poster_url is null or video_poster_url ~ '^/[A-Za-z0-9_-][A-Za-z0-9/_.-]*\.(jpg|jpeg|png|webp)$' and video_poster_url !~ '(//|\.\.)');

create index if not exists newsroom_articles_pinned_idx
  on public.newsroom_articles (pinned_at desc)
  where pinned_at is not null;

comment on column public.newsroom_articles.pinned_at is
  'When set, the article is listed first on /newsroom and the homepage Newsroom section (newest pin first).';
comment on column public.newsroom_articles.video_url is
  'Optional same-origin video path (e.g. /newsroom/x.mp4) shown under the excerpt.';
