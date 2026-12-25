-- Platform Updates: Session 6, direct messages (owner delegated design decisions, 25 Dec 2026).
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Session 6: direct messages',
       'Opt-in DMs between Puntr Pro members and Tipster Support tipsters, and between members of the same Mini-League. Off by default in Account > Privacy; block, mute, remove and report; no links, contact details, bookmaker names or promotion; rate limits; 90-day retention; erased on account deletion; in the data export; in-app notification only. Ships switched off (app_settings dm_enabled = false) until the owner approves the screens and release comms. Admin view of reports still to build. /privacy (EN and AF) and legal changelog updated.',
       'feature', 'in_progress', 'high', 90,
       (select coalesce(max(sort_order), 0) from public.platform_implementation_tasks) + 10
where not exists (select 1 from public.platform_implementation_tasks t where t.title = 'Session 6: direct messages');
