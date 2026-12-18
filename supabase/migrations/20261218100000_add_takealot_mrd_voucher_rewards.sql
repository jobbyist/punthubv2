-- Add Takealot and Mr D retail vouchers to the PuntPoints catalogue.
-- Base pricing follows the existing R50+ retail voucher ladder. The current 3x
-- launch promotion runs through 31 December 2026, matching the existing promo window.

alter table public.rewards
  drop constraint if exists rewards_category_check;

alter table public.rewards
  add constraint rewards_category_check
  check (
    category is null
    or category = any (
      array[
        'ott_voucher',
        'retail_voucher',
        'credit_pack',
        'pro_pass',
        'puntr_merch',
        'sports_merch',
        'match_tickets'
      ]::text[]
    )
  );

insert into public.rewards
  (code, title, description, kind, points_cost, stock, requires_approval, active,
   category, face_value_cents, fulfilment, sort, terms, funded_by)
values
  ('takealot-r50', 'Takealot voucher R50', 'R50 Takealot gift voucher, delivered by email after approval.', 'retail_voucher', 5000, null, true, true, 'retail_voucher', 5000, 'code', 15, 'Delivered by email within 2 working days after approval. Takealot voucher terms apply. No cash value from Puntr.', 'puntr'),
  ('takealot-r100', 'Takealot voucher R100', 'R100 Takealot gift voucher, delivered by email after approval.', 'retail_voucher', 10000, null, true, true, 'retail_voucher', 10000, 'code', 16, 'Delivered by email within 2 working days after approval. Takealot voucher terms apply. No cash value from Puntr.', 'puntr'),
  ('takealot-r250', 'Takealot voucher R250', 'R250 Takealot gift voucher, delivered by email after approval.', 'retail_voucher', 25000, null, true, true, 'retail_voucher', 25000, 'code', 17, 'Delivered by email within 2 working days after approval. Takealot voucher terms apply. No cash value from Puntr.', 'puntr'),
  ('takealot-r500', 'Takealot voucher R500', 'R500 Takealot gift voucher, delivered by email after approval.', 'retail_voucher', 50000, null, true, true, 'retail_voucher', 50000, 'code', 18, 'Delivered by email within 2 working days after approval. Takealot voucher terms apply. No cash value from Puntr.', 'puntr'),
  ('takealot-r1000', 'Takealot voucher R1,000', 'R1,000 Takealot gift voucher, delivered by email after approval.', 'retail_voucher', 100000, null, true, true, 'retail_voucher', 100000, 'code', 19, 'Delivered by email within 2 working days after approval. Takealot voucher terms apply. No cash value from Puntr.', 'puntr'),
  ('mrd-r50', 'Mr D voucher R50', 'R50 Mr D gift voucher, delivered by email after approval.', 'retail_voucher', 5000, null, true, true, 'retail_voucher', 5000, 'code', 20, 'Delivered by email within 2 working days after approval. Mr D voucher terms apply. No cash value from Puntr.', 'puntr'),
  ('mrd-r100', 'Mr D voucher R100', 'R100 Mr D gift voucher, delivered by email after approval.', 'retail_voucher', 10000, null, true, true, 'retail_voucher', 10000, 'code', 21, 'Delivered by email within 2 working days after approval. Mr D voucher terms apply. No cash value from Puntr.', 'puntr'),
  ('mrd-r250', 'Mr D voucher R250', 'R250 Mr D gift voucher, delivered by email after approval.', 'retail_voucher', 25000, null, true, true, 'retail_voucher', 25000, 'code', 22, 'Delivered by email within 2 working days after approval. Mr D voucher terms apply. No cash value from Puntr.', 'puntr'),
  ('mrd-r500', 'Mr D voucher R500', 'R500 Mr D gift voucher, delivered by email after approval.', 'retail_voucher', 50000, null, true, true, 'retail_voucher', 50000, 'code', 23, 'Delivered by email within 2 working days after approval. Mr D voucher terms apply. No cash value from Puntr.', 'puntr'),
  ('mrd-r1000', 'Mr D voucher R1,000', 'R1,000 Mr D gift voucher, delivered by email after approval.', 'retail_voucher', 100000, null, true, true, 'retail_voucher', 100000, 'code', 24, 'Delivered by email within 2 working days after approval. Mr D voucher terms apply. No cash value from Puntr.', 'puntr')
on conflict (code) do update set
  title = excluded.title,
  description = excluded.description,
  kind = excluded.kind,
  points_cost = excluded.points_cost,
  stock = excluded.stock,
  requires_approval = excluded.requires_approval,
  active = excluded.active,
  category = excluded.category,
  face_value_cents = excluded.face_value_cents,
  fulfilment = excluded.fulfilment,
  sort = excluded.sort,
  terms = excluded.terms,
  funded_by = excluded.funded_by;

insert into public.puntpoints_reward_cost_promotions
  (reward_id, base_points_cost, promotional_points_cost, starts_at, ends_at, reverted_at)
select
  r.id,
  r.face_value_cents,
  r.face_value_cents * 3,
  '2026-11-27 22:00:00+00'::timestamptz,
  '2026-12-31 22:00:00+00'::timestamptz,
  null
from public.rewards r
where r.code in (
  'takealot-r50','takealot-r100','takealot-r250','takealot-r500','takealot-r1000',
  'mrd-r50','mrd-r100','mrd-r250','mrd-r500','mrd-r1000'
)
on conflict (reward_id) do update set
  base_points_cost = excluded.base_points_cost,
  promotional_points_cost = excluded.promotional_points_cost,
  starts_at = excluded.starts_at,
  ends_at = excluded.ends_at,
  reverted_at = null;
