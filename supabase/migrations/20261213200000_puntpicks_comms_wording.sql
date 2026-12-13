-- Owner rules of 13 Dec 2026: "Matchday Hub" (not Discover); PUNT AI covers all AI features. Wording only.
update public.newsroom_articles
set body = replace(replace(body,
      'PuntPicks is a new PUNT AI feature for football.', 'PuntPicks is a new PUNT AI feature for football, and the PUNT AI home for drafting your picks.'),
      'Open PuntPicks from the Tools menu, the side navigation, Discover, a match page or after you post a pick.',
      'Open PuntPicks from the Tools menu, the side navigation, the Matchday Hub, any match page, PUNT AI or right after you post a pick.')
where slug = 'puntpicks-is-here';

update public.marketing_email_campaigns
set subject = 'New on Puntr: PuntPicks, drafted by PUNT AI',
    heading = 'PuntPicks is here',
    content = E'This is a service update about Puntr features.\n\n**New: PuntPicks, a PUNT AI feature**\n\n• PUNT AI drafts football picks for the fixtures you choose, today''s top five or a surprise selection\n\n• Every draft shows its confidence, short reasoning and cited sources\n\n• You review each draft and lock only the ones you want. Nothing is placed for you\n\n• Quick and Deep drafts. Credits are taken only when your drafts are delivered, and Puntr Pro includes PuntPicks within fair use\n\n• Find PuntPicks in the Tools menu, the Matchday Hub, PUNT AI and on every match page\n\n**Also: a fresh look for PuntPoints**\n\nPuntPoints now has its own look across Puntr. Points still reward activity, never results, and have no cash value.\n\nPuntr never places bets and gives no staking advice.\n\n18+ only. T&Cs apply. National Responsible Gambling Programme helpline: 0800 006 008.'
where name = 'Release: PuntPicks is here' and status = 'draft';

insert into public.platform_implementation_tasks (title, description, category, status, priority, progress, sort_order)
select 'Owner rules: Matchday Hub wording, PuntPoints branding, Sparkles retired, entry-point clean-up',
       'Discover is now Matchday Hub and Predictions no longer names the hub; PuntPoints wordmark, homepage banner and side-nav entry; Sparkles icon replaced by pen-line for PuntPicks; duplicate PuntPicks banner removed from Tools; email draft and Newsroom article reworded.',
       'feature', 'completed', 'high', 100,
       (select coalesce(max(sort_order), 0) + 10 from public.platform_implementation_tasks)
where not exists (select 1 from public.platform_implementation_tasks where title = 'Owner rules: Matchday Hub wording, PuntPoints branding, Sparkles retired, entry-point clean-up');
