-- Owner request (15 Dec 2026): Mini-League invite and weekly standings share cards (drawn on-device, shared via the share sheet).
-- No schema, data or consent changes; this only records the task in Platform Updates.
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, completed_at)
select 'Mini-League share cards (invite and weekly standings)',
       'Members can share a branded 1080x1350 invite card or standings card from the league page. Drawn on the device, shared through the native share sheet (WhatsApp) or downloaded on desktop. Standings card shows the top 3 plus the sharer''s own rank; message text carries only the league name and a UTM-tagged link. 18+ and helpline on every card. en-ZA and af copy added. Legal changelog entry marked for attorney review.',
       'Growth', 'completed', 'medium', 100, now()
where not exists (
  select 1 from public.platform_implementation_tasks where title = 'Mini-League share cards (invite and weekly standings)'
);
