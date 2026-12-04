-- Planned work from the owner (4 December 2026): the OpenRouter + Parallel answer path and the PFIE to PSIE transition.
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, due_date, sort_order)
select v.title, v.description, 'PFIE / PUNT AI', 'planned', v.priority, 0, v.due_date::date, v.sort_order
from (values
  ('PSIE foundation: OpenRouter and Parallel answer path',
   E'Start 11 December 2026, release 14 December 2026.\n- OpenRouter (free and paid models, strict rate limits) generates text; Parallel does deep research and analysis; Gemini stays the emergency route.\n- Budgets: US$50 a month Parallel (PUNT AI), US$10 a month OpenRouter; review usage weekly.\n- Add isiZulu around 14 December.\n- Before release: Parallel budget family and the $200 cumulative cap, provider data settings (no training, zero data retention where possible), chat-data consent, legal copy, owner approval of the new processor.\n- Reference: PFIE documentation v3.',
   'high', '2026-12-14', -560),
  ('PFIE to PSIE: Puntr Sports Intelligence Engine',
   E'Starts after rugby and basketball are introduced.\n- Proprietary framework: external verified ingestion plus internal learning pathways.\n- Per sport: data rights, entity model, grading, tests, coverage page and an owner-approved PUNT AI scope update.\n- Rename in product, admin and documents only when the gates in PFIE documentation v3 are met.',
   'medium', null, -559)
) as v(title, description, priority, due_date, sort_order)
where not exists (select 1 from public.platform_implementation_tasks t where t.title = v.title);
