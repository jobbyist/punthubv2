-- Owner, 5 December 2026: at 99 of Resend's 100 daily emails, switch to Brevo until the quota resets.
update public.api_quota_limits
set daily_cap = 99, note = 'free plan: 100 a day, 3,000 a month; Brevo takes over once the cap is reached', updated_at = now()
where provider = 'resend';

insert into public.platform_implementation_tasks (title, status, category, priority, progress, sort_order, description, due_date, completed_at)
select 'Email: switch to Brevo at 99 Resend sends a day', 'completed', 'Task A: December engagement', 'high', 100, -685,
  'Owner request 5 December. Fallback until the daily quota resets.', '2026-12-05', now()
where not exists (select 1 from public.platform_implementation_tasks where title = 'Email: switch to Brevo at 99 Resend sends a day');
