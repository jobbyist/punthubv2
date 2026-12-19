# Newsroom and editorial workflow

- Table `newsroom_articles` (statuses DRAFT, REVIEW, SCHEDULED, PUBLISHED, ARCHIVED). RLS: the public sees only
  PUBLISHED rows whose `published_at` has passed; admins can do everything. Drafts never appear on `/newsroom`, the
  homepage section "LATEST FROM PUNTR" or in the sitemap.
- Routes: `/newsroom` (category filter via `?category=`), `/newsroom/$slug`. Body is plain text, blank line = new
  paragraph (never rendered as HTML).
- Publishing (set `status = 'PUBLISHED'`, or `SCHEDULED` with a future `published_at`; pg_cron job
  `newsroom-publish-due` flips due items every 5 minutes) creates exactly one in-app notification through the
  `newsroom_after_publish` trigger (`notifications.newsroom_article_id` is unique, so retries never duplicate it).
- Until the admin editor exists, articles are created in the Supabase table editor or with SQL. No placeholder
  articles are shipped; the homepage section stays hidden until the first real article is published.
- Not built yet: admin editor UI, cover image upload, email digest of published articles (see Resend sequences).

## Pinning, video and inline links (19 Dec 2026)

- `pinned_at` (timestamptz): a pinned PUBLISHED article is listed before every unpinned one on `/newsroom` (it becomes
  the featured story, labelled "Pinned") and in the homepage section, newest pin first. Unpin by setting it to null.
- `video_url` / `video_poster_url`: optional same-origin paths (files in `public/`, e.g.
  `/newsroom/puntr-guide-explainer.mp4`), shown under the excerpt with `preload="none"`. A check constraint rejects
  anything else, so an article never loads a third-party player.
- Body text may use `[label](/site-path)` links and `**bold**` (`src/lib/newsroom-inline.ts`). Links must be site paths;
  anything else renders as plain text. Bodies are still never HTML.
- "Your guide to Puntr" (`guide-to-puntr`) is the pinned guide. Its feature list mirrors the How it works toolkit
  section (`src/lib/puntr-guide.ts`): when a feature goes live, update both.
