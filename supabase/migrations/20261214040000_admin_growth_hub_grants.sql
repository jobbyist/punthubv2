-- The growth hub tables were created without table privileges, so the admin tabs could not read them
-- (RLS still limits every row to admins). Also removes the default TRUNCATE/REFERENCES/TRIGGER grants.
revoke all on public.growth_milestones, public.legal_review_items, public.giveaways, public.giveaway_exclusions, public.giveaway_draws from anon, authenticated;
grant select, insert, update, delete on public.growth_milestones, public.legal_review_items, public.giveaways, public.giveaway_exclusions to authenticated;
grant select on public.giveaway_draws to authenticated;
grant all on public.growth_milestones, public.legal_review_items, public.giveaways, public.giveaway_exclusions, public.giveaway_draws to service_role;
