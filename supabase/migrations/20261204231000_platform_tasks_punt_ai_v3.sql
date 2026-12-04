-- Platform Updates tracking for PUNT AI v3 and the follow-on work (owner, 4 December 2026).
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order, completed_at)
select v.title, v.description, 'PFIE / PUNT AI', v.status, 'high', v.progress, v.sort_order, null
from (values
  ('PUNT AI v3: production readiness',
   'Research on verified external sources with citations, clean chat formatting, follow-ups, plan and credit sync, feedback check-ins, smaller tab, Ask PUNT AI in the match drawer. Waiting on the owner''s live test.',
   'in_progress', 90, -580),
  ('Wire Deep Analytics to the PUNT AI research framework',
   'Confidence Score, Algorithmic Read and Model Analysis per match using Parallel research and Gemini or Parallel writing, with citations, caching and a published method.',
   'planned', 0, -579),
  ('Odds comparison (from 11 December)',
   'Owner: implementation starts 11 December. Needs a licensed odds source, live-partner and provincial licence checks, Ad labelling and legal copy updates.',
   'planned', 0, -578),
  ('PUNT AI promo video reel for socials',
   'After PUNT AI is live and the pop-up, Newsroom article and email are out.',
   'planned', 0, -577)
) as v(title, description, status, progress, sort_order)
where not exists (select 1 from public.platform_implementation_tasks t where t.title = v.title);
