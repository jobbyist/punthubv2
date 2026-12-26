## 29 December 2026: Market Moves, Beat the market and Puntr v the market (Terms and Privacy 2026-12-29-market-features) `[attorney review]`

- **What changed (owner approval, 26 Dec 2026):** three features use the Polymarket prices Puntr already collects. Market Moves lists matches whose chances have shifted, with optional alerts. Beat the market compares the chance for a pick when it was locked with the chance at kick-off and ranks members monthly. Puntr v the market counts, each week, who called more results: the market, Puntr's model or the community. No trading, orders, wallets or deposits: section 15 is unchanged and still true. No money, credits, PuntPoints or prizes depend on them. All three are free, with no sponsor.
- **Data:** new tables `market_price_points` and `market_weeks` (public match data, no member data), `market_calls` (pick, chance when locked, chance at kick-off), `market_alert_settings` (on or off, size of move, which matches) and `market_alerts_sent` (kept 30 days). Members have no direct read or write. Member data is in the data export and deleted with the account. No new processor, tracker or cookie. Migration `20261229060000_market_features.sql`.
- **Pages:** `/terms` section 4 (new paragraph) and `/privacy` (new row "Market Moves and Beat the market", and the prediction-market data paragraph), EN and AF; `notice_versions` rows terms and privacy `2026-12-29-market-features` (migration `20261229061000_market_features_release.sql`). `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** showing prediction-market prices and a price-move alert to South African members; ranking members on the board by default, with legitimate interest as the basis; what must change before any part is paid for or sponsored; Afrikaans.

## 26 December 2026: partner bookmaker prices on match cards (Affiliate disclosure) `[attorney review]`

- **What changed (owner request, 26 Dec 2026: "Turn on 1xbet odds now"):** an upcoming football match card can carry a part labelled "Ad" with 1xBet's prices for the match result and the time Puntr read them, or a plain link when there is no fresh price. Each opens Puntr's own tracking link. It carries 18+, "T&Cs apply", 0800 006 008 and the note that 1xBet holds only a Curaçao licence. Only members who confirmed 18+ see it. Puntr Pro members and members on a break never do. A price older than six hours is hidden. Picks keep Puntr's odds.
- **Fantasy Arena:** no bookmaker banner or full-screen ad shows on any Fantasy Arena page.
- **Data:** prices come from The Odds API, not from a bookmaker's website. New table `odds_api_reads` (time, league, credits used) holds no member data. The ad is counted once per page, only with affiliate tracking consent, as every other placement. No new processor, tracker or cookie. Migration `20261226050000_bookmaker_odds_on_cards.sql`.
- **Pages:** `/affiliate-disclosure` (EN and AF) has a new paragraph and names the "Ad" label; the `/sports/soccer` answer on odds comparison now matches. `/terms`, `/privacy`, `/cookies`, `/refunds`: not changed, and no notice version (the disclosure has none).
- **Review `[attorney review]`:** whether the owner's attorney-approved exception for 1xBet covers its prices and links on every match card, given the National Gambling Board's December 2025 notice on advertising by operators without a South African licence; whether a price beside a tracking link is an advertisement under section 15 of the National Gambling Act and carries the prescribed warning; Afrikaans.

## 28 December 2026: Fantasy Arena opening day: Arena Points, credits, returned entries and trading cards (Terms and Privacy 2026-12-28-fantasy-arena-credits; Refunds) `[attorney review]`

- **What changed (owner request, 26 Dec 2026):** the pages now say what is true once the Arena opens to every member. Arena Points can be used inside the game (a player's stats in Story Mode and, later, trading cards), not only to rank squads. Story Mode, Face-Off and trading cards each have their own paragraph. Face-Off lists every case in which an entry comes back, the random call after one missed call, the loss after two in a row and the draw when both miss two. The monthly credits in Puntr Pro and the Annual Pass also pay for full episodes and Face-Off entries. Trading cards are described "once we open them", so the text is true before and after that switch. Arena head to heads in a Mini-League no longer sit in the "no prize" sentence.
- **Data:** the trading cards release (`20261226020000_arena_cards.sql`, switched off) adds `fantasy_cards` (Puntr's own content), `fantasy_card_holders` (card, member, number, points paid, who gave it, time) and `fantasy_entries.card_boosts`. Members have no direct read or write; holdings are in the data export and deleted with the account. Nothing else new is collected. `/privacy` drops "in testing", adds whether a full episode was paid for, Arena Points used on a player, invite links, and trading cards (which card, number, points paid, reason for a card given or taken back, shown to signed-in members on a profile, deleted with the account).
- **Pages:** `/terms` section 4 (Annual Pass, credits and Pro, Fantasy Arena, Story Mode, Face-Off, trading cards) and section 10 (monthly credits); `/privacy` row "Fantasy Arena"; `/refunds` new card "Credits used in Fantasy Arena"; EN and AF. `notice_versions` rows terms and privacy `2026-12-28-fantasy-arena-credits` (migration `20261226030000_legal_fantasy_arena_opening.sql`). `/cookies`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** a paid entry to a match with nothing to win; whether a full episode is exempt from the 7-day cooling-off right once it is opened; returning monthly credits to an allowance that may since have lapsed; card numbers passing to someone else after an account is closed; Afrikaans.

## 28 December 2026: Story Mode and Face-Off open with Fantasy Arena (Terms 2026-12-28-fantasy-arena-story) `[attorney review]`

- **What changed (owner request, 26 Dec 2026):** Story Mode and Face-Off are due to open to every member who can play Fantasy Arena, on the day the Arena opens. Each still has its own switch. The full version of an episode is described as voices and a comic to keep: "animated scenes" is gone, because episode 1 has none. "In testing" is gone from the heading. Prices are the same: an episode is free, or 5 credits once for the full version; a Face-Off entry is free three times, then 1 credit.
- **Data:** nothing new. A job (`faceoff-sweep`, every 15 minutes) gives an entry back once a challenge has gone 24 hours without an answer. Migration `20261226013000_arena_story_faceoff_ready.sql`.
- **Pages:** `/terms` paragraph "Story Mode and Face-Off" (EN and AF); `notice_versions` row terms `2026-12-28-fantasy-arena-story`. `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** as for the pilot entry below, above all the 1-credit Face-Off entry; Afrikaans.

## 25 December 2026: Fantasy Arena Story Mode and Face-Off pilot (Terms and Privacy 2026-12-25-fantasy-arena-pilot) `[attorney review]`

- **What changed (owner approval, 25 Dec 2026):** a pilot for members who already have Fantasy Arena access: Story Mode episode 1 (a free version, or a full version for 5 credits) and friendly Face-Offs (first three entries free, then 1 credit, returned when nobody accepts in 24 hours). Both ship switched off (`fantasy_story_enabled`, `fantasy_faceoff_enabled` = 'false'). Nothing can be won in either: no credits, PuntPoints, vouchers or money. No PuntPoints stake.
- **Data:** new tables `fantasy_story_seasons`, `fantasy_story_episodes`, `fantasy_story_versions` (Puntr's own content, no member data), `fantasy_story_runs`, `fantasy_story_saves`, `fantasy_story_unlocks`, `fantasy_story_stats`, `fantasy_faceoffs`, `fantasy_faceoff_entries`, `fantasy_faceoff_calls`, `fantasy_faceoff_lines`, `fantasy_faceoff_settings`. Members have no direct read or write; every call goes through a function that checks access, 18+, good standing and a responsible-play break. In the data export; Story progress, settings and quick lines are deleted with the account. Quick lines come from a fixed list of 12, so no free text is stored. Migration `20261225222000_arena_story_and_faceoff.sql`. No new processor, tracker or cookie.
- **Pages:** `/terms` new paragraph "Story Mode and Face-Off" and one sentence in the Fantasy Arena paragraph; `/privacy` row "Fantasy Arena" (EN and AF); `notice_versions` rows terms and privacy `2026-12-25-fantasy-arena-pilot`. `/refunds`: not changed, returned entries are described in `/terms`. `/cookies`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** a paid entry to a head to head game with nothing to win; paid full episodes; a comic book and animated scenes on an 18+ platform (a saved PDF can be passed on, so every page carries the 18+ line); Afrikaans.

## 28 December 2026: Fantasy Arena opens to members, with full admin controls (Terms and Privacy 2026-12-28-fantasy-arena-open) `[attorney review]`

- **What changed (owner request, 25 Dec 2026):** the wording now covers the Arena once it is open to every member who is 18 or older, not only early access. Opening it is still a separate switch. Admins can set season dates, move or call off a round, switch sprints and the cup off, remove a squad, keep one member out with a reason that member sees, give or take back a badge, change club and player names, prices and shirt numbers, and message players inside Puntr. Results that members have played can't be cleared. Still free, with nothing to win but a place or a badge.
- **Data:** new table `fantasy_blocks` (member, reason, admin, time), readable by that member and admins, in the data export and deleted with the account. Changes are logged in `admin_actions`. No new processor or cookie. Migration `20261225234500_fantasy_arena_manage.sql`.
- **Pages:** `/terms` Fantasy Arena paragraph and `/privacy` row "Fantasy Arena" (EN and AF); `notice_versions` rows terms and privacy `2026-12-28-fantasy-arena-open`. `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** the five open Fantasy Arena questions are now listed in Admin > Attorney reviews and in Admin > Fantasy Arena; keeping a member out of the game; Afrikaans.

## 26 December 2026: rugby and basketball in Fantasy Arena (Terms and Privacy 2026-12-26-fantasy-arena-sports) `[attorney review]`

- **What changed (owner approval, 25 Dec 2026):** Fantasy Arena gets a rugby round and a basketball round each day beside football, each with invented clubs and players, its own squad of five and its own season table. Both sports ship switched off. An admin can switch each one on for admins only first, then for everyone who can play the Arena. Still free, with nothing to win but a place or a badge.
- **Data:** `fantasy_squads` now holds one row per member per sport, and rounds, clubs and players name their sport. No new kind of information is collected and there is no new processor or cookie. The data export lists every squad and names the sport of each round. Migration `20261225230000_fantasy_arena_rugby_basketball.sql`.
- **Pages:** `/terms` Fantasy Arena paragraph and `/privacy` row "Fantasy Arena" (EN and AF); `notice_versions` rows terms and privacy `2026-12-26-fantasy-arena-sports`. `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** simulated rugby and basketball beside football in a free game; Afrikaans.

## 25 December 2026: captains can delete a private Mini-League (Terms and Privacy 2026-12-25-delete-league) `[attorney review]`

- **What changed (owner request, 25 Dec 2026):** a captain can delete a private Mini-League they started, after a clear confirmation (they type the league's name when other members are in it). It closes for every member at once, open invitations are cancelled and the other members are told in the app. Picks, results and PuntPoints already earned stay. League PuntPoints not paid yet are lost and the league stops counting for the monthly giveaway. Public leagues can't be deleted by anyone but Puntr. A league also shows no member count until someone other than its captain joins.
- **Data:** new column `leagues.deleted_at`. A deleted league can no longer be read by its members. An admin can restore it for 30 days; then the daily job `leagues-purge-deleted` erases the league, its memberships, invitations, join records and Fantasy Arena matchups. Migration `20261225204500_captain_delete_league.sql`.
- **Pages:** `/terms` Mini-Leagues clause and `/privacy` row "Mini-Leagues" (EN and AF); `notice_versions` rows terms and privacy `2026-12-25-delete-league`. `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** a captain's deletion removing other members' unpaid league PuntPoints and their giveaway entries from that league; the 30-day period; Afrikaans.

## 25 December 2026: Admin > Messages (no policy version change) `[attorney review]`

- **What changed:** admins review reported messages in their own screen and can pause a member's messages for 7, 30 or 90 days. The member gets an in-app notification with the end date and how to contact support, never who reported. Each action is written to the admin log. The screen shows counts and reported messages only.
- **Data:** a report now records its outcome. If a profile row is ever deleted, the report stays and the link to the person is removed.
- **Pages:** `/privacy` already covers reports (kept until closed, then up to 12 months) and account administration; not changed.
- **Review `[attorney review]`:** the wording of the pause notification; whether a member needs a formal appeal step beyond support.

## 25 December 2026: Fantasy Arena early access by group, corrections and reports (Terms and Privacy 2026-12-25-fantasy-arena-groups) `[attorney review]`

- **What changed (owner decisions, 25 Dec 2026):** all Founding Members, brand ambassadors and Puntr Pro members get into Fantasy Arena early, beside admins and people added by hand. Admins can pause the game, correct a finished result with a reason that players see, and answer reports. A member can report a round they played in, once, for seven days. Every player now has an invented, drawn portrait.
- **Owner decision on licensing (25 Dec 2026):** the owner answered the open question of whether a free simulated game with no prize needs a licence: no licence is needed. Recorded as the owner's decision, not as counsel's advice.
- **Data:** access for the three groups is worked out from the founding number, the ambassador record and the Pro standing that Puntr already holds; no new list is kept. New tables `fantasy_reports` (member, round, message, answer) and `fantasy_corrections` (round, change, reason, admin). Reports are in the data export and deleted with the account. Migration `20261225200000_fantasy_arena_admin_controls.sql`.
- **Pages:** `/terms` Fantasy Arena paragraph and `/privacy` row "Fantasy Arena" (EN and AF); `notice_versions` rows terms and privacy `2026-12-25-fantasy-arena-groups`. `/pricing` is not changed: early entry is not advertised or sold as a Pro benefit. `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** early entry for a paying group while the game itself has no paid advantage; Afrikaans.

## 24 December 2026: PUNT AI 1.4.0, one monthly credit allowance and past meetings (Terms and Privacy 2026-12-24-punt-ai-140) `[attorney review]`

- **What changed (owner approval, 24 Dec 2026):** Puntr Pro includes 150 credits a month for every PUNT AI feature, in place of separate daily and monthly limits. Annual Passes reserved from 25 December 2026 include 50 a month; passes created before then keep their earlier limits. Monthly credits are used first and do not carry over; bought credits are used after them, with the price confirmed first. Confirmed 18+ members get 6 credits once, after their first pick. PUNT AI can look up past meetings of two teams for 2 credits, charged only when two publications print the same score with its date.
- **Data:** `team_meeting_unlocks` records which match a member unlocked and when; `team_meetings` holds shared results with no member data. Only team names and the competition go to Parallel. A question waiting during checkout is kept in the browser tab only (`puntr:topup:question`) and removed when used. The data export now lists matches opened in PUNT AI.
- **Pages:** `/terms` (Annual Pass, credits and Pro, betting slips, PUNT AI), `/privacy` (PUNT AI), `/refunds` (monthly credits), English and Afrikaans; `notice_versions` rows for terms and privacy (migration `20261224120000_punt_ai_140_release.sql`). `/cookies` and `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** changing what a monthly Pro subscription includes during a paid month; the older-pass protection; whether 6 free credits after a first pick count as an incentive to predict; the tab-only storage as strictly necessary; Afrikaans.

## 25 December 2026: direct messages (Privacy 2026-12-25-direct-messages) `[attorney review]`

- **What changed (Session 6, owner delegated):** opt-in direct messages (DMs), off by default for every member. The owner asked for them to be switched on on 25 December 2026 (`dm_enabled` = true). Reported messages show in Admin > Reports. Two channels, each switched on by the member in Account > Privacy: (1) Puntr Pro members with members whose Tipster Support is active; (2) members of the same Mini-League, private or public. A pair can talk only when both have the channel on, neither has blocked the other, and both are human, 18+ attested, in good standing and not on a responsible-play break. AI profiles never send or receive.
- **Data:** new tables `dm_settings`, `dm_blocks`, `dm_threads`, `dm_thread_state`, `dm_messages`, `dm_reports` (each readable only by the people involved; reports also by admins). Text only, 1 to 1000 characters. Messages are deleted after 90 days (daily job `dm-purge-expired`); a deleted message is erased at once; deleting an account erases the messages the member sent, their settings and blocks. A report keeps a copy of the reported message until closed, then up to 12 months. Added to the data export (`direct_messages`). Migration `20261225060000_direct_messages.sql`. No new processor, tracker or cookie. No message text goes to any AI service. In-app notification only (no email, SMS or push), never showing the message.
- **Safety controls:** block, mute, remove from my list, report; no links, email addresses, phone numbers, bookmaker or partner names or betting promotion (automatic filter, reports are the backstop); limits of 60 messages an hour, 30 an hour per conversation, 10 new conversations a day; three different members reporting the same member in 7 days pauses their DMs for 7 days.
- **Pages:** `/privacy` new row "Direct messages" (EN and AF), Last updated version `2026-12-25-direct-messages`; `notice_versions` row privacy `2026-12-25-direct-messages`. `/terms`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed. [attorney review] a short "Messages" conduct rule on `/terms` may be wanted before launch.
- **Review `[attorney review]`:** (1) keeping a reported message's text after the sender or recipient deletes it (legitimate interest in member safety); (2) the 90-day retention for messages; (3) whether Tipster Support tipsters messaging paying supporters needs wording in Terms section 6A so messages are not read as tips sold outside the scheme; (4) the automatic filter is a safeguard, not a guarantee; (5) the other member sees your username and avatar in a conversation.

## 24 December 2026: AI tipsters count in the community split (Terms 2026-12-24-community-split) `[attorney review]`

- **What changed (owner request, 24 Dec 2026):** the community split on a match counts Match result picks from members and from Puntr's own AI tipsters. The split always says how many picks came from each. AI tipsters share their Match result picks out like the researched chances for that match. AI picks stay off member leaderboards.
- **Data:** nothing new is collected.
- **Pages:** `/terms`, AI participants paragraph; `notice_versions` row terms `2026-12-24-community-split`. `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** calling the combined figure a "community split" when most picks may be from AI tipsters; the label that shows the numbers.

## 24 December 2026: Voucher logos and a trademark notice on the Rewards page `[attorney review]`

- **What changed (owner request, 23 Dec 2026):** voucher rewards show the OTT, Takealot and Mr D logos supplied by the owner. Under them: the names and logos belong to their owners, are shown only to say which voucher it is, and those companies do not sponsor, endorse or run Puntr's rewards. "Rewards are provided by our partners and subject to their terms" is replaced by "Rewards depend on stock, and we check every request before sending it", because the brands are not partners.
- **Data and legal pages:** nothing changed.
- **Review `[attorney review]`:** using the three logos without a written licence; the wording of the notice.

## 24 December 2026: Fantasy Arena in Mini-Leagues, Kasi Knockout Cup and badges (Privacy 2026-12-24-fantasy-arena-leagues) `[attorney review]`

- **What changed (owner request, 23 Dec 2026):** early-access members can enter an eight-squad knockout cup, earn badges that stay inside the Arena, and play head to head in a private Mini-League once its captain switches Fantasy Arena on. Nothing can be won but the badge or the place in the table.
- **Data:** new tables `fantasy_leagues` (league, who switched it on), `fantasy_matchups` (who met whom, points), `fantasy_cups`, `fantasy_cup_entries`, `fantasy_cup_ties` and `fantasy_badges`. Members cannot read them directly; league results show only to that league. Account deletion and the data export cover them. Migration `20261224030000_fantasy_arena_leagues_cup_badges.sql`.
- **Pages:** `/privacy` row "Fantasy Arena" (EN and AF); `notice_versions` row privacy `2026-12-24-fantasy-arena-leagues`. `/terms`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** a free knockout contest with no prize; Afrikaans.

## 24 December 2026: The Betslip Builder keeps your slip on your device (Privacy choices 2026-12-24-betslip) `[attorney review]`

- **What changed (owner request, 23 Dec 2026):** the Betslip Builder has its own page with Puntr's odds, combined odds and the chance that every pick comes off; a slip can be saved privately or locked as separate picks. The Betting Slip Converter is now called the Betslip Converter and has its own page. Prices, credits and the data sent to the research provider are unchanged.
- **Data:** new browser storage `puntr:betslip` (match, chosen market and selection, team and competition names, kick-off time), at most 10 picks. Nothing is sent until the member analyses, saves or locks the slip. No new table, tracker or processor.
- **Pages:** `/cookies`, English and Afrikaans; `notice_versions` row tracking `2026-12-24-betslip` (migration `20261224021000_betslip_notice.sql`). `/terms`, `/privacy`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** treating `puntr:betslip` as strictly necessary storage; Afrikaans.

## 24 December 2026: Fantasy Arena game for early access (Terms and Privacy 2026-12-24-fantasy-arena) `[attorney review]`

- **What changed (owner request, 23 Dec 2026):** admins and invited members can play Fantasy Arena: a squad of five invented players within a virtual budget, a captain who counts double, one simulated round a day and optional hourly sprints. Arena Points rank squads and do nothing else. No PuntPoints are awarded. Squads run by the game are marked "Arena squad".
- **Data:** new tables `fantasy_squads` and `fantasy_entries` (member, five players, captain, points, place) and game tables without personal data (`fantasy_clubs`, `fantasy_players`, `fantasy_rounds`, `fantasy_fixtures`). Members cannot read the tables directly. Deleting an account removes the squad, access and rounds not yet started; played rounds stay as "Deleted user". The data export includes Fantasy Arena. Migration `20261224020000_fantasy_arena_game.sql`.
- **Pages:** `/terms` section 4 (new Fantasy Arena paragraph) and `/privacy` row "Fantasy Arena" (EN and AF); `notice_versions` rows terms and privacy `2026-12-24-fantasy-arena`. `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) that a free simulated game with no prize needs no licence; (2) changing rules or resetting results during testing; (3) display name, squad, points and place shown to other players; (4) keeping nameless played rounds after deletion; (5) Afrikaans.

## 24 December 2026: Puntr sets the odds on every pick; own odds only from a slip photo (Terms and Privacy 2026-12-24-puntr-odds) `[attorney review]`

- **What changed (owner request, 23 Dec 2026):** members can no longer type the odds on a pick. Puntr sets them: from public Polymarket prices where a match has enough activity, otherwise from Puntr's own model of past results. Betway Premiership matches always use Puntr's own model. Stacked Picks use the same odds. The only exception is a bookmaker slip photo that Puntr reads: the odds on it are used when they are no more than 15% above Puntr's. Picks made before this change keep the odds the member entered.
- **Data:** a slip photo is now read on Puntr's own server instead of on the member's device, and that copy is deleted straight after reading. New table `slip_readings` (matches, markets, odds, and a hash of the cleaned slip text to spot reuse; no name, account number or image). `predictions.odds_source` records where the odds came from. No new processor; the photo never goes to an AI service. The existing fallback (cleaned text only, to Google Gemini) is unchanged.
- **Pages:** `/terms` sections 4, 6 and 10, `/privacy` rows "Betting slips" and "Public pick record", the Polymarket and slip photo paragraphs (English and Afrikaans); Support centre and `/sports` answers on odds. `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) Polymarket prices now set the odds on picks, not only a comparison: please confirm Polymarket's terms allow this use in South Africa; (2) publishing Puntr's own odds while Puntr is not a bookmaker; (3) keeping what was read from a slip while the account is open; (4) Afrikaans.

## 24 December 2026: Fantasy Arena public page and early access list (Privacy 2026-12-24-fantasy-early-access) `[attorney review]`

- **What changed (owner request, 23 Dec 2026):** `/fantasy-arena` is a public page about a coming free game with invented clubs and players, with the existing "tell me when it opens" button. Admins can give chosen members early access by username. The unused draft set-up screen is removed.
- **Data:** new table `fantasy_access` (member, admin who added them, time; readable by that member and admins). Migration `20261224010000_fantasy_arena_access.sql`.
- **Pages:** `/privacy` new row "Fantasy Arena early access" (EN and AF); `notice_versions` row privacy `2026-12-24-fantasy-early-access`. `/terms`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** legitimate interest as the basis for the early access list.

## 23 December 2026: Picks are void as soon as a match is postponed, cancelled or abandoned (Terms 2026-12-23-void-rule) `[attorney review]`

- **What changed (owner request, 23 Dec 2026):** a pick on a postponed match is void as soon as the postponement is confirmed. Before, Puntr waited 72 hours in case the match was replayed. Single and stacked picks follow the same rule. A void pick earns no result points and does not count for or against the record; points already earned for locking the pick stay. Members get an alert that names what happened. Alerts are no longer sent to Puntr's AI profiles, and a match reminder is not sent once the match has started.
- **Also:** reward prices are 1.5 times the standard rate (were 3 times). The rate shown on the Rewards page is the price charged; the Terms state no rate.
- **Data:** nothing new is collected. Migration `20261223220000_void_not_played_and_timely_alerts.sql`.
- **Pages:** `/terms` section 9 (English and Afrikaans) and the Support centre answer on postponed matches; `notice_versions` row terms `2026-12-23-void-rule`. `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** applying the new rule to picks locked before today: one member pick (Stellenbosch v Mamelodi Sundowns, 20 December 2026) is voided under it, which the 72-hour rule would also have voided by now.

## 23 December 2026: Pick before you join, picks kept through sign-up, and a compact privacy bar (Privacy choices 2026-12-23-pick-first) `[attorney review]`

- **What changed (owner approved the designs, 23 Dec 2026):** (1) a visitor can tap a match result on the homepage or in Matchday Hub before signing up; the pick waits on their device and is offered for locking in the last sign-up step. (2) The first-visit privacy bar now opens with one sentence ("Analytics, affiliate tracking and PFIE learning stay off unless you accept") and shows the full notice behind "What this means". The full notice text, the three separate purposes, the equal Reject and Accept buttons and the "off until you accept" default are unchanged. The owner reported that legal counsel approves the shorter wording (23 Dec 2026).
- **Data:** new browser storage `puntr:pending-picks` (match, chosen result, team and competition names, kick-off time), at most 10 picks, cleared when locked, at kick-off or after 24 hours. Nothing is sent to Puntr until the member locks the pick with the existing `create_prediction` call. No new tracker, cookie, processor or table.
- **Pages:** `/cookies` lists the new storage (English and Afrikaans); `notice_versions` row tracking `2026-12-23-pick-first` (migration `20261223201000_tracking_notice_pick_first.sql`). `CONSENT_NOTICE_VERSION` is unchanged because the purposes and the full notice are unchanged, so nobody is asked again. `/terms`, `/privacy`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** treating `puntr:pending-picks` as strictly necessary storage (the visitor asked for the pick to be kept), so it is not behind consent.

## 23 December 2026: Brand Ambassador Festive League campaign, co-captain title, joining voucher (Terms and Privacy 2026-12-23-ambassador-festive) `[attorney review]`

- **What changed (owner request, 23 Dec 2026):** (1) an approved ambassador who joins the public Festive League gets the title "co-captain", shown beside their name in the standings; it gives no extra points, entries or powers. (2) Puntr can give an ambassador a joining voucher (R100 OTT for the first ambassador): an admin saves the code and it is emailed once the ambassador has joined. (3) The ambassador dashboard shows campaign targets and totals: people who joined the Festive League through the ambassador's link, how many of them make 3 or more picks in a week, and the size of the ambassador's largest private league. (4) A league link that carries an ambassador's code now records that ambassador for existing members too, not only new accounts. (5) Ambassador emails can go out until 23:45 SAST (was 19:45).
- **Data:** new table `ambassador_vouchers` (retailer, value, code, times; admin read only). `league_join_events.referrer_id`, already used for member links, can now hold the ambassador's account. Ambassadors see totals only, never names or references for these figures. Migration `20261223200000_ambassador_festive_campaign.sql`.
- **Pages:** `/privacy` rows "Ambassador referrals" and "Ambassador programme", `/terms` giveaway paragraph (English). `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) ambassadors may enter the monthly giveaway although people who "work for Puntr" may not: the owner confirmed on 23 Dec 2026 that ambassadors are independent contractors, not employees, and may win rewards; please confirm the wording; (2) recording an existing member's join against an ambassador on legitimate interest; (3) the brief email's statement that Puntr may offer a paid monthly commission of up to R1 000 after 30 days, depending on performance and not automatic, and R50, once, for each ambassador introduced who brings in 5 active players (pending until an admin approves it); the Programme Terms are still a draft; (4) Afrikaans.

## 20 December 2026: Multi-source PUNTR MODEL and PFIE match intelligence

- **What changed:** the Match Card model now combines PFIE verified results and standings with public, source-cited football information from shared PUNT AI Match Write-ups and PuntPicks research. It can also use eligible Polymarket 1X2 market signals and aggregated public member 1X2 picks.
- **Member-data boundary:** the only member-derived signal is aggregate public 1X2 pick consensus from genuine members who have actively granted `pfie_learning` under notice version `2026-12-20-pfie-match-model`. One latest pick per consenting member is counted; user identifiers, pick reasoning, odds, stake and private picks are not stored in the model snapshot. Synthetic profiles are excluded.
- **PUNT AI boundary:** the ingestion reads only shared match write-ups and shared fixture-level PuntPicks research. It does not read PUNT AI chat messages, private prompts or member history. Write-up extraction is quota-guarded and only uses cited sources from the verified-domain allowlist.
- **Pages and consent:** the Privacy page and consent banner now describe aggregate public 1X2 pick consensus as a Match Card model signal. Consent notice version `2026-12-20-pfie-match-model` requires members to make a fresh, separate PFIE-learning choice before their picks can contribute. Old consent records are not carried forward for this signal. The pipeline remains off until the feature flag is enabled after migration and release approval.

## 20 December 2026: Public prediction-market data source disclosure and PFIE ingestion activation

- **What changed:** Puntr may display publicly accessible Polymarket market prices and probability indicators for informational comparison. Market data is attributed to Polymarket and is distinguished from bookmaker odds. The integration is read-only: no wallet connection, order placement, trade execution or transaction processing.
- **Data boundary:** PFIE stores public event and market metadata plus time-stamped order-book and liquidity observations. No member personal information, picks, private messages, PUNT AI chat history, payment information or synthetic-user activity is sent to Polymarket.
- **Pages:** `/terms` and `/privacy` updated in English and Afrikaans; `notice_versions` records Terms and Privacy version `2026-12-20-market-data`.
- **Operational cadence:** Gamma discovery every six hours; CLOB order-book snapshots every 15 minutes. The provider remains protected by the database rights registry and the server-side ingestion feature flag.

## 20 December 2026: Polymarket PFIE schema prepared, provider disabled (Phase 2; no live data collection)

- **What changed:** a disabled-by-default provider registry and server-only schema are prepared for Polymarket event discovery, binary markets, outcome asset IDs, order-book observations and sync-run audit. The schema is separate from the bookmaker reference-odds store. No API requests, market observations, member data or private account data are collected or stored by this release.
- **Rights gate:** the Polymarket provider cannot be enabled until collection, storage, display, attribution, retention and redistribution rights have been documented and approved. The current migration is not applied to the live database.
- **Pages:** /terms, /privacy, /cookies, /refunds and /affiliate-disclosure are unchanged; no notice_versions row is added because the provider is disabled and no new member data or processing is introduced.
- **Before Phase 3 activation:** update applicable legal copy and notice_versions, with any uncertainty marked [attorney review], before enabling ingestion or displaying live market data.

## 19 December 2026: league-invite sign-ups join that league; Festive League landing copy; Google button hidden in in-app browsers (no page changes) `[attorney review]`

- **What changed (owner, 19 Dec 2026, before the Meta Ads Festive League test; Platform Updates "Meta Ads onboarding fixes"):** (1) A visitor who taps "Sign up free to play/join" on a league invite page (`/l/CODE`) is joined to that league once their account exists, then goes to the Matchday Hub. The favourites and plan steps are skipped for them (they stay on the free plan; favourites can be added later on the account page). If the join fails, the normal steps follow. (2) The public Festive League invite page explains Puntr (free, 18+, nothing to stake, picks lock at kick-off and settle automatically) and hides its member count below 25. (3) Inside the Facebook, Instagram, Messenger, TikTok and Snapchat in-app browsers the Google sign-in button is replaced by a note to use email, because Google blocks sign-in there.
- **Data:** nothing new is collected. The join uses the existing `join_league` call (with the same public ad tags it already records); a default "soccer" favourites row is saved so the required-favourites check does not send the member back to sign-up. The in-app check reads the browser's user agent on the device only; nothing is stored or sent.
- **Pages:** `/terms`, `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed. `notice_versions`: no new row.
- **Review `[attorney review]`:** (1) joining the league at sign-up is treated as the member's own request (they tapped a button saying they are signing up to join or play); confirm no separate confirmation is needed; (2) the Festive League landing says "Puntr is free and 18+, with nothing to stake": confirm this wording against the Terms.

## 19 December 2026: NO PUNT INTENDED. email list, member opt-in from the magazine, and reading analytics (Privacy 2026-12-19-npi-subscribe) `[attorney review]`

- **What changed (owner request, 19 Dec 2026: "Use NO PUNT INTENDED as a channel to build our email marketing list", "Capture analytics events for every publication"):** every live issue and the magazine page have a "Get every volume by email" form: email, a required "I'm 18 or older" box, and a separate, optional, unticked box for Puntr news and offers. The PDF form gets the same optional box beside its new-volume box. Signed-in members instead turn on Puntr emails through their own account consent (`consent_records`, new source `npi`), the same record as Account > Privacy. Readers who already ticked the new-volume box on the PDF form join the list as weekly subscribers (no marketing consent is assumed).
- **Data:** new table `npi_subscribers` (email, weekly, marketing, source, first issue, notice version, times; admin read only, server writes only; flood guard). Unsubscribes use the existing `waitlist_unsubscribes`. New consent-gated analytics events `npi_section_viewed`, `npi_read_progress`, `npi_read_time` (rounded to 15 seconds), `npi_quiz_revealed`, `npi_feature_clicked`, `npi_subscribed`, `npi_promo_shown`, `npi_promo_dismissed`, `npi_archive_clicked`, and the existing NPI events now carry the issue slug; no email, name or text. Migration `20261219210000_npi_subscribers.sql`.
- **Pages:** `/privacy` new row "NO PUNT INTENDED. email list" (EN and AF), Last updated version `2026-12-19-npi-subscribe`; `notice_versions` row privacy `2026-12-19-npi-subscribe`.
- **Review `[attorney review]`:** (1) keeping the list until withdrawal, with no fixed end date; (2) a non-member's marketing consent recorded in `npi_subscribers` rather than `consent_records`; (3) whether moving PDF-form new-volume opt-ins onto the weekly list needs a fresh notice; (4) every email to the list must carry an unsubscribe link and skip `waitlist_unsubscribes`.

## 19 December 2026: NO PUNT INTENDED. magazine: PDF download by email, comments, reactions and "Listen to this" (Privacy 2026-12-19-npi-magazine) `[attorney review]`

- **What changed (owner request, 19 Dec 2026):** NO PUNT INTENDED. issues are published as magazine pages at `/no-punt-intended/<slug>` (Vol. 1 live on approval; Vol. 2 and 3 scheduled for 24 and 31 Dec 2026, 12:00 SAST). Each page has (1) a PDF download behind a short form: email address, a required "I'm 18 or older" box and a separate, optional, unticked box "Email me when a new volume of NO PUNT INTENDED. is out"; the PDF sits in a private storage bucket and is reached through a 10-minute signed link; (2) "Listen to this", which uses the reader's own device voice (Web Speech API, nothing sent) or plays a recorded MP3 an admin adds later; (3) reactions (the existing `social_reactions` table, new target `npi_issue`) and comments (members only, one level of replies, same posting rules and responsible-play guard as community posts; admins hide or remove). A promo card for the newest live issue shows on the homepage and Discover for signed-in members. Admin > NO PUNT INTENDED manages every volume.
- **Data:** new tables `npi_issues` (content, admin-managed), `npi_comments`, `npi_downloads` (email, issue, optional alerts consent, notice version, time; admin read only; retention job deletes download rows without the opt-in after 90 days and every row after 12 months). New private storage bucket `npi`. Consent-gated analytics events `npi_issue_viewed`, `npi_listen_started`, `npi_listen_finished`, `npi_pdf_downloaded`, `npi_reacted`, `npi_comment_posted`, `npi_shared`, `npi_promo_clicked` (volume, channel or placement only; no email or text). No new processor, tracker or cookie.
- **Pages:** `/privacy` two new rows (PDF download and new-volume emails; comments and reactions), English and Afrikaans, Last updated version `2026-12-19-npi-magazine`; `notice_versions` row privacy `2026-12-19-npi-magazine` (migration `20261219190000_npi_magazine.sql`). `/terms`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed (comments follow the existing community rules in the Terms).
- **Review `[attorney review]`:** (1) the new-volume opt-in is recorded in `npi_downloads` with its notice version rather than `consent_records` (which needs an account or anonymous ID): confirm this is enough evidence of consent; (2) the 90-day and 12-month retention periods; (3) whether the comment rules in the Terms cover magazine comments without a new clause; (4) the 18+ confirmation is a self-declaration, as on the waiting list.

## 19 December 2026: Google AdSense disclosure in the Privacy Statement; ads.txt added (Privacy 2026-12-19-google-ads) `[attorney review]`

- **What changed (owner approved the AdSense preparation plan, 19 Dec 2026):** Puntr is preparing to apply for Google AdSense. Google's Publisher Policies require the privacy policy to disclose that third parties may place and read cookies in users' browsers. `/privacy` section 10 is now "Cookies, browser storage, affiliate links and advertising" and adds an "Advertising by Google" paragraph: Google AdSense ads are planned on editorial pages (Newsroom, league tables, team and league pages) but not switched on; an "Advertising" choice will be added to Privacy choices before they are, and Google's ad code loads only after a member turns it on; third parties including Google may place and read cookies or similar identifiers to show, cap, measure and protect ads, and may use visits to Puntr and other sites for interest-based ads; links to Google's partner-sites policy, Google Ads Settings and aboutads.info; Pro members will not see these ads; pages with Google ads will not carry bookmaker ads; no name, email or account details go to Google. Section 6 names Google AdSense as a planned provider. English and Afrikaans.
- **Also:** `public/ads.txt` added with comments only (no seller line). The Google line is added once Puntr's AdSense publisher ID is issued.
- **Data:** nothing new is collected, no tracker, cookie or processor is switched on. `notice_versions` row privacy `2026-12-19-google-ads` and a legal review item (migration `20261219180000_privacy_google_ads.sql`).
- **Pages:** `/privacy` (EN and AF). `/cookies` not changed yet: the "Advertising" choice and its cookie list are added with the ad build on 23 Dec 2026. `/terms`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) consent as the POPIA basis for advertising cookies, and whether non-personalised Google ads also need consent; (2) the promise that pages with Google ads carry no bookmaker ads; (3) the wording on third-party cookies and the opt-out links.

## 19 December 2026: Monthly Mini-League giveaway rules published; the winner picks a R250 OTT, Takealot or Mr D voucher; "no prizes" removed from Mini-League copy (Terms and Privacy 2026-12-19-giveaway-vouchers) `[attorney review]`

- **What changed (owner, 19 Dec 2026):** the monthly Mini-League giveaway prize is now one R250 voucher, funded by Puntr, and the winner picks OTT, Takealot or Mr D (before: an OTT voucher "up to R250"). The draw now tells the winner in the app and by email; the winner picks on the Mini-Leagues page; an admin sends the code from Admin > Mini-Leagues & Growth > Giveaway, and the winner gets it in the app and by email. Owner rule (19 Dec 2026): no Mini-League copy or comms may say there are no prizes, so the Terms clauses, the Mini-Leagues page, the PSL Season League small print, two published articles, three scheduled or draft articles and four email drafts were reworded (PSL Season League copy only drops the wording, because that league does not count for the giveaway).
- **Data:** `giveaways.prize_options` (retailers offered); `giveaway_draws.voucher_choice`, `chosen_at`, `voucher_code`, `voucher_sent_at`, `voucher_sent_by`. New functions `my_giveaway_win` (winner only), `choose_giveaway_voucher`, `admin_giveaway_send_voucher`; `admin_run_giveaway_draw` now notifies the winner; `festive_campaign_public` and `giveaway_public` return the retailers. Migrations `20261219170000_giveaway_retail_vouchers.sql` and `20261219170100_mini_league_copy_no_prize.sql`.
- **Pages:** `/terms` section 7 new "Monthly Mini-League giveaway" rules (anchor `#giveaway`), Mini-Leagues clauses no longer say "no prizes", section 8 renamed "Leaderboards and the monthly giveaway"; `/privacy` new row "Monthly Mini-League giveaway"; English and Afrikaans; `notice_versions` terms and privacy `2026-12-19-giveaway-vouchers`. New legal review item "Monthly giveaway: retail vouchers ... and published rules".
- **Review `[attorney review]`:** (1) the rules under CPA s36 and its regulations (prize description, how and when the winner is told, records kept 3 years, free entry); (2) the defaults set without an owner decision: the code is sent within 5 working days of the winner's pick, and we may redraw if the winner does not pick within 30 days; (3) naming OTT, Takealot and Mr D without their endorsement (the rules say they do not sponsor it); (4) whether OTT should stay, since it can fund betting accounts; (5) whether Simple score leagues count (the code counts every league except the PSL Season League); (6) the Privacy row's lawful basis and 3-year retention of draw records.

## 19 December 2026: Bigger Mini-Leagues for office pools, Phase 1 (Terms 2026-12-19-league-limits) `[attorney review]`

- **What changed (owner approved the plan's five decisions, 19 Dec 2026; Comparisons recommendation 4):** a member can be in up to 10 private Mini-Leagues (was 3) and captain up to 5, and a private league holds up to 100 members (was 30). Joining by invite link now counts towards the limit (before, only starting a league did). Public leagues (Festive League, PSL Season League, and any league an admin creates as public) never count. Moved pools get the same 100-member cap as any league (was 30, or 50 for bigger pools). A member can start up to 3 leagues and join up to 20 in 24 hours. The weekly league PuntPoints bonus is paid for a member's best 3 leagues of the week and at most one league win a week (amounts unchanged). Admins can change the four limits and any single league's cap (2 to 2,000) in Admin > Growth > Leagues; changes are logged in the switch audit log. Bigger leagues stay free until the 13 March 2027 review. No new reward or prize.
- **Data:** settings rows `league_max_memberships`, `league_max_captained`, `league_default_max_members`, `league_bonus_max_leagues` in `app_settings`; new function `league_limits()` (the limits and the signed-in member's own counts); coded errors from `create_league`, `create_pool_league` and `join_league`. New consent-gated analytics events `league_limit_hit` (which limit, create or join) and `league_size_bucket` (a size band such as 10-29 when a league page opens); no names, codes or member data in the payload. A one-line notice on the invite and league pages: "Members of this league see your username and results." No new processor, tracker or cookie, and nothing new is collected.
- **Pages:** `/terms` Mini-Leagues clause (new limits, public leagues, daily limits, the weekly bonus cap, no money pools or side bets), English and Afrikaans, Last updated version 2026-12-19-league-limits; `notice_versions` row terms `2026-12-19-league-limits` (migration `20261219160000_mini_league_limits.sql`). The published "Mini-Leagues are here" and "Your guide to Puntr" articles now state the new limits. `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed (no new data; the league-mates visibility is already in the Privacy Mini-Leagues row).
- **Review `[attorney review]`:** (1) the new "must not be used to collect money, run cash pools or settle side bets" line, since office pools often collect cash: confirm the wording and whether we should say what we do if we learn of one; (2) the monthly giveaway still counts only a member's best league, so more leagues add no entries: confirm no change is needed to the giveaway terms; (3) "We may change the limits" with the current limits shown in the product: confirm this is enough notice under the Consumer Protection Act.

## 19 December 2026: Simple score Mini-Leagues, live 8 January 2027 (Terms and Privacy 2026-12-19-simple-score; the Mini-Leagues paragraph also keeps the pool-move text) `[attorney review]`

- **What changed (owner approved the plan and its five decisions, 19 Dec 2026):** a captain can choose "Simple score" when starting a Mini-League, or switch an existing league before its first match kicks off, and choose 1 to 3 competitions. Members guess the full-time score of each match (3 points exact, 2 right result and goal difference, 1 right result; 90 minutes; postponed, abandoned and cancelled matches don't count). Guesses can be changed or cleared until kick-off and count only if last saved before kick-off. League mates see each other's guesses after kick-off. Guesses never enter `predictions`, the hash chain, units, ROI, public profiles, leaderboards, Tipster Support, PuntPicks or duels, and earn no per-guess PuntPoints; the existing weekly league bonuses apply, with ties for the weekly winner broken on exact scores. Members can choose the mode from Fri 8 Jan 2027 07:00 SAST (admins can test it before).
- **Data:** new table `league_score_picks` (member, match, home and away goals, created and updated time; RLS: a member reads only their own rows; writes only through `save_score_pick` / `clear_score_pick`, which check 18+, not on a break, not an AI profile and kick-off). Deleted with the account; included in `export_my_data`. `leagues.scoring_mode` ('markets' or 'score'). Admin measurement counts score guesses as a separate "WAP incl. score leagues" line. New consent-gated analytics events `score_mode_selected`, `score_pick_saved`, `score_pick_cleared`, `league_scores_viewed`, `league_scoring_changed` (no personal data in the payload). No new processor, tracker or cookie.
- **Pages:** `/terms` Mini-Leagues clause (Simple score leagues, English and Afrikaans), `/privacy` new row "Simple score league guesses" (English and Afrikaans), Last updated versions; `notice_versions` rows terms and privacy `2026-12-19-simple-score` (migration `20261219150000_mini_leagues_score_mode.sql`). `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) the monthly OTT giveaway counts qualifying league members by league size; counsel approved it on 15 Dec for market leagues: please confirm Simple score leagues qualify the same way before any release copy mentions the giveaway (the release article and email do not mention it); (2) whether showing a member's guesses to their league after kick-off needs anything beyond the Privacy row; (3) that a guessing game with no stake, odds or prize stays outside gambling and promotional-competition rules.

## 19 December 2026: link preview picture for league invites; QR code for pool captains (no page changes) `[attorney review]`

- **What changed (owner request, 19 Dec 2026, follow-up to "Bring your pool over"):** (1) a Mini-League invite link (`/l/CODE`) now has its own link preview picture, drawn on Puntr's server at `/api/og/league/CODE`. It shows only what the public invite page already shows: the league name, the captain's username and the member count (for a moved pool, "N of about M joined"), with "Free to play", 18+ and 0800 006 008. Unknown or archived codes get the site's default picture. It is cached for up to 10 minutes. (2) A captain of a moved pool sees a QR code of the invite link on a computer and can download it as a PNG. The QR code is drawn on the captain's own device and holds only the invite link with plain campaign labels (`utm_content=qr`).
- **Data:** nothing new is collected or stored. Fonts and the image encoder are served from Puntr's own domain (`/og-assets`). New open-source libraries `satori`, `@resvg/resvg-wasm` and `qrcode` run inside Puntr; no new processor, tracker or cookie.
- **Pages:** none changed; `notice_versions`: no new row (nothing collected about members changes).
- **Review `[attorney review]`:** (1) the preview picture is fetched by WhatsApp and other apps when a link is shared, so the captain's username and member count reach whoever sees the shared link, as the invite page already allows: confirm the Mini-Leagues Privacy row is enough.

## 19 December 2026: "Bring your pool over" into a Mini-League; auto-join after sign-up from an invite (Terms and Privacy 2026-12-19-pool-move) `[attorney review]`

- **What changed (owner approved the plan and its four decisions, 19 Dec 2026; Comparisons recommendation 4):** a captain can turn a prediction pool that runs elsewhere (a WhatsApp group or spreadsheet, another predictor app, a fantasy league, a bookmaker predictor game) into a free Mini-League from `/pools`, the Mini-Leagues hub or a league's captain tools. The captain picks a name, where the pool runs now (a category only), about how many play and which competitions count, and one tap creates the league and opens WhatsApp on the captain's own phone with an invite. Nothing is read, copied or imported from another platform (their terms forbid automated access and reuse of their data), no contacts are uploaded, and points start at 0. Moved pools of up to 30 people get a 30-member cap; 31 to 100 get 50, and an admin can raise a 51 to 100 pool to 100 in Admin > Growth > Leagues. A member may move up to 2 pools in 7 days; the 3-league limit is unchanged. No new reward or prize. Product copy names no rival (owner decision).
- **Auto-join:** a visitor who opens a league invite and taps "Sign up free to join" has the invite code kept in browser storage `puntr:pending-league` for up to 24 hours; when sign-up finishes (after 18+ attestation in onboarding) they are added to that league without a second tap, and the Festive League offer step is skipped for them. Returning members who sign in from the invite are joined when they come back to it.
- **Data:** `leagues.origin` (category), `leagues.expected_members`, `leagues.moved_at`; `league_join_events.via = 'pool_move'` for joins to moved pools. New functions `create_pool_league`, `league_captain_progress` (captain only), `admin_league_set_cap` (admins); `league_preview` also returns origin, expected size and whether the pool moved. Consent-gated analytics events `pool_move_opened`, `pool_move_created`, `pool_move_failed`, `pool_move_shared`, `pool_invite_viewed`, `pool_invite_joined` (category, size band, placement and channel only; no names, codes or contact data). No new processor, tracker or cookie.
- **Pages:** `/terms` Mini-Leagues paragraph ("Moving a pool") and `/privacy` new row "Moving a pool into a Mini-League", English and Afrikaans, Last updated version 2026-12-19-pool-move; `/cookies` (Privacy choices) lists `puntr:pending-league` as essential storage, English and Afrikaans; `notice_versions` rows `terms` and `privacy` 2026-12-19-pool-move (migration `20261219140500_pool_move.sql`). `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) the public `/pools` page and invites describe moving from "another predictor app", "a fantasy league" or "a bookmaker predictor game" without naming any: confirm generic comparative wording is acceptable; (2) the pending invite code in browser storage is treated as essential (it carries out the visitor's own request to join): confirm no consent is needed; (3) the captain sends invites from their own phone and Puntr never contacts pool members: confirm no direct-marketing rules apply to Puntr for these messages.

## 19 December 2026: Betway Premiership hub logo, PSL headlines and league statistics (Terms 2026-12-19-psl-news-stats) `[attorney review]`

- **What changed (owner request, 19 Dec 2026):** the PSL hub (`/competitions/betway-premiership`) now shows (1) the Betway Premiership logo in its header (the bundled `public/leagues/psl.webp`, used only to identify the competition); (2) "Latest PSL news": recent headlines from a fixed list of trusted football sites (PSL, SuperSport, SABC, KickOff, Soccer Laduma, iDiski Times, FARPost, News24, IOL, TimesLIVE, The Citizen, EWN, Sowetan, ESPN, GOAL, BBC Sport). A job every 3 hours runs one Parallel web search with a fixed query (no member data), and stores only the headline, site, publish date and link in `competition_news` (public read, RLS, kept 30 days). Links open on the publisher's site with `nofollow`; (3) league statistics: best and worst attack and defence and goals per match from the league table Puntr already shows, a dated top-scorer snapshot from psl.co.za, the 2025/26 PSL Awards (psl.co.za) and every PSL-era champion since 1996/97 (RSSSF), each with its source named. The site menu and the bottom bar also link to the League Directory and Teams (navigation only).
- **Pages:** `/terms` §13 new paragraph "League logos, headlines and statistics" (English and Afrikaans), Last updated version `2026-12-19-psl-news-stats`; `notice_versions` row terms `2026-12-19-psl-news-stats` (migration `20261219140000_psl_news.sql`). `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed (nothing new is collected about members; Parallel is an existing research provider and receives only the fixed query).
- **Review `[attorney review]`:** (1) showing third-party headlines with a link (headline only, no excerpt or image) and the "Puntr does not write, check or endorse" line; (2) use of the Betway Premiership and club names and logo to identify the competition, since Betway is a bookmaker brand: the logo is the league's and carries no link, offer or "Ad" content; (3) awards and champions lists are factual and sourced; confirm no licence is needed for the top-scorer snapshot.

## 19 December 2026: "Refer 3 friends" Festive League offer for 4 invited members (Terms and Privacy 2026-12-19-referral-offer) `[attorney review]`

- **What changed (owner, 19 Dec 2026):** four members the owner chose (more can be added in Admin > Rewards) are invited, by in-app pop-up, email (only with marketing email consent) and push (only on devices with push switched on), to get 3 friends into the public Festive League between 19 and 21 Dec 2026. A friend counts when they join the Festive League through the member's personal link (the league invite plus the member's existing random referral code), or sign up with the member's referral link and then join; the friend must be new to the league, 18+, email-confirmed, not an AI or admin account, and still in the league. At 3 friends the member picks a R50 OTT, Takealot or Mr D voucher. On 24 Dec 08:00 SAST every qualifying member who was not rejected gets 3 months of Puntr Pro automatically (an entitlement that ends by itself, never billed). An admin checks the friends, then types the voucher code; the member gets it in the app and by email (account email). Puntr funds the vouchers.
- **Data:** `league_join_events.referrer_id` (whose personal link was used); `referral_offer_claims` (voucher choice, verification, Pro grant, voucher code). Staff see the referrer's credited friends (usernames and join dates). No new processor, tracker or cookie.
- **Pages:** `/terms` section 7 Invites (English and Afrikaans), `/privacy` Invites row (English and Afrikaans), Last updated 19 Dec; `notice_versions` rows `terms` and `privacy` 2026-12-19-referral-offer. `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) a reward for referrals that is not a draw: confirm it is not a promotional competition under the Consumer Protection Act and fits Terms section 8 ("no prizes at launch"); (2) an OTT voucher can be used for gambling deposits elsewhere: confirm it is acceptable as a reward on a predictions platform; (3) the email is marketing and goes only to members with marketing email consent; the in-app pop-up goes to all four invited members.

## 19 December 2026: League Directory, public PSL Season League, weekly PSL leaderboard and free PSL previews (Terms 2026-12-19-psl-public-leagues, Privacy 2026-12-19-public-leagues) `[attorney review]`

- **What changed (owner request, 19 Dec 2026; Comparisons "Own the Betway Premiership"):** (1) `/competitions` lists every covered league with the Betway Premiership first, and `/competitions/<league>` pages show fixtures, links to the table and teams. (2) A Favourite button on each league writes the member's existing private favourites list (`member_preferences.competitions`, max 10), the same list as Account > Favourites and sign-up. New consent-gated analytics events `competition_favourited` / `competition_unfavourited` (league key and page, no personal data in the payload). (3) Public leagues (`leagues.public_key`): the PSL Season League 2026/27 (Betway Premiership picks from 1 Dec 2026 to 31 May 2027, up to 2,000 members, no prize). Joining is the member's own tap. Its ranked table (username, avatar, correct picks, accuracy, points) is readable by anyone on the PSL hub, including signed-out visitors, through `public_league_standings`. Public leagues no longer count towards the 3-league limit, and PSL public leagues are left out of giveaway league-size weighting. (4) The weekly PSL leaderboard on the hub reads the existing public competition points board. (5) Every Betway Premiership match write-up becomes a free PUNT AI preview: written ahead by a twice-daily job (teams, competition and date only go to the research and model providers, as before), readable by anyone, never charged.
- **Pages:** `/terms` (public leagues paragraph; free PSL previews), `/privacy` (public leagues row, version line), Afrikaans Terms and Privacy to match, `notice_versions` rows terms 2026-12-19-psl-public-leagues and privacy 2026-12-19-public-leagues. `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed (no new cookie, tracker, processor or paid product).
- **Review `[attorney review]`:** (1) showing a public league's table to signed-out visitors (usernames are already public on profiles; confirm the Privacy row is enough); (2) whether the "no prizes" line needs repeating on the hub; (3) AI-written previews shown to signed-out visitors carry the "not a betting tip" note, 18+ and 0800 006 008: confirm that is enough.

## 19 December 2026: following other members (Privacy 2026-12-19-member-follows) `[attorney review]`

- **What changed (owner decision, 19 Dec 2026):** members can follow other members, AI profiles included (labelled "AI"). A followed member's public picks appear in the member's Following feed (community page tab and a Matchday Hub card). Profiles show public follower and following counts. Who follows whom is private: a member can read only their own follow rows; nobody can see a list of their followers. AI profiles cannot follow. Following sends no notifications; instant pick alerts remain a Tipster Support benefit. Cap of 500 follows per member.
- **Data:** new table `member_follows` (follower, followee, time; RLS; removed with either account). Counts through `member_follow_counts`. The data export (`export_my_data`) now includes who the member follows. No new processor, tracker or cookie.
- **Pages:** `/privacy` new row "Following other members (optional)" and Last updated; `notice_versions` privacy `2026-12-19-member-follows` (migration `20261219080000_member_follows.sql`). Terms, Cookies, Refunds and Affiliate disclosure unchanged.
- **Review `[attorney review]`:** (1) lawful basis (contract vs legitimate interest) for follow records; (2) whether public follower counts on AI profiles need an extra disclosure beyond the AI label; (3) retention after unfollow (rows are deleted at once).

## 19 December 2026: Tipster Support unlocks at 5 in a row for Puntr Pro; win-streak alerts (Terms 2026-12-19-tipster-pro-5) `[attorney review]`

- **What changed (owner, 19 Dec 2026):** a member whose Puntr Pro is active when the streak is checked unlocks Tipster Support after 5 picks in a row instead of 10. Identity verification is still required; AI participants keep the standard 10; a member who unlocked on Pro keeps it if Pro ends. The streak rules (first pick per match, 30 days, wins below 1.40 don't count, any loss resets, voids skipped) are unchanged.
- **Alerts:** members get a notification when a settled pick takes their streak past a milestone (default 3 and 5, only below their own target, once per milestone per streak), when the streak is complete but ID verification is still needed, and when Tipster Support unlocks. Delivery uses the existing personalised notification engine (category `account`): in-app, email, and push only for members who opted into push; members' notification settings and quiet hours apply. Streak alerts and the emails start OFF (`tipster_streak_alerts_enabled`, `tipster_support_email_enabled`) until the owner approves the milestones and the email screenshots.
- **Data:** nothing new is collected. The alerts use the streak Puntr already calculates and the existing notification records.
- **Pages:** `/terms` Tipster Support clause and AI participants clause (English and Afrikaans), Last updated 19 Dec; `notice_versions` row `terms` 2026-12-19-tipster-pro-5. `/privacy`: not changed (streak at unlock and notifications are already listed). `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) a lower unlock threshold for a paid plan: confirm this does not read as paying for an advantage in rankings or prizes (Tipster Support pays PuntPoints only, never cash, and never changes rankings); (2) streak emails are service email to the member about their own account, not marketing.

## 19 December 2026: shorter live match alert wording; Privacy row label (no new notice version) `[attorney review]`

- **What changed (owner decision, 19 Dec 2026):** live match push and in-app alerts are shortened. Titles: "Kick-off! ⏱️", "Goal for {team}! ⚽️" (or "Goal! ⚽️" when the scoring side is unknown), "Half-time ⏸️", "Full time 🏁". The text underneath shows the teams and the score (and the minute for goals). The words "live, unofficial" and the 18+ / 0800 006 008 line are no longer in each alert. The full-time alert still says picks are graded once the result is verified. Afrikaans matches.
- **Still in place:** the opt-in text (Account and the Matchday Hub drawer) says scores are live and unofficial, may be delayed or corrected and are not the official result; the match and Live Scores pages carry the "live, unofficial" label; alerts never say a pick won or lost; consent, 18+ attestation, breaks, quiet hours and the daily cap of 6 are unchanged.
- **Pages:** `/privacy` live alerts row label now names all four alert types (kick-off and half-time were added on 18 Dec in #697 but the label still said "goal and full-time"). What is collected and sent is unchanged, so no new `notice_versions` row.
- **Review `[attorney review]`:** (1) the 13 Dec entry described every alert as saying "live, unofficial" with 18+ and the helpline: confirm that relying on the opt-in notice, match pages and the full-time verification line is enough; (2) a goal later disallowed (VAR or feed correction) cannot be withdrawn from an alert already sent.

## 18 December 2026: Festive League offer at the end of sign-up; admin switch audit log (no page changes) `[attorney review]`

- **What changed (Job 4, Platform Updates "Festive League entry points and Release control hub"):** (1) after the plan step, new members are offered the public Festive League (26 Dec 2026 to 7 Jan 2027, free, no prize). Joining is the member's own tap and uses the existing league join; the step is skipped for members on a break or already in the league. It reuses the existing `festive_card_*` analytics events (same consent-gated pipeline, placement `onboarding`). No new data is collected from members. (2) Admin > Release control gains a read-only switch audit log (`switch_audit_log`, trigger-based, admin-only RLS, append-only). It records the acting admin's account id, the switch name, the fields changed (old and new value) and the time, for pop-up, platform, rewards, content, live-score, practice, giveaway and bookmaker-odds switches. It holds no member data.
- **Pages:** `/terms`, `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed. `notice_versions`: no new row, because nothing collected about members changes.
- **Review `[attorney review]`:** (1) whether staff accountability logging of admin actions needs a line in Privacy (it concerns staff, not members); (2) retention of the audit log (currently kept with no deletion); (3) the Festive offer is a free league with no prize, shown to new members at sign-up; it never mentions a giveaway unless an admin has one open.

## 13 December 2026: optional live goal and full-time alerts (Privacy 2026-12-13-live-alerts) `[attorney review]` (not yet approved)

- **What changed (Job 9, Platform Updates 1190; ships OFF):** members can opt in (Account > Notifications, default off) to a push alert when a goal goes in or a match ends, only for matches where they have an ungraded pick or follow a team. A new consent purpose `live_score_alerts` is recorded in `consent_records` (notice `2026-12-13-live-alerts`, source `account`) before the preference `notification_preferences.live_score_alerts` turns on; withdrawing records a revoked consent and stops alerts at once. At most 6 a day (SAST day), quiet hours respected (a goal alert is skipped, never delayed), 18+ attested and not on a break only. Admin switch `live_score_settings.alerts_enabled` starts OFF and needs live scores on.
- **Wording:** every alert says the score is "live, unofficial" and carries 18+ and 0800 006 008. An alert never says a pick won or lost; grading follows the verified result only and the alert job never reads or writes grading, PFIE settlement or the pick log.
- **Data:** the job reads `live_scores`, the member's own opt-in, consent, ungraded pick fixture ids and followed team names to decide who is alerted; it stores only `live_score_alert_state` (fixture and last score) and the normal notification records. No score, pick or team is sent anywhere except the push service, in the alert text. No new processor, tracker or cookie.
- **Email limits (no member-facing change):** a daily send budget with an Admin alert at 80 percent and automatic deferral of marketing and digest email; service, transactional and sign-in email are never dropped.
- **Pages:** `/privacy` (new row, version line), `notice_versions` row `privacy` 2026-12-13-live-alerts. `/terms`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) whether the Privacy row is enough for push of live scores, or Terms should also say alerts are not results or offers to bet; (2) retention of the consent record and alerts; (3) ESPN feed licence (unchanged open item from the live-scores entry); (4) Afrikaans in-app copy (no Afrikaans Privacy page exists).

## 14 December 2026 (addendum): giveaway entries need a verified identity; public Festive League (no page changes) `[attorney review]`

- **What changed (owner, 13 Dec 2026):** monthly giveaway entries (and the league-size count behind the weighted entries) only count members whose identity check is Approved (the existing manual ID check, document deleted after review). Admin can switch this off per giveaway. A public Festive League (26 Dec 2026 to 7 Jan 2027, no prize) can be created in admin and shared by link; members see each other's username and results, including strangers.
- **Pages:** no page changes yet. `/privacy` and `/terms` should say public leagues show username and results to other members, and the giveaway rules must mention the identity check before the giveaway opens `[attorney review]`.
- **Review `[attorney review]`:** identity check as a condition of a free giveaway (POPIA minimisation: we keep only the approved flag and over-18 result, not the document); public-league visibility wording.

## 14 December 2026: Admin "Mini-Leagues & Growth" hub and weighted-entry monthly giveaway design (no page changes, giveaway NOT live) `[attorney review]`

- **What changed:** an admin-only tab tracks league health, the 180-day plan, attorney review items and a monthly OTT voucher giveaway (Puntr-funded, up to R250). Nothing about the giveaway is shown to members: it cannot be approved, opened or drawn until its linked attorney review item is set to Approved (enforced in the database). No new member data is collected; entries are computed from existing picks and league membership.
- **Design to review:** free automatic entry for human members aged 18+ (not on a break, not banned) with at least 15 settled picks in the month inside a league of 4 or more such members. Entries by qualifying league size: 4-7 members = 1, 8-14 = 2, 15+ = 3 (best league, maximum 3). One weighted random draw, admin-witnessed, entry snapshot stored. Admin can exclude a member with a recorded reason (for example suspected duplicate accounts).
- **Pages:** `/terms`, `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed until counsel approves; giveaway rules and a Terms clause will be added in the release that opens it. `notice_versions`: no new row.
- **Review `[attorney review]`:** (1) whether a free-entry draw weighted by league size is a promotional competition under CPA s36 or needs more (it is a random draw, not a skill ranking); (2) rules wording, winner publication and records; (3) whether bigger-league weighting is acceptable or should be flat; (4) POPIA for publishing the winner's username; (5) the earlier items (weekly bonus, league visibility, PuntPoints v2, public Festive League) are tracked in the admin tab.

## 13 December 2026: feature-usage analytics for PuntPicks, PUNT AI, Annual Pass, release pop-ups, Roadmap, Good Sport and Referrals (no page changes) `[attorney review]`

- **What changed (Job 8):** 26 consent-gated first-party analytics events record which features members open and how far they get (for example PuntPicks run started, PUNT AI question sent, Annual Pass reserve clicked). They use the same pipeline and Analytics purpose as the existing events. Properties are limited to the existing allow-list (for example mode, depth, a count, a result or error code, a page area, a Newsroom slug). Not sent: names, emails, PUNT AI question or answer text, pick selections, odds, amounts, fixture ids. Admin > Analytics gains flow funnels and three new event categories.
- **What is not new:** no new cookie, tracker, processor, sign-in provider or paid product; nothing is collected without the Analytics choice.
- **Pages:** `/terms`, `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed; the existing analytics wording already covers product-usage events. `notice_versions`: no new row.
- **Review `[attorney review]`:** confirm Privacy's analytics description is wide enough to name feature-usage events (including that a PUNT AI question was sent, never its content) and that an anonymous visitor's PuntPicks banner view is covered.

## 13 December 2026: live scores for matches in play, labelled "live, unofficial" (no page changes) `[attorney review]` (not yet approved)

- **What changed (owner brief, 13 Dec 2026):** members and guests see a score and minute for football matches in play (Live Scores page, match page and drawer, fixture rows, Discover, home "Live now" strip, and a small line on a member's ungraded picks). Scores come from ESPN's public scoreboard feed (the feed PFIE already reads for final scores); API-Sports is built as a second source but its display is switched off until the owner confirms its terms allow it. Scores are display only: they are stored in their own table (`live_scores`, score, minute, source, fetched time), never in `fixtures`, and never grade a pick or show one as won or lost. Picks are graded only from PFIE's verified result.
- **Disclaimer (owner-approved wording), shown through one shared info tip next to the "live, unofficial" label on every surface:** "Live scores come from third-party feeds and may be delayed or corrected during a match. They are not the official result. Picks are only graded once the final result has been verified." (EN and AF in `common.json`.) Where no source has a fresh score we show "no live score", never a guess.
- **Data:** no personal data is collected, stored or sent. Requests to the feeds carry only a league and a date. No new cookie, tracker, processor or sign-in provider. An admin switch hides all live scores at once.
- **Pages:** `/terms`, `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed (nothing collected or stored about members, nothing promised beyond the on-screen disclaimer). Product copy aligned: Live Scores page, Football on Puntr (cadence line and FAQ "Does Puntr show live scores or odds comparison?", EN and AF).
- **Review `[attorney review]`:** (1) whether the on-screen disclaimer is enough or Terms should also say live scores are not a result or an offer to bet; (2) ESPN's public scoreboard has no published commercial licence: confirm Puntr may display its scores, or switch to a licensed feed; (3) API-Football's terms say it grants no licence to publish the data and that betting-related use may need rights-holder licences, so its display stays off until counsel or the owner confirms; (4) goal and full-time alerts are not built and need notification preferences, consent and legal copy first.

### 13 December 2026 (addendum): "My live picks" and live-score analytics

- The Live Scores page groups matches where the signed-in member has an ungraded pick. It reads only the member's own fixture ids in the browser; nothing is stored, shown as won or lost, or sent anywhere.
- Owner confirmed (13 Dec 2026) that Puntr may display scores from ESPN. API-Football display stays off pending its terms. `[attorney review]`
- Live-score analytics events (`live_score_*`) go through `trackEvent`: consent-gated (Analytics purpose), no fixture id, no member details. Covered by the existing Privacy and Cookies copy on analytics. No new tracker or processor.

## 13 December 2026: PuntPicks, PUNT AI drafts picks you review and lock (Terms and Privacy 2026-12-13-puntpicks) `[attorney review]` (not yet approved)

- **What changed (owner brief, 13 Dec 2026; ships switched off):** a paid PUNT AI feature drafts a football pick for fixtures the member chooses, "Today's top 5" or random upcoming fixtures. Quick drafts use Puntr's recorded-results method plus research already cached; Deep drafts use one fresh Parallel Task run per fixture, stored once and shared between members. Credits are taken only when drafts are delivered (one database transaction, idempotent per draft; a failed run costs nothing). Members review each draft, enter their own odds and lock it through the normal pick path (same checks, kick-off cut-off and hash-chained pick log); nothing is placed without their tap. Locked picks carry a small "PuntPicks" tag and count on the leaderboards like other picks. 18+ attested only; hidden on a break or restriction; no bookmaker links or sponsored units. Records kept: runs, drafts, and the link from a locked draft to its pick. Parallel receives only teams, competition and date.
- **Owner decisions (13 Dec 2026):** PUNT AI scope update approved; tagged PuntPicks picks count on human leaderboards; Puntr Pro members use their AI-action fair-use allowance (40 a month, 15 a day, one per fixture drafted), then credits. Terms now say so `[attorney review]`.
- **Pages:** `/terms` (EN, AF, PUNT AI clause), `/privacy` (EN, AF, PUNT AI data section), `/refunds` (EN, AF, credits are taken only on delivery and are not refunded for delivered drafts). `/cookies` and `/affiliate-disclosure`: not changed (no new cookie, tracker or partner link). `notice_versions` rows `terms` and `privacy` 2026-12-13-puntpicks are in the PuntPicks migration, which has been applied.
- **Review `[attorney review]`:** (1) whether a draft sold per fixture needs more than the "not tips or advice" wording; (2) leaderboard treatment: assisted picks are included and tagged (owner decision needed); (3) the refund wording for delivered drafts that are not locked; (4) retention of runs and drafts (no retention period is set yet); (5) Parallel as processor for Deep drafts (teams, competition and date only); (6) Afrikaans.

## 13 December 2026: labelled AI participants' picks count in the leaderboards (no page changes)

- **What changed (owner decision, 12 Dec 2026):** the 50 labelled AI participants now make about 100 picks a day, reply to and react to community posts, and accept each other's open duels. Their picks count in the leaderboards next to members' picks (the board still limits how many AI rows show). AI participants earn no PuntPoints, rewards or referral credit. Every AI account keeps its AI tag (now smaller) with the full "AI account run by Puntr" tooltip. Only post titles and bodies, scrubbed of e-mail addresses, phone numbers, links and handles, go to the AI service that writes replies; no usernames or account data. Nothing is backdated and the pick log is unchanged.
- **Pages:** none. `/terms`, `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed (owner instruction: no Terms or Privacy changes for this batch).
- **Review:** approved by counsel (owner, 13 Dec 2026).

## 13 December 2026: Founding Member sign-ups closed in the product; "Annual Pass" naming (Terms and Privacy 2026-12-13-founding-closed)

- **What changed (owner decision, 13 Dec 2026):** every page, banner and email that invited visitors to become a Founding Member, claim a spot or join the early-access list is removed or reworded. `/founding` redirects home; the Annual Pass reservation is on `/pricing#annual-pass`. The paid "Founding Annual Pass" is called "Annual Pass" everywhere; product, price, dates and entitlements are unchanged. Existing Founding Members keep their numbered badges, monthly credits, Practice Mode and other benefits. The early-access sign-up form is gone, so no new early-access data is collected.
- **Pages:** `/terms` (EN, AF): the features list says Founding sign-ups closed on 1 December 2026 and existing Founding Members keep their badge and benefits. `/privacy` (EN, AF): the early-access section says the list and Founding sign-ups closed on 1 December 2026 and no new requests are taken; the Founder welcome email is described in the past tense; Afrikaans "Stigters-jaarpas" is now "Jaarpas". `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed (the Founding-spot check in session storage still runs for members with a reserved number; refunds already said "Annual Pass").
- **Status:** approved by counsel (owner, 13 Dec 2026).

## 12 December 2026: a sports data feed can confirm a final score (How it works, Results, Sports pages)

- **What changed (owner decision, fast settlement):** a final score may now be confirmed by a structured sports data feed (ESPN's public scoreboard) on its own, when no official or trusted source states a different score and nobody reports the match postponed, abandoned or cancelled. The competition's official site still overrides it; any disagreement still leaves the result pending. Kick-off times and tables keep the official-or-two-sources rule. No personal data is sent to the feed.
- **Pages:** member copy on How it works (grading rule r5), Results (season description, board note), Predictions hub (empty results), Sports (PFIE engine text and FAQ), English and Afrikaans. The Afrikaans soccer engine text also stopped saying results come from a "licensed sports data provider", which was no longer true. `/terms`, `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed (they do not describe the verification rule).
- **Review `[attorney review]`:** (1) whether grading picks from one data feed, without a second source, needs wording in the Terms (no clause on result verification today); (2) how a later correction from the official site is handled (today: admin correction, recorded as a new settlement event); (3) ESPN's terms for use of its public scoreboard; (4) Afrikaans.

## 12 December 2026: every reward redemption needs approval (Terms 2026-12-12-reward-approval)

- **What changed (owner decision):** redeeming PuntPoints no longer fulfils anything automatically. Each redemption waits for an admin. Support (support@puntr.co.za) gets an alert, the member gets a "received" email, then an "approved" email (with the voucher code, as the Terms already said) or a "declined" email with the reason and the points returned. These are service emails sent through the existing email providers; no new data is collected or shared.
- **Pages:** `/terms` (English and Afrikaans, rewards clause). `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) the approval and decline wording and the return of points; (2) the admin's decline reason is shown to the member by email; (3) the betting-voucher email carries "Ad", 18+, T&Cs and the helpline, though none is in the catalogue yet; (4) Afrikaans.

## 5 December 2026: required sign-up details (Privacy 2026-12-05-signup)

- **What changed:** sign-up now requires first and last name and at least one followed team; the language question is gone. An optional phone number can be added (no text or WhatsApp notifications are sent yet). The bookmaker preference stays optional. Whether a member has had their first Discover welcome is noted on their sign-in account.
- **Pages:** `/privacy` (English and Afrikaans). `/terms`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) lawful basis and minimality of requiring a name and a followed team; (2) consent wording needed before any text or WhatsApp notification; (3) showing five bookmaker names as preference buttons at sign-up; (4) Afrikaans.

## 5 December 2026: sign-up, notify-me and pop-ups (Privacy 2026-12-05-onboarding; Cookies page text)

- **What changed:** sign-up collects a full date of birth (kept in private account details). An under-18 sign-up creates no profile; the account ID and time are kept up to 12 months and shown as "Underage" to admins (previously the sign-in was deleted at once). New favourites step. "Notify me when it's ready" for Fantasy Arena. Exit pop-ups (draw, feedback, join) with browser storage `puntr:promo`. The draw rules are shown again on `/feedback`.
- **Pages:** `/privacy` and `/cookies` (English and Afrikaans). `/terms`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) keeping an under-18 sign-in and flag for 12 months; (2) whether the release notice is a service message; (3) the exit pop-up storage without consent; (4) the draw rules mention a Founding Member survey that is not currently on the site; (5) Afrikaans.

## 5 December 2026: R500 voucher draw open to all members (terms r30)

- Changed (owner decision): one entry route for every member, Founding Members included (share the referral link and register). Winners: the two with the most qualified referrals and one random pick from the other valid entries. The Practice Mode and survey route is removed. No entries existed on either route at the change.
- Pages: `/terms` (en, af), draw rules on `/feedback`, `/founding`, `/referrals`, `/practice`.
- [attorney review] mid-promotion change to draw rules; validity needs at least one qualified referral; at least three valid entries are needed.

## 2026-12-05: ambassador programme administration, documents and messages (Privacy 2026-12-05-programme)

- **What changed:** approved ambassadors get a private document library (their name, codes and trial dates written into their copy), campaign materials, payout history, in-app notifications and, once the owner switches them on, programme emails (Resend or Brevo). Administrators get approval, suspension, review, adjustments, payout records, exports and an audit log. The Ambassador Programme Terms PDF is a draft marked as not yet reviewed.
- **Pages:** `/privacy` (English and Afrikaans). `/terms`, `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) the Programme Terms PDF (`src/lib/ambassadors/library-files/Puntr_Ambassador_Programme_Terms.pdf`); (2) retention of payout and audit records; (3) Afrikaans.

## 5 December 2026: NO PUNT INTENDED timing and admin email (Cookies page text)

- **What changed:** the pop-up now opens only for signed-in members who finished sign-up, followed a team, made a pick and have visited at least five separate times. `puntr:npi` also counts those visits. Each new waiting-list address is emailed to admin@puntr.co.za through Resend (existing processor).
- **Pages:** `/cookies`.
- **Review `[attorney review]`:** whether `/privacy` should mention the internal email copy of a waiting-list address and its retention in that mailbox.

## 2026-12-05: ambassador discount codes (Terms and Privacy 2026-12-05-discount)

- **What changed:** 25% off the first monthly Puntr Pro payment with an ambassador code, one per member, limited redemptions (checked by the server). Using a code attributes an unreferred member to that ambassador once payment is verified. The code and discounted amount are recorded.
- **Pages:** `/terms` and `/privacy` (English and Afrikaans). `/refunds`, `/cookies`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) discount terms under the CPA; (2) disclosure by ambassadors that they earn commission; (3) Afrikaans.

## 5 December 2026: Betslip Builder (release 14 December)

Terms (new paragraph), Privacy (new data row: match picks and analyses, Parallel, 90 days) and Refunds (4 credits only on success), English and Afrikaans; notice versions 2026-12-05-betslip-builder. [attorney review]: gambling-adjacent analysis wording, 90-day retention, credit terms under CPA section 63.

## 2026-12-05: ambassador referral links (Privacy 2026-12-05-ambassadors; Cookies page text)

- **What changed:** opening an authorised ambassador's link records a click (time, landing page, and a random browser ID only with Analytics consent) and keeps the click reference in browser storage for up to 30 days. A new account is linked to that ambassador; qualifying payments create commission records. Ambassadors see masked references, dates, statuses and amounts.
- **Pages:** `/privacy` (English and Afrikaans), `/cookies` (English and Afrikaans). `/terms`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) storing the click reference without consent on legitimate interest; (2) retention of commission records; (3) whether ambassador programme terms and disclosure belong in `/terms` and `/affiliate-disclosure`; (4) Afrikaans.

## 5 December 2026: smaller AI account tag

The "AI participant" label is now a small "AI" tag (hover or screen reader: "AI account run by Puntr"), still shown beside every AI account. Support FAQs and some AI wording shortened. Terms unchanged and still accurate ("labelled as AI"). [attorney review]: confirm the shorter tag is a sufficient disclosure.

## 2026-12-04, Deep Analytics: Confidence Score, Algorithmic Read, model analysis (Terms 2026-12-04-deep-analytics)

- **What changed:** signed-in members see three figures for upcoming football matches, calculated in the browser from public match results with a fixed goals method. No AI, no personal data, no new processor, no extra charge.
- **Pages:** `/terms` (English and Afrikaans). `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure`: nothing needed.
- **Review `[attorney review]`:** (1) whether "Confidence Score" and "Leans <team>" could be read as a tip; (2) Afrikaans.

## 5 December 2026: Brevo fallback for email

When Resend's daily or monthly allowance is used up, emails (including sign-in emails) go through Brevo. No page copy changed: /privacy already says some emails may be sent through Brevo. [attorney review]: confirm that wording covers an automatic fallback.

## 2026-12-05: AI tipsters and AI match picks (Terms 2026-12-05-ai-tipsters)

- **What changed (owner):** labelled AI participants publish match picks (twice a day, at most 12, two or more research sources) and can unlock Tipster Support on the member streak rules without identity verification. Points paid to support them are retired. No reference-odds data is currently collected (awaiting written bookmaker data rights), so AI pick prices are the model's estimate less 5%, stated on the pick. AI rows never outnumber members on the weekly board and AI picks are left out of the crowd split. Only fixture names go to the research provider.
- **Pages:** `/terms` (English and Afrikaans). `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure`: nothing needed.
- **Review `[attorney review]`:** (1) members spending PuntPoints to support an operator-run AI account, where the points are removed; (2) model-estimated prices counting on the public board; (3) CPA disclosure of AI actors; (4) Afrikaans.

## 2026-12-05: NO PUNT INTENDED waiting list (Privacy 2026-12-05-npi; Cookies page text)

- **What changed:** a pop-up for guests and members (not on a break, not on sign-up, payment, account, legal or tool screens) collects an email with an 18+ confirmation and consent for one Vol. 1 alert. Stored in `npi_waitlist`, deleted 30 days after the alert, or on 1 April 2027 if none is sent. Browser storage `puntr:npi` limits how often it shows.
- **Pages:** `/privacy` (English and Afrikaans), `/cookies`.
- **Review `[attorney review]`:** (1) single opt-in for an unverified address; (2) the date-of-consent record without a double opt-in; (3) Afrikaans; (4) the Cookies Afrikaans page.

## 2026-12-11: NO PUNT INTENDED landing page (no legal copy change)

- **What changed:** a dedicated page `/no-punt-intended` with the 12-second teaser video and the same waiting-list form as the pop-up (18+ confirmation, consent for one Vol. 1 email). The address is stored in `npi_waitlist` with `source = 'landing'` instead of `'popup'`. Same data, same purpose, same retention. The video is a static file, autoplay is off and nothing is tracked beyond the existing consent-gated `npi_waitlist_joined` event (now with a `source` property). After 18 December the form is replaced by a link to the Newsroom.
- **Pages:** nothing needed: `/privacy` already lists the NO PUNT INTENDED waiting list, and `/cookies` needs no new entry (no new storage).
- **Review `[attorney review]`:** none beyond the earlier waiting-list items.

## 2026-12-05: analytics wording, quick top-up and daily member prompts (Privacy 2026-12-05-analytics)

- **What changed:** the analytics row now says signed-in events carry the account ID (the product already stored it; the old text said it did not) and lists the product choices kept on events. Signed-in members get one dismissible prompt a day (first pick, low credits, last match, teams) chosen from their own account state; none during a break. Credit packs can be bought from a drawer with the same non-refundable notice.
- **Pages:** `/privacy` (English and Afrikaans). `/terms`, `/cookies`, `/refunds`, `/affiliate-disclosure`: nothing needed.
- **Review `[attorney review]`:** (1) the earlier "never with your account" statement was wrong: whether members need a specific notice; (2) the low-credit prompt against responsible-gambling duties; (3) the 14-month analytics retention; (4) Afrikaans.

## 2026-12-05, Founding credit rate notice and PUNT AI quality checklist (no policy change)

- **What changed:** Founding Members get a pop-up and bell notice of the 3-credit free-credit rate (email drafted, not sent). Admins can check PUNT AI answers against a question list; a check links to the admin's own stored chat, so deletion and retention are unchanged.
- **Pages:** none.
- **Review `[attorney review]`:** notice of a price that already applies to free Founding credits.

## 2026-12-05, PUNT AI 1.3.1 (beta) release notice, scheduled for 11 December (no policy change)

- **What changed:** a Newsroom article, pop-up and draft service email restate features and prices already covered by the Terms (including the Founding free-credit rate).
- **Pages:** none.
- **Review `[attorney review]`:** whether the 11 December announcement is adequate notice to existing Founding Members of the 3-credit rate, which already applies.

## 2026-12-05: Founding free-credit rate for PUNT AI

- What changed: paid from free Founding Member monthly credits, a PUNT AI answer or match write-up costs 3 credits (standard stays 2). Free credits are used first.
- Pages: Terms, Pricing, Founding; notice version `terms 2026-12-05-founding-credit-rate`.
- [attorney review] This lowers what an already-promised free benefit buys (30 credits: 10 uses, not 15). Check notice to existing Founding Members under the Consumer Protection Act.

## 2026-12-05, PUNT AI 1.3.1 stage 4: sponsored cards in chat, switched off (Affiliate disclosure)

- **What changed:** an admin-switched card can appear after the 3rd and 8th answer of a visit for 18+ attested members without Pro, not on a break, never after a gambling-harm message, not targeted on typed content, counted only with Affiliate tracking consent. Off, and no creative has the placement. 1xBet is excluded.
- **Pages:** `/affiliate-disclosure` (English and Afrikaans; it has no notice version). Privacy and Cookies: existing affiliate counting wording covers it.
- **Review `[attorney review]`:** (1) gambling advertising inside an AI chat; (2) partner terms (Hollywoodbets written approval before switching on); (3) Afrikaans.

## 2026-12-05, PUNT AI 1.3.1 stage 3: paid match write-ups (Terms and Privacy 2026-12-05-punt-ai-writeups)

- **What changed:** researched write-up per upcoming football match. 2 credits, or Pro fair use. Charged only on delivery; unlock kept per member; one shared write-up per match and language, refreshed after 24 hours before kick-off. New record: which member unlocked which match. Only teams, competition and date go to the research and writing providers. The data notice acceptance used for chat is not required, since the member types nothing.
- **Pages:** `/terms`, `/privacy` (English and Afrikaans), `/pricing` list. `/refunds`: existing credit rules apply, nothing changed. `/cookies`, `/affiliate-disclosure`: nothing needed.
- **Review `[attorney review]`:** (1) refund position for an AI write-up the member finds wrong; (2) shared and refreshed content sold as an unlock; (3) Afrikaans.

## 2026-12-05, PUNT AI 1.3.1 stage 2: actions under answers (Privacy 2026-12-05-punt-ai-131-actions)

- **What changed:** up to two fixed-rule buttons under an answer (pick, match, follow, calendar file, top up, compare Pro, share, invite). Shown/pressed are counted without account, question or match. None during a break, self-exclusion, pause or after a gambling-harm message. "Compare Puntr Pro" appears only when paid credits used in 30 days would have cost at least a month of Pro.
- **Pages:** `/privacy` (English and Afrikaans). `/terms`, `/cookies`, `/refunds`, `/affiliate-disclosure`: nothing needed.
- **Review `[attorney review]`:** (1) upgrade and top-up buttons based on the member's own usage; (2) Afrikaans.

## 2026-12-05, PUNT AI 1.3.1 stage 1: match chat and tab (Cookies page wording)

- **What changed:** new PUNT AI match sheet, quick questions, tab behaviour and `/punt-ai` page. The browser now also stores where a member dragged the tab (`puntr:punt-ai:notch-position`). No new data leaves the device and no new processor.
- **Pages:** `/cookies` (English and Afrikaans). `/privacy`, `/terms`, `/refunds`, `/affiliate-disclosure`: nothing needed.
- **Review `[attorney review]`:** Afrikaans wording.

## 2026-12-05, major-match campaign drafts and onboarding emails (Privacy 2026-12-05-email-automations)

- **What changed:** Puntr drafts campaigns for major matches (an admin sends each one; consented members only). Three onboarding emails exist, all switched off until an admin switches each on: one reminder to a confirmed address with no finished account (sent without marketing consent), and, with marketing consent, first-pick and follow-teams emails. All promotional campaigns now also require the 18+ attestation and exclude members on a break or self-excluded.
- **Pages:** `/privacy` (English and Afrikaans); notice in `20261205020000_email_automations.sql`.
- **Review `[attorney review]`:** (1) the single finish-sign-up reminder as a service message to someone who has not completed registration (age not yet attested); (2) unsubscribe by way of account settings; (3) naming clubs, competition and venue in promotional email with no club or sponsor affiliation.

## 2026-12-04, PUNT AI 1.3.0 (beta): thumbs-down reasons and admin review (Privacy 2026-12-04-punt-ai-130)

- **What changed:** a thumbs down can carry a reason and a scrubbed comment (12 months, cleared on history deletion). Admins review marked-down answers with the question, without the member's name, and can write answer guidance and backlog tasks. Odds comparison wording now says it is in development from 11 December and not available.
- **Pages:** `/privacy` (English and Afrikaans).
- **Review `[attorney review]`:** (1) admin review of stored chats; (2) the 11 December development date shown to members; (3) Afrikaans.

## 2026-12-04, PUNT AI v3: external research, chat context and feedback (Privacy and Terms 2026-12-04-punt-ai-v3)

- **What changed:** football questions are now researched through Parallel on external sources (filtered to a verified publisher list) with sources shown; Puntr data only personalises. Up to three earlier exchanges and, for "my team", the first followed team name are sent. Gemini remains the unpaid backup writer. Optional in-chat check-ins store a rating and a scrubbed comment (12 months, cleared on history deletion). Members re-accept the data notice. PUNT AI was switched off by the owner after testing v2.
- **Pages:** `/privacy` (English and Afrikaans); `/terms` version only.
- **Review `[attorney review]`:** (1) followed team name and chat context sent to Parallel; (2) summarising and citing third-party publisher content in answers; (3) feedback comments; (4) Afrikaans.

## 2026-12-04, PUNT AI switched on; chat storage required; personalised prompts (Privacy and Terms 2026-12-04-punt-ai-v2)

- **What changed:** the owner switched PUNT AI on. Storing and using cleaned questions and answers to improve Puntr's services (including PUNT AI and PFIE) is now a condition of using PUNT AI, replacing the optional tick box. A notice must be accepted before the first question (recorded in `consent_records`, purpose `punt_ai_chat`). Retention stays 12 months; members can still delete. Suggested prompts are built server-side from followed teams and picks; "your numbers" cards never reach an AI service. Owner admin account given unlimited AI access (no member-facing effect).
- **Pages:** `/privacy`, `/terms` (English and Afrikaans). Pricing, plans and roadmap copy no longer say PUNT AI is planned.
- **Review `[attorney review]`:** (1) whether storage and service-improvement use can be a condition of the feature under POPIA (consent is not freely given when bundled; consider legitimate interest under s11(1)(f) and the s11(3) right to object); (2) use of chat text for PFIE; (3) personalised prompts as processing of pick history; (4) Afrikaans wording.

## 2026-12-04, PUNT AI v1 built, switched off (Privacy and Terms 2026-12-04-punt-ai-v1)

- **What changed:** PUNT AI v1 is deployed behind an off switch (admins can test). Scrubbed questions go to Parallel, with unpaid Gemini as backup. Pro included; otherwise 2 credits per delivered answer; no free answers. Analytics per question; optional consent (`punt_ai_chat`) stores scrubbed chat text up to 12 months; history in browser storage, deletable. Closed during a break or self-exclusion; gambling-harm wording gets the helpline.
- **Pages:** `/privacy`, `/terms`, `/cookies` (English and Afrikaans). `/refunds` and `/affiliate-disclosure` unchanged.
- **Review `[attorney review]`:** (1) sending member-typed text to Parallel and unpaid Gemini, including cross-border transfer; (2) chat-text consent, retention, and whether deletion covers derived PFIE data (no training pipeline reads it yet); (3) automated harm-word detection and the event recorded; (4) Terms wording on AI answers and fair-use limits; (5) Afrikaans safety wording needs a native-speaker check.

## 2026-12-04, PUNT AI v1 and OpenRouter planned (documentation only, no notice version change)

- **What changed:** nothing in the product. PFIE documentation v3 records the owner's decision to capture PUNT AI chat history and analytics for admin and PFIE learning, and a planned OpenRouter answer path. Neither is built or enabled.
- **Pages:** none yet. Required before either is switched on: privacy notice wording and a new consent notice version (today's learning pipeline excludes free text), plus processor and cross-border wording for OpenRouter and its model providers.
- **Review `[attorney review]`:** (1) lawful basis, scrubbing, retention and deletion for chat text; (2) OpenRouter as a new operator and onward model providers.

## 2026-12-04, paid features live, analytics, email providers (Terms 2026-12-04-r30-paid-features-live, Privacy 2026-12-04-email-providers)

- **What changed:** credits and Puntr Pro features work from 4 December (not 14 December). New: advanced tipster analytics (Pro, or 2 credits per tipster per day) built from public picks; public Pro badge. Pro custom alerts and early access are no longer advertised. Credits and Pro are sold only to members able to use them. Admins can route emails through Brevo (new processor, used only if selected and configured) or Resend, and send member campaigns. New login pop-ups record when a member saw one.
- **Pages:** `/terms`, `/refunds`, `/privacy` (English and Afrikaans where changed). Notices in `20261204210000_paid_live_whats_new_email_admin.sql`.
- **Review `[attorney review]`:** (1) bringing the date forward for people who bought credits or reserved an Annual Pass under the earlier wording; (2) removal of two advertised Pro benefits; (3) the public Pro badge as disclosure of membership tier; (4) Brevo as operator and cross-border transfer; (5) what may be sent as a service email without marketing consent.

## 2026-12-04, analytics accuracy: partner ID on click events (no notice version change)

- **What changed:** with Analytics consent, partner click events now keep the Puntr partner record ID (which operator was clicked; not a person's detail). Signed-in onboarding events are stored once instead of twice.
- **Pages:** none.
- **Review `[attorney review]`:** whether the existing analytics wording covers recording which partner was clicked.

## 2026-12-04, gap remediation: ad-free legal and help pages, separate consent choices (no notice version change)

- **What changed:** (1) the site-wide bookmaker banner is no longer shown on sign-up, founding, pricing, wallet, account, admin, help, support or legal pages (same list as the full-screen advertisement). (2) The first-visit cookie banner's "Choose" now opens three unticked boxes (Analytics, Affiliate tracking, PFIE learning) with "Save my choices"; Accept all and Reject all are unchanged. Purposes and wording are unchanged, so nobody is asked again.
- **Pages:** `/affiliate-disclosure` (English and Afrikaans).
- **Review `[attorney review]`:** whether granular choice one tap away, beside "Accept all", is sufficient unbundling of the PFIE learning consent under POPIA.

## 2026-12-04, strategic partner programme: dashboard, data register and quarantine (Privacy 2026-12-04-partner-portal)

- **What changed:** operators on Sponsored Partner or above with a signed agreement get a dashboard at `/partner` (two-step sign-in, own totals only, views logged). Admins keep a match-data authorisation register, creative requests and account notes. Data sent with an authorisation key goes to a locked quarantine; it does not change fixtures, results or PFIE learning data. Tier "Strategic" renamed to Sponsored Partner; Strategic Data Partner requires a signed authorisation.
- **Pages:** `/privacy` (English and Afrikaans), notice in `20261204190200_privacy_notice_partner_portal.sql`. Terms, cookies, refunds and affiliate disclosure unchanged (no member-facing change).
- **Review `[attorney review]`:** (1) the draft match-data authorisation agreement; (2) rights to distribute any PFIE-derived intelligence to operators (the dashboard's intelligence section is off by default); (3) retention, revocation and deletion terms, including data already used if training permission is ever granted (no training path exists); (4) operator staff as data subjects; (5) processor or joint responsible party position for contributed data.

## 2026-12-04, bookmaker campaign attribution and partnership records (Privacy 2026-12-04-partner-attribution)

- **What changed:** with Affiliate tracking consent, partner events now carry a daily, per-partner hashed key derived from the consent ID (to count unique clickers and remove double taps); directory cards, partner profile views and homepage bookmaker boxes are now counted. With Analytics consent, first and last campaign touch is held in the browser for up to 90 days and stored against a new account. Admins can produce operator reports (totals only, registration counts under 5 masked) and keep partner contacts, contracts, documents and revenue records.
- **Pages:** `/privacy` and `/cookies` (English and Afrikaans). Notice in `20261204182000_privacy_notice_partner_attribution.sql`.
- **Review `[attorney review]`:** (1) the daily hashed key is pseudonymous personal information: the consent notice version was bumped so visitors are asked again, and the key and attribution storage stay off until they accept the new wording; confirm; (2) retention of key-free daily totals and of signup attribution; (3) business contact details of operator staff in the CRM (legitimate interest, notice to contacts).

## 2026-12-04, member upload fix and admin Internal Docs folders (no notice version change)

- **What changed:** three database upload rules called a function members may not run, so signed-in file uploads (any bucket), community post media and reactions failed. They now use a caller-only helper with the same eligibility test. The admin Internal Docs tab gained folders, search and multi-file upload.
- **Pages:** no Terms, Privacy, Cookies, Refunds or Affiliate disclosure text changed. Nothing new is collected or promised.

## 2026-12-04, ad audience gating and offshore licence note (no notice version change)

- **What changed:** (1) The sign-up box on bookmaker profiles now follows the same rules as other units: hidden from Puntr Pro members and members on a break, with the shared 18+ confirmation. (2) Every 1xBet unit now says it holds a Curaçao licence only. (3) The disclosure no longer says all partner copy and images are partner-approved.
- **Pages:** `/affiliate-disclosure` (English and Afrikaans).
- **Review `[attorney review]`:** the owner states 1xBet is permitted to operate in South Africa; no South African provincial licence is recorded and the product does not claim one. Evidence of the authorisation is needed.

## 2026-12-04, payments on sale and PayFast fix (Terms 2026-12-04-r29-payments-on-sale)

- **What changed:** the owner decided to keep payments on. Copy that said Pay-As-You-Go and Puntr Pro open on 14 December now says they are on sale, with AI features that spend credits opening on 14 December. Annual Pass Pro entitlements now run to 14 December 2027 (they started 1 December 2026), matching "12 months counted from 14 December". Pro members get the 10-a-day betslip allowance immediately. The PayFast notification check was fixed.
- **Pages:** `/terms`, `/refunds` (English and Afrikaans), `/pricing`, `/wallet`, onboarding plan step, founding and feedback copy. Notice in `20261204161000_terms_notice_payments_on_sale.sql`.
- **Review `[attorney review]`:** (1) R99 monthly billing and credit sales before the AI features that use them open: confirm disclosure is sufficient and what refund applies; (2) Annual Pass wording; (3) any member charged before this fix without receiving credits or Pro.

## 2026-12-04, betslip converter paid access from 14 December (Terms 2026-12-04-r28-betslip-paid-access)

- **What changed:** from 00:00 SAST on 14 December, pasted and photographed slips need Puntr Pro (10 AI reads in 24 hours) or Pay-As-You-Go credits (3 per successful AI read). Typing a slip in stays free. A plans-and-limits table now shows on Pricing, Wallet, Account and the converter. The unbuilt "AI match preview" and "deep statistics" credit prices were removed from the public price lists; PUNT AI is labelled planned.
- **Pages:** `/terms` and `/refunds` (English and Afrikaans), `/pricing`, `/roadmap`, `/wallet`, `/account`, `/slips`. Terms notice in `20261204151000_terms_notice_betslip_paid_access.sql`, applied when the text deploys.
- **Review `[attorney review]`:** (1) a feature free until 13 December becomes paid: confirm notice to members is sufficient; (2) Annual Pass buyers get the same 10 reads a day, outside the 40 a month fair-use cap; (3) a Pro member past 10 reads cannot buy more with credits that day; (4) confirm the refunds wording.

## 2026-12-04, betslip converter rate limits and unpaid Gemini disclosure (Privacy 2026-12-04-slip-converter)

- **What changed:** the converter now allows 3 conversions a minute, 20 in 24 hours and 5 AI-assisted reads in 24 hours per member. Every conversion is logged (time, source, text length, AI used; no slip text). Firecrawl and Gemini calls, refused since 28 November, are restored on free plans.
- **Pages:** `/privacy` (English and Afrikaans): slip retention row and the Gemini paragraph. Notice version in `20261204141000_privacy_notice_slip_converter.sql`, applied when the text deploys.
- **Review `[attorney review]`:** Google's terms for unpaid Gemini services allow use of content for product improvement and human review, and say not to submit personal information. Slip text is scrubbed but detection is not guaranteed, and the same paragraph says we never send personal data to AI services. Please decide whether the AI fallback needs explicit consent, a paid Gemini tier, or removal.

## 2026-12-04, push preference fix, Kickoff Quests merge, followed teams only (no notice version change)

- **What changed:** (1) Switching push on for a device now records the member's push preference on the server; a one-off migration switched it on for members who already had an enabled device and a granted push consent. Turning push off clears it. (2) The account "Get started" list is now "KICKOFF QUESTS" and includes the 150-point profile quest; the duplicate install quest was retired and "odds comparisons" wording removed from the bookmaker preference quest. (3) The separate favourite-teams list was removed. Followed teams are now the only team list; earlier favourites were carried over as follows, which can award the follow-team quest once.
- **Pages:** no Terms, Privacy, Cookies, Refunds or Affiliate disclosure text changed.
- **Review `[attorney review]`:** (1) carried-over follows are used for matchday notifications under the member's existing channel preferences and consents; confirm no further notice is needed; (2) the bookmaker preference quest still awards PuntPoints for naming a bookmaker already used (no link, no registration): confirm this is not read as incentivising sign-ups.

## 2026-11-30, go-live copy switch widened to the whole site (no notice version change)

- **What changed:** at 00:00 SAST on 1 December every string that described Founding sign-ups or launch as still to come now switches to live wording (English and Afrikaans): home, about, community, fixtures, how it works, insights, leaderboards, rewards, Tipster Support blurbs, intel upsell, sports, roadmap, practice, predictions. The Founding spots counter is hidden after go-live. The pricing, sign-up and metadata strings that said Pro/Pay-As-You-Go "at launch" now say "14 December", and the FAQ no longer says Puntr is free "during the Founding 100 launch". An automated audit (`live-copy-audit.test.ts`) fails the build if a new pre-launch string is added without a live override.
- **Pages:** no Terms, Privacy, Cookies, Refunds or Affiliate disclosure text changed.
- **Review `[attorney review]`:** Terms still say Practice Mode is "open to Founding Members before launch" and that Rewards "can be redeemed from the launch on 1 December 2026; before then the Rewards page shows a preview". Both are now slightly out of date after go-live (Practice Mode stays open to Founding Members until the draw closes). Not changed here; please confirm the wording.

## 2026-11-30, pending Founding credits, WhatsApp as a planned Pro feature, release dates on /roadmap (no notice version change)

- **What changed:** (1) Wallet now shows Founding Member credits as "Pending" with an explanation until 14 December 2026, when Pay-As-You-Go credits, Punt AI and Puntr Pro open; it flips on its own at 00:00 SAST on 14 December. (2) `/roadmap` has a new "Opening 14 December" section for Pay-As-You-Go credits, Punt AI and Puntr Pro; a feature shows as live only when it is switched on in code, never from the date alone. (3) Notification preferences no longer show provider wording; they say "WhatsApp notifications coming soon" with a Puntr Pro tag. (4) `/pricing` lists WhatsApp notifications as a planned Puntr Pro feature. English and Afrikaans.
- **Pages:** `/pricing`, `/roadmap`, `/wallet`, account notification preferences. No Terms or Privacy text changed; Terms already say granted credits are used in the Wallet once it opens. Nothing new is collected: WhatsApp delivery stays off (`whatsapp_enabled` is false for everyone) and no number is collected for it.
- **Review `[attorney review]`:** (1) WhatsApp notifications are a promise of a future Pro feature: before they go live, Privacy needs a WhatsApp/processor row, a separate opt-in consent record and a Terms line; (2) confirm "pending" wording is accurate for credits that are already granted but not yet usable.

## 2026-11-28, league logos on match cards and first-sign-up product tour (no notice version change)

- **What changed:** match cards, tables and the latest-results tile now show each competition's official logo instead of an abbreviation (18 league logos served from `public/leagues`, no third-party requests at runtime). A skippable product tour opens for new members on their first visit; whether it was finished or skipped is remembered on the device in the existing on-device tips list (`puntr:context:v1`, already listed on `/cookies`). A betting slip converter prompt was added to the match room.
- **Pages:** site footer now carries a short trademark notice above the copyright line (English and Afrikaans, `nav` footer.trademark). The owner will add fuller provisions to the legal pages.
- **Also:** the Afrikaans slip-converter description on `/tools` previously promised instant AI analysis; it now matches the English wording ("Planned", shown only when integrations are available and verified). The new Afrikaans files for bookmakers, teams and Tipster Support mirror the English copy line for line.
- **Review `[attorney review]`:** (1) confirm the footer wording is sufficient; league and competition names and logos are third-party trademarks used to identify competitions, not to imply endorsement: confirm the wording of the disclaimer and whether any league requires a licence for logo use; (2) confirm the tour flag sits under Essential in `/cookies`; (3) confirm the slip converter prompt carries no gambling promotion (it links to an in-product tool and has no partner link).

## 2026-11-28, Tipster Support (Terms r26, Privacy 2026-11-28-tipster-support)

- **What changed:** new feature. A member who has passed identity verification and wins 10 picks in a row (first pick per match, wins below 1.40 settle odds don't count, any loss resets, voids skipped, matches played in the last 30 days) unlocks Tipster Support. The tipster sets PuntPoints prices per copied pick, weekly or monthly. Supporters (18+, good standing, account 14+ days old) get each new pick copied to a private Copied picks list with an in-app alert and an optional supporters-only note. Charges are held in escrow: per-pick charges release when the pick settles won/lost and are refunded if void or hidden; weekly/monthly charges release after the period once at least one pick copied in it has settled won/lost (waiting up to 14 days for unplayed matches), otherwise refunded in full. Platform fee 10% (0% for Puntr Pro tipsters) is burned. Free members can support 2 tipsters, Pro 10. 30-day cap 1,500 points; only transferable points; tipster receipts sit in the 7-day hold window.
- **Pages:** Terms §6 new paragraph (English and Afrikaans), "Last Updated" version r26; Privacy data table new row "Tipster Support" (English and Afrikaans). Notice versions in migration `20261128320000_tipster_support.sql`.
- **Review `[attorney review]`:** (1) points move between members in exchange for access to another member's picks: confirm this stays a loyalty-scheme feature (points never purchasable or cashable) and is not a paid tipping service or gambling under the National Gambling Act 7 of 2004 or provincial law; (2) whether paid tips need extra disclosure under the Consumer Protection Act (we state copied picks are opinion, not advice, and the charge does not depend on the result); (3) Pro-linked fee and limits; (4) the no-refund-for-current-period rule when a supporter stops a weekly or monthly plan; (5) identity verification as an eligibility gate; (6) retention of support records while the account is open.

## 2026-11-28, bookmaker profiles, member reviews and affiliate sign-up links (Privacy 2026-11-28-bookmaker-reviews)

- **What changed:** every bookmaker in `/bookmakers` now has a profile (popup on the directory, full page at `/bookmakers/<slug>`) showing licence details, deposit and withdrawal methods, popularity in South Africa (Semrush, October 2026), user-friendliness ratings and member reviews, each with its source and check date. Missing data is shown as "Not yet verified", never filled in.
- **New personal data:** signed-in members can rate a bookmaker (overall, ease of use, payouts, support; 1 to 5 stars) and add an optional comment of up to 600 characters (`bookmaker_reviews`). Reviews are public with the member's public display name or username; averages are shown per bookmaker. Members edit or delete their own; admins can hide a review. Nothing is sent to bookmakers.
- **Affiliate links:** a profile shows a "Visit <name>" sign-up link only when the bookmaker is a live partner in `public_affiliate_partners` (currently 1xBet and Hollywoodbets), labelled "Ad" with "18+ · T&Cs apply · 0800 006 008", revealed only after the session 18+ confirmation, `rel="sponsored nofollow"`, click tracked with `affiliate_partner_click` (placement `bookmaker_profile`).
- **1xBet:** added to the directory as an offshore entry (Curaçao Gaming Authority licence OGL/2024/1262/0493, Caecus N.V., verified on the CGA certificate). It is not on the NGB register. Its profile and sign-up box warn that betting with an operator without a South African provincial licence may not be lawful in the member's province.
- **Pages:** Privacy (new "Bookmaker reviews (optional)" row, English and Afrikaans, Last updated 28 November 2026); Affiliate disclosure (new paragraph on profile sign-up links and the offshore warning); `/bookmakers` intro copy no longer says Puntr provides no direct betting links. Notice version `privacy 2026-11-28-bookmaker-reviews` in migration `20261128310000_bookmaker_reviews.sql`.
- **Review `[attorney review]`:** (1) whether Puntr may promote 1xBet at all: CLAUDE.md requires a recorded provincial licence check before a bookmaker goes live, 1xBet holds only a Curaçao licence, and the National Gambling Act prohibits offering or advertising unlicensed interactive gambling to South Africans; the owner recorded it as "permitted to operate in South Africa" in the Affiliates tab, which we could not verify. (2) Consent as the lawful basis for public reviews, moderation (hide) and the defamation risk of member comments about named operators. (3) The Affiliate disclosure says ads are not shown to members who are on a break; Puntr has no in-product break flag yet, so neither the existing partner banner nor the new profile link can check it. (4) Payment and popularity data come from third-party review sites and Semrush estimates; confirm the attribution wording.

## 2026-11-28, referral FAQ aligned with recurring Pro commission (no notice version change)

- **What changed:** the Support FAQ answer "Can I invite friends?" no longer says "There are no cash payments for referrals", because Puntr now offers recurring commission to members who refer new paying Puntr Pro subscribers (10–30%, under the referral programme terms). The answer now separates invite PuntPoints (never cash) from Pro commission. English and Afrikaans.
- **Pages:** Support FAQ only. `/terms`, `/affiliate-disclosure`, `/referrals`, About, Pricing and Roadmap already described the programme. `CLAUDE.md` was updated so future work stops treating referrals as non-cash.
- **Review `[attorney review]`:** the programme agreement itself (tiers, thresholds, payout timing and tax treatment, clawback on refunds or chargebacks) is still pending. Until it is approved, copy must not state rates beyond "10–30% recurring" or payout dates.

## 2026-11-28, context-aware Discover and homepage (Privacy choices r3)

- **What changed:** Puntr now adapts Discover (the PWA start page) and other pages to the person using it: first-time and returning guests, new members with no pick yet, and active members see different headlines, primary buttons and tiles; members with favourites see their teams' matches first. Signals: (a) on-device only, in browser storage `puntr:context:v1` (visit count, first/last visit time, last eight Puntr paths without query strings, last match opened, tips hidden); (b) the member's own favourites and whether they have posted a pick (already stored; predictions are public).
- **Also listed:** `puntr:has-account` (sign-in form opens first on a device that has signed in) and `puntr:search:recent` (last six searches, from the header search shipped on 27 Nov).
- **Pages:** `/cookies` English and Afrikaans, Essential section. Notice version `tracking 2026-11-28-r3` (migration `20261128090000_tracking_notice_r3.sql`).
- **Review `[attorney review]`:** confirm on-device personalisation storage can sit under Essential (it is not sent anywhere and is not used for analytics or advertising) rather than behind a consent toggle.

## 2026-11-28, team crests sourced from SofaScore (no notice version change)

- **What changed:** club crests shown next to team names are now taken from the team's public SofaScore page (Wikipedia/Wikimedia stays the fallback) and copied into Puntr's own storage. No personal information is involved.
- **Pages:** none changed. The Terms do not describe crest sources, and the crests are shown only to identify clubs.
- **Review `[attorney review]`:** (1) whether SofaScore's terms allow automated retrieval and reuse of their crest images, or whether a licence or attribution is needed; (2) club crests are trademarks: confirm identification-only use next to fixtures and tables is acceptable, and whether a trademark notice belongs in the Terms.

## 2026-11-28, Team directory follows (Privacy 2026-11-28-team-follows)

- **What changed:** members can follow teams in the new team directory (`/teams`). Puntr stores the teams a member follows (`team_follows`) and an append-only follow/unfollow log (`team_follow_events`). Followed football teams are mirrored into the existing favourites (`member_preferences.teams`, max 10) to order the member's Matchday card.
- **Who sees what:** the member sees their own follows on `/account` and can unfollow there or in the directory. The public sees only an anonymous follower count per team (shown from 3 followers). Admins see totals and the most-followed teams in Admin > Analytics, never a list of who follows whom.
- **PFIE learning:** only for members with separate PFIE-learning consent, a follow or unfollow is recorded as a pseudonymous learning event (`team_followed` / `team_unfollowed`: sport, team name, source). No consent, no event.
- **Export:** the account data export now includes team follows and the follow log.
- **Pages:** Privacy (Favourites row renamed "Favourites and followed teams", PFIE learning row), English and Afrikaans; notice version `2026-11-28-team-follows` in migration `20261128080000_team_follows.sql`.
- **Review `[attorney review]`:** confirm consent as the lawful basis for follows, the public anonymous follower count, admin aggregate analytics, retention of the follow log while the account is open, and the Afrikaans wording.

## 2026-11-27, simpler sign-up flow (no notice version change)

- **What changed:** the first sign-up screen no longer shows a separate "I am 18 or older" checkbox. The line under the form now reads "By continuing you confirm you're 18 or older, agree to the Terms and have read the Privacy notice." The binding age check is unchanged: the profile step still asks for year of birth and an unticked "I am 18 or older" box plus Terms acceptance before any profile is created, and under-18 sign-ins are still discarded. Marketing consent stays as two separate, unticked, optional boxes.
- **Defaults:** new members are offered the passwordless email code first (a password is still one tap away); `/join` opens on Sign in on a device where someone has signed in before (a `puntr:has-account` flag in local storage, no personal data).
- **Pages:** none changed; Terms and Privacy already describe the profile-step age confirmation.
- **Review `[attorney review]`:** confirm that a continue-means-agree line at the email step plus the profile-step checkboxes is sufficient age attestation and Terms acceptance.

## 2026-11-23, PayFast payment disclosures and Brand Ambassador applications (Terms r24, Privacy r22)

- **Payments:** Terms, Privacy and Refunds now describe PayFast by Network as the current payment processor, the transaction details Puntr receives, and the fact that Puntr does not receive or store full card or bank credentials. Ozow is identified as planned but not integrated or available at checkout.
- **Paid features:** Terms and Refunds now describe PAYG credit purchases, monthly Puntr Pro renewal/cancellation and the separate once-off Founding Annual Pass. Refund requests remain subject to the checkout terms and applicable law. No new refund entitlement is promised by this wording.
- **Ambassador applications:** the public multi-step application collects contact, location, audience/profile links, content examples and application answers. Submissions are stored in `form_submissions` and emailed through Resend to `partners@puntr.co.za`. Privacy notice updated to describe the data, purpose and retention approach.
- **Notice versions:** Terms r24 and Privacy r22 are recorded in migration `20261123010000_terms_r24_privacy_r22_payment_processing.sql`.
- **Counsel review:** confirm PayFast by Network processor wording, POPIA purpose/retention for ambassador applications, payment and subscription cancellation language, and refund wording before treating these pages as final legal advice.

## 2026-11-22, Terms operator name consistency (Terms r23)

- **Correction:** the limitation-of-liability clause in both English and Afrikaans now names Gravitas Industries (Pty) Ltd,
  rather than the retired Puntr company name. Terms notice version r23 recorded in `notice_versions`.
- **Review `[attorney review]`:** counsel to confirm the operator is consistently identified as the contracting party
  and that the liability limitation is enforceable as drafted.

## 2026-11-22, Gravitas operator disclosure and new-signup support alerts (Terms r22, Privacy r20)

- **Operator:** Puntr South Africa is operated by Gravitas Industries (Pty) Ltd (CK No.: 2024/596436/07), a South
  African-registered company. English and Afrikaans Terms, Privacy, Cookies, Affiliate Disclosure and Refunds now
  identify the operator. Footer copyright was corrected to the operating company.
- **Signup alert:** on every new Supabase Auth account insert, a database trigger queues a service email to
  `support@puntr.co.za` with the new account email, account ID and SAST registration time. It is sent through the
  existing email outbox and Resend quota controls; a signup is not blocked if alert queuing fails. Events are
  deduplicated by Auth user ID. The Privacy Policy now describes the alert data and internal recipient.
- **Notices:** Terms `2026-11-22-r22`; Privacy `2026-11-22-r20`, recorded in `notice_versions`.
- **Review `[attorney review]`:** confirm the contracting-party and POPIA responsible-party wording, Information
  Officer details/registration, retention of internal support alerts, and the English/Afrikaans translations before
  treating either legal page as approved.

# Legal changelog (for the owner and counsel)

One entry per PR that changes the legal copy or should have. Newest first. "Review" lists what counsel should look
at. Everything is a draft until approved; approvals are recorded here once given.

## 2026-11-23, internal synthetic QA telemetry (no public legal text changed)

- Added service-role-only experiment tables for synthetic persona definitions, read-only browser sessions, fixture research outputs and a capped API budget ledger. The 50 persona records contain no real names, email addresses, phone numbers or account identifiers. The production browser runner is guest/read-only and does not create Auth users, founding memberships, public picks, rewards, referral records or campaign conversion events. Parallel receives public fixture/team/competition context only; no member or customer personal data is sent.
- No public Privacy or Terms wording changed because this is an internal QA-only dataset and does not collect real member activity. `[attorney review]`: confirm this internal operational telemetry and use of the existing Parallel processor do not require a public notice amendment under POPIA or the existing processor disclosure.
- The experiment is seeded as paused. No migration has been applied to the live database and no scheduled production runs are enabled by this PR.

## 2026-11-15, Season archive import (PR: feat/season-archive-import), no page changed

- **Product:** past and current league results (10 domestic leagues, seasons 2024/25 to 2026/27) are imported from
  two public full-season pages per league: FBref's "Scores & Fixtures" page and the Wikipedia season article's
  results matrix. A score is stored only when both pages agree; each stored result lists `fbref.com` and
  `wikipedia.org` as its sources (shown on `/results` like other season results). For the current season the
  Wikipedia league table replaces the stored table only when it matches the verified results exactly. No personal
  data is involved; no AI service sees anything.
- **Volume:** about 60 page reads once (Parallel Extract), then about 10 a day for the current season.
- **Pages:** none. The Terms already describe third-party data sources for fixtures and results.
- **Review `[attorney review]`:**
  - FBref (Sports Reference) terms of use restrict automated collection and commercial reuse of their data. Scores
    are facts, but the terms are a contract question. If counsel says no, remove `fbref` from
    `src/lib/pfie/archive.ts` and use another dated source (one constant per league).
  - Wikipedia text is CC BY-SA; we store only scores (facts), with attribution in the source list.

## 2026-11-15, Pre-match reference odds and "odds unverified" (PR: feat/odds-reference), Terms r21, Privacy r19

- **Product:** before kick-off Puntr collects market reference prices (1X2, over/under 2.5, both teams to score)
  from public pages of licensed South African bookmakers, at most twice a day, never in-play. The price shown is the
  median across bookmakers, labelled "Market reference, as at HH:MM"; no bookmaker name or link is shown. It is
  returned only to signed-in members who are 18+ attested, not on a break and not suspended (enforced in the
  database). Members still enter their own odds on every pick; those stay on the pick and in its hash.
- **Check:** if a member's odds are more than 25% above the reference when they post, the pick is saved as entered
  and marked "odds unverified"; its units and the weekly leaderboard's 1.50 minimum use the lower price. Points for
  correct picks are unaffected. An admin can clear or set the mark with a reason (logged in `admin_actions`); picks
  stay append-only.
- **Data:** `market_odds` (fixture, market, selection, price, source domain and URL, time; no personal data, service
  role only); `predictions.reference_odds` and `odds_unverified`; `prediction_odds_overrides` (admin corrections).
- **Pages:** Terms §4 new paragraph "Odds on predictions" (r21, English and Afrikaans). Privacy data table, picks row:
  the reference price and the unverified mark are stored and shown with the pick (r19, English and Afrikaans).
  `notice_versions` rows in migration `20261115031000`, applied after the copy is live.
- **Review `[attorney review]`:**
  - Reading bookmakers' public pages automatically: check each site's terms of use (list in
    `src/lib/odds/reference.ts`, `ODDS_SOURCE_DOMAINS` overrides it) and record the provincial licence check.
  - CLAUDE.md bans odds _comparison_ at launch: we show one reference price, never a per-bookmaker table.
  - Hollywoodbets 2.10 (approved material only): no bookmaker names or logos next to reference prices.
  - Applying the lower price to "odds unverified" picks after they are posted: is the Terms wording enough notice?
  - Whether a reference price shown to members counts as gambling advertising (it carries no link or brand).

## 2026-11-14, Puntr Pro recurring billing (PR: feat/puntr-pro-billing), built OFF, no page changed yet

- **Product:** Puntr Pro at R99 a month through a PayFast subscription (monthly, until cancelled). Each paid month
  adds one month of Pro plus a 3-day grace period; a failed renewal or a cancellation stops renewals and Pro runs to
  the end of the paid period. Members cancel in `/wallet` (Puntr cancels at PayFast through its API). Pro includes AI
  actions up to a fair-use limit (default 90 a month, 15 a day, editable in `app_settings`); past it an action costs
  credits like Pay-As-You-Go. Paid Founding Annual Pass claims get 12 months of Pro from 1 Dec 2026 (as already
  promised on `/pricing` and `/terms`), same default limit.
- **Data:** tables `pro_subscriptions`, `pro_payments`, `pro_usage` (migration `20261114230000`). PayFast receives
  only the subscription id, amount and item name; no personal information. The subscription token is stored to allow
  cancellation. Subscriptions and payments are financial records kept after account deletion (linked to the
  anonymised profile id); `pro_usage` is deleted with the account.
- **Off until go-live:** same switch as the credit packs (`payments_enabled` + PayFast variables). No legal page is
  changed in this PR because nothing can be bought yet.
- **Copy to publish before switching on `[attorney review]`:** `/terms` (auto-renewal monthly until cancelled; how to
  cancel; access to the end of the paid period; fair-use limit and what happens past it; price changes with notice),
  `/refunds` (ECTA s44 seven-day cooling-off for the first payment; no pro-rata refund after that unless the law
  requires; failed renewals), `/privacy` (PayFast as payment processor for subscriptions; token kept; retention of
  payment records), `/pricing` (no longer "planned"; fair-use line).
- **Annual Pass fair use (owner decision 14 Nov, 20:16 SAST):** Terms r20 (English and Afrikaans) now say the
  Annual Pass includes AI actions up to 40 a month and 15 a day, past which an action uses credits; every other Pro
  feature is unlimited. `pro_cap_annual_pass = 40`. `notice_versions` terms r20 (migration `20261114231000`).
  `[attorney review]`: adding a limit after the pass was sold (4 holders; the limit starts with Pro on 1 Dec, and
  no AI feature had been promised in numbers); consider telling holders by email before 1 Dec.

## 2026-11-14, Fixtures surfacing and season results backfill (PR: feat/fixtures-and-history), no page changed

- **Product:** the daily PFIE fixture sync now writes each competition as soon as it is verified, in several short
  calls from 03:00 SAST (one long call had been timing out before it wrote anything). A time stated with a zone by
  one established sports outlet is accepted when another site lists the same match on the same date. Fixtures are no
  longer hidden when a team's badge has not been found yet (initials show until it is); `VITE_TEAM_BADGES_REQUIRED=true`
  restores the strict rule. New season backfill reads past final scores (this season, then last season) and keeps
  a score only when the competition's own site or two different sites agree; `/results` gains a "Season results"
  list that names the confirming sites for each score.
- **Data:** public sports facts only (teams, dates, scores, source domains). No personal information is collected,
  sent to Parallel or Gemini, or shown. No new processor: Parallel, Firecrawl and Gemini were already listed.
- **Legal pages:** none changed; `/terms`, `/privacy`, `/cookies`, `/affiliate-disclosure`, `/refunds` still match.
- **Review:** `[attorney review]` showing third-party match scores with the source domain named (factual data, no
  text or logos copied); team initials in place of crests are original rendering, not a club mark.

## 2026-11-14, Betting slips (PR: feat/bet-slips), Terms and Privacy r18

- **Product:** members can add a bookmaker slip by typing it, pasting its text or uploading a photo, review and edit
  every field, save it as a private draft, then publish. Each leg on a Puntr fixture with a supported market (match
  result, double chance, BTTS, over/under 2.5) becomes a normal pick through `create_prediction` (launch gate, 18+,
  limits and grading unchanged); other legs are "tracked only". Published slips are frozen. Up to 20 published slips
  a day. Tables `bet_slips`, `bet_slip_legs`, `slip_parses`; private storage bucket `slips` (migration
  `20261114150000_bet_slips.sql`).
- **Privacy design:** photos are re-encoded in the browser (drops EXIF/location) and read on the device with
  self-hosted tesseract.js; no image goes to an AI service. Slip text is scrubbed of detectable personal details in
  the browser and again on the server (emails, SA phone numbers, 8+ digit runs, lines labelled name, username,
  balance, account, ID, mobile and similar). Only if the deterministic parser finds no legs is the scrubbed text sent
  to Google Gemini (Flash-Lite first, through the existing quota guards; at most 20 AI-assisted reads per member per
  day). Photos are private to the owner and deleted after 30 days by the daily `slip-images` job. The bookmaker is
  visible only to the owner; stake and return are hidden on published slips unless the member opts in.
- **Pages:** `/privacy` data table ("Betting slips (optional)") and §6 processors paragraph (on-device reading,
  scrubbing, Gemini fallback); `/terms` §6 new Betting slips paragraph; both version 2026-11-14-r18 (English and
  Afrikaans in `src/content/legal/af/`). `notice_versions` r18 in `20261114150100_notices_r18.sql`, applied after
  the copy is deployed. `/cookies`, `/refunds`, `/affiliate-disclosure` unchanged (no new cookies, payments, partner
  links or partner content).
- **Review [attorney review]:**
  1. Whether sending scrubbed slip text to Gemini fits the "never send personal data to AI services" commitment.
     Scrubbing is pattern-based, so an unlabelled name on a slip could get through; the copy says "personal details
     we can detect" and asks members to cover their name and balance.
  2. Showing bookmaker names: shown only to the slip owner, never as a link or promotion, never on public slips. Is
     that consistent with the affiliate rules (only `live` partners may be promoted) and the Hollywoodbets terms?
  3. Stake and return amounts on public slips when the member opts in: is publishing a member's own stake a
     gambling advertisement or inducement concern?
  4. Retention: slip photos 30 days; published picks stay with the anonymous account after deletion.

## 2026-11-14 (15:00 SAST), Duel stakes switched on

- **Owner decision:** counsel has reviewed and approved PuntPoints stakes on Community Duels. `duels_stakes_enabled`
  set to `true` in production (migration `20261114130000_duel_stakes_on.sql` records it).
- **Pages:** no change. Terms r16 already describe stakes "when staking is switched on", with the limits.
- **Approval recorded:** item 1 of the 2026-11-14 Community Duels entry (gambling/wager question) approved by
  counsel per the owner.

## 2026-11-14, Favourites and member Matchday card (PR: feat/matchday-favourites), Privacy r17

- **Product:** members can save favourite sports, competitions and teams in their account (`member_preferences`,
  RLS own-row only). The signed-in home shows a Matchday card ordered by those favourites instead of the illustrative
  preview. Nothing is shown to other members or shared.
- **Pages:** `/privacy` data table "Favourites (optional)" row, version 2026-11-14-r17 (English and Afrikaans),
  `notice_versions` privacy r17 (migration `20261114090000_member_preferences.sql`). Terms unchanged (no new promise).
- **Deletion:** preferences are deleted when the account is deleted (trigger on anonymisation).
- **Review [attorney review]:** consent as the basis for an optional personalisation setting; no profiling beyond
  ordering the member's own fixtures.

## 2026-11-14, Community Duels (PR: feat/h2h-duels), Terms and Privacy r16

- **What changed in the product:** members can challenge another member (or post an open challenge) on an upcoming
  football match with 2-3 calls. Calls are hidden until kick-off, then public with usernames. Other members can vote
  "who called it better" (only totals are shown). Optional PuntPoints stakes are held in escrow in the PuntPoints
  ledger and paid to the member with more correct calls; ties, void matches and unaccepted challenges are refunded.
  Duel XP (win 3, draw 1) ranks a separate Duel leaderboard; PuntPoints never affect its order.
- **Stakes are OFF** (`duels_stakes_enabled = false` in Admin > System) until the owner decides with counsel.
  Friendly duels work without stakes.
- **Pages:** `/terms` section 6 (new Duels paragraph), `/privacy` data table ("Community Duels (from launch)" row),
  both versions 2026-11-14-r16, the Afrikaans copies in `src/content/legal/af/`, `notice_versions` r16 (migration
  `20261114080000_h2h_duels.sql`). `/cookies`, `/refunds`, `/affiliate-disclosure` unchanged (no new cookies,
  payments or partner content).
- **Review [attorney review]:**
  1. Whether staking PuntPoints (redeemable for vouchers and perks) on a match outcome between members is
     "gambling" or a "wager" under the National Gambling Act 7 of 2004 and provincial law, even with no cash value
     and no cash-out. This is why stakes ship switched off.
  2. Anti-abuse wording (collusion, multiple accounts) and the reuse of the transfer safeguards (14-day account,
     invite and recent points excluded, daily cap, per-pair weekly cap).
  3. Public display of calls with usernames from kick-off; vote counts only.
  4. Retention on deletion: open challenges cancelled, active duels voided and refunded, votes deleted, settled
     duels kept with the anonymised account.

## 2026-11-14, Afrikaans translations and Cookies page (PR: multi-language, Afrikaans)

- **Owner decision (14 Nov 2026):** translate every page into Afrikaans, including the legal pages; review in a new Admin > Translations tab; isiZulu shown as "Coming soon"; isiXhosa dropped.
- **Translated legal pages:** Afrikaans versions of `/terms`, `/privacy` (both version 2026-11-13-r15), `/cookies`, `/refunds`, `/affiliate-disclosure` and `/privacy/request`, each with a notice: "This is a translation of the English page. If the two differ, the English version applies." The English text is unchanged. `[attorney review]`: accuracy of the legal translations; whether the precedence notice is enough under the Consumer Protection Act's plain-language rules (s22) for an Afrikaans-speaking consumer; `[attorney review]` markers are carried over untranslated.
- **Not public yet:** Afrikaans is visible only to admins (preview) until a native speaker signs it off in Admin > Translations.
- **`/cookies` (English and Afrikaans):** new essential cookie listed: `puntr_lang_preview` (30 days), set only when an admin previews a language in review. No new `notice_versions` row: it is an essential, admin-only cookie and does not change what visitors consent to. `[attorney review]`: confirm no tracking-notice version bump is needed.
- **`/pricing`:** the Founding Annual Pass box said "payment opens before launch" and "does not charge you today", which no longer matched the product (reservation is free, then a PayFast link must be paid within 48 hours). It now says exactly that, matching `/terms` section 4 and `/founding`.
- **Admin data:** `translation_reviews` and `translation_signoffs` hold reviewer decisions, suggested wording, notes and the reviewer's admin id and signed name (admin-only, logged in `admin_actions`). Covered by the existing "Account administration" row in `/privacy`; no member data.
- Privacy and Terms text: not changed. Affiliate disclosure and Refunds text: not changed.

## 2026-11-14, no legal page text changed (PR: QA audit, UI polish, Gemini fallbacks)

- **What changed:** visual and layout work across the site (page banners with decorative motion graphics, new fixture, result, leaderboard and community card designs, empty and loading states), one copy fix (the Insights page no longer offers a "beta group" that does not exist; the button now opens the roadmap), and three more free-tier Gemini models as fallbacks for article drafting and fixture extraction.
- **Data:** nothing new is collected, stored, shown or sent. The Gemini fallbacks receive the same non-personal inputs as the existing models (organisation facts, public match pages); `CLAUDE.md`'s rule that no personal data goes to AI services still holds.
- **Database (migration `20261114030000_qa_public_reads_gemini_fallbacks.sql`):** restores the public read path the product already promises: signed-out visitors can see public usernames, display names, Founding numbers and avatars of non-banned members (through `public_profiles`) and non-moderated picks (through `visible_predictions`), as `/privacy` already describes for public profiles and the public record. Team badge and quest lists become readable to signed-out visitors again (they were failing on a permission check). No new columns are exposed.
- Privacy, Terms, Cookies, Affiliate disclosure, Refunds: not changed. Nothing for counsel to review.

## 2026-11-13, Privacy and Terms r15 (PR: no rewarded social follows; reward funding)

- **Owner decision:** remove any incentive that could put Puntr's social media pages at risk. Instagram, Facebook, X and TikTok quests no longer pay points; they are plain "visit" links. Open submissions for them were closed without points. WhatsApp and Telegram community groups keep their quests.
- **Terms (r15), section 6:** quests list "joining Puntr's WhatsApp or Telegram community"; community groups checked by our team; "Following or liking Puntr's social media pages never earns points."
- **Privacy (r15):** "Get-started quests" row now names the WhatsApp name or Telegram username only.
- **Rewards funding:** each reward is marked as funded by Puntr, a sponsor or a partner (Admin > Rewards); the catalogue shows "Reward from Puntr", "Sponsored by X" or "In partnership with X" (sponsor links carry `rel="sponsored"`).
- `notice_versions` r15 rows in migration `20261113233000_social_quests_reward_funding.sql`.
- Review `[attorney review]`: WhatsApp (Meta) group joins still earn points; confirm WhatsApp's business/community terms allow this.

## 2026-11-13, no legal page text changed (PR: motion, preloader, light/dark mode)

- **What changed:** branded preloader (once per browser session), route loading bar, light/dark mode switch, animated hero backgrounds, club-badge strip and scroll reveals on marketing and sports pages.
- **Storage:** the theme choice is kept in the browser's localStorage (`puntr-theme`) and "preloader shown" in sessionStorage (`puntr-preloaded`). Both are strictly necessary/functional preferences, never sent to Puntr or anyone else. `[attorney review]`: whether `/cookies` (Privacy choices) should list these two browser storage keys under functional storage.
- Privacy, Terms, Affiliate disclosure, Refunds: not changed.

## 2026-11-13, Privacy and Terms r14 (PR: onboarding quests and profile completion)

- **Terms (`/terms`, 2026-11-13-r14), section 6:** new paragraph on get-started quests: one-off PuntPoints per quest, paid only after a check (system, device, or our team for social follows); points for turning on updates are kept if updates are switched off later (no need to stay opted in); refusal/reversal for false usernames, multiple accounts or abuse; quests and points may change.
- **Privacy (`/privacy`, 2026-11-13-r14):** new row "Get-started quests": quest progress, points, and the social username/display name a member gives us, checked by our team on that platform. Social usernames are deleted 90 days after the check and straight away when the account is deleted (pg_cron `quest-evidence-purge`, daily).
- **Product:** 15 quests (13 live; install app and push notifications switch on with the PWA work). Profile completion tracker on `/account`. Quest checklist on the sign-up done screen and `/account`. Admin > Quests review queue; approvals and rejections go to the admin action log.
- `notice_versions` r14 rows in migration `20261113230000_onboarding_quests.sql`. Cookies, Affiliate disclosure, Refunds: not changed.
- Review `[attorney review]`: (1) POPIA s11 and the Consumer Protection Act on giving points for turning on marketing email and WhatsApp/SMS: consent must stay voluntary and specific, which is why points are kept if consent is withdrawn; (2) points for social follows/likes and the platforms' own promotion rules (Meta, X and TikTok restrict incentivised likes/follows in some cases); (3) "install the app" and "push on" are reported by the member's device and can't be fully proven; (4) 90-day retention for social usernames.

## 2026-11-13, Privacy and Terms r13 (PR: rewards catalogue)

- **Terms (`/terms`, 2026-11-13-r13), section 6:** names the catalogue types (OTT vouchers, Pay-As-You-Go credit packs, free Puntr Pro passes, Puntr and sports merchandise, match tickets); redemption opens at launch on 1 December 2026 (preview before); costs and stock may change; how each type is delivered; Pro passes never renew or bill; physical rewards and tickets to SA addresses only; tickets depend on availability and exclude travel; rewards provided by Puntr or partners.
- **Privacy (`/privacy`, 2026-11-13-r13):** new row "Reward delivery (from launch)": redemptions, and delivery details sent by email for physical rewards and tickets (name, address, phone, size or club, ticket holder names). Retention proposed: 12 months after delivery.
- **Product:** 16 starter rewards seeded (proposed points costs, owner edits in Admin > Rewards), public preview on `/rewards`, redemption refused before launch (`not_yet_available`) except for admins testing.
- `notice_versions` rows in migration `20261113220000_rewards_catalogue.sql`. Cookies, Affiliate disclosure, Refunds: not changed.
- Review `[attorney review]`: (1) OTT is a third-party brand: use of the name and whether a reseller/partner agreement is needed before listing; (2) club scarves/jerseys and match tickets use club and league marks, and PSL ticket resale/transfer rules; (3) Puntr funding rewards itself (CLAUDE.md said sponsors unless the owner decides otherwise; the owner asked for this catalogue on 13 Nov): any Consumer Protection Act promotional-competition or loyalty-programme rules; (4) the 12-month retention for delivery details.

## 2026-11-13, no legal page text changed (PR: real team badges)

- **What was added:** every team in fixtures and results shows its real club badge. Badges are found with Parallel Search (the club's Wikipedia article), the crest is checked and copied to Puntr's own storage, so visitors' browsers never load images from third parties. Fixtures and results whose teams have no verified badge are hidden until one is verified or set by an admin.
- **Data:** no personal data. Parallel receives only team and competition names.
- Review `[attorney review]`: (1) displaying club crests (trademarks) next to fixtures, predictions and results as nominative/identifying use, including whether any league or club (e.g. PSL, Premier League) restricts crest use by prediction or tipster sites; (2) crests copied from Wikipedia are usually non-free logos there (used on Wikipedia under fair use), so Wikipedia is a source, not a licence.

## 2026-11-13, no legal page text changed (PR: branded auth emails, password reset)

- **What changed:** Supabase Auth emails (sign-up confirmation, passwordless sign-in code, password reset, email change, invite, re-authentication, and security notices when a password, email, sign-in method or two-step verification changes) are now rendered by Puntr and sent through Resend from "Puntr - South Africa <support@puntr.co.za>" instead of Supabase's default sender. New `/reset-password` page (forgot password) and `/auth/confirm` page for email links.
- **Data:** the member's email address and a one-time code/link go to Resend, which `/privacy` already lists for sending email. Nothing new is collected or stored by Puntr; codes and addresses are never logged.
- Security notices are service messages (no unsubscribe), sent for every sign-in change.
- Privacy, Terms, Privacy choices, Affiliate disclosure, Refunds: reviewed, not changed. Review: none.

## 2026-11-13, no legal page text changed (PR: admin notifications composer)

- **What was added:** admins can send in-app notifications (the header bell) by hand to all members, Founding Members only or one member, with an optional link and schedule, see read counts and withdraw a notice. Founding-only notices are hidden from other members by the database.
- **Data:** no new personal data. The admin who sent each notice is recorded for the admin action log; read state was already stored.
- `/privacy` already covers this under "Account administration" ("messages we send you"). Terms, Privacy choices, Affiliate disclosure and Refunds: not changed.
- Review: none. Marketing-style notices in the bell are in-app only; email still follows the opt-in rules.

## 2026-11-13, no legal page text changed (PR: Annual Pass bank transfers)

- **What was added:** admins can record Founding Annual Pass payments made by bank transfer (EFT) and match them to a member. They count toward the 20-pass cap, so the public counter shows 16/20 after the 4 transfers the owner confirmed.
- **Data:** payer label as it appears on the bank statement, optional amount, bank reference and date, visible to admins only. No bank account numbers are stored. Matched transfers mark the member's pass as paid, as a PayFast payment would.
- Review `[attorney review]`: whether `/privacy` should name "bank transfer details you send us for the Annual Pass" in the payments row (today it names PayFast only). Terms, Privacy choices, Affiliate disclosure and Refunds: not changed.

## 2026-11-13, Privacy and Terms r12 (PR: platform controls, wallet, newsroom desk)

- **Privacy (`/privacy`, version 2026-11-13-r12):** two new rows in the data table: "Wallet (from launch)" (balances, history, PuntPoints sent and received with the other member's username, amount, note and time) and "Account administration" (account type, access granted for testing, warnings, suspensions or paused features with the reason, admin messages, and the admin action log). Section 6 now names Parallel, Firecrawl and Google Gemini as services that read public web pages and Puntr's approved project updates for newsroom articles and fixtures, with no personal data.
- **Terms (`/terms`, version 2026-11-13-r12):** section 6: PuntPoints can be sent to another member from launch within published limits; transfers are final; selling, buying or moving points between own accounts is not allowed. Section 10: credits unlock features one use at a time, cannot be sent to another member or exchanged for cash; credits given by Puntr carry no refund right. Section 18: warnings, paused features and time-limited suspensions short of termination.
- **Product changes behind it:** launch gate (live features for admins and invited testers only until 1 Dec 2026 00:00 SAST), admin portal (members and account controls, action log, analytics, newsroom desk, system and API limits), wallet (PuntPoints transfers with limits, PAYG credit ledger, nothing on sale yet), Practice Mode demo wallet (demo credits with no value), email outbox (admin messages and notices, sent within the daily email cap), AI label and cited sources on AI-assisted articles, generated article covers, daily sports articles no longer notify every member.
- **Deletion:** when an account is deleted, warnings, queued emails and access grants are removed. Transfer records stay, linked to the anonymous account, so the other member's history stays correct; the admin action log stays for audit.
- `notice_versions` rows added in migration `20261113170000_platform_controls_wallet.sql`. Cookies, Affiliate disclosure and Refunds: reviewed, not changed.
- Review `[attorney review]`: (1) PuntPoints transfers between members: points can buy betting vouchers, so transfers may move gambling-promotion value between people; limits, holds and the ban on referral-point transfers are meant to stop farming; (2) whether a transferable loyalty point raises any stored-value or e-money question (no cash in or out exists); (3) keeping transfer records and the admin log after deletion; (4) wording of warnings, suspensions and paused features in Terms; (5) the AI label on articles; (6) admin messages by email: service notices go to everyone, marketing only to members who opted in.

## 2026-11-13, no legal page text changed (PR: competition scoring and points leaderboards)

- **What was added:** a competition points score per member (3 points for a correct match-result pick, 2 for both-teams-to-score and over/under 2.5, 1 for double chance, 2 for handicap), a points leaderboard on `/leaderboards` showing username, profile picture, points, accuracy and pick counts, and badges for the invented Practice Mode clubs.
- **Data:** the score is calculated from picks and results the platform already stores and already shows publicly. No new information is collected from members. The leaderboard shows only username and profile picture, both already public on profiles. Banned members and hidden picks are left out.
- The board states that points rank members only, are not PuntPoints and have no cash value. No prize is attached.
- Privacy, Terms, Privacy choices, Affiliate disclosure and Refunds: reviewed, not changed. No `notice_versions` change.
- Review `[attorney review]`: (1) whether Terms should describe competition points and how a corrected result re-scores a pick; (2) whether the Privacy table should list the derived score next to picks; (3) if a prize is ever attached to this leaderboard it becomes a promotional competition and needs rules first.

## 2026-11-13, no legal page text changed (PR: PFIE fixtures provider)

- **What was added:** fixtures and results can now be gathered from public web pages (Parallel Search finds them, Google Gemini lists what each page states, code checks and cross-checks). Off until `SPORTS_PROVIDER=pfie` is set. No personal data is sent to either service and none is collected.
- Privacy, Terms, Privacy choices, Affiliate disclosure and Refunds: reviewed, not changed. No `notice_versions` change.
- Review `[attorney review]`: (1) fixture lists and scores are facts, but they are read from third-party sites, some of whose terms restrict automated reading; the engine stores short quotes and page hashes as evidence and does not republish page text; (2) whether Terms should say how results are verified and that a result can be corrected.

## 2026-11-13, no legal page text changed (PR: content engine foundation)

- **What was added:** code for an automated newsroom (research from public web pages, drafting by Google Gemini, automated checks, review queue). It is switched off, its database migration is not applied, and nothing is published by it yet. No member-facing behaviour changes with this PR.
- **New processors when it is switched on (owner decision needed, per the compliance policy):** Google (Gemini API, free tier), Parallel Web Systems (search), Firecrawl (page reading). They receive public web pages and approved Puntr update text only. No personal information is sent; the code has no path that reads member data into a prompt.
- **No new personal data collected or stored.** Privacy, Terms, Privacy choices, Affiliate disclosure and Refunds: reviewed, not changed. No `notice_versions` change.
- Review `[attorney review]` before switching on: (1) whether Privacy should name the three services even though no personal data goes to them; (2) the label on AI-written articles (proposed: "Written with AI assistance, checked against the sources listed"); (3) reuse of facts from third-party news pages with attribution and links: the engine stores short supporting quotes for checking and shows source links, it does not republish source text; (4) Google's free tier may use submitted content to improve its products.

## 2026-11-11, no legal page text changed (PR: Annual Pass expiry notice, Practice Mode feedback email)

- **Annual Pass expiry notice (service email):** sent once per reservation, an hour or more after an unpaid Founding Annual Pass hold has lapsed, to the address the member reserved with. While the offer is open (to 16 November 2026) it says nothing was charged, the place was released and they may reserve again; after it closes it says the offer has closed. No marketing content or unsubscribe link (same basis as the reservation and reminder emails). Recorded in the existing `founding_campaign_sends` ledger.
- **Practice Mode + feedback email (marketing, opted-in Founding Members only, unsubscribe included):** invites members to Practice Mode (made-up fixtures, practice points that never convert to real PuntPoints, demo rewards with no value) and to leave feedback at `/feedback` for a chance to be entered into the R500 OTT voucher draw. **Sending is gated** on `PRACTICE_MODE_ENABLED=true` and nothing is scheduled: Practice Mode does not exist yet, so no real recipient gets this email until it ships.
- No new data collected or stored, no new processor or tracker. Privacy, Terms, Privacy choices, Affiliate disclosure and Refunds: reviewed, not changed. No `notice_versions` change.
- Review `[attorney review]`: (1) the R500 OTT voucher draw is a promotional competition (CPA s36 and the CPA regulations). The `/feedback` page says the draw rules, closing date and how the winner is chosen and told "will be published on this page"; they are NOT published yet and must be before this email is sent and before any winner is chosen. The email repeats that wording and does not claim the rules exist. (2) Whether Privacy should say we email a notice when an unpaid reservation lapses. (3) Practice Mode itself (practice points, demo rewards) needs its own legal review when it is built.

## 2026-11-11, no legal page text changed (PR: Annual Pass payment reminder email)

- One service email is now sent automatically, once per reservation, to a member whose unpaid Founding Annual Pass hold lapses within 24 hours. It uses the same signed PayFast redirect as the reservation email. It is sent to the address the member reserved with, is about a reservation they made, and carries no marketing content or unsubscribe link (same basis as the reservation email).
- No new data is collected or stored: the send is recorded in the existing `founding_campaign_sends` ledger (email, campaign id, status, time). No new processor (Resend and PayFast are already listed). Privacy, Terms, Privacy choices, Affiliate disclosure and Refunds: reviewed, not changed.
- Review `[attorney review]`: whether Privacy should say we send a reminder about an unpaid reservation, and whether a lapsed hold should be described anywhere beyond the existing "expires and the place is released" wording.

## 2026-11-06 (explainer video, Tipster Support wording), no legal page text changed

- The explainer video is now served from Supabase Storage (a public `media` bucket) instead of a YouTube embed, on the home page and `/about`. No YouTube request or cookie is made; the file only downloads when a visitor presses play. Supabase is already a listed processor, so Privacy §6 is unchanged.
- Tipster Support copy (from #57) toned down to match the copy rules: "monetise their knowledge" and "long winning streaks" are replaced with "recognise verified Tipsters with a consistent track record", and every mention says it is planned, not available yet, that points have no cash value and that it never affects rankings. Review: the planned transfer of PuntPoints between members still needs Terms §6 and attorney sign-off before it is built `[attorney review]`.

## 2026-11-06, Privacy `2026-11-06-r10` (PR: account deletion erases member details; survey retention)

- **Gap fixed:** deleting an account anonymises the profile row but keeps it (pick chain), so the optional `member_details` (first/last name, phone, date of birth, province) were NOT removed. `anonymise_account()` now deletes that row. The authenticated role loses `DELETE` on `member_details` (erasure is server-side).
- **Survey responses are kept** after deletion (owner, 6 Nov 2026), linked only to the anonymised profile id; `contact_ok` is switched off so we stop contacting. Free-text comments could contain personal details a member typed.
- Privacy data table: two new rows, "Your details (optional)" and "Founding Member survey" (these were not listed before). Previously nothing in the policy covered either.
- Review `[attorney review]`: lawful basis and purpose for keeping pseudonymised survey data after deletion, whether the free-text field needs a "do not include personal information" notice at the form, retention length for survey data (none set), and how the draw entry is handled for an anonymised member. Terms, Privacy choices, Affiliate disclosure and Refunds: reviewed, not changed.
- New `notice_versions` row: `privacy` `2026-11-06-r10`.

## 2026-11-06, Privacy `2026-11-06-r9` (PR: X Ads Founding campaign tracking)

- Analytics events (already consent-gated) are now also stored first-party in Supabase (`campaign_events`) with the ad's UTM tags (source, medium, campaign, content, term), the page path and the random browser ID from the `puntr_consent` cookie. No account ID, name, email, IP address or user agent. Kept up to 14 months (daily purge). Only admins can read it (admin Campaigns tab).
- UTM tags from an ad link are kept in sessionStorage for the visit before consent; they are not personal information and are sent nowhere unless the visitor accepts Analytics.
- No new tracker, pixel or processor: the X (Twitter) conversion pixel is NOT installed. `/founding` gains Open Graph/Twitter card tags, trust points and an FAQ (free, not a bookmaker, 18+, email confirmation).
- Privacy §4 Analytics row updated. Review: whether storing UTM tags with a consent-cookie ID needs any wording beyond the Analytics row `[attorney review]`; the X Ads creatives say "Free to join", "First 100", "18+" and carry no profit claim. Terms, Privacy choices, Affiliate disclosure and Refunds: reviewed, not changed.
- New `notice_versions` row: `privacy` `2026-11-06-r9`.

## 2026-11-06 (KYC), Terms `2026-11-06-r10` and Privacy `2026-11-06-r8` (PR: identity verification, manual phase)

- **Identity verification (owner, 6 Nov 2026):** phase 1 is manual for Founding Members. A member uploads a photo or scan of their SA ID or passport to a private storage bucket; an admin compares it with their name and birth year in `/admin` (ID checks tab) and approves or rejects it. The document is deleted straight after the decision, and within 30 days if never checked (daily `identity-retention` cron). Puntr keeps only the outcome (`identity_verifications`: status, over 18, reviewer, dates). No ID number is ever stored in a column. Phase 2 after launch: VerifyNow API (new processor, to be added to Privacy §6 when built).
- **Required before redeeming any reward** (owner): enforced by a trigger on `redemptions`. Terms §6 updated.
- Privacy: the "we do not collect your ID document" statement is replaced; new row in the data table; "no payments at launch" line corrected (payments are made on PayFast).
- Review `[attorney review]`: lawful basis for ID documents (legal obligation for gambling promotions vs legitimate interest), whether an ID document is special personal information under POPIA s26 (it isn't by itself, but it shows race on the green ID book; collecting it may still need care), the 30-day retention, admin access controls, and a breach plan for the bucket. Staff must never copy an ID number.

## 2026-11-06 (intel cards), no legal page text changed (PR: intelligence fixture cards, guest gate, mobile nav, sports pages)

- Fixture cards show Confidence Score, Algorithmic Pick and model analysis as "available at launch" placeholders (owner decision: no model data yet), and "Odds comparison coming soon" with no bookmaker names (launch rule: no odds comparison).
- Guests see the first two items in full; later items' intelligence fields are blurred under a Founding conversion card. The card says the account is free and the Founding Annual Pass is R299 once-off (claiming includes payment), first 20, before 16 November.
- New `/sports/<sport>` pages describe each sport and how Puntr plans to cover it, in future tense, with dates from `src/lib/roadmap.ts`. They don't claim coverage of a sport that isn't switched on.
- No new data collected, stored, shared or sent. Review: whether the "FOUNDING ACCESS • 100 SPOTS" tag and the placeholder Confidence Score read as a promise before the model exists `[attorney review]`.

## 2026-11-06 (PayFast prep), Terms `2026-11-06-r9` and Privacy `2026-11-06-r7` (PR: Annual Pass payment onboarding, profile pictures)

- **Annual Pass claim includes payment (owner, 6 Nov 2026):** R299 once-off through PayFast. A claim holds a place for 48 hours; the place is confirmed when payment is received; unpaid places are released. Shown in the join flow's last step (Founding members), `/founding`, `/account`, both Founding emails and the survey upsell. Payments stay off until `PAYFAST_ENABLED=true` (PayFast task, owner go-ahead). Terms §4, Privacy (table, §4, §6) and Refunds updated.
- **New processor: PayFast** (payments only; receives payment details directly, we store reference, amount and date). Owner decision under the compliance policy.
- **Refunds page** no longer says Puntr charges nothing: it covers the Founding Annual Pass and states statutory rights (CPA, ECTA cooling-off) are unaffected `[attorney review]`: whether a fixed refund window should be stated, and how a refund interacts with a pass that starts on 1 December.
- **Profile pictures:** optional, compressed in the browser (512 px square, WebP), public on the member's profile and in the header; removable on `/account`. Privacy table and §4 updated `[attorney review]`: moderation of uploaded images and a takedown route.
- New `notice_versions` rows: `terms` `2026-11-06-r9`, `privacy` `2026-11-06-r7`.

## 2026-11-06 (later), Terms `2026-11-06-r8` and Privacy `2026-11-06-r6` (PR: welcome-cron fix, referral wording, confirm-before-sign-in)

- **Referral wording (owner, 6 Nov 2026):** referrals are described as "Earn up to 30% in bonus PuntPoints" on qualifying purchases made by invited people, never cash. Roadmap, Terms §4 and the welcome email now say this and that PuntPoints are redeemable only for vouchers, sponsored rewards and perks. Still a plan: nothing is built or promised as available `[attorney review]` (is a purchase-linked bonus a commission or an inducement; qualifying-purchase terms before it opens).
- **Confirm email before sign-in (owner, 6 Nov 2026):** join copy, How it works, Founding steps and Privacy §3 now say the address is confirmed with an emailed code before sign-in. Terms §4 ("Posting needs a confirmed email address") still holds for members who signed up before this change.
- Welcome-cron sends now stop and log if the send record cannot be saved. Email templates now support light and dark mode with the real logo. No new data collected.
- Review: none beyond the referral item above. Privacy choices, Affiliate disclosure and Refunds: reviewed, not changed.
- New `notice_versions` rows: `terms` `2026-11-06-r8`, `privacy` `2026-11-06-r6`.

## 2026-11-06, Terms `2026-11-06-r7` and Privacy `2026-11-06-r5` (PR: Founding welcome email, Annual Pass offer)

- New Founding Member welcome email from the Founder (new sign-ups only, opted-in members, one per address, logged in `founding_welcome_sends`). Privacy §4 says so.
- New limited Founding Annual Pass offer: the first 20 founding members to claim it before 30 November 2026 (23:59 SAST) reserve 12 months of Puntr Pro for a once-off R299, starting 1 December 2026, no auto-renewal. A claim takes no payment. It is stored in `annual_pass_claims` (account ID, time). The 12:00 campaign email and `/founding` carry the same terms. Terms §4 and Privacy §4 updated.
- "Refer and earn 30%" added to the roadmap "Also on the way" as a plan only (owner wording, 6 Nov 2026): the earlier launch rule was no cash referrals at launch, so nothing is built or promised as available. Terms §4 says referral rewards are planned and unavailable until terms are published.
- Athletics added to the roadmap (weeks 6 to 8 with combat sports), the sidebar and mobile sports list; Terms §4 sports list updated. A LIVE marker now shows beside Soccer in the sports menus.
- Review: whether the reservation-before-payment wording and the 20-place limit are acceptable under the Consumer Protection Act and the ECT Act `[attorney review]`; whether "earn up to 30%" on the roadmap reads as a profit or income claim, and whether referral payments on purchases need Terms and Affiliate-disclosure wording before launch `[attorney review]`; the LIVE marker before launch day (soccer starts 1 December). Privacy choices, Affiliate disclosure and Refunds: reviewed, not changed (Refunds still says no paid products; revisit when checkout opens).
- New `notice_versions` rows: `terms` `2026-11-06-r7`, `privacy` `2026-11-06-r5`.

## 2026-11-05, no legal page text changed (PR: Founding Member landing page and sitewide copy)

- New public page `/founding`, a sitewide Founding Member strip, a new home hero ("Predict what's next. Prove your worth." / "Get in early. Become a Founding Member. Be part of what's next."), a footer link and a clearer header button. They link to the existing `/join` sign-up. No new data is collected, stored or sent, and no new tracker, processor or sign-in method.
- The perks shown are the ones already on `/pricing`: numbered badge #1 to #100, full access, and 30 free Pay-As-You-Go credits a month for 3 months once credits launch (credits are not on sale). The launch date (1 December 2026) is shown as a plan.
- Review: whether "Prove your worth" and "Get in early" read as inducements under the advertising rules `[attorney review]`; whether the 30-credit perk needs a fuller condition on `/terms` before credits launch. Terms, Privacy, Privacy choices, Affiliate disclosure and Refunds: reviewed, not changed.

## 2026-11-05, Privacy `2026-11-05-r4` (PR: launch date 1 December, Founding sign-ups from 2 November)

- Owner decision (5 Nov 2026): the official platform launch is **1 December 2026**; Founding Member sign-ups (first 100, free) open from **2 November 2026**.
- **Privacy** §4 now says the early-access emails are sent when Founding Member sign-ups open (2 November 2026), then up to two reminders, instead of "on launch day". Nothing new is collected or sent.
- Product wording corrected in the same PR so nothing says Puntr "is live" before 1 December: the three early-access emails, the WhatsApp/SMS drafts for the admin, the admin reminder email, and the intro on `/roadmap` (launch date 1 Dec, "Founding Member sign-ups are open now"). The roadmap's weeks now count from 1 December.
- Review: whether "Founding Member" perks described before launch (numbered badge, 30 free Pay-As-You-Go credits a month for 3 months once they launch) need extra wording while credits are not on sale `[attorney review]`. Terms, Privacy choices, Affiliate disclosure and Refunds: reviewed, not changed.
- New `notice_versions` row: `privacy` `2026-11-05-r4`. Terms stays `2026-10-30-r6`.

## 2026-10-30, Terms `2026-10-30-r6` (PR: product roadmap)

- **Terms** §4 now lists the sports planned after launch (basketball, rugby, horse racing, combat sports, cricket, tennis), says none is available until it appears on the site, and that the target dates on `/roadmap` are plans, not commitments. No new data is collected.
- New public page `/roadmap`: target weeks per sport counted from launch; a sport shows as "Live" only when it is switched on for the fixtures sync. "Also on the way" lists languages, PuntPoints rewards, Puntr Pro and mobile apps without dates.
- Site copy corrected in the same PR: the sidebar listed rugby as an active sport (it is not live); How it works now points to the roadmap.
- Review: whether publishing target dates creates a Consumer Protection Act expectation (the page and Terms both say dates can move); combat sports and horse racing content under the advertising rules once live.
- New `notice_versions` row: `terms` `2026-10-30-r6`. Privacy and Privacy choices unchanged.

## 2026-10-29, betting vouchers switched on (no page text changed)

- The owner switched `betting_vouchers_enabled` on in the live database for launch. No reward of that type exists yet, so nothing is listed to members. Terms §6 and the Affiliate disclosure already describe betting vouchers ("if we offer them"): once a betting-voucher reward is added, change that wording to say they are offered, in the same PR.
- Review for counsel before a betting voucher is listed: the National Gambling Board's advertising rules on inducements, the Consumer Protection Act promotion rules, the licensed partner's written agreement and data terms, and the required labels ("Ad", 18+, T&Cs apply, 0800 006 008). Members see them only if 18+, email-confirmed, not on a break and not banned.

## 2026-10-29, Terms `2026-10-29-r5` (PR: football leagues, rugby after launch)

- **Terms** §4 now says Puntr covers football (soccer) predictions at launch and that rugby and horse racing are planned for after launch and not yet available. This narrows a claim the product could not meet (rugby coverage); no new data is collected.
- New `notice_versions` row: `terms` `2026-10-29-r5`. Privacy and Privacy choices unchanged.
- Site copy that named URC and Springbok fixtures (home, predictions, How it works, About, nav) was corrected in the same PR.

## 2026-10-29, Terms `2026-10-29-r4`, Privacy `2026-10-29-r3` (PR: PuntPoints and rewards)

- **Terms** §6 now describes PuntPoints as a loyalty scheme (earned for activity, never for winning or spending; no cash value; not bought, sold, transferred or exchanged for money; no effect on rankings), redeemable for vouchers, sponsored rewards and perks provided by partners, with eligibility, reversal for fraud, and 30 days' notice before ending the scheme. §7 Invites now says both sides earn points after a waiting period (currently 7 days) and that no cash is paid. §8 clarifies that rewards redeemed with points are a loyalty scheme, not a prize or contest.
  Review: whether any part is a promotional competition (CPA s36); whether betting vouchers as rewards breach the National Gambling Board's advertising rules on inducements (they are **off** until you switch them on); the 30 days' notice; reversal of points on fraud; tax and VAT on sponsored rewards.
- **Privacy** data table: a PuntPoints and rewards row (ledger, redemptions, voucher codes). Processors paragraph: sponsors receive no personal information from us; vouchers come from bulk codes. Review: retention of the ledger and redemptions after deletion.
- **Affiliate disclosure**: sponsored rewards and betting vouchers (labelled "Ad", 18+, not on a break).
- Everything ships **switched off** (PuntPoints, rewards and betting vouchers each have their own switch in /admin). The pages describe the scheme as built; turn it on only when the rules and rewards are final.
- New `notice_versions` rows: `terms` `2026-10-29-r4`, `privacy` `2026-10-29-r3`.

## 2026-10-29, Terms version `2026-10-29-r3` (PR: confirmed email to post)

- **Terms** §4 and §9: posting a prediction (which puts it on the community feed and the leaderboard) needs a
  confirmed email address. Enforced in the database (`can_post`, trigger on `predictions`).
  Review: whether a confirmed email is enough for posting to the public leaderboard, or whether identity
  verification (KYC) is wanted. KYC is **not built**; `/privacy` currently says no ID document, selfie or biometrics
  are collected, so adding KYC would need that statement, a verification provider and a lawful basis changed first.
- New `notice_versions` row for `terms` at `2026-10-29-r3`. Privacy and Cookies are unchanged (`r2`).

## 2026-10-29, notice version `2026-10-29-r2` (PR: legal alignment)

Brought the pages in line with the platform as built through PRs #18 to #27.

- **Terms**: removed claims the product does not make (odds comparison, a recurring-commission affiliate programme,
  PuntPoints being awarded, invites moving people up a waitlist). Added sign-in methods and account security (§3),
  what the service actually provides (§4), invites as recorded today (§7), a new §9 on locked, public, chained
  predictions, automatic grading, void rules and corrections, a new §10 on paid options not being on sale, public
  record licence (§14), self-service account deletion (§18). Sections renumbered.
  Review: §9 void rules (72 hours for postponed matches); §10 subscription wording for Puntr Pro (an
  indicative R99 per month is mentioned); §14 licence surviving deletion.
- **Privacy Policy**: data table rewritten (early-access list, launch messages, account, security, public record,
  reports and moderation, invites, analytics, affiliate tracking, marketing, privacy requests). New §3 How you sign
  in (email and password, code or link, username and password, Google, authenticator-app two-factor). New §4
  Early access, launch messages and marketing, with a `#marketing` anchor (the marketing notice link already
  pointed there and the anchor did not exist). Processors: Supabase, Vercel, Resend, Google (optional), a sports-data
  provider (no personal data). Sections renumbered.
  Review: retention for reports and moderation, for the early-access list and for launch messages; the launch email
  sequence (one email, then up to two reminders only for people who ticked marketing); manual WhatsApp and SMS to
  people who opted in; Google as an independent controller for its own sign-in.
- **Privacy choices (cookies)**: the essential list now names every cookie and storage key in use
  (`puntr_consent`, `puntr_lang`, the sign-in session, `puntr:ref`, `puntr:security-prompt`, `puntr:claim:…`).
  Review: whether the language cookie and the invite code count as essential.
- **Affiliate disclosure** and **Refunds**: reviewed, still accurate, not changed.
- **Support FAQ**: "invites move friends up the waitlist" corrected.
- **Database**: new `notice_versions` rows (`terms`, `privacy`, `marketing`, `tracking` at `2026-10-29-r2`). New
  sign-ups record acceptance against these; older consent rows keep the version they were given.
- **Decisions**: X/Twitter sign-in was built and **not enabled** (PR closed, branch `mvp/x-signin` kept).

## Open for counsel (carried forward)

- Terms need a subscription clause before Puntr Pro goes on sale.
- Name the Information Officer and register with the Information Regulator (`/privacy` §1).
- Retention periods marked `[attorney review]` on `/privacy`.
- Whether unconfirmed email sign-up creates any obligation to verify before the public leaderboard shows a member.

## 2026-11-06: Pay-As-You-Go and Puntr Pro "available at launch" copy

- **Changed**: `/pricing` and `/about` now say Pay-As-You-Go credits and Puntr Pro (indicative R99 per month) are available
  at the official launch on 1 December 2026 (previously "coming later"). Nothing is on sale yet and the CTA stays
  disabled until the PayFast work, its legal copy and the owner's go-ahead are done.
- **Review** `[attorney review]`: Terms still need a subscription clause and the Refunds page needs the credits and
  subscription position before either product goes on sale on 1 December.

## 2026-11-06: member survey, R500 OTT voucher draw, Newsroom, in-app notifications

- **New data**: `survey_responses` (rating, free-text feedback, features wanted, pricing view, optional draw entry and
  contact consent, one row per member). `notifications` and `user_notifications` (read state per member).
  `newsroom_articles` (public company updates). No new processor or tracker. Newsroom analytics events use the existing
  consent-gated helper.
- **Pages to update** `[attorney review]`: `/privacy` data table (survey answers: purpose, retention, who sees them)
  and `/terms` or a dedicated draw rule for the R500 OTT voucher draw. The draw is a promotional competition: closing
  date, eligibility, how the winner is chosen and told, and the prize-draw rules (Consumer Protection Act and
  Regulation 11 of the CPA regulations) are not yet written. The `/feedback` page says the rules will be published
  there; they must be before the first winner is chosen.
- **Founding Member Annual Pass (R299 once-off, 12 months of Puntr Pro, no auto-renewal)** is announced in the bell
  and on `/about` as a prepaid membership, not an investment or donation. Checkout is not built. Refunds and Terms
  need the pass position before it goes on sale.

## 6 Nov 2026: forms to support, member details, Founding-only survey, campaign email

- Every public form now also writes to `form_submissions` and emails support@puntr.co.za. Contact form: name, email, subject, message. Privacy request: email and request type (details stay in the database). Survey: member number, rating, Annual Pass answer. Pages: `/privacy` (what we collect, who receives it) [attorney review].
- New private table `member_details` (first and last name, mobile, date of birth, province), optional, member and admins only, never on public profiles. Pages: `/privacy` [attorney review].
- Survey is for Founding Members only, stores structured answers and Annual Pass interest. R500 OTT voucher draw rules and closing date still to be published [attorney review].
- One-off marketing email about the Founding Member Annual Pass, sent only to people who opted in, with unsubscribe. Pages: `/privacy`, `/refunds` (Annual Pass is prepaid, no auto-renewal; checkout not live yet) [attorney review].
- Email sender is now Puntr - South Africa <support@puntr.co.za> through Resend (processor already disclosed).

## 6 November 2026 — South African English and plain-language review

- **Pages reviewed:** Terms and Conditions, Privacy Policy, Affiliate Disclosure and Refunds.
- **Changes:** Refined page introductions and descriptions for clarity, applied South African English spelling where relevant, and clarified that commercial partners do not control Puntr's prediction assessments, editorial content or leaderboards.
- **Policy impact:** No new data processing, product capability, payment commitment, user obligation or legal right was introduced or removed. Existing policy substance and version references remain unchanged.
- **Counsel review:** Please review the wording refinements alongside the existing draft legal notices before approval.

## 8 Nov 2026: rewritten Founding Member emails and support inbox alerts

- **Emails (marketing, opted-in members only, one send per address, unsubscribe in every one):** welcome, launch checklist, Annual Pass offer, Founding Member survey (links to `/feedback`), referral invitation and launch countdown, all rewritten to match the live product (confirm email first, Annual Pass is reserve-then-pay by PayFast link within 48 hours, 1 December 2026 launch, football first). The referral email says referral bonus PuntPoints are "coming soon" and does not promise earnings. The survey email does not mention the R500 voucher draw because its rules are not yet published. No new processor or tracker; links carry `utm_` tags only, never personal data.
- **Support inbox alerts (support@puntr.co.za):** now also sent when a Founding spot is claimed (number, name, username, email), when an Annual Pass is reserved (name, email, pay-by time), when a survey is submitted (now includes the free-text comment, price view, username and whether follow-up is allowed) and when a prediction is reported. Each alert is sent once; the only thing stored for that is a dedupe key in `form_submissions`.
- **Pages to check `[attorney review]`:** `/privacy` (support inbox receives these alerts; survey comment now included in the alert), `/affiliate-disclosure` and `/terms` (referral wording stays "coming soon"). No legal page text changed in this PR.
- **Sending limits:** Resend's free plan allows 100 emails a day, so the senders stop at `EMAIL_DAILY_CAP` (default 90) and continue on the next run.

## 9 Nov 2026: Newsroom articles

- What changed: the three Newsroom articles were rewritten in full (author Michael C., publish dates 6, 7 and 8 Nov 2026) and the Newsroom pages now render them. No new data is collected, stored or sent.
- Pages: none of `/terms`, `/privacy`, `/cookies`, `/affiliate-disclosure` or `/refunds` needed changing.
- Counsel should look at: the Annual Pass article (R299 once-off, R99/month comparison, "saves R889", no auto-renewal) and the roadmap article ("not launching with" list, PuntPoints never cash). `[attorney review]`

## 9 Nov 2026: Default share image

- What changed: a new default Open Graph / Twitter image (`/og/puntr.png`) with the brand line, "18+ | T&Cs apply | Helpline 0800 006 008". No data collected; no legal page changed.

## 9 Nov 2026: Sign-up confirmation wording

- What changed: the post-sign-up card no longer says "Post your first pick before kick-off" (the platform is not live until 1 Dec 2026). It now states the launch date. CTA changed from "See predictions" to "See the roadmap". No legal page changed; this removes a claim the product did not match.

## 9 Nov 2026: Pre-launch copy sweep

- What changed: copy on home, community, predictions, how-it-works, Founding, pricing, rewards, matchday gate and sign-up now states that picks, the leaderboard and rewards open at launch on 1 Dec 2026, instead of implying they are live. Home hero now carries the owner's campaign positioning. No data collection changed; no legal page text changed. List of strings to flip at launch: `docs/launch-day-copy.md`.

## 9 Nov 2026: Annual Pass PayFast short links

- What changed: the Annual Pass payment redirect now also accepts PayFast's own short-link domain `payf.st` (https only). No new processor, no data collected, no legal page changed; PayFast was already the stated processor.

## 11 Nov 2026: Practice Mode and the R500 OTT voucher draw rules

- What changed: new `/practice` page for Founding Members (fictional league, practice points, demo rewards with masked DEMO codes, Practice Graduate badge). Practice data lives in separate `practice_*` tables, is never public (except username on the practice leaderboard), never converts to PuntPoints and is deleted with the account (`anonymise_account` updated). The draw rules are now published on `/feedback`: Founding Members only, 18+, must have tried Practice Mode at least once and submitted the survey with the draw box ticked, one entry each, closes when Puntr goes live on Tuesday 1 December 2026, one winner picked at random with a witness, announced by username and Founding number on puntr.co.za and socials, told by email or phone, R500 OTT voucher with no cash alternative. A Founding Member email (`founding-practice-1`) invites members to try Practice Mode, then leave feedback.
- Pages changed: `/privacy` (new Practice Mode row, version 2026-11-11-r11), `/terms` (section 6: practice points have no value; version 2026-11-11-r11), `/feedback` (draw rules). `notice_versions` rows added in migration `20261111213000_practice_mode.sql`. `/cookies`, `/affiliate-disclosure` and `/refunds` unchanged: no new tracker, processor or cookie.
- Counsel should look at (owner says no review is needed; marked per project rules `[attorney review]`): the draw is a promotional competition (Consumer Protection Act s36 and the National Gambling Act "free-to-enter" position); retention of practice data; the winner being published by username and Founding number.
- Staff exclusion line and "we may pick another winner" were added to the rules as standard terms, so the owner should confirm them.

## 11 Nov 2026: Draw admin screen

- What changed: admin-only `/admin` Draw tab to run the R500 OTT voucher draw (lists valid entries, picks one winner at random through a service-role-only database function, records witness and result in `practice_draw_log`). It cannot run before the draw closes (Tue 1 Dec 2026, 00:00 SAST). The winner's email and phone are shown to admins only; the announcement uses username and Founding number only, as the published rules say. No new data is collected and no legal page changed.

## 13 Nov 2026 (evening): missing database privileges fixed (migration 20261113180000)

- What changed: table privileges only. Signed-in members can now read their own notifications and ID-check status (the policies already limited them to their own rows), and the server can write notifications and save newsroom articles. TRUNCATE, REFERENCES and TRIGGER removed from client roles on every table.
- Pages: none. Nothing new is collected, stored, shown or sent; the product now does what the pages already describe.

## 2026-11-13: Mobile-friendly fixture cards

- What changed: layout only. Fixture and result cards (home, predictions, results, pick cards) now stack badge above team name on phones.
- Pages: none needed. No change to what is collected, stored, shown, sent or promised.
- Counsel: nothing to review.

## 2026-11-14: Logos/Branding admin and footer logo strip

- What changed: admin-only Logos/Branding tab (upload, resize, compress, choose placement, activate). A footer strip can show regulator, payment and partner logos; the Bookmaker Directory and About page can use uploaded images. Every logo starts inactive and nothing shows publicly until the owner uploads and activates it. No new data is collected from visitors; the logo list is a public read of active rows.
- Pages: none changed. `[attorney review]`: showing a regulator's or payment provider's logo can imply endorsement or a relationship; showing a bookmaker logo is an affiliate creative (Hollywoodbets terms: partner-issued, unaltered creatives only; no partner is Live yet). The admin tab warns about both. Counsel should confirm wording of the footer label ("Regulators, payment and technology partners") before any logo is activated.

## 2026-11-14: Endorsements admin and outreach emails

- What changed: admin-only Endorsements tab to track organisations (regulators, foundations) Puntr is asking for guidance or endorsement, with status, reasons and history, Gemini-drafted outreach and follow-up emails, and sending through Resend from michael@puntr.co.za or partners@puntr.co.za. Tables `endorsement_orgs`, `endorsement_emails`, `endorsement_events` are admin-only (no policies; service role through admin-checked server functions). No member data is stored or sent. Gemini receives only organisation facts and Puntr's fact sheet, never a contact person's name. Each email carries a signature and a "reply stop" line; one email per organisation per 24 hours; do-not-contact is enforced.
- Pages: none changed. Business contact details of third-party organisations are stored. `[attorney review]`: whether `/privacy` should say Puntr keeps business contact details of organisations it corresponds with (POPIA covers named individuals at them); the opt-out line in B2B outreach (ECTA s45); sender identity "Michael from Puntr" / "Puntr Partners" for Puntr (Pty) Ltd.

## 2026-11-14: Founding Annual Pass close date moved to 30 November 2026 (migration 20261114170000)

- What changed: the Annual Pass offer (first 20 founding members, R299 once-off, 12 months of Puntr Pro from 1 December) now closes at 23:59 SAST on 30 November 2026 instead of 16 November 2026 (owner decision, 14 Nov). Cap, price, hold period and benefits are unchanged. `annual_pass_offer()` and `claim_annual_pass()` carry the new deadline; the claim card, Founding copy, admin label and the expiry email use it.
- Pages: `/terms` (version 2026-11-14-r19, English and Afrikaans), `/refunds` (English and Afrikaans), Founding claim copy. New `notice_versions` row: terms 2026-11-14-r19.
- Counsel should look at `[attorney review]`: extending a stated offer period after it was published (members who saw "16 November"); the owner has decided this and the change only extends the period.
- Note: the scheduled Annual Pass promotion emails still stop at 15 November. They were not extended.

## 2026-11-14: PAYG credit packs through PayFast built (migration 20261114200000), switched off

- What changed: code and database for buying credit packs (R25, R60, R120) through PayFast. `payment_orders` stores the member, pack, amount and status; credits are granted on a verified PayFast notification. No personal information is sent to PayFast. Nothing is live: `payments_enabled` is false. One credit price list (AI preview 5, deep stats 2, match insight 2) now matches `/pricing` in the database.
- Pages: none changed yet, because the product does not take payments yet. `[attorney review]` before the switch is turned on: `/terms` (purchase and credit terms), `/privacy` (PayFast as operator, payment records kept), `/refunds` (credits are not refundable as cash; unused credits and failed payments), `/pricing` ("planned" wording) and the Privacy choices page. Prices are shown in rand; Puntr is not VAT-registered.
- New processor: PayFast (payments). The owner decides under their compliance policy; it is not enabled by this change.

## 11 Nov 2026: Draw terms confirmed by owner

- What changed: no copy change. The owner confirmed (11 Nov 2026, 21:53 SAST) the two terms already published on /feedback: Puntr team members and their immediate family cannot enter, and if the winner cannot be reached Puntr may select another winner. The Draw admin screen is documented separately.
- Pages changed: none. No new data is collected; no legal page text changed. Counsel retroactive review remains optional per the owner.

## 28 Nov 2026: Sponsored units, interstitial advertisements and ad-free Puntr Pro (migration 20261128300000)

- What changed: live affiliate partners (Hollywoodbets, 1xBet) now appear in sponsored banners, feed cards and text links in the Newsroom (list and articles) and Teams directory, plus a rare full-screen advertisement between page loads (from the 3rd page view, then every 4th, at least 3 minutes apart, at most 3 per visit, closes itself after 8 seconds, can be closed at once, never on sign-up, payment, help or legal pages, and only after the cookie banner is answered). Every unit is labelled "Sponsored" or "Advertisement", carries 18+, T&Cs and the helpline (`<RgNotice />`), and is hidden from Puntr Pro members, visitors who have not confirmed 18+, and members on a break. Admins manage partner-approved creatives in Admin > Affiliates; a creative cannot be switched on without a recorded partner approval date. Views, clicks and closes are counted anonymously (no account, browser ID, IP or device ID), only with Affiliate tracking consent, and pruned after 90 days. Ad-free browsing is a Puntr Pro entitlement.
- Pages: `/privacy` (Affiliate tracking row, version 2026-11-28-ads), `/cookies` (two session keys: `puntr:affiliate-age-confirmed`, `puntr:ads:overlay`; tracking r4), `/terms` section 10 (Pro includes ad-free browsing, r26), `/affiliate-disclosure` (labels, approved creatives, interstitial, Pro ad-free), English and Afrikaans. `/refunds` unchanged. New `notice_versions` rows in the migration.
- Counsel should look at `[attorney review]`: whether full-screen gambling advertisements between page loads fit the provincial advertising rules and the NGB/ASA codes; the neutral default unit copy ("Sign up at {partner}", "Set a budget before you play", "18+ only. New customers. T&Cs apply.") when a partner has not supplied approved copy; 1xBet's licence position for South African placements (recorded in Admin > Affiliates as a Curaçao licence).

## 29 Nov 2026: Homepage "Watch the video" now plays a YouTube Short (no migration)

- What changed: the hero button no longer plays the Supabase-hosted MP4. It opens a modal that loads a YouTube Short (video ID 4hfiwWrwprw) through the privacy-enhanced domain youtube-nocookie.com, autoplaying on click. Nothing from YouTube loads on page view; the iframe is created only after the visitor presses the button. The About page still uses the Supabase video. No Puntr data is sent; YouTube/Google may set storage and receive the visitor's IP address once the player loads.
- Pages: `/privacy` section 6 (Google/YouTube named as a processor-style third party, only on click), `/cookies` (new "Video (only when you press play)" section), English and Afrikaans. "Last updated" and the `notice_versions` rows were not bumped in this PR. `[attorney review]`: whether clicking to play counts as consent for the YouTube player's storage, or whether a consent-record entry is wanted, and whether the notice version should be bumped (a `notice_versions` migration was left for the owner to approve).
- New third party: YouTube (Google). The owner decides under their compliance policy.

## 29 Nov 2026: R500 OTT voucher draw now closes 14 December 2026, winners announced 15 December (no migration)

- What changed (owner decision, 29 Nov): draw entries close at 23:59 SAST on 14 December 2026 (was 31 December), winners are announced on 15 December 2026. Three winners, R500 OTT voucher each, are unchanged. The homepage top bar, `/feedback` draw rules, Founding page, Practice page and admin Draw tab (English and Afrikaans where they exist) and `DRAW_CLOSES_AT` now agree. The Annual Pass deadline (31 December) is a separate offer and was not changed.
- Pages: homepage top bar, `/feedback` rules, `/founding`, `/practice`. `/terms`, `/privacy`, `/cookies`, `/refunds` not changed. No `notice_versions` row added.
- `[attorney review]`: (1) the close date moves EARLIER than the 31 December published on 28 Nov: counsel should confirm this is acceptable for entrants who relied on it. (2) The owner also described a second entry route (new members sign up and share a referral link on an Instagram/TikTok story; the most new members referred wins). It is NOT built and is NOT in the published rules, and the draw logic still admits only Founding Members with active Puntr Pro. Nothing here promises it. Before it is advertised, the rules, eligibility, fraud rules, tie-break and legal copy must be written and built. (3) Winner announcement date added to the rules.

## 30 Nov 2026: Launch-day alignment: draw tracks, referral entry, founder credits, phases (migration 20261130200000, NOT yet applied)

- What changed (owner decisions, 30 Nov): (1) Founding sign-ups close at go-live; site copy switches by itself at 00:00 SAST on 1 Dec (`src/lib/phase.ts`). (2) The draw no longer requires Puntr Pro (Pro opens 14 Dec, so a Pro-only draw could have no entrants) and the database draw function now closes 14 Dec (it still said 31 Dec). (3) Two entry routes: Founding Members (Practice pick + survey, random) and other members (share the referral link on an Instagram and/or TikTok story, register the entry on `/referrals`; ranked by qualified referrals). Three winners (owner decision, 30 Nov 20:21): the two top referrers plus one random Founding entry; a track that cannot fill its places hands them to the other. (4) Founding Members receive 30 PAYG credits on the 1st of every month at 00:00 SAST from 1 Dec (daily job, once per SAST month). (5) Puntr Pro, PAYG credits (Wallet) and AI features open 14 Dec; Annual Pass open to every member until 31 Dec, starting when Pro opens. (6) One-off launch-day email to every Founding Member at 09:00 SAST.
- Pages: `/terms` (Annual Pass eligibility and start date, new bullets for Wallet/founder credits and the prize draw), `/refunds` (Annual Pass eligibility, start, deadline; the old "30 November" and "Founding Members" text removed), `/feedback` draw rules (EN and AF), `/founding`, `/pricing`, `/about`, `/referrals`, home hero, join confirmation. `/privacy` (new row for the referral-entry handle or story link, up to 300 characters, and a paragraph on the one-off launch-day email to every Founding Member regardless of marketing consent), English and Afrikaans, plus Afrikaans `/terms` and `/refunds`. `/cookies`, `/affiliate-disclosure` unchanged (no new cookie or tracker). `notice_versions` rows `2026-11-30-r27-launch-day-draw-referral` (terms, privacy) are in the migration.
- `[attorney review]`: (a) the definition of a qualified referral (new member, signed up with the link from go-live to 23:59 SAST 14 Dec, email confirmed, not banned or synthetic), the random tie-break and disqualification for fake or automated entries are product defaults, not owner-approved terms. (b) The referral track ranks entrants by sign-ups, a skill-free contest element: confirm it fits the Consumer Protection Act promotion rules and that no purchase is required. (c) Instagram, TikTok and Facebook promotion rules: no Facebook timeline sharing or tagging, and the "not sponsored, endorsed or administered by" line is on the rules and the entry form. (d) The launch-day email goes to every Founding Member whether or not they ticked marketing consent, as a message about their own membership; unsubscribes are honoured. (e) Founder credits have no stated expiry and no end date for the monthly grant. (f) Annual Pass wording "starting when Puntr Pro opens" replaces "starting 1 December". (g) Afrikaans legal text is a translation; the English version governs.
- Not built: an admin screen to disqualify a referral entry (do it in SQL: `update giveaway_referral_entries set status = 'disqualified' where user_id = ...`), and a public referral leaderboard (none, by design).

- Addendum 30 Nov 2026 20:45: prize split changed by the owner to 1 Founding winner (random) plus 2 referral winners (most qualified referrals); a track that cannot fill its places hands them to the other. Rules (EN and AF), `/terms` (EN and AF), draw copy and the launch email updated; SQL in the same migration. Site strings that describe Founding sign-ups as open now switch at go-live through `src/lib/i18n/live-copy.ts`.

## 5 Dec 2026: Purchase receipts, pack names, preferred bookmaker, /tools (migrations 20261205140000 to 20261205143000)

- What changed: each paid credit pack, Puntr Pro payment and confirmed Annual Pass now gets a numbered receipt (PDF in Wallet and account) with an in-app and push notification; past paid purchases were backfilled. The receipt email with the PDF attached is built but switched off until the owner approves it. Credit packs are shown as Starter Pack, Standard Pack and Season Pack, and the Wallet states that credit purchases are non-refundable except where the law requires. Members can set, change or clear a preferred bookmaker from the directory or their account (no incentive, never sent to the bookmaker). /tools now describes the live tools and the Betslip Builder due 14 December (not on sale).
- Pages: `/terms` section 10 and `/refunds` (non-refundable, receipts), `/privacy` (rows for receipts and preferred bookmaker), English and Afrikaans. Version `2026-12-05-receipts`. `/cookies`, `/affiliate-disclosure` unchanged.
- `[attorney review]`: (1) the non-refundable wording against ECT Act s42 and s44 and CPA s63; (2) that a receipt that is not a tax invoice is enough while Puntr is not VAT registered; (3) retention of receipts after account deletion; (4) the existing PuntPoints quest for setting a preferred bookmaker, which now covers every directory listing including offshore ones.

## 5 Dec 2026: Email operator name; preferred bookmaker reward removed (migration 20261205150000)

- What changed (owner): the shared email footer and partner sign-offs now name Gravitas Industries (Pty) Ltd as operator instead of "Puntr (Pty) Ltd", and the "Early Access" label is gone from the email header. Receipt emails are switched on after release. The 50 PuntPoints quest for setting a preferred bookmaker is retired; points already awarded stay.
- Pages: none. The legal pages already name Gravitas Industries and do not list this quest.

## 5 December 2026: pre-launch emails retired

The pre-launch email sequence, launch-day waves, waitlist invite and early-access welcome were removed and their schedules cancelled. Send and unsubscribe records are kept. No public legal page changed: nothing new is collected, sent or promised. [attorney review] whether any retention wording for the old send records should be shortened.

## 5 December 2026: Variable pick points and two new rewards (migration 20261205280000)

- What changed (owner): a pick is worth 5 to 10 PuntPoints by fixture (competition and team size as rated by Puntr): 2 on lock, 3 to 8 on settlement, won or lost, up to 10 picks a day. New rewards: OTT voucher R10 (3,000 points) and 5 Pay-As-You-Go credits (1,500 points). Credit rewards now add the credits when fulfilled.
- Pages: `/terms` section 6, version `2026-12-05-pick-points`; Rewards page; pick form. `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure` unchanged.
- `[attorney review]`: (1) Puntr, not a sponsor, funds both new rewards; (2) a points value set by Puntr's rating of a fixture, not by odds or result, in a loyalty scheme; (3) the new R10 voucher is priced at 300 points per rand against 450 for R20.

## 5 December 2026: Betslip Builder moves to 7 December, in-app prompts

- What changed (owner): the Betslip Builder opens 7 December 2026 (was 14). Prompts on the match room, after a locked pick, Discover, Fixtures and Slips open it in a bottom sheet; wording depends on the member's Pro status and credit balance, they are hidden during a break, and prompt events are recorded only with analytics consent. The Discover tab no longer links the Betting toolkit.
- Pages: `/terms` and `/privacy` builder date, version `2026-12-05-pick-points`.
- `[attorney review]`: promoting a paid AI slip read next to the pick form, and the credit-balance wording in the prompt.

## 11 December 2026: Auto top-up built, switched off (migration 20261211170000)

- What changed (owner, A6): opt-in auto top-up of Pay-As-You-Go credits with a card saved at PayFast (tokenisation). The member picks the pack, a top-up level (5, 10 or 20 credits) and a monthly limit (R50 to R500); every charge is a normal credit purchase with a receipt and a notification; it pauses after two failed charges, during a break, exclusion or restriction, and the member can pause or cancel at any time (cancelling also removes the token at PayFast). Cards only. Puntr stores the PayFast token, never card details.
- Pages: no live legal page changed in this release. The feature is OFF (`app_settings.auto_topup_enabled = 'false'`), nothing is collected and the Wallet panel is hidden, so `/terms`, `/privacy` and `/refunds` stay accurate. The wording below is published in the same release that switches the feature on (owner, after PayFast ad hoc payments are enabled and a sandbox test passes), with new `notice_versions` rows.
- Draft wording for that release `[attorney review]`: `/terms` "Auto top-up": opt-in, card only, you choose the pack, level and monthly limit, we charge your saved card when your credits fall below the level, up to your limit, you can pause or cancel any time, we pause it after two failed charges and during a break or exclusion; credit purchases are non-refundable except where the law requires it. `/privacy`: we store a PayFast card token (not card numbers), your auto top-up choices, the time you agreed and each automatic charge; PayFast processes the card. `/refunds`: automatic purchases follow the same credit rules; cancel before the next charge to avoid it.
- `[attorney review]`: (1) a recurring charge agreed by a ticked box and a stored timestamp (`auto_topup_settings.consented_at`) rather than a `consent_records` row, because that table's purposes do not cover payments; (2) ECT Act section 44 cooling-off and Consumer Protection Act prepaid-credit rules for automatic purchases; (3) the 10-minute charge lock and two-failure pause as the safeguards.

## 13 December 2026: About page fixes, athletics removed from the sports list (migration 20261213171500)

- What changed: `/terms` section 4 (and the Afrikaans copy) no longer lists athletics among the sports planned after launch, because the roadmap (`src/lib/roadmap.ts`, owner schedule of 30 Oct 2026) does not include it. The roadmap, sport pages and sitemap match. New terms notice version `2026-12-13-sports-list`.
- About page: partner logo strip limited to technology Puntr uses today and never a bookmaker; "Coming next" now reads from the roadmap; the page lists PUNT AI, tools, credits and (once switched on) PuntPicks as live layers. No new collection, storage or promise; nothing about data handling changed.
- Pages: `/terms` (section 4, EN and AF). `/privacy`, `/cookies`, `/affiliate-disclosure` and `/refunds` needed no change.
- `[attorney review]`: nothing new; confirm the shorter sports list in Terms section 4.

## 13 December 2026: athletics back in the sports list (migration 20261213190000)

- What changed (owner): the roadmap in `src/lib/roadmap.ts` is the updated rollout plan, so the 20261213171500 change is undone. `/terms` section 4 (EN and AF) lists athletics again; new terms notice version `2026-12-13-sports-list-restored`. The About partner logos are back as they were.
- Pages: `/terms` section 4. Nothing else needed.

## 13 December 2026: "Discover" renamed "Matchday Hub" in the cookies notice (wording only)

- The Privacy choices (cookies) page now says "the Matchday Hub and the homepage" where it said "Discover". Nothing collected, stored or promised changed. `[attorney review]` (not yet approved)

## 14 December 2026: Mini-Leagues and PuntPoints v2 (migrations 20261213220000, 20261213220100, 20261213220200)

- What changed (owner, 13 Dec): free private Mini-Leagues for members aged 18 and over (up to 3 each, 30 members per league). Stored: league name, captain, membership (role, joined and left times) and the invite link used with any public campaign (UTM) tags. League mates see username, avatar, correct-pick count, accuracy and league points after picks settle; picks stay hidden from the league until kick-off. A captain can replace the invite link; members can leave. Leagues have no entry fee, prizes or money. AI profiles cannot join. PuntPoints now pay only for correct picks (lock +1, correct 5 to 10, upset +50%, streak bonuses); balances are untouched and points are still never cash.
- Pages: `/terms` (new Mini-Leagues paragraph; PuntPoints wording unchanged because Terms already describes points as non-cash loyalty points), `/privacy` (new Mini-Leagues row), EN and AF; new notice versions `2026-12-14-mini-leagues`. `/cookies`, `/affiliate-disclosure` and `/refunds` needed no change.
- `[attorney review]`: (1) showing league mates a member's username, avatar and results (contract basis); (2) whether a league with no entry fee and no prize is outside the competition rules in CPA s36; (3) the change to how PuntPoints are earned, made without a notice period (existing balances kept).

## 14 December 2026: Mini-League weekly PuntPoints bonuses (migration 20261213230000)

- What changed (owner, 13 Dec 2026): members of a Mini-League with 4 or more ranked members get +5 PuntPoints for a week with 3 or more settled picks, and the week's winner (ties share) gets +25. Double for weeks starting 14, 21 and 28 December 2026. PuntPoints only: never cash, never a prize. A new table `league_bonus_runs` records league, week and counts only (no personal data).
- Pages: no copy change needed. `/terms` already describes PuntPoints as non-cash loyalty points and the rewards page lists the rules from the live rule table. `/privacy` unchanged: no new personal data.
- `[attorney review]`: (1) whether the weekly league bonus is a "promotional competition" under CPA s36 (we think not: no prize beyond loyalty points); (2) the planned monthly OTT voucher giveaway (up to R250, funded by Puntr) is NOT live and needs your sign-off first; see `claude/mini-leagues-monthly-giveaway-brief-2026-12-14.md` in the project.

## 15 December 2026 — Festive League pop-up, homepage card and pop-up controls (migrations 20261215020000, 20261215030000)

- What changed: a Festive League pop-up and homepage card are shown to visitors and members. Admin can switch pop-ups on or off and set audience, pages, frequency and dates. The browser keeps a small pop-up history (localStorage and sessionStorage keys `puntr:popup:*`) to cap how often one is shown. Anonymous counts of pop-up shown, clicked and dismissed are stored (no user id, no personal data). Public Festive League name, dates and member count, and the open giveaway's rules (prize label, cap, entry tiers), are readable by anyone.
- Pages: `/privacy` and `/cookies` describe the frequency-cap storage as essential, not tracking. `[attorney review]` confirm no consent is needed for it and that the anonymous counts need no notice change.
- Giveaway wording (counsel approved, 15 Dec 2026) shows only while the giveaway status is open.

## 15 December 2026 — Weekly top-predictor PuntPoints bonus and counsel tracker (migration 20261215060000)

- What changed (owner, 15 Dec 2026): the top 10 on the weekly leaderboard (10 settled picks needed) earn PuntPoints each week: 1st +100, 2nd +60, 3rd +40, 4th to 10th +20, +10 for a second week running in the top 10. Weekly cap 500 (double in the festive weeks starting 14, 21 and 28 Dec). PuntPoints only, never cash. A new table `weekly_top_bonus_runs` records week, member, rank and points (no new personal data). Shown on `/leaderboards` (EN and AF); `/terms` already describes PuntPoints as non-cash loyalty points.
- Admin: every item in this changelog flagged for the attorney is now in Admin > Mini-Leagues & Growth > Attorney reviews, with status, due date, counsel notes and a CSV export.
- `[attorney review]`: whether a weekly points reward for leaderboard rank is outside CPA s36 (loyalty points, no cash, no entry fee); the board ranks by settled-pick units, so confirm that ranking does not imply profit.

## 15 December 2026 (addendum): Festive League join card and Release control (no page changes)

- **What changed:** a "Join the Festive League" card shows after a pick and on the fixtures, match and Discover pages. Joining uses the existing `join_league` function and shares nothing new. New analytics events (`festive_card_shown`, `festive_card_clicked`, `festive_card_dismissed`, `festive_share_clicked`) only fire after Analytics consent. The WhatsApp share text carries only the league name and invite link. The card shows giveaway wording only while the giveaway is open (counsel approved the giveaway on 15 Dec).
- **Admin only:** Release control (health counts and a comms calendar, table `release_comms`) holds no member data beyond counts.
- **Pages:** `/terms`, `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure` and `notice_versions`: nothing needed.
- **Open item `[attorney review]`:** the R500 OTT voucher draw closed on 14 Dec with no valid entries. If the owner extends it, the published rules and Terms date need counsel's approval first.

## 15 December 2026 (addendum 2): R500 OTT voucher draw retired (Terms and Privacy 2026-12-15-draw-retired) `[attorney review]`

- **What changed (owner, 15 Dec 2026):** the R500 OTT voucher prize draw closed at 23:59 SAST on 14 Dec with no valid entries. Its published rules need at least three valid entries to run, so no draw was held, no winners were chosen and no prizes were awarded. The owner retired it so it does not clash with the Mini-Leagues giveaway. It will not be reopened.
- **Product:** the entry form on `/referrals` and the card on `/practice` are removed. `/feedback` keeps the published rules with a notice that the draw is closed.
- **Pages:** `/terms` (draw clause now says closed and retired; Last updated 15 Dec) and `/privacy` (row "Prize draw: referral entry" removed because it is no longer collected; Last updated 15 Dec), English and Afrikaans. `notice_versions` rows `terms` and `privacy` 2026-12-15-draw-retired. `/cookies`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Review `[attorney review]`:** (1) the wording that the draw "did not reach the number of entries its rules required"; (2) whether any notice to members is needed (there were no entrants); (3) the Founding Member survey still mentions an optional draw entry in its own copy and should be checked.

## 15 December 2026 (addendum 3): Mini-League invite and weekly standings share cards (no page changes) `[attorney review]`

- **What changed (owner, 15 Dec 2026):** a Mini-League member can tap "Share invite card" or "Share standings card" on the league page. The card (a PNG image) is drawn on the member's own device and handed to the phone's share sheet (WhatsApp is one option), or saved to the device on desktop. Nothing is uploaded or stored by Puntr, and no AI service is used. The links on the cards and in the message text carry UTM tags (`utm_source=whatsapp`, `utm_medium=share_card`, `utm_campaign=mini_league_invite_card` or `mini_league_standings_card`) and no personal data. The message text carries only the league name and link.
- **What the standings card shows:** the league name, the period, the top 3 ranked members (username, points, accuracy) and, if the sharing member is outside the top 3, their own rank and points. Every card carries "18+ only. T&Cs apply." and the 0800 006 008 helpline. No odds, stakes or money amounts.
- **Analytics:** reuses `league_invite_shared` with `channel` `invite_card`, `standings_card` (or `_saved` when the card was downloaded). Fires only after Analytics consent.
- **Pages:** `/terms`, `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure` and `notice_versions`: nothing needed. No new data is collected or stored; usernames already show to league members.
- **Review `[attorney review]`:** (1) usernames of other league members can now leave the platform as an image when a member shares a standings card. Members already see them in the league, but confirm whether the Privacy page should say so; (2) the card is shareable by any member, not only the captain.

## 18 December 2026: server-side sign-up attribution (Privacy 2026-12-18-signup-attribution; Cookies page updated) `[attorney review]` (not yet approved)

- **What changed (Campaign Manager 1, strategy report s8):** when a member creates an account, the server now records one `signup_attribution` row for every new human account, without needing Analytics consent. Per account: first-touch and last-touch public campaign tags (utm_source, utm_medium, utm_campaign, utm_content, utm_term), the Puntr short-link code (`/go/CODE`, `marketing_links.short_code`), the landing path (no query string; a league invite path is stored as `/l`), the league the member was invited to (resolved from the `/l/CODE` invite), the referring member and/or ambassador (resolved from `?ref=`), and device type (mobile, tablet or desktop, worked out in the browser; no user agent, IP address or device ID is stored). With no tags the row says `direct`. Accounts that pre-date capture are backfilled as `unknown`. A consent-independent `signup_attributed` row (tags only, no user id or visitor id) is also added to `campaign_events`.
- **Browser side:** the public tags wait in `sessionStorage` (`puntr:touch`, this tab only, cleared on close) until sign-up. They hold no personal information. This replaces the old `puntr:attribution` localStorage key (Analytics consent, 90 days), which is no longer written.
- **Lawful basis:** legitimate interest (POPIA s11(1)(f)): counting which campaigns bring members and crediting invites and referrals. We argue the data is minimal and non-sensitive (public ad tags and coarse labels, no identifiers), and the member can object. Previously the privacy page relied on consent and said small numbers are masked; masking is removed from the copy because admin totals are by source at small volumes and the copy must match the product. `[attorney review]`: whether sessionStorage of public tags before consent is acceptable as strictly necessary / non-tracking, or needs a consent gate, and whether the admin totals need masking.
- **Pages:** `/privacy` (row "Campaign attribution for new accounts" rewritten; Last updated 18 Dec), `/cookies` (storage key `puntr:touch` replaces `puntr:attribution`), English and Afrikaans. `notice_versions` row `privacy` 2026-12-18-signup-attribution (there is no `cookies` notice kind; the cookies page carries the same version in this entry). `/terms`, `/refunds`, `/affiliate-disclosure`: not changed.
- **Not new:** no new processor, tracker, cookie, sign-in provider or paid product. Bookmaker links are unchanged and carry no personal information.

## 18 December 2026: human-only measurement layer, WAP and activation (no page changes) `[attorney review]`

- **What changed (Campaign Manager 3, strategy report s4.4, s4.5):** Admin > Marketing > Measurement now shows Weekly Active Predictors (human accounts with 3+ picks in a Monday to Sunday SAST week), Activated and Activated-lite, W1 and W4 retention, the share of active predictors in a league, reachability, and a new/retained/resurrected split. A daily job (00:05 SAST) writes cumulative per-campaign funnel counts to `marketing_campaign_metrics` (source `funnel_snapshot`) and a summary to `north_star_snapshots`. Both hold counts only: no user id, email or other personal data.
- **Nothing new is collected from members.** The numbers are derived from data Puntr already holds: picks and results, league and duel membership, push subscriptions, the latest marketing consent in `consent_records`, and sign-in and session activity timestamps (used only to tell whether a member came back after their picks were settled). AI profiles and admins are excluded from every metric. Access is admin-only (security-definer functions and RLS; no anonymous access).
- **Unfinished sign-ups:** the panel shows how many accounts started sign-up but never reached a profile (7 on 18 Dec). Only the count is read; no email or id is looked at or stored.
- **Pages:** `/terms`, `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure` and `notice_versions`: not changed. The existing Privacy row on measuring which campaigns bring members (legitimate interest, POPIA s11(1)(f)) is the closest cover.
- **Review `[attorney review]`:** (1) whether using sign-in and session activity timestamps to work out "returned after results" for internal engagement analytics is covered by the existing legitimate-interest wording, or whether the Privacy page should name it; (2) whether the daily snapshots (counts per campaign) need a retention period stated; (3) the "started but never finished" accounts hold an email address in the authentication system: confirm how long they may be kept and whether a follow-up message to them would need consent (none is sent).

## 18 December 2026: public PSL fixture pages with community pick percentages (no page changes) `[attorney review]`

- **What changed (Job 7, strategy report s5.3):** `/match/:id` now opens for signed-out visitors and search engines as a public fixture page: teams, kick-off, score if finished, derby and big-club labels, and, once at least 5 human members have picked the Match result, the percentages for home, draw and away with the number of picks. AI profiles are excluded. Usernames and individual picks are not shown to visitors; members still see them in the match room as before. PSL slate fixtures are listed in the sitemap.
- **Nothing new is collected** from visitors. The page carries 18+, the 0800 006 008 helpline (`<RgNotice />`) and "free prediction game, we never take bets". No odds, no bookmaker links, no partner content.
- **Pages:** `/terms`, `/privacy`, `/cookies`, `/refunds`, `/affiliate-disclosure` and `notice_versions`: not changed.
- **Review `[attorney review]`:** whether showing aggregate member pick percentages to the public needs a line on the Privacy page (members' picks are already public to members), and whether the percentages on a small sample (minimum 5) could be read as a tip or inducement.
