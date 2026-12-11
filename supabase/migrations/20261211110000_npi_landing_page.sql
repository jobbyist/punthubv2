-- NO PUNT INTENDED: teaser video (B4) and dedicated landing page (B5) shipped 11 December 2026.
update public.platform_implementation_tasks
set status = 'completed', progress = 100, completed_at = now(),
    description = coalesce(description, '') || ' Shipped 11 December: 12-second teaser (9:16 and 1:1, public/npi) and /no-punt-intended.'
where title in ('B4 NO PUNT INTENDED teaser video for socials', 'B5 NO PUNT INTENDED dedicated landing page');
