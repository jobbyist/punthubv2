-- Platform Updates: stage 2 of the Festive League work (owner, 15 Dec 2026).
update public.platform_implementation_tasks
set status = 'in_progress', progress = 85,
    description = 'Festive join card (one-tap join, WhatsApp share) after a pick and on the fixtures, match and Discover pages. Admin > Release control: daily health card and comms calendar (table release_comms). Still to do: onboarding join step, and a feature-switch audit log.',
    updated_at = now()
where title = 'Festive League entry points and Release control hub';

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, due_date, sort_order, created_by, updated_by)
select v.title, v.descr, c.category, v.st, 'high', v.prog, '2026-12-15', v.ord, c.created_by, c.updated_by
from public.platform_implementation_tasks c,
 (values
  ('Decision: extend or retire the R500 OTT voucher draw', 'The draw closed at 23:59 SAST on 14 Dec with 0 valid entries and no draw run. Recommendation: retire it (the monthly Mini-League giveaway replaces it). Extending changes published rules and needs counsel. Retiring needs a copy cleanup of Terms, Practice, Feedback and Referrals.', 'planned', 0, 1297)
 ) as v(title, descr, st, prog, ord)
where c.title like 'Mini-Leagues monthly OTT voucher giveaway%'
and not exists (select 1 from public.platform_implementation_tasks t where t.title = v.title);
