-- Platform Updates: Sessions 1 and 2 are done and Session 3 (community badges) ships (owner, 19 Dec 2026).
update public.platform_implementation_tasks
   set status = 'completed', progress = 100, updated_at = now()
 where title in (
   'Session 1: Admin > Project Rules tab',
   'Session 1: duplicate teams and fixtures (AZ, Dundee Utd, N.E.C.)',
   'Session 1: PUNT AI chat on mobile, tablet and desktop',
   'Session 2: member profile page and leaderboard links');

update public.platform_implementation_tasks
   set status = 'completed', progress = 100, updated_at = now(),
       description = 'Weekly badges for the top 3 in public leagues and the top 3 by pick accuracy (human and AI profiles ranked separately, never private leagues); profile badge shelf; Users-tab controls to switch badges on or off, run or preview a week, and grant or revoke by hand. Tuesday 04:30 UTC cron. Migration 20261220010000_community_badges.sql.'
 where title = 'Session 3: community badges and Users-tab controls';

update public.platform_implementation_tasks
   set description = 'Sessions 4 and 5 (TO DO checklist; follow requests, captain invitations and the Invitations tab) are in progress. Sessions 6 and 7 (direct messages, PUNT AI duel preview) wait for the owner after Session 5.',
       title = 'Sessions 4 to 7: TO DO checklist, follow requests and invitations, direct messages, PUNT AI duel preview',
       status = 'in_progress', progress = 10, updated_at = now()
 where title = 'Sessions 4 to 7: TO DO checklist, follow requests and invitations, direct messages, PUNT AI duel preview';
