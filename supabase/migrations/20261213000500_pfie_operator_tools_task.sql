-- Platform Updates row for the PFIE operator tools (no schema change).
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'PFIE: Re-check now, Run now and Banyana fix',
  'Overdue-settlement alerts get a Re-check now button and every PFIE run type gets a Run now action in Admin > PFIE (admin-only, audited, rate-limited, budget-guarded; never grades a pick). Team names ignore trade-mark symbols, and the extraction prompt no longer drops ESPN''s women''s qualifier lines, which is why Banyana picks stayed open.',
  'PFIE / PUNT AI', 'in_progress', 'high', 90, 1060
where not exists (select 1 from public.platform_implementation_tasks where sort_order = 1060);
