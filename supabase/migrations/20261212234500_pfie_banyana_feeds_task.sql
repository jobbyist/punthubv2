-- Platform Updates row for Banyana results from ESPN's women's feeds (no schema change).
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'PFIE: Banyana results from the women''s feeds',
  'Banyana Banyana qualifiers were never found. Results runs now read ESPN''s women''s friendly and World Cup qualifying play-off feeds for South Africa, and the days of older matches that still have open picks.',
  'PFIE / PUNT AI', 'in_progress', 'high', 85, 1040
where not exists (select 1 from public.platform_implementation_tasks where sort_order = 1040);
