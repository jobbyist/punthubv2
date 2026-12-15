-- Owner decision (15 Dec 2026): the R500 OTT voucher draw is retired. It closed 23:59 SAST on 14 Dec with no valid
-- entries (its rules need at least three), so no draw ran and no prizes were awarded.
insert into public.notice_versions (kind, version, effective_at, url) values
  ('terms', '2026-12-15-draw-retired', now(), '/terms'),
  ('privacy', '2026-12-15-draw-retired', now(), '/privacy')
on conflict (kind, version) do nothing;

update public.release_comms
set status = 'skipped', notes = 'Retired by the owner on 15 Dec: closed with 0 valid entries, no draw run. Terms and Privacy updated.', updated_at = now()
where release = 'R500 OTT voucher draw';

update public.platform_implementation_tasks
set status = 'completed', progress = 100,
    description = 'Retired (owner, 15 Dec). The draw closed 14 Dec with 0 valid entries; its rules need at least three, so no draw ran. Removed the Referrals entry form and the Practice card, Terms and Privacy now say it is retired (version 2026-12-15-draw-retired), Feedback keeps the rules with a closed notice.',
    updated_at = now()
where title = 'Decision: extend or retire the R500 OTT voucher draw';
