-- Owner, 5 December 2026: raise the core Parallel monthly ceiling to US$75.
-- The shared cumulative hard stop (api_spend_period_limits) is unchanged until the 11 December review.
update public.api_budgets
set monthly_usd = 75,
    note = 'Core Parallel Search/Extract and Task base/core: $75 monthly (owner, 5 Dec 2026); subject to the shared cumulative allowance through 31 Mar 2027. Final split to be reviewed 11 Dec.',
    updated_at = now()
where family = 'parallel';

update public.platform_implementation_tasks
set description = 'Final Parallel budget allocation review on 11 December 2026 at 11:00 SAST, as part of the Unit Economics system configuration. Owner puts the cumulative allowance to March 2027 at about US$250+; the live hard stop is still US$200. Core monthly ceiling raised to US$75 on 5 December.',
    status = 'planned', priority = 'high'
where title = 'Parallel budget review to 31 March 2027';
