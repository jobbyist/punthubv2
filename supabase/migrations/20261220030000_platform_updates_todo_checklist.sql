-- Platform Updates: Session 4, the Matchday Hub TO DO checklist (owner approved sessions 3 to 5 on 19 Dec 2026).
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Session 4: Matchday Hub TO DO checklist',
       'Once the four Kickoff Quests are done, the Matchday Hub welcome becomes a self-updating TO DO checklist: confirm email, complete profile, two-step, email and WhatsApp updates, join a Mini-League, lock 3 picks, invite a friend. Quest items keep their existing points; the two new items carry none. Hides coming-soon and inactive quests (no duplicate install item). No new data collected.',
       'feature', 'completed', 'high', 100,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + 10
where not exists (select 1 from public.platform_implementation_tasks t where t.title = 'Session 4: Matchday Hub TO DO checklist');
