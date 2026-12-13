-- About page fixes (13 Dec 2026).
-- 1. The About partner strip shows only technology Puntr uses today (Supabase, Vercel, Parallel, Gemini, named in
--    the privacy notice or in the code). Logos with no live use are taken off the About placement. The footer
--    placement is left as it was, for the owner to review in Admin > Logos. No bookmaker logo is ever on About.
update public.brand_logos
set placements = array_remove(placements, 'about')
where name in ('Anthropic', 'OpenAI', 'OpenRouter', 'Cloudflare', 'ElevenLabs', 'Groq AI')
  and 'about' = any(placements);
update public.brand_logos
set placements = array_remove(placements, 'about')
where 'bookmakers' = any(placements) and 'about' = any(placements);

-- 2. Terms section 4 no longer lists athletics: the roadmap (src/lib/roadmap.ts) does not include it.
insert into public.notice_versions (kind, version, effective_at, url)
values ('terms', '2026-12-13-sports-list', now(), '/terms')
on conflict (kind, version) do nothing;
