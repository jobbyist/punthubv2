-- Owner decision (13 Dec 2026): the earlier roadmap is the updated rollout plan and the About logos stay as they were.
-- 1. Put back the About placement on the logos migration 20261213171500 removed it from.
update public.brand_logos
set placements = array_append(placements, 'about')
where name in ('Anthropic', 'OpenAI', 'OpenRouter', 'Cloudflare', 'ElevenLabs', 'Groq AI')
  and not ('about' = any(placements));
-- 2. Terms section 4 lists athletics again, matching the roadmap.
insert into public.notice_versions (kind, version, effective_at, url)
values ('terms', '2026-12-13-sports-list-restored', now(), '/terms')
on conflict (kind, version) do nothing;
