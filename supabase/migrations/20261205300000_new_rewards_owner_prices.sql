-- The new rewards keep the owner's prices (3,000 and 1,500); the launch-period price multiplier does not apply to them.
delete from public.puntpoints_reward_cost_promotions
where reward_id in (select id from public.rewards where code in ('ott-r10', 'credits-5'));
update public.rewards set points_cost = case code when 'ott-r10' then 3000 else 1500 end
where code in ('ott-r10', 'credits-5');
