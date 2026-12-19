-- "What's new in Puntr - December 2026" roundup (owner, 19 Dec 2026): images between sections, published
-- Sunday 20 December 2026 at 12:00 SAST (10:00 UTC). The article row was saved as a DRAFT on 19 Dec; this sets its
-- final text and schedules it. A future published_at keeps the article, pop-up and bell hidden until then
-- (newsroom.ts, whats-new.ts and use-notifications.ts all read published_at <= now).
-- APPLY ONLY AFTER this release is deployed, so the cover and section images are live on puntr.co.za.
-- The member email stays a DRAFT in Admin > Emails until the owner approves its screenshot.

update public.newsroom_articles set
  body = $art$Puntr went live on 1 December 2026. In under three weeks, a lot has landed. Here is everything new, and what is coming before the year ends and into January.

New to Puntr? Start with [Your guide to Puntr](/newsroom/guide-to-puntr), pinned at the top of the Newsroom with a 60-second video tour.

## Your matchday

![Puntr goal and full-time alerts, off until you switch them on](/newsroom/live-goal-alerts.png)

- **Matchday Hub:** today's fixtures, live matches, results, tables and your shortcuts on one screen. It now opens first when you launch the installed Puntr app, and the Matchday tab sits in the bottom navigation.
- **Live scores for every fixture:** follow matches as they happen in [Live Scores](/live-scores). Live scores are unofficial. Picks are only graded from the verified result.
- **Goal and full-time alerts:** opt in to short alerts for the matches you have a pick on or follow. They are off until you switch them on.
- **Faster settlement:** Puntr now reads full-time results every two minutes for most leagues, so your picks settle much sooner after the final whistle.
- **Seven more competitions:** Scottish Premiership, Süper Lig, Belgian Pro League, Copa del Rey, Coppa Italia, DFB-Pokal and Coupe de France joined fixtures, results and settlement on 19 December.
- **More league tables that update themselves:** tables now refresh automatically and are checked against Puntr's verified results before they show in [Tables](/tables).
- **League Directory:** every league Puntr covers now has its own page in the [League Directory](/competitions), and you can favourite the leagues you follow.
- **Matches that never happened:** if a fixture is never played, its page now says why.

## The home of the Betway Premiership

- **PSL hub:** the [Betway Premiership hub](/competitions/betway-premiership) brings free PUNT AI previews for every PSL match, the free PSL Season League and this week's PSL leaderboard together on one page.
- **PSL first:** Betway Premiership fixtures now lead each day in the Matchday Hub and Fixtures, and anyone can open a match page before signing in.

## PUNT AI

![PUNT AI 1.3.1 (beta) on a Puntr match](/newsroom/punt-ai-1-3-1.png)

- **PUNT AI (beta):** our football assistant researches your question on external sources and shows where each answer came from. Since 11 December you can ask about any upcoming match in one tap, unlock a fuller match write-up and return to your match chats in [PUNT AI](/punt-ai).
- **Deep Analytics:** upcoming matches show a Confidence Score, an Algorithmic Read and a model analysis from recorded results.
- **Betslip Builder:** pick up to 10 football matches from the [Toolkit](/tools) and get a PUNT AI read of the whole slip and each pick.
- **PuntPicks:** PUNT AI drafts picks for the fixtures you choose. You review each draft and lock only what you want in [PuntPicks](/puntpicks). Nothing is placed for you.

## Play your mates

![Mini-Leagues on Puntr: play your mates, prove it](/newsroom/mini-leagues.png)

- **Mini-Leagues:** start a free private league in [Mini-Leagues](/leagues), share the link on WhatsApp and see who reads the game best. Share cards show off your league standings each week.
- **League bonuses:** leagues with 4 or more active members earn weekly PuntPoints bonuses, doubled over the festive weeks.
- **Follow members:** follow other members from their profiles and see their public picks in the Following feed.
- **Tipster Support:** Puntr Pro members now unlock [Tipster Support](/tipster-support) after 5 correct picks in a row. We let you know in the app and by push notification as your streak builds, and again when Tipster Support unlocks.

## PuntPoints and rewards

- **PuntPoints reward accuracy:** correct picks earn the points, upsets earn more and streaks earn bonuses. Wrong picks earn nothing, and existing balances stayed as they were.
- **Weekly top predictors:** the top 10 on the weekly leaderboard earn bonus PuntPoints, paid on Tuesdays.
- **Rewards:** redeem points in [Rewards](/rewards) for perks such as OTT vouchers and Pay-As-You-Go credits. PuntPoints are never cash.

## Credits, Puntr Pro and your account

![Credits and Puntr Pro: what they unlock and what stays free](/newsroom/credits-and-puntr-pro-are-live.png)

- **Pay-As-You-Go credits and Puntr Pro:** both opened on 4 December. See what each one unlocks on [Pricing](/pricing).
- **Quicker top-ups and receipts:** top up credits in fewer taps, and find your billing history with PDF receipts in your [Wallet](/wallet).
- **Responsible Play:** take a break or self-exclude any time in [Responsible Play](/account/responsible-play).
- **System Status:** check whether Puntr is running normally on the [System Status](/status) page.

## Coming up

![Coming next on Puntr: Fantasy Arena 3.0 and rugby in January](/newsroom/whats-new-december-2026-coming-next.png)

- **Festive League, 26 December to 7 January:** a free public league for every member over the holidays. Join it in [Mini-Leagues](/leagues).
- **Fantasy Arena 3.0:** our fantasy game for football, rugby and basketball, with community leagues, head-to-head duels and seasonal leaderboards. We'll announce its launch date in the Newsroom.
- **Rugby in January 2027:** we're preparing rugby coverage, starting with the United Rugby Championship, to go live in January 2027. Follow progress on the [Roadmap](/roadmap).

Thank you for making Puntr's first month what it is. Predict smarter. Prove it.

18+ only. T&Cs apply. Puntr never takes bets. National Responsible Gambling Programme helpline: 0800 006 008.$art$,
  excerpt = $e$Everything new on Puntr since launch on 1 December 2026, plus what is next: the Festive League, Fantasy Arena 3.0 and rugby in January 2027. 18+. T&Cs apply.$e$,
  cover_image_url = 'https://puntr.co.za/newsroom/whats-new-december-2026.png',
  og_image_url = 'https://puntr.co.za/newsroom/whats-new-december-2026.png',
  published_at = '2026-12-20T10:00:00Z'
where slug = 'whats-new-in-puntr-december-2026' and status in ('DRAFT', 'SCHEDULED');

-- Pop-up first (it carries the article id), so publishing adds no second bell notification.
insert into public.notifications (title, message, category, target_url, newsroom_article_id, audience, published_at, popup_until)
select a.title, a.excerpt, 'Product Development', '/newsroom/whats-new-in-puntr-december-2026', a.id, 'all',
  a.published_at, a.published_at + interval '14 days'
from public.newsroom_articles a where a.slug = 'whats-new-in-puntr-december-2026'
on conflict (newsroom_article_id) do nothing;

update public.newsroom_articles set status = 'PUBLISHED'
where slug = 'whats-new-in-puntr-december-2026' and status in ('DRAFT', 'SCHEDULED');
