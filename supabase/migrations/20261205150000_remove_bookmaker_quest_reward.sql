-- Owner, 5 December 2026: no PuntPoints for setting a preferred bookmaker. Points already awarded stay in the ledger.
update public.quests set active = false, updated_at = now() where code = 'select_bookmaker';
