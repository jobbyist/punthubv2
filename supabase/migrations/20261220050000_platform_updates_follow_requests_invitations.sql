-- Platform Updates: Session 5, follow requests and Mini-League invitations (owner approved sessions 3 to 5 on 19 Dec 2026).
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Session 5: follow requests and Mini-League invitations',
       'Opt-in approval of new followers (Account > Privacy), a Request to follow / Requested state on the Follow button, and an Invitations tab on the Mini-Leagues page for follow requests and league invitations. Captains of private Mini-Leagues can invite members they follow; accepting uses the invite-link join checks (18+, slots, league size). 20 invitations a day, 7-day pause after a decline. Data export and /privacy updated.',
       'feature', 'completed', 'high', 100,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + 10
where not exists (select 1 from public.platform_implementation_tasks t where t.title = 'Session 5: follow requests and Mini-League invitations');
