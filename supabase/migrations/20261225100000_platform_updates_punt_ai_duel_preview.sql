-- Platform Updates: Session 7, the PUNT AI duel preview (owner plan 19 Dec 2026; design delegated to the developer).
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Session 7: PUNT AI duel preview',
       'A short PUNT AI preview of the fixture where a member creates a duel (challenge dialog) or accepts one (accept panel on the duel page). It reuses the existing match write-up: same server function, same price in credits, same shared Pro allowance, kept once opened. Football only (the server refuses other sports and the preview then hides). Follows the PUNT AI switch. Starts no chat, so no stored-chat consent is needed. Only the fixture id leaves the page; nothing new is collected, stored or sent, so no legal copy changed. No new quality question set (no new AI behaviour).',
       'feature', 'completed', 'medium', 100,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + 10
where not exists (select 1 from public.platform_implementation_tasks t where t.title = 'Session 7: PUNT AI duel preview');
