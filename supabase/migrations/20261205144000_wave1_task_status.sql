-- Platform Updates: wave 1 shipped; A7 waits for the owner's approval of the receipt email.
update public.platform_implementation_tasks set status = 'completed', progress = 100, completed_at = coalesce(completed_at, now()), updated_at = now()
where title in ('A1 /tools refresh + Tools in the Discover dock menu', 'A8 Wallet pack names and non-refundable notice', 'A12 Preferred bookmaker in Account and directory');
update public.platform_implementation_tasks set status = 'in_progress', progress = 90, updated_at = now()
where title = 'A7 Purchase notifications, PDF receipts, billing history';
