-- "Bring your pool over" release comms (owner, 19 Dec 2026): Mini-Leagues do have a prize, the monthly voucher
-- giveaway (open, Puntr-funded), so the article and email no longer say "no prize". Both are still unpublished
-- and unsent; this only replaces the one sentence in each.

update public.newsroom_articles set body = replace(body,
  $o$- Mini-Leagues are free for members aged 18 and over, with no entry fee, no prize and no money involved.$o$,
  $n$- Mini-Leagues are free for members aged 18 and over, with no entry fee and nothing to stake. Your pool also counts for the [monthly voucher giveaway](/leagues#giveaway): verified members with at least 15 settled picks in the month, in a league of 4 or more, are entered free. T&Cs apply.$n$),
  updated_at = now()
where slug = 'bring-your-pool-over';

update public.marketing_email_campaigns set content = replace(content,
  $o$Mini-Leagues are free, with no entry fee, no prize and no money involved.$o$,
  $n$Mini-Leagues are free, with no entry fee and nothing to stake. Your pool also counts for the monthly voucher giveaway: verified members with at least 15 settled picks in the month, in a league of 4 or more, are entered free.$n$),
  updated_at = now()
where name = 'Release: Bring your pool over' and status = 'draft';
