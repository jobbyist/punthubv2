-- Correct stale explanatory notes and make split-pool accounting explicit.
-- Numeric quota caps are intentionally unchanged.
update public.api_quota_limits
set note = 'General-purpose pool: 1,000/day and 10,000/month. Separate protected settlement reserve: 200/day and 2,000/month. Effective combined ceiling: 1,200/day and 12,000/month.',
    updated_at = now()
where provider = 'parallel';

update public.api_quota_limits
set note = 'General-purpose pool: 2,100/day and 8,000/month. Separate protected settlement reserve: 400/day and 2,000/month. Effective combined ceiling: 2,500/day and 10,000/month.',
    updated_at = now()
where provider = 'parallel-extract';

update public.api_quota_limits
set note = 'General-purpose pool: 400/day and 9,000/month. Separate protected settlement reserve: 100/day and 3,000/month. Effective combined ceiling: 500/day and 12,000/month.',
    updated_at = now()
where provider = 'parallel-chat:low';

update public.api_quota_limits
set note = 'Parallel Responses Medium: 18/day and 1,000/month. No separate settlement reserve is configured.',
    updated_at = now()
where provider = 'parallel-chat:medium';
