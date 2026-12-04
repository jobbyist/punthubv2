-- Platform Updates: 1.3.1 plan approved (5 Dec); stage 1 shipped.
update public.platform_implementation_tasks
set status = 'completed', progress = 100, completed_at = now(),
    description = 'Approved by the owner on 5 December, with chat sponsors leaving out 1xBet and waiting for Hollywoodbets written approval, write-ups at 2 credits, square corners.'
where title = 'PUNT AI 1.3.1: owner approval of the plan';

update public.platform_implementation_tasks
set status = 'completed', progress = 100, completed_at = now()
where title = 'PUNT AI 1.3.1: match-aware chat, Ask PUNT AI sheet, drawer and notch';
