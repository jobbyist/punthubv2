-- Campaign Manager 3 release: Platform Updates only. No pop-up, email or Newsroom article (owner activates communications manually).
-- No legal copy changed (nothing new is collected), so no notice_versions row.
update public.platform_implementation_tasks
   set status = 'completed', progress = 100, completed_at = coalesce(completed_at, now()), updated_at = now(),
       description = description || E'\n\nShipped 18 Dec 2026: human-only WAP, Activated and Activated-lite, W1/W4 retention, league share, reachability, new/retained/resurrected split (private.m_* views, admin_north_star_panel); daily per-campaign funnel snapshots in marketing_campaign_metrics (source funnel_snapshot) and north_star_snapshots via cron measurement-daily-snapshot; weekly North Star panel in Admin > Marketing > Measurement against the Phase 1 targets and the 13 Mar 2027 gate; unfinished sign-ups counted. Legal changelog entry [attorney review].'
 where title like 'Campaign Manager 3:%' and status <> 'completed';
