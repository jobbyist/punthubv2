import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { PrivacyAf } from "@/content/legal/af/privacy";
import { useLocale } from "@/lib/i18n/provider";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    links: [{ rel: "canonical", href: "https://puntr.co.za/privacy" }],
    meta: [
      { title: "Privacy Policy | Puntr" },
      {
        name: "description",
        content:
          "How Puntr collects, uses and protects your personal information under POPIA, in plain English.",
      },
      { property: "og:title", content: "Privacy Policy | Puntr" },
      {
        property: "og:description",
        content: "What we collect, why, how long we keep it, and your rights.",
      },
    ],
  }),
  component: Privacy,
});

const PURPOSES: [string, string, string, string][] = [
  [
    "Early-access list",
    "Name, email, optional phone, chosen plan, whether you opted in to marketing, and a held Founding spot",
    "Your request (consent)",
    "Until you sign up, unsubscribe or ask us to delete it [attorney review]",
  ],
  [
    "Launch messages",
    "Email address, and phone number if you gave one and opted in",
    "Your request; marketing consent for reminders",
    "Until you unsubscribe or ask us to delete it",
  ],
  [
    "Running your account",
    "Email (from your email or Google sign-in), a one-way hash of your password if you set one, first name and last name (asked at sign-up), username, display name, profile picture (optional), 18+ confirmation, date of birth (kept with your private account details), birth year, language, Founding number, referral code",
    "Contract (providing Puntr to you)",
    "While your account is open; email and profile details are removed when you delete it",
  ],
  [
    "Internal signup notifications",
    "Your account email address, account ID and registration time, sent to Puntr's support inbox when a new account is created",
    "Our legitimate interest in monitoring new registrations and providing account support",
    "Retained in the support mailbox and email systems under their applicable retention controls and any legal obligations",
  ],
  [
    "Your details (optional)",
    "Phone number (optional at sign-up, or added later in your account) and province. A phone number is kept so that text or WhatsApp notifications can be offered; we do not send them yet and will ask before we start. You can also edit your name and date of birth here. Only you and Puntr admins can see these details; they are never public",
    "Your consent (you choose to add them)",
    "While your account is open; deleted when you delete your account",
  ],
  [
    "Founding Member survey",
    "Your answers (ratings, what you expect, pricing view, Annual Pass interest, free-text comments), whether you want to enter the draw, and whether we may contact you about it",
    "Your consent (the survey and draw are optional)",
    "Kept after you delete your account, linked only to an anonymous id, without your name, email or other details; we stop contacting you [attorney review]",
  ],
  [
    "Practice Mode",
    "Your practice picks, practice points, demo reward redemptions and the leaderboard username. These use a fictional league, are kept apart from your real picks and PuntPoints, and are never public except your username on the practice leaderboard",
    "Your consent (you choose to try it); Founding Members only",
    "While your account is open; deleted when you delete your account [attorney review]",
  ],
  [
    "Favourites and followed teams",
    "The sports, competitions and teams you choose to follow, including teams you follow in the team directory, and a log of when you followed or unfollowed a team",
    "Contract (sign-up asks new members for at least one team to personalise Puntr) and your consent for further choices, including an optional bookmaker preference; change or clear them at any time in your account or the team directory [attorney review]",
    "While your account is open; deleted when you clear them or delete your account. Used to order your own Matchday card and shortcuts and to show which teams you follow on your account page. Others see only an anonymous follower count per team; admins see follow totals and the most-followed teams, never a list of who follows whom. Never shared [attorney review]",
  ],
  [
    "Bookmaker reviews (optional)",
    "Your star ratings for a bookmaker in the bookmaker directory (overall, ease of use, payouts, support), an optional comment of up to 600 characters, and when you posted or edited it",
    "Your consent (you choose to post a review; edit or delete it at any time on the bookmaker's page)",
    "While your account is open; deleted when you delete the review or your account. Your review is public, shown with your public display name or username, and counted in the bookmaker's average ratings. Moderators can hide a review that breaks the community rules. Never shared with bookmakers [attorney review]",
  ],
  [
    "Betting slips (optional)",
    "Slips you add: matches, markets, odds, and if you enter them the bookmaker, stake and potential return; an optional photo or screenshot of the slip, and the matches, markets and odds Puntr read from it. The bookmaker is shown only to you; your stake and return are shown on a published slip only if you switch that on. Published legs become normal picks shown with your username",
    "Your consent (you choose to add a slip) and contract (publishing picks you ask us to publish)",
    "The copy of a photo sent to be read is deleted as soon as it has been read. A photo you save with a slip is deleted 30 days after upload, or when you delete the slip or your account. What Puntr read from a photo (matches, markets, odds and a code that identifies the same slip text, no name or account number) is kept while your account is open. Slip details: while your account is open; on deletion drafts are deleted and the bookmaker, stake, return and note are cleared, while picks already published stay with the anonymous account like every other pick. A log of conversion attempts (time, whether it came from text or a photo, text length and whether AI was used; no slip text) is kept to apply rate limits and deleted with your account [attorney review]",
  ],
  [
    "Betslip Builder (optional, from 7 December 2026)",
    "The matches and picks you ask PUNT AI to analyse, the analysis, whether Pro or credits were used and when. Only match names, competitions, dates and your picks are sent to our research provider (Parallel); no name, account or contact detail",
    "Contract (providing the analysis you ask for)",
    "90 days, or until you delete your account [attorney review]",
  ],
  [
    "Community Duels (from launch)",
    "Your duel challenges, calls, stakes, results and votes. Your calls are shown publicly with your username from kick-off; votes are only counted, never shown by name",
    "Contract (providing the duel feature you choose to use)",
    "While your account is open. On deletion, open challenges are cancelled, active duels are voided with stakes returned and your votes are deleted; settled duels stay with the anonymous account so the other member's record stays correct [attorney review]",
  ],
  [
    "Mini-Leagues (from 14 December 2026)",
    "The leagues you start or join, your role (captain or member), when you joined or left, and the invite link you joined through, with any public campaign tags (UTM) on that link. League mates see your username, avatar, correct-pick count, accuracy and league points once picks are settled; your picks stay hidden from your league until kick-off",
    "Contract (providing the league you choose to join or start)",
    "While your account is open and the league exists. You can leave a league at any time, and a captain can replace the invite link. When a captain deletes a private league, nobody in it can open it any more; we keep its record for 30 days so it can be restored if it was a mistake, then erase it. When your account is deleted, your memberships are removed [attorney review]",
  ],
  [
    "Simple score league guesses (from 8 January 2027)",
    "In a Simple score Mini-League, the score you guess for each match and when you saved or changed it. Only you see your guesses before kick-off; your league sees them, with the points they scored, after kick-off. They are never added to your public picks or profile",
    "Contract (providing the league you choose to join or start)",
    "While your account is open. You can change or clear a guess until kick-off; on deletion your guesses are deleted. Guesses are included in your data export [attorney review]",
  ],
  [
    "Moving a pool into a Mini-League (from 19 December 2026)",
    'For the captain: the kind of place the pool ran before (such as "WhatsApp group or spreadsheet"; never a link, name, member list or ID from another platform), the size you expect and when it moved. For people who join: the league invite code is kept on your device for up to 24 hours so you are added to the league when sign-up finishes, and your join is recorded as coming from a moved pool. No contacts are uploaded or collected',
    "Contract (providing the league you choose to start or join)",
    "While the league exists; the invite code on your device is cleared once you join or after 24 hours [attorney review]",
  ],
  [
    "Fantasy Arena (from 24 December 2026)",
    "Whether you have early access: we check if you are a Founding Member, brand ambassador or Puntr Pro member, or, if we added you ourselves, who on our team did it and when (only you and Puntr admins can see it). Any report you send about a round and our answer (only you and Puntr admins see them). If we keep you out of the game: the reason, when, and who on our team did it (only you and Puntr admins see it). For each sport you play (football, rugby or basketball): your squad of five invented players, your captain, the rounds, sprints and cups you play, your Arena Points and place, the badges you earn, and your head to head results in a Mini-League whose captain switched Fantasy Arena on (only that league sees those). Other people playing Fantasy Arena see your display name, squad, points and place once a round has kicked off; your squad is hidden from them until then. In Story Mode: the episodes you start and finish, whether you paid for the full version, the choices you make, your match result, the scenes, stamps and players you unlock and the Arena Points you spend on your player (only you see these). In Face-Off: who you challenge or who opens your invite link, the calls both of you make, the result, the quick lines you send, the credits or free entries used and returned, and whether you switched challenges off. The other player sees your display name, your calls once a moment is over, the result and your quick lines. If a match is called off because one of you started a break, was banned or closed the account, the other player is not told which. Once trading cards are open, if you unlock one: which card, its number, the Arena Points you paid and when, and, if we gave you one or took one back, the reason and who on our team did it. Signed-in members then see your cards, their numbers and your Arena Points on your profile",
    "Contract (providing the game you choose to play); legitimate interest for the early access list",
    "While your account is open. On deletion your squads, badges, cards, reports, access, Story Mode progress, quick lines and any record that we kept you out are deleted, and rounds and Face-Offs already played stay in the tables without your name. Fantasy Arena data is in your data export [attorney review]",
  ],
  [
    "Public leagues, such as the PSL Season League (from 19 December 2026)",
    "The same as Mini-Leagues. A public league's ranked table (your username, avatar, correct-pick count, accuracy and league points) is shown to anyone on its Puntr page, including visitors who are not signed in. Your picks stay hidden until kick-off",
    "Contract (providing the public league you choose to join)",
    "While your account is open and the league exists. Leave the league to come off its table; on deletion your membership is removed [attorney review]",
  ],
  [
    "Direct messages (from 25 December 2026)",
    "If you switch direct messages on in Account > Privacy: the messages you send and receive (text only, up to 1000 characters), who they are with, when they were sent, whether you muted or removed a conversation, who you blocked, and any report you make about a message, which keeps a copy of that message. Messages are possible only between Puntr Pro members and members whose Tipster Support is active, or between members of the same Mini-League, and only when both of you switched this on. Messages cannot contain links, phone numbers, email addresses or betting offers. The other member sees your username and avatar. You get an in-app notification only: no email or SMS, and the notification never shows the message. Message text is never sent to any AI service",
    "Contract (providing the messages you choose to use) and legitimate interest in keeping members safe (reports, limits and filters)",
    "Messages are deleted 90 days after they were sent. A message you delete is erased at once. When you delete your account the messages you sent, your message settings and your blocks are deleted. A reported message copy is kept until the report is closed and then for up to 12 months. Included in your data export [attorney review]",
  ],
  [
    "Tipster Support (from launch)",
    "Whether you have unlocked Tipster Support and your streak at unlock; your prices and pitch; who you support or who supports you, the plan, price and dates; the picks copied to you; PuntPoints held, paid and refunded; supporters-only notes you write. Your supporter count and prices are public; who supports whom is visible only to the two members and to Puntr admins",
    "Contract (providing the Tipster Support feature you choose to use)",
    "While your account is open. Points entries stay in the append-only PuntPoints ledger [attorney review]",
  ],
  [
    "Purchase receipts",
    "Receipt number, what you bought, credits, amount, date paid, PayFast reference and whether the receipt email was sent. The PDF shows your username",
    "Contract (confirming your purchase) and legal obligation (financial records)",
    "Shown in your Wallet and account; you also get an in-app notification, a push notification if you switched push on, and the receipt by email. Kept as a financial record, linked to the anonymised account after deletion [attorney review]",
  ],
  [
    "Preferred bookmaker (optional)",
    "The bookmaker you say you already use",
    "Your consent (you choose it and can change or clear it at any time)",
    "While your account is open. Used to personalise what you see on Puntr. Never sent to a bookmaker [attorney review]",
  ],
  [
    "Wallet (from launch)",
    "Your PuntPoints and Pay-As-You-Go credit balances and history; PuntPoints you send or receive (the other member's username, the amount, an optional note and the time)",
    "Contract (providing the loyalty scheme and the paid features to you)",
    "While your account is open; transfer records are kept with the anonymous account after deletion so the other member's history stays correct [attorney review]",
  ],
  [
    "Account administration",
    "Your account type (free, Pay-As-You-Go, Pro), access we grant (such as early access for testing), warnings, suspensions or paused features with the reason, messages we send you, and a log of what our admins changed and when",
    "Our legitimate interest in running a safe, fair platform, and the contract with you",
    "While your account is open; the admin log is kept for audit after your account is deleted, without your email [attorney review]",
  ],
  [
    "Payments and subscriptions",
    "Account ID, order or subscription ID, selected pack or plan, Annual Pass claim time and hold expiry, PayFast by Network transaction reference, amount, payment status, purchase or renewal dates, credits granted, subscription status and current paid-period end",
    "Contract (providing paid features), accounting and legal obligations, and fraud prevention",
    "For as long as tax and accounting law requires payment records to be kept and as needed to resolve payment disputes",
  ],
  [
    "Brand Ambassador applications",
    "Your name, email, city/country, confirmation that you are 18 or older, role, platforms, public profile links, optional audience-size information, content examples, sports/content interests, availability and application answers. The application is stored in our form-submissions system and emailed to partners@puntr.co.za.",
    "Your request to be considered for the programme and steps taken at your request before any agreement",
    "For as long as needed to assess the application, administer any resulting agreement and handle legal or dispute obligations; you may submit a privacy request",
  ],
  [
    "Get-started quests",
    "Which quests you started and completed, the points given, and for community quests the name or username you give us (your WhatsApp name or Telegram username), which our team checks in that group",
    "Your consent (you choose to do a quest); our interest in preventing reward abuse",
    "While your account is open; these names are deleted 90 days after the quest is checked [attorney review]",
  ],
  [
    "Reward delivery (from launch)",
    "Your redemptions, and for physical rewards and match tickets the name, delivery address, phone number, size or club choice you send us by email; ticket holder names where the venue requires them",
    "Contract (delivering the reward you redeemed)",
    "Delivery details: 12 months after delivery, then deleted; redemption records while your account is open [attorney review]",
  ],
  [
    "Verifying your identity (before redeeming rewards)",
    "A photo or scan of your ID or passport (deleted once checked), and the result: verified, 18 or older, who checked it and when",
    "Legal obligation (keeping gambling promotions to adults) and our interest in preventing fraud [attorney review]",
    "The document: until it is checked, at most 30 days. The result: while your account is open",
  ],
  [
    "Keeping accounts secure",
    "Whether your email is confirmed, authenticator-app two-factor details, sign-in sessions",
    "Contract and our interest in keeping accounts safe",
    "While your account is open",
  ],
  [
    "Push notifications (optional)",
    "Your browser push endpoint, encrypted subscription keys, device/browser details, account notification preference and delivery status. Notification title, message and destination are sent to your browser's push service; Puntr does not include private account or betting data in notification payloads.",
    "Your explicit consent to receive push notifications. You can withdraw it in Account settings or revoke the browser permission at any time.",
    "Device subscriptions are removed when you turn notifications off or delete your account. Limited campaign and delivery audit records may be retained for platform security, abuse prevention and operational reporting [attorney review].",
  ],

  [
    "Live match alerts: kick-off, goals, half-time and full time (optional, off by default)",
    "Your choice to receive them, the consent record for it, and which of your ungraded picks or followed teams a live match relates to (read only to decide whether to alert you). An alert carries the match, a live score and minute: no private account or betting data. A push service delivers it, as with other push notifications. At most 6 a day, and your quiet hours apply.",
    "Your explicit consent, recorded when you switch it on in Account settings. You can withdraw it there at any time.",
    "The consent record is kept as proof of your choice. The alert is kept in your notifications like other service notices [attorney review]. Live scores are third-party, unofficial and never decide a result.",
  ],

  [
    "Following other members (optional)",
    "Which members you follow and when you followed them. Anyone can see how many followers and how many follows a profile has; only you can see who you follow, and nobody can see who follows them. Following sends no notifications.",
    "Contract: the community features you choose to use",
    "Until you unfollow or delete your account. Included in your data export.",
  ],
  [
    "Public pick record",
    "Your picks, odds, results, a hash of each pick, any correction made to a result with the reason, and, where one existed, the reference price when you posted, where the odds came from (Polymarket prices, Puntr's model or your slip photo) and, on older picks, whether your odds were marked unverified",
    "Legitimate interest: a verifiable, permanent track record",
    "Kept permanently, linked only to an anonymous id after deletion",
  ],
  [
    "Market Moves and Beat the market (optional alerts, and how your picks compare)",
    "If you switch alerts on: whether they are on, how big a move you want to hear about, whether you want followed teams or every match, and which alerts we sent you. If you pick a football match that has a market price: the chance when you locked the pick, the chance at kick-off and the difference. Signed-in members can see your username, picks compared and average on the monthly board once you have five. Nothing about you goes to Polymarket.",
    "Your choice to switch alerts on, which you can change on the Market Moves page at any time. Legitimate interest: a fair record beside your public picks [attorney review]",
    "Sent alerts: 30 days. Alert choices and comparisons: until you delete your account. Included in your data export.",
  ],
  [
    "Reports and moderation",
    "Reports you file (your id, the pick, your reason) and actions we take, such as hiding a pick or suspending an account",
    "Legitimate interest: fairness and safety",
    "While your account is open [attorney review]",
  ],
  [
    "PuntPoints and rewards",
    "What earned or spent points and when, your redemptions, and any voucher code issued to you",
    "Contract (the loyalty scheme you joined)",
    "While your account is open; kept without your name after you delete it [attorney review]",
  ],
  [
    "Monthly Mini-League giveaway",
    "Whether you qualify, worked out from your league picks, league size and identity-check result; your number of entries; the entries snapshot and witness name kept with each draw; and, if you win, the voucher you picked and the code we send you",
    "Legitimate interest: running the free giveaway fairly and keeping a record of the draw [attorney review]",
    "Draw records for 3 years after the draw [attorney review]",
  ],
  [
    "Ambassador referrals",
    "When you open an ambassador's link: the time, landing page and, only if you accept Analytics, a random browser ID. If you then create an account: which ambassador referred you (through their link or a discount code you enter at Pro checkout), the code, the discounted amount, whether you have posted a pick, and your qualifying payment amounts used to calculate commission. If you join a league through an ambassador's link, we record which ambassador's link you used, whether or not your account is new, and count you in totals of people who joined and who make picks. The ambassador sees a reference, dates, statuses, amounts and those totals, never your name, email or payment details",
    "Legitimate interest: crediting the ambassador whose link you used [attorney review]",
    "While your account is open; commission records as needed for accounting [attorney review]",
  ],
  [
    "Ambassador programme (approved ambassadors)",
    "Your linked member account, name, email, codes, trial dates, targets, campaign dates and results, any voucher and code we give you, which ambassador introduced you, verified activity, commissions, payout amounts and payment references, a log of administrative changes, and onboarding messages with their delivery status. Programme emails go through Resend or Brevo. Your own name, codes and trial dates are written into your copy of programme documents",
    "Steps taken for, and performance of, your ambassador arrangement; our interest in preventing fraud [attorney review]",
    "While you take part, then as needed for accounting and disputes [attorney review]",
  ],
  [
    "Invites",
    "A referral code that links a new member to the member who invited them, and whether the new member has posted a first pick. When you join a league through a member's personal link, which member's link you used. If you take part in a referral offer: the friends credited to you (their usernames and join dates, which staff check), the voucher you picked, and the voucher code we send you",
    "Your request (using an invite link)",
    "While your account is open",
  ],
  [
    "PFIE learning (optional)",
    "If you opt in: pseudonymous feature and fixture engagement, selected sports, competitions and markets, teams you follow or unfollow, and your published pick actions (market, selection, odds and confidence). We exclude email, display name, private messages, payment details, stake amounts, IP addresses and device fingerprints. Data is stored separately from campaign analytics and used to evaluate user preferences, feature usefulness and PFIE data quality. We also use only the latest public 1X2 pick per consenting member in aggregate to calculate Match Card consensus features; the model snapshot stores counts and percentages, not member identifiers. Private picks and synthetic profiles are excluded. User selections are never treated as verified match outcomes.",
    "Your separate, explicit consent. Off by default for this purpose; withdrawing stops new collection and deletes raw events and derived learning examples linked to your pseudonymous learning record.",
    "Up to 12 months for event-level learning records, followed by deletion or irreversible aggregation. Your public pick record remains subject to its separate retention rules.",
  ],
  [
    "Analytics",
    "Page views and button use, with the campaign tags of the ad or link that brought you (for example utm_source=x) and product choices such as the page, match, credit pack, market or bookmaker profile involved. Stored on our own database with a random browser ID and, if you are signed in, your account ID. Never your name, email address or anything you type. We use totals to improve Puntr",
    "Your consent",
    "Up to 14 months [attorney review]",
  ],
  [
    "Affiliate tracking",
    "Which sponsored unit, bookmaker directory card or partner profile was shown, clicked or closed, and where on Puntr. To count unique and repeated clicks we store a scrambled key made from your consent ID, the partner and the date; it changes every day and differs per partner. No account, name, IP address or device ID is stored with it. Operators receive totals only",
    "Your consent (Affiliate tracking)",
    "Events up to 90 days; daily totals with no key are kept for reporting [attorney review]",
  ],
  [
    "Campaign attribution for new accounts",
    "When you create your account, our server records where you came from: the public campaign tags (utm_source, utm_medium, utm_campaign, utm_content, utm_term) and Puntr short-link code of the first and the last campaign link you followed in that browser tab, the page you landed on (never its full address or any code in it), whether you arrived through a league invite or a member's or ambassador's referral link, and whether you used a phone, tablet or computer. If you arrived with none of these it is recorded as direct. We do not store your IP address, browser details or any device ID for this, and no tag or link ever contains personal information. Used to count sign-ups per campaign and to check that invites and referrals are credited correctly; staff see totals by source, not a profile of what you browsed",
    "Our legitimate interest in measuring which campaigns bring members and crediting invites correctly (POPIA section 11(1)(f)). You can object by contacting us [attorney review]",
    "While your account is open; removed when it is deleted",
  ],
  [
    "Marketing email, WhatsApp and SMS",
    "Email address and, for WhatsApp or SMS, phone number",
    "Your consent, off by default",
    "Until you withdraw",
  ],
  [
    "NO PUNT INTENDED waiting list",
    "Email address and the time you agreed; a copy of each new address is emailed to Puntr's own inbox",
    "Your explicit request",
    "Until the one Vol. 1 email is sent, then up to 30 days; never later than 31 March 2027 if it is not sent; deletion on request",
  ],
  [
    "NO PUNT INTENDED. magazine: PDF download and new-volume emails",
    'Email address, which issue you downloaded, when, and whether you ticked the separate, optional box to get an email when a new volume is out (with the privacy notice version shown). If you are signed in, your email is filled in for you but not linked to your account. The PDF is sent through a link that expires after 10 minutes. "Listen to this" uses your own device\'s voice, so the text never leaves your device; if an issue has a recorded narration, it plays from Puntr',
    "Your request (the download); your consent (new-volume emails, off by default; withdraw any time by contacting us or with the unsubscribe link in any such email)",
    "Download record 90 days; the new-volume choice up to 12 months from when you gave it, or until you withdraw; deletion on request",
  ],
  [
    "NO PUNT INTENDED. email list",
    "Email address, the box you ticked (an email when a new volume is out, and separately, if you tick it, Puntr news and offers), where you signed up (an issue, the magazine page or the PDF form), the first issue, the time and the privacy notice version shown. You confirm you are 18 or older. Signed-in members turn on Puntr emails through their own account consent instead, recorded as from the magazine",
    "Your consent (both boxes start unticked; withdraw any time with the unsubscribe link in any email, in Account privacy, or by contacting us)",
    "Until you withdraw; deletion on request [attorney review]",
  ],
  [
    "NO PUNT INTENDED. comments and reactions",
    "Your comment or reaction, the issue, the time, and your public username or display name shown beside it. Admins can hide or remove a comment",
    "Your request (posting it) and our legitimate interest in moderating the community",
    "Until you delete it or your account; removed comments up to 12 months for moderation records [attorney review]",
  ],
  [
    "Podcast episode notification",
    "Email address and consent timestamp for the one-off premiere alert",
    "Your explicit request",
    "Until the alert is sent, then up to 30 days; deletion on request",
  ],
  [
    "Under-18 sign-up attempts",
    "If the date of birth entered at sign-up shows the person is under 18: the account ID and the time only (the date is not kept), beside the sign-in email held to block the account",
    "Legal obligation and our legitimate interest in keeping minors out",
    "Up to 12 months, then the sign-in is deleted; earlier on request",
  ],
  [
    "Notify me when it is ready",
    "Your account ID, the feature you asked about and when; at release, your first name or username in the message",
    "Your request",
    "Until you are told, or you delete your account",
  ],
  [
    "Privacy requests",
    "Email, what you asked for",
    "Legal obligation",
    "3 years [attorney review]",
  ],
];

function Privacy() {
  const { locale } = useLocale();
  if (locale === "af") return <PrivacyAf />;
  return (
    <AppShell>
      <PageHeading
        art="shield"
        title="Privacy Policy"
        subtitle="A clear explanation of the personal information we handle, why we need it and the choices and rights available to you."
      />
      <div className="card-surface space-y-8 p-6 sm:p-8 text-sm leading-relaxed text-muted-foreground">
        <p>
          <strong>Last updated:</strong> 29 December 2026 (versions 2026-12-29-market-features,
          2026-12-28-fantasy-arena-credits, 2026-12-25-fantasy-arena-pilot,
          2026-12-28-fantasy-arena-open, 2026-12-26-fantasy-arena-sports, 2026-12-25-delete-league,
          2026-12-25-fantasy-arena-groups, 2026-12-25-direct-messages, 2026-12-24-punt-ai-140,
          2026-12-24-puntr-odds and 2026-12-24-fantasy-arena-leagues; live alerts row version
          2026-12-13-live-alerts). Draft pending attorney review for provisions outside this
          data-source disclosure.
        </p>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">1. Who is responsible</h2>
          <p>
            Puntr South Africa (puntr.co.za) is operated by Gravitas Industries (Pty) Ltd (CK No.:
            2024/596436/07), a company registered in South Africa. Gravitas Industries (Pty) Ltd is
            the responsible party under the Protection of Personal Information Act (POPIA). Our
            Information Officer is the founder, [name to be confirmed], registered with the
            Information Regulator [registration pending]. Contact:{" "}
            <a className="underline" href="mailto:privacy@puntr.co.za">
              privacy@puntr.co.za
            </a>
            .
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">2. What we collect and why</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-foreground">
                  <th className="py-2 pr-3">Purpose</th>
                  <th className="pr-3">What</th>
                  <th className="pr-3">Basis</th>
                  <th>Kept for</th>
                </tr>
              </thead>
              <tbody>
                {PURPOSES.map((row) => (
                  <tr key={row[0]} className="border-b border-border align-top">
                    {row.map((cell, i) => (
                      <td key={i} className="py-2 pr-3">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3">
            We collect your ID document only if you choose to verify your identity, which you need
            to do before redeeming rewards. You upload a photo or scan of your ID or passport; a
            Puntr admin compares it with your name and birth year and we delete the document as soon
            as the check is done (and within 30 days if it is never checked). We keep only the
            result: verified or not, that you are 18 or older, who checked it and when. We never
            record your ID number, and we do not collect a selfie or biometrics. [attorney review]
            We do not store your IP address or device details with your sign-up. PayFast by Network
            receives and processes payment credentials directly; Puntr receives the transaction
            reference, amount, payment status and order or subscription details needed to provide
            the service and keep accounting records. We do not see or store your full card or bank
            details. We never see your password: our sign-in provider keeps only a one-way hash of
            it.
          </p>
          <p className="mt-3">
            Business partners: if you work for a bookmaker or other operator and we link your Puntr
            account to that partner, we keep the link, your work contact details, notes of business
            meetings and a log of each time the partner dashboard is viewed. The dashboard shows
            only that partner&apos;s totals, never individual members. Match data a partner sends
            under a signed agreement is held separately; personal and betting data are refused and
            the data is not sent to any AI service. [attorney review]
          </p>
          <p className="mt-3">
            <strong>Public prediction-market data:</strong> To set the odds on predictions and show
            informational comparisons, including how prices moved before kick-off, we retrieve
            publicly accessible event metadata and order-book prices from Polymarket&apos;s
            read-only APIs. We store market metadata and time-stamped market-price and liquidity
            snapshots, which may be used to calculate implied probabilities and decimal equivalents.
            This feed concerns public markets and fixtures, not individual Puntr members. We do not
            send member names, account details, picks, messages, chat history, payment information
            or other personal information to Polymarket. Puntr does not connect wallets, place
            orders or execute trades through these APIs. Displayed market data is attributed to
            Polymarket and may change, be delayed or be unavailable.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">3. How you sign in</h2>
          <p>
            You can sign up and sign in with an email and password, with an emailed code or link, or
            with Google. If you choose Google, Google tells us your email address and that it is
            verified; we do not receive your Google password, and Google&apos;s own privacy policy
            applies to what it does. You can also sign in with your username and password: we look
            up your email on our server to complete the sign-in and never show it to anyone. You can
            turn on two-factor sign-in with an authenticator app on your account page. When you sign
            up with an email, we email you a code or link and you confirm your address before you
            can sign in. Once two-factor is on, posting and changing your profile need the code from
            your app.
          </p>
        </section>

        <section id="marketing">
          <h2 className="mb-2 text-xl font-semibold text-foreground">
            4. Early access, launch messages and marketing
          </h2>
          <p>
            Founding Member sign-ups and the early-access list closed on 1 December 2026, and we no
            longer take new early-access requests. If you asked for early access before then, we
            hold your name, email, optional phone number and whether you ticked marketing. We send a
            short series of emails around the launch: one when Founding Member sign-ups open (2
            November 2026) and, if you have not yet signed up, up to two reminders. Every email has
            an unsubscribe link. The reminders go only to people who ticked marketing. If you opted
            in and gave a phone number, a person at Puntr may also send you a one-off launch message
            on WhatsApp or SMS from our own accounts. Marketing is never a condition of joining and
            is off unless you tick it. You can change your choice at any time on{" "}
            <Link to="/account/privacy" className="underline">
              your privacy page
            </Link>{" "}
            or by using the unsubscribe link.
          </p>
          <p className="mt-3">
            On 1 December 2026 at 09:00 SAST we send one email to every Founding Member to tell them
            Puntr is live and what opens next. We send it whether or not you ticked marketing,
            because it is about your own Founding Member number and benefits. It has an unsubscribe
            link, we honour it, and we record that the email was sent. It is not repeated. [attorney
            review]
          </p>
          <p className="mt-3">
            If you joined as a Founding Member and ticked marketing, we also sent you one welcome
            email from the Founder shortly after you signed up, and we recorded that it was sent.
            For any paid feature, we store the account and order or subscription identifiers,
            payment reference, amount, status and relevant purchase or renewal dates. PayFast by
            Network receives your payment details directly; we do not see or store your full card or
            bank details. If you submit a Brand Ambassador application, we store the details and
            answers you provide so our partnerships team can assess it and contact you. We email
            that application to partners@puntr.co.za using our email provider. If you add a profile
            picture, we store a compressed copy and show it publicly on your profile and next to
            your username; you can remove it at any time on your account page. [attorney review]
          </p>
          <p className="mt-3">
            We may also send automatic emails. If you confirm your email address but do not finish
            creating your account, we may send you one reminder to finish. If you ticked marketing,
            we may send one email each about making your first pick and following teams, and emails
            about big matches that a person at Puntr approves first. We do not send promotional
            email to members on a break or self-excluded. We record what was sent. [attorney review]
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">
            5. Your picks are a public, permanent record
          </h2>
          <p>
            Picks are published with your username so anyone can check a track record, and each pick
            is chained to the one before it so it cannot be quietly changed. Because of that, picks
            cannot be deleted or edited. Results are filled in automatically from sports data. If we
            have to correct a result, the correction is added as a new entry with a reason and the
            earlier entry stays on the record. When you delete your account we remove your name,
            email and profile details and your picks stay under an anonymous id. Do not put personal
            information in a pick&apos;s reasoning.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">
            6. Who processes data for us
          </h2>
          <p>
            Supabase (database, sign-in and live notifications to our admins, hosted in Ireland,
            EU), Vercel (website hosting), Google (only if you choose Google to sign in, and YouTube
            only if you press "Watch the video" on the home page, which then loads Google's YouTube
            player in your browser), PayFast by Network (South Africa; it processes paid Puntr
            transactions and returns the transaction reference, amount and status), and Resend
            (transactional email, including Brand Ambassador applications sent to
            partners@puntr.co.za). We may send some emails through Brevo (an email provider) instead
            of Resend; whichever provider sends an email receives your email address, the name in
            the greeting and the content of that email. Google AdSense is a planned advertising
            provider; it is not switched on yet (see section 10). Ozow is a planned future payment
            option; it is not currently integrated and does not receive your personal or payment
            information through Puntr. We will update this notice before enabling it. We also get
            match fixtures and results from a sports-data provider; no personal information is sent
            to it. Reward sponsors do not receive your personal information from us: vouchers come
            from bulk codes the sponsor supplies, and a sponsor&apos;s own site collects data when
            you use a code. Sending data outside South Africa is allowed under POPIA section 72
            where the receiving country or contract gives comparable protection. We never send your
            account details to AI services. When you upload a slip photo, Puntr&apos;s own server
            reads its text and then deletes that copy (the photo is never sent to an AI service).
            Before slip text is used, we remove the personal details we can detect (email addresses,
            phone numbers, long account, ID or card numbers, and lines labelled with a name,
            username, balance, account or ID); if our own reader cannot find the bet, that cleaned
            text alone may be sent to Google Gemini to read the matches, markets and odds. We
            currently use Google&apos;s unpaid Gemini service, under which Google may use what is
            sent to improve its products and people at Google may review it. Our removal of personal
            details cannot be guaranteed to catch everything, so please cover your account name and
            balance before uploading, and remove personal details from text you paste. [attorney
            review] To write newsroom articles and to read football fixtures and results from public
            web pages we use Parallel (web search), Firecrawl (page reading) and Google Gemini
            (summarising those pages): they receive only public web pages and Puntr&apos;s own
            approved project updates, never information about you. We do not sell your data.
          </p>
          <p className="mt-3">
            <strong>PUNT AI</strong> (our football assistant). Before your first question we show
            you how PUNT AI data is used and you must accept it to use PUNT AI: your questions and
            its answers are stored and used to improve Puntr&apos;s services, including PUNT AI and
            PFIE (our sports data engine). Before storing or sending a question we remove the
            contact details, links and long numbers we can detect; this cannot be guaranteed to
            catch everything, so do not type personal details. We keep the cleaned questions and
            answers for up to 12 months, and you can delete them with &quot;Delete my PUNT AI
            history&quot;. If you do not want your questions stored or used this way, do not use
            PUNT AI; the rest of Puntr works without it. To answer a football question we send the
            cleaned question, up to three earlier exchanges from the same chat and, if you ask about
            &quot;my team&quot;, the name of the first team you follow, to Parallel. Parallel
            searches external football sources (competition, club and federation sites, established
            sports news and statistics sites) and writes the answer, and we show you the sources
            used. Questions about how Puntr works are answered from our own product notes. If
            Parallel&apos;s writing step fails, Google Gemini (unpaid service, under which Google
            may use what is sent and people at Google may review it) is used as a backup. Questions
            we detect as being about your account or personal information are not sent. Suggested
            prompts are built on our servers from the teams you follow, your picks and upcoming
            fixtures; pressing a football prompt sends only that question, with the team or fixture
            names in it. &quot;Your numbers&quot; cards are worked out from your own record on our
            servers and are never sent to an AI service. Now and then the chat asks how PUNT AI is
            doing; if you answer, we store your rating and any comment (contact details removed,
            comment kept up to 12 months and cleared when you delete your history). If you tap
            thumbs down you can also pick a reason and add a comment, kept the same way. Our
            administrators review marked-down answers, with the question but without your name, to
            improve PUNT AI. We record that you asked, when, the language, which model answered, how
            long it took, credits used and from which allowance, whether it worked, any rating you
            give, and when you open a &quot;your numbers&quot; card, see or press an upgrade prompt,
            see a gambling-harm message or delete your history. We also count which next-step
            buttons under answers (such as &quot;Make your pick&quot; or &quot;Top up credits&quot;)
            are shown and pressed; those counts are stored without your account, question or match.
            Which buttons appear is set by fixed rules on your plan, balance, picks, followed teams
            and our record of credits used, not by an AI. If you unlock a match write-up we record
            which match you unlocked and when; to write it we send only the teams, competition and
            date to Parallel (or the backup writer), nothing about you. If you ask PUNT AI for the
            past meetings of two teams we record which match you unlocked and when, and send
            Parallel only the team names and the competition; what is found is stored once and
            shared between members. If you use PuntPicks we record each run (which fixtures, Quick
            or Deep, and the credits used), each draft and whether you locked or skipped it; a
            locked draft is linked to the pick you made, which is how the small PuntPicks tag is
            shown. Deep drafts send only the teams, competition and date to Parallel, and the
            research for a fixture is stored once and shared between members. [attorney review] A
            copy of the chat is also kept in your browser. We check for words that suggest gambling
            harm and reply with the helpline instead of an AI answer. [attorney review]
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">7. Children</h2>
          <p>
            Puntr is for people aged 18 and over. We ask for your date of birth at sign-up. An
            under-18 sign-up is blocked and no profile is created. If we learn someone under 18 has
            an account we will remove it.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">8. Your rights</h2>
          <p>
            You can ask to see your data, correct it, delete it, object to its use, or withdraw
            consent at any time. Use{" "}
            <Link to="/privacy/request" className="underline">
              our request form
            </Link>{" "}
            or the controls on{" "}
            <Link to="/cookies" className="underline">
              Privacy choices
            </Link>
            . We aim to reply within 30 days. If you are unhappy, you can complain to the
            Information Regulator at{" "}
            <a className="underline" href="https://inforegulator.org.za" rel="noreferrer">
              inforegulator.org.za
            </a>
            .
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">9. If something goes wrong</h2>
          <p>
            If your personal information is compromised we will tell the Information Regulator and
            the people affected as soon as reasonably possible.
          </p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold text-foreground">
            10. Cookies, browser storage, affiliate links and advertising
          </h2>
          <p>
            Only what is needed to run Puntr is used until you agree to more. See{" "}
            <Link to="/cookies" className="underline">
              Privacy choices
            </Link>{" "}
            and the{" "}
            <Link to="/affiliate-disclosure" className="underline">
              affiliate disclosure
            </Link>
            .
          </p>
          <p className="mt-3">
            <strong>Advertising by Google.</strong> We plan to show ads served by Google AdSense on
            some editorial pages (the Newsroom, league tables, and team and league pages). These ads
            are not switched on yet. Before they are, we will add an &quot;Advertising&quot; choice
            to Privacy choices, and Google&apos;s ad code will only load in your browser after you
            turn it on. Until then, or if you leave it off, Puntr does not show you Google ads and
            does not let Google set advertising cookies through Puntr. When it is on, third parties,
            including Google, may place and read cookies in your browser (or use similar identifiers
            and web beacons) to show ads, limit how often you see the same ad, measure ads and
            prevent fraud. Google may use your visits to Puntr and to other websites to show you ads
            based on your interests. Google uses this information under its own privacy policy; see
            how Google uses information from sites that use its services at{" "}
            <a
              className="underline"
              href="https://policies.google.com/technologies/partner-sites"
              target="_blank"
              rel="noreferrer"
            >
              policies.google.com/technologies/partner-sites
            </a>
            . You can turn off personalised ads from Google at{" "}
            <a
              className="underline"
              href="https://adssettings.google.com"
              target="_blank"
              rel="noreferrer"
            >
              adssettings.google.com
            </a>
            , and opt out of personalised ads from other ad companies at{" "}
            <a
              className="underline"
              href="https://www.aboutads.info"
              target="_blank"
              rel="noreferrer"
            >
              www.aboutads.info
            </a>
            . Puntr Pro members will not see these ads, and pages that carry Google ads will not
            carry bookmaker ads. We do not give Google your name, email address or account details.
            [attorney review]
          </p>
        </section>

        <p className="text-xs">18+ only. Gambling can be addictive. Helpline: 0800 006 008.</p>
      </div>
    </AppShell>
  );
}
