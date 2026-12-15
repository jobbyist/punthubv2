insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, due_date, sort_order, created_by, updated_by)
select v.title, v.descr, c.category, v.st, 'high', v.prog, '2026-12-15', v.ord, c.created_by, c.updated_by
from public.platform_implementation_tasks c,
 (values
  ('Weekly top-predictor PuntPoints bonus', 'Top 10 on the weekly board earn 100/60/40/20 PuntPoints, 500 cap (double in festive weeks), paid Tuesdays from the week of 14 Dec. Banner on /leaderboards. Release comms (pop-up, email, Newsroom) still to send.', 'in_progress', 85, 1295),
  ('Counsel review tracker: all legal changelog items in admin', '110 changelog items flagged for the attorney import into Admin > Attorney reviews with status, due date, notes and CSV export.', 'completed', 100, 1296)
 ) as v(title, descr, st, prog, ord)
where c.title like 'Mini-Leagues monthly OTT voucher giveaway%'
and not exists (select 1 from public.platform_implementation_tasks t where t.title = v.title);
