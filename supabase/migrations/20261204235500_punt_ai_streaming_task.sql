-- Platform Updates: streamed PUNT AI progress shipped; Deep Analytics is next.
update public.platform_implementation_tasks
set status = 'completed', progress = 100,
    description = 'Sources show while the answer is written and the answer reveals four times faster. The provider returns the finished text in one piece, so no token streaming yet (revisit with OpenRouter, 11 to 14 December).'
where title = 'PUNT AI streamed answers';

update public.platform_implementation_tasks
set status = 'in_progress', progress = 10
where title = 'Wire Deep Analytics to the PUNT AI research framework';
