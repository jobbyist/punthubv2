-- Fantasy Arena: T. Radebe of Soweto Sparks wears 14, not 10 (owner decision, 25 Dec 2026).
-- Shirt numbers are only shown, never used in scoring, prices or squads, so nothing else changes.
update public.fantasy_players set shirt = 14 where slug = 'radebe' and club = 'soweto-sparks';
