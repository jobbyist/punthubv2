-- Owner, 5 December 2026: fixtures and results (parallel-aux) monthly ceiling to US$100.
update public.api_budgets
set monthly_usd = 100,
    note = 'Shared $100 monthly ceiling for PFIE fixtures and results (Responses Low), PUNT AI live-web, Parallel Monitor lite and Task lite (owner, 5 Dec 2026); subject to the shared cumulative allowance through 31 Mar 2027.',
    updated_at = now()
where family = 'parallel-aux';
