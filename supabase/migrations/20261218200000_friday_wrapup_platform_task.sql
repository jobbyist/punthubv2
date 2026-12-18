-- Job 6 (18 Dec 2026): housekeeping and wrap-up. Records the day's status in Admin > Platform Updates.
insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order, completed_at)
select
  'Friday 18 Dec wrap-up: giveaway assets unheld, counsel tracker check, day status',
  'Job 6. Project doc for the Festive League and giveaway captions updated: counsel approved the monthly giveaway on 15 Dec, so the assets are no longer held, but entries stay closed until the ID-verification gate and the rules/T&Cs page are live; the Festive League (26 Dec to 7 Jan) has no prize; the R500 OTT draw stays retired. Counsel tracker: legal_review_items holds 6 rows, all approved; the 110 changelog items are not yet imported (the import runs when an admin opens Admin > Attorney reviews), so none are open yet and none were marked. Candidates counsel may have cleared on 15 Dec are listed for the owner. Friday status: Job 1 sign-up attribution shipped (PR 695, 696); Job 2 measurement shipped (PR 699, 700; Discover analytics PR 698 still open); Job 3 campaigns, spend and tracked links (Campaign Manager 2) in progress at 80%, no PR yet; Job 4 Festive sign-up step and switch audit log shipped (PR 702); Job 5 weekly bonus payout check shipped (PR 701, 703, 704), first payout Tue 22 Dec; Job 7 PSL coverage shipped (PR 705). No email, pop-up or Newsroom article sent.',
  'Platform', 'completed', 'low', 100, 1180, now()
where not exists (
  select 1 from public.platform_implementation_tasks
  where title = 'Friday 18 Dec wrap-up: giveaway assets unheld, counsel tracker check, day status'
);
