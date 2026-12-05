-- Platform Updates: owner approval of 5 December 2026 (waves approved, A6 and teaser deferred, B2 dropped).
update public.platform_implementation_tasks set progress = 10, updated_at = now(),
  description = 'Umbrella task. Approved by the owner on 5 December 2026. A6 deferred to 18 December. Plan: docs/plans/2026-12-engagement-and-release-scope.md'
where title = 'Task A: 12-part engagement and monetisation update';

update public.platform_implementation_tasks set status = 'in_progress', progress = 5, updated_at = now()
where title in ('A1 /tools refresh + Tools in the Discover dock menu', 'A4 /discover CTAs for signed-in members',
  'A7 Purchase notifications, PDF receipts, billing history', 'A8 Wallet pack names and non-refundable notice',
  'A12 Preferred bookmaker in Account and directory') and status = 'planned';

update public.platform_implementation_tasks set due_date = date '2026-12-18', updated_at = now(),
  description = 'Deferred by the owner to 18 December 2026, 11:00 SAST. Opt-in auto top-up with PayFast tokenisation, threshold, monthly cap, cancel, pause on failures and during breaks. Owner: enable ad hoc payments in PayFast. [attorney review]'
where title = 'A6 PAYG auto top-up (PayFast tokenisation)';

update public.platform_implementation_tasks set status = 'cancelled', updated_at = now(),
  description = 'Skipped by the owner on 5 December 2026.'
where title = 'B2 Shareable match pick card for WhatsApp status';

update public.platform_implementation_tasks set title = 'B3 NO PUNT INTENDED: brand system, rollout and 2027 calendar (PDF)',
  status = 'in_progress', progress = 30, due_date = date '2026-12-18', updated_at = now(),
  description = 'NO PUNT INTENDED is the weekly evergreen series (owner, 5 December). Vol. 1 lands Friday 18 December 2026. Brand wordmark and visual system, rollout strategy and weekly editorial calendar through 2027.'
where title = 'B3 NO PUNT INTENDED [Vol. 1]: brand system, rollout, 2027 calendar, teaser';

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, due_date, sort_order)
select 'B4 NO PUNT INTENDED teaser video for socials', 'Deferred by the owner to 18 December 2026, 11:00 SAST.',
  'Task B: 14 December release', 'planned', 'high', 0, date '2026-12-18', -697
where not exists (select 1 from public.platform_implementation_tasks where title = 'B4 NO PUNT INTENDED teaser video for socials');
