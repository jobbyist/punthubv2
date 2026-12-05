-- Platform Updates: wave 2.
update public.platform_implementation_tasks set status = 'completed', progress = 100, completed_at = coalesce(completed_at, now()), updated_at = now()
where title in ('A2 Context-aware and analytics-driven UI; Explore Matchday', 'A4 /discover CTAs for signed-in members',
  'A5 Personalised match cards and engagement components', 'A9 Analytics capture, admin surfacing, personalisation',
  'A10 Quick top-up drawer and CTAs');
