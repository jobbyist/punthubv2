-- Owner, 5 December 2026: core Parallel monthly ceiling to US$100; usage monitored to the 11 December review.
update public.api_budgets
set monthly_usd = 100,
    note = 'Core Parallel Search/Extract and Task base/core: $100 monthly (owner, 5 Dec 2026); subject to the shared cumulative allowance through 31 Mar 2027. Usage monitored daily; review 11 Dec.',
    updated_at = now()
where family = 'parallel';
