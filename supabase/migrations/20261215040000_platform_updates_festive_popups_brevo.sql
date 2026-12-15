insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, due_date, sort_order, created_by, updated_by)
select v.title, v.descr, c.category, v.st, 'high', v.prog, '2026-12-15', v.ord, c.created_by, c.updated_by
from public.platform_implementation_tasks c,
 (values
  ('Mini-Leagues homepage card, nav links and branding', 'Homepage Festive League card, Mini-Leagues New tag in header, footer, sidebar and mobile menu (PuntPoints tag removed), dark-green invite page, giveaway wording when open.', 'completed', 100, 1290),
  ('Admin Pop-ups tab and Festive League popup', 'Master switch, per-popup audience, pages, frequency, delay, cool-down, dates and stats. Festive popup shown to visitors; NPI and exit promos paused; what is new kept.', 'completed', 100, 1291),
  ('Brevo email quota tracker', 'Brevo overflow now claims a cap of 295 a day; Admin > Emails shows Resend and Brevo allowance. BREVO_API_KEY must be set in Vercel.', 'completed', 100, 1292),
  ('Leaderboards: functional boards only', 'Illustrative leaderboard removed; weekly board header enhanced.', 'completed', 100, 1293),
  ('Festive League entry points and Release control hub', 'Stage 2: join after first pick, fixtures banner, onboarding join step, WhatsApp share; admin release checklist, comms calendar, attorney reviews, feature switches, health card.', 'planned', 0, 1294)
 ) as v(title, descr, st, prog, ord)
where c.title like 'Mini-Leagues monthly OTT voucher giveaway%'
and not exists (select 1 from public.platform_implementation_tasks t where t.title = v.title);
