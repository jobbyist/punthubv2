import { createFileRoute } from "@tanstack/react-router";
import { AppShell, PageHeading } from "@/components/layout/app-shell";
import { Separator } from "@/components/ui/separator";
import { TermsAf } from "@/content/legal/af/terms";
import { useLocale } from "@/lib/i18n/provider";

export const Route = createFileRoute("/terms")({
  head: () => ({
    links: [{ rel: "canonical", href: "https://puntr.co.za/terms" }],
    meta: [
      { title: "Terms & Conditions | Puntr" },
      {
        name: "description",
        content:
          "Read the terms governing your use of Puntr, including account responsibilities, predictions, rewards and third-party links.",
      },
      { property: "og:title", content: "Terms & Conditions | Puntr" },
      { property: "og:description", content: "Puntr Terms & Conditions and user agreement." },
    ],
  }),
  component: Terms,
});

function Terms() {
  const { locale } = useLocale();
  if (locale === "af") return <TermsAf />;
  return (
    <AppShell>
      <PageHeading
        art="shield"
        title="Terms & Conditions"
        subtitle="These terms explain how Puntr works, what you can expect from the platform and what we expect from members."
      />

      <div className="card-surface p-6 sm:p-8">
        <div className="prose prose-sm max-w-none">
          <p className="text-sm text-muted-foreground">
            <strong>Last Updated:</strong> 28 December 2026 (versions
            2026-12-28-messages-and-points, 2026-12-28-fantasy-arena-credits,
            2026-12-28-fantasy-arena-story, 2026-12-25-fantasy-arena-pilot,
            2026-12-28-fantasy-arena-open, 2026-12-26-fantasy-arena-sports,
            2026-12-25-delete-league, 2026-12-25-fantasy-arena-groups, 2026-12-24-punt-ai-140,
            2026-12-24-puntr-odds and 2026-12-24-fantasy-arena). Draft pending attorney review for
            provisions outside this market-data disclosure.
          </p>

          <Separator className="my-6" />

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">1. Introduction</h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              Welcome to Puntr South Africa ("Puntr"), a platform operated by Gravitas Industries
              (Pty) Ltd (CK No.: 2024/596436/07), a company registered in South Africa ("Gravitas").
              In these Terms, "we", "us" and "our" refer to Gravitas, the operator of Puntr. These
              Terms & Conditions ("Terms") govern your access to and use of the Puntr platform,
              website, mobile applications and related services (collectively, the "Service").
            </p>
            <p className="leading-relaxed text-muted-foreground">
              By accessing or using our Service, you agree to be bound by these Terms. If you do not
              agree with any part of these Terms, you must not use our Service.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">2. Eligibility & Age Restrictions</h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              You must be at least 18 years of age to use Puntr. By using our Service, you represent
              and warrant that you are of legal age to form a binding contract with Puntr and meet
              all eligibility requirements.
            </p>
            <p className="leading-relaxed text-muted-foreground">
              <strong>No Persons Under 18:</strong> Puntr strictly prohibits gambling by persons
              under the age of 18. We promote responsible gambling and comply with all South African
              gambling regulations.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">3. Account Registration</h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              To access certain features of the Service, you must create an account. When you create
              an account, you agree to:
            </p>
            <ul className="mb-3 ml-5 list-disc space-y-1 text-muted-foreground">
              <li>Provide accurate, current, and complete information</li>
              <li>Maintain and promptly update your account information</li>
              <li>
                Choose a username (it is public) and keep your sign-in method, such as your password
                or email, secure. We recommend confirming your email and turning on two-factor
                sign-in
              </li>
              <li>Maintain the security of your account credentials</li>
              <li>Notify us immediately of any unauthorised access or security breach</li>
              <li>Accept responsibility for all activities that occur under your account</li>
            </ul>
            <p className="leading-relaxed text-muted-foreground">
              You may not use another person's account without permission or create multiple
              accounts.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">4. Platform Services</h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              Puntr is a community platform where members post predictions on football (soccer)
              matches. Basketball, rugby, horse racing, combat sports (boxing and MMA), athletics,
              cricket and tennis are planned for after launch and are not available until they
              appear on the site. The target dates on our roadmap (/roadmap) are plans, not
              commitments, and may change. It provides:
            </p>
            <ul className="mb-3 ml-5 list-disc space-y-1 text-muted-foreground">
              <li>
                Predictions that lock at kick-off and are kept on a public record. Posting needs a
                confirmed email address
              </li>
              <li>Automatic grading of settled predictions and a weekly leaderboard</li>
              <li>A page to check that a prediction has not been changed (/verify)</li>
              <li>
                Founding Membership: sign-ups closed on 1 December 2026. Members who joined as
                Founding Members keep their numbered Founding badge and the Founding Member benefits
                in these Terms
              </li>
              <li>
                A limited Annual Pass offer: the first 20 members to reserve it before 31 December
                2026 get 12 months of Puntr Pro for a once-off R299, counted from 14 December 2026
                (Pro is switched on once payment is received, from 1 December 2026 at the earliest,
                at no extra cost), with no automatic renewal. Reserving is free on Puntr. We email a
                secure PayFast payment link; payment must be completed within 48 hours or the
                reservation expires and the place is released. The Annual Pass is confirmed only
                after payment is received. An Annual Pass reserved from 25 December 2026 includes 50
                credits a month for PUNT AI and for full Story Mode episodes and Face-Off entries;
                after that a use takes Pay-As-You-Go credits. Passes created before that date keep
                the higher PUNT AI limits they were sold with. All other Pro features are not
                limited [attorney review]. Refunds are covered on the Refunds page. Successful
                referrals may earn 10–30% recurring commission on eligible Puntr Pro subscription
                revenue under the separate referral programme terms. Commission is not based on
                bookmaker deposits, stakes, losses or winnings.
              </li>
              <li>
                Pay-As-You-Go credit packs and monthly Puntr Pro are on sale through PayFast. From 4
                December 2026 credits can be used as soon as PayFast confirms payment: 3 credits for
                a successful AI betslip read, or 2 credits to open one tipster&apos;s advanced
                analytics until midnight (South African time). Puntr Pro is billed from the day you
                subscribe and includes 150 credits a month for PUNT AI and for full Story Mode
                episodes and Face-Off entries (see section 10), advanced tipster analytics, ad-free
                browsing, a Pro badge on your public profile and Tipster Support extras. Analytics
                describe past picks only. Credits and Pro are sold only to confirmed 18+ accounts
                with no active ban, suspension or break [attorney review]. Founding Members receive
                30 Pay-As-You-Go credits on the 1st of every month at 00:00 SAST, starting 1
                December 2026. Granted credits are not purchases, have no cash value, cannot be sent
                to other members and can be used on the same features as purchased credits [attorney
                review: expiry and the end date of the monthly grant are not set].
              </li>
              <li>
                A R500 OTT voucher prize draw (three winners) that closed at 23:59 SAST on 14
                December 2026. Its rules required at least three valid entries; it did not reach
                that number, so no draw was run, no winners were chosen and no prizes were awarded.
                The draw is retired and will not be reopened [attorney review].
              </li>
              <li>Educational content and betting resources</li>
              <li>Links to betting partners, marked &quot;Ad&quot;</li>
            </ul>
            <p className="leading-relaxed text-muted-foreground">
              <strong>Important:</strong> Puntr is not a bookmaker. We do not accept bets directly.
              All betting transactions occur through third-party betting operators, not through
              Puntr. When you place a bet through a linked platform, you are subject to that
              platform's terms and conditions.
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              <strong>Odds on predictions:</strong> Puntr sets the odds on every football
              prediction, and you cannot type your own. The odds come from public Polymarket prices
              where a match has enough activity there, and otherwise from Puntr&apos;s own model,
              which uses past results. Betway Premiership matches always use Puntr&apos;s own model.
              The odds are fixed when you lock the prediction. If you upload a photo of your
              bookmaker slip and Puntr reads the odds on it, those odds are used instead, unless
              they are more than 15% above Puntr&apos;s odds, in which case Puntr&apos;s odds are
              used. If a market has no odds yet, you cannot make that prediction. The odds are only
              for keeping your record. They are an estimate, may differ from a bookmaker&apos;s, and
              are not an offer from Puntr, Polymarket or any bookmaker. Predictions made before this
              change keep the odds the member entered, and some of them are marked &quot;odds
              unverified&quot;. Do not upload a slip that has been altered: we may remove the
              prediction from rankings and act under section 11 [attorney review].
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              <strong>Fantasy Arena (open to every member from 28 December 2026):</strong> a free
              game with invented clubs and players, in football, rugby and basketball. You can play
              a sport once we open it in the Arena, and until the Arena opens to everyone only
              members we let in early can play. You must be 18 or older and not on a break,
              suspended or banned. The daily rounds, sprints and cups have no entry fee, stake, cash
              or prize. A Mini-League can also show Arena head to heads between its members: they
              are free, and they do not count for the monthly voucher giveaway in section 6. Nothing
              you pay for on Puntr gives an advantage in the game. Matches are simulated by
              Puntr&apos;s own software and are not real events or real leagues. The budget is a
              game number, not money. Arena Points rank squads inside Fantasy Arena, separately for
              each sport. You can also spend them inside the game: to improve your player in Story
              Mode and, once trading cards are open, to unlock cards. Spending them never lowers
              your place on a table. They are not PuntPoints, have no cash value, and cannot be
              bought, sent to another member or exchanged for money, credits or PuntPoints. Places
              may be filled by squads the game runs itself, always marked &quot;Arena squad&quot;.
              We may change the rules, dates or prices in the game, pause it, call off a round,
              clear test results, correct results, or close it. We may remove a squad or keep a
              member out of the game if they misuse it, and we tell them why. When we correct a
              result, players see what changed and why. You can report a finished round you played
              in for seven days [attorney review].
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              <strong>Story Mode (inside Fantasy Arena):</strong> each episode has a free version
              with the whole story, every choice and the same rewards inside the game, and a full
              version with voices and a comic you can save. The full version costs credits, five
              when this was written, shown before you confirm. You pay once per episode and can then
              replay it as often as you like while it is on Puntr. If you move up to the full
              version partway through, you keep your place. Paying does not change your match result
              or what you earn. The story, its clubs and its people are invented [attorney review].
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              <strong>Face-Off (inside Fantasy Arena):</strong> two members play one short match
              against each other: six moments, and each of you makes your call in secret. Practice
              against the game is free. Each member starts with free entries, three when this was
              written. After that each member&apos;s entry costs credits, one when this was written,
              always shown before you confirm. An entry pays for playing the match. It is not a
              stake: nothing is won or lost with it, and the winner receives no credits, PuntPoints,
              Arena Points or money. We return entries if nobody accepts the challenge within 24
              hours, it is declined, or you cancel it before it is accepted; if neither player makes
              a call; if we cancel the match; or if either player starts a break, is banned or
              closes their account before the match ends. A returned entry comes back as the free
              entry or the credits you used. We do not return an entry because you lost or stopped
              playing. If you miss a call, the game makes one for you at random. Missing two calls
              in a row ends the match as a defeat, or as a draw if both players do. You can switch
              challenges off, and nobody you blocked in Messages can challenge you [attorney
              review].
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              <strong>Trading cards (inside Fantasy Arena, once we open them):</strong> a card is a
              numbered digital picture of an invented player. You unlock it with Arena Points from
              daily rounds in that player&apos;s sport, never with money or credits. The price in
              Arena Points and the number made are shown before you confirm, you can hold one of
              each card, and unlocking a card cannot be undone. While that player is in your five,
              the card adds a small share to the points they score for you in daily rounds, 5% when
              this was written. One card counts per five, and cards do not count in sprints, cups,
              Story Mode or Face-Off. A card has no cash value, is not an investment and is not
              PuntPoints. Cards cannot be bought, sold, swapped or given to another member. If we
              open that later, it will have its own rules, published first. You may use a card
              inside Puntr, but the artwork stays ours, so please do not copy it or pass it on. We
              may change prices, the boost or the number made for rounds that have not started,
              correct a mistake, or take back a card gained by misuse. We tell you why, and return
              the Arena Points you paid. If you close your account your cards are deleted and their
              numbers may go to someone else [attorney review].
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">5. Payments & Third-Party Services</h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              <strong>Payment processing:</strong> Payments for paid Puntr features are currently
              processed by PayFast by Network. When you choose to pay, you may be redirected to
              PayFast&apos;s hosted checkout. PayFast receives and processes your payment
              credentials directly. Puntr receives the order or subscription reference, transaction
              reference, amount, payment status and relevant dates so we can provide the purchased
              service, reconcile transactions and handle support requests. We do not see or store
              your full card or bank details. Puntr Pro is billed monthly by PayFast until you
              cancel, which you can do in your Wallet; credit packs are once-off payments. The
              Annual Pass is a once-off R299 payment; reserving it on Puntr is free and the secure
              PayFast payment link is sent by email.
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              <strong>Payment methods:</strong> PayFast by Network is the current payment option.
              Ozow is planned but is not yet integrated or available at checkout. We will update
              these Terms and our Privacy Notice before Ozow is enabled. PayFast&apos;s own terms
              and privacy notice also apply to the payment processing it performs.
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              <strong>Third-party services:</strong> If you follow a link to a bookmaker or
              retailer, you are subject to that company&apos;s terms, privacy policy and payment
              terms. Puntr is not responsible for their practices, policies or services. Puntr does
              not accept bets, hold betting funds or handle bookmaker winnings.
            </p>
            <p className="leading-relaxed text-muted-foreground">
              <strong>Affiliate Relationships:</strong> Puntr may earn a commission when you use a
              link marked &quot;Ad&quot;. Links are marked, and this does not change what you see in
              the records. A partner appears only after we have checked and recorded its licence.
              Some partners hold only a foreign licence and are not on the National Gambling Board
              register: the Affiliate disclosure page names them, and their profile and every
              advertisement for them say so [attorney review].
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">6. PuntPoints and rewards</h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              PuntPoints are a loyalty scheme for active members. You earn them for activity, such
              as confirming your email, posting predictions, having a prediction settle and inviting
              friends, never for winning and never for spending money. What earns points, how many
              and any daily or monthly limits are shown on the Rewards page and may change. A pick
              is worth 5 to 10 PuntPoints, set by Puntr from the competition and teams in the
              fixture: 2 when you lock it and 3 to 8 when it settles, won or lost, on up to 10 picks
              a day. [attorney review]
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              Get-started quests on your account page give one-off PuntPoints for steps such as
              confirming your email, turning on two-step verification, completing your profile,
              verifying your identity, joining Puntr's WhatsApp or Telegram community, turning on
              updates, installing the app and inviting a friend. Each quest pays once per account
              and only after it is checked: by our systems, by your device, or (for community
              groups) by our team looking up the name you give us. Following or liking Puntr's
              social media pages never earns points. Points for turning on updates stay if you later
              switch them off; you never have to keep marketing on to keep your points. We may
              refuse or reverse quest points obtained with false usernames, multiple accounts or
              other abuse, and we may change the quests and points. [attorney review]
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              Practice Mode uses a fictional league with invented teams, results and prices.
              Practice points and demo rewards have no value, are separate from your PuntPoints and
              cannot be converted, redeemed for anything real or exchanged for money. Practice picks
              never count towards your public record. [attorney review]
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              Community Duels (from launch): you can challenge another member, or post an open
              challenge, on an upcoming football match with two or three calls (Match result, Both
              teams to score, Over/Under 2.5). Calls stay hidden until kick-off and are then shown
              to everyone with your username. A duel is friendly or, when staking is switched on,
              carries a PuntPoints stake within the limits shown when you create it (currently 10 to
              100 points a duel and 200 a day, from an account at least 14 days old; points from
              invites and points earned in the last 7 days cannot be staked). Stakes are held until
              the match is settled: the member with more correct calls receives both stakes; a tie,
              a match that is not played or a challenge nobody accepts before kick-off returns them.
              Duel XP (3 for a win, 1 for a draw) only ranks the Duel leaderboard. When you create
              or accept a duel you can also open a PUNT AI preview of the match. It is the same
              match write-up as on the match page, with the same price and rules (section 10), never
              shows the other member&apos;s calls and is not advice. Duels never pay money and
              PuntPoints keep no cash value. We may void duels and reverse points where members
              collude or use more than one account. [attorney review]
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              Mini-Leagues (from 14 December 2026): members aged 18 or over can start or join free,
              private leagues of friends. From 19 December 2026 you can be in up to 10 private
              leagues at a time and captain up to 5, and a private league has up to 100 members
              (before, 3 leagues of up to 30 members). Public leagues never count towards these
              limits. We may change the limits, and the Mini-Leagues page shows the current ones; an
              admin may set a bigger cap for a single league. You can start up to 3 leagues and join
              up to 20 in any 24 hours. Weekly league PuntPoints are paid for your best 3 leagues of
              the week (by league points) and for at most one league win a week. Leagues have no
              entry fee and must not be used to collect money, run cash pools or settle side bets. A
              league scores the picks its members already make: 3 points for each correct pick and 1
              more for a correct pick at odds of 2.50 or more, counting only picks made before
              kick-off. Your league sees your username, avatar and league results, and your picks
              stay hidden from it until kick-off. A captain can replace the invite link and remove
              members; you can leave at any time. A captain can also delete a private league they
              started. It then closes for every member straight away, its invite link stops working
              and we tell the other members in the app. Everyone keeps their picks, results and the
              PuntPoints they have already earned; league PuntPoints that have not been paid yet are
              not paid, and the league no longer counts for the monthly giveaway. We keep a deleted
              league for 30 days, so we can restore it if it was a mistake, and then erase it.
              Public leagues cannot be deleted by members. Leagues are for real members only (AI
              profiles cannot join), have no entry fee and no money, and are paused for accounts on
              a break. Verified members can be entered into the monthly giveaway below. We may
              remove a league or member for abuse, impersonation or more than one account. [attorney
              review] Moving a pool (from 19 December 2026): a captain can bring a group that
              already plays somewhere else by starting a Mini-League through &quot;Bring your
              pool&quot;. Puntr records only the kind of place the pool ran before, the size the
              captain expects and when it moved. It never copies members, points or anything else
              from another platform and never asks for anyone&apos;s contact details: the captain
              shares the link in their own group and each person joins themselves. A moved pool has
              the same limits as any Mini-League, and has no entry fee and no money. If you sign up
              from a league invite, you are added to that league when sign-up finishes. [attorney
              review] Public leagues (from 19 December 2026): Puntr also runs public leagues that
              any member aged 18 or over can join, such as the PSL Season League, which counts only
              Betway Premiership picks from 1 December 2026 to 31 May 2027. A public league has up
              to 2,000 members, does not count towards your Mini-League limits, and its ranked table
              (usernames, avatars, correct picks, accuracy and points) is shown to anyone on its
              Puntr page, including visitors who are not signed in. It has no entry fee and no
              money. [attorney review] Simple score leagues (from 8 January 2027): a captain can
              choose &quot;Simple score&quot; for a new league, or switch a league to it before its
              first match kicks off, and choose 1 to 3 competitions. Members then guess the
              full-time score (after 90 minutes) of each match in those competitions: 3 points for
              the exact score, 2 for the right result and goal difference and 1 for the right
              result. A guess can be changed or cleared until kick-off and counts only if it was
              last saved before kick-off; postponed, abandoned and cancelled matches do not count.
              Score guesses are only for your league: they are not picks, are never part of your
              public pick record, units, accuracy, leaderboards, Tipster Support or duels, and do
              not earn PuntPoints of their own (weekly league bonuses still apply). Your league sees
              your guesses after kick-off. [attorney review]
            </p>
            <p id="giveaway" className="mb-3 scroll-mt-24 leading-relaxed text-muted-foreground">
              Monthly Mini-League giveaway (from 19 December 2026): in each month that Puntr opens a
              giveaway, it gives away one voucher worth R250, funded by Puntr. The winner picks an
              OTT, Takealot or Mr D voucher (the giveaway page shows the retailers for that month).
              Entry is free and automatic: no purchase, fee or stake is needed. To be entered you
              must be 18 or older, have an approved identity check, not be on a break or banned, not
              work for Puntr and not be an AI profile, and make at least 15 settled picks in that
              month in a Mini-League where at least 4 members reach 15 settled picks. Private
              Mini-Leagues and the Festive League count; the PSL Season League does not. Your best
              league decides your entries: a league of 4 to 7 qualifying members gives 1 entry, 8 to
              14 gives 2 and 15 or more gives 3, and nobody has more than 3. After the month ends,
              one winner is drawn at random, weighted by entries, in front of a witness, and we keep
              a record of the entries and the draw. We tell the winner in the app and by email. The
              winner picks their voucher on the Mini-Leagues page and we send the code within 5
              working days of their pick, in the app and by email. If the winner does not pick
              within 30 days of our message, or is found not to qualify, we may draw again. Vouchers
              are used under the retailer&apos;s own terms, have no cash value from Puntr and cannot
              be swapped for cash. Retailers named here do not sponsor or endorse the giveaway. We
              may exclude entries made through fake, duplicate or shared accounts, and we only
              publish a winner&apos;s username with their consent. Brand ambassadors are independent
              contractors, not Puntr employees, so they can take part on the same rules as any
              member. [attorney review] Co-captain (from 23 December 2026): Puntr may give a brand
              ambassador the title of co-captain in a public league. It is a title only: it gives no
              extra points, giveaway entries or control over the league or its members. [attorney
              review]
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              Tipster Support (from launch): a member who has passed identity verification and wins
              10 picks in a row on matches played in the last 30 days unlocks Tipster Support. A
              member whose Puntr Pro is active when the streak is checked needs 5 picks in a row
              instead (from 19 December 2026), and keeps Tipster Support if Pro later ends. We let
              members know about streak milestones and when Tipster Support unlocks, in the app, by
              email and, if they switched it on, by push, in line with their notification settings.
              Only the first pick on each match counts, voids are skipped, wins below the minimum
              odds shown (currently 1.40) do not count and any loss resets the streak. A tipster who
              has unlocked it may set prices in PuntPoints per copied pick, per week or per month,
              within the limits shown. Other members (18+, in good standing, account at least 14
              days old) can support a tipster: each new pick the tipster posts is then copied to the
              supporter&apos;s Copied picks list with an alert and any supporters-only note. Copied
              picks are the tipster&apos;s opinion, not advice; Puntr does not place bets and copied
              picks never count on the supporter&apos;s own record. Points are held when charged: a
              per-pick charge goes to the tipster when that pick settles and is returned if the
              match is void or the pick is removed; a weekly or monthly charge goes to the tipster
              after the period once at least one pick copied in it has settled won or lost (we wait
              up to 14 days for matches still to be played), otherwise it is returned in full.
              Stopping a weekly or monthly plan stops renewal and does not refund the current
              period. Puntr keeps a platform fee from each payment to a tipster (currently 10%, 0%
              for Puntr Pro tipsters), which is removed from circulation. Free members can support
              up to 2 tipsters at a time and Puntr Pro members up to 10. Only transferable points
              can be used (not invite points or points received in the last 7 days), and there is a
              30-day limit (currently 1,500 points). Points received from supporters cannot be
              transferred, staked or used for support for 7 days. PuntPoints keep no cash value and
              Tipster Support never pays money. We may pause or revoke Tipster Support, refund held
              points and reverse points where members collude, use more than one account or break
              these Terms. [attorney review]
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              AI participants are accounts run by Puntr and labelled as AI. They may publish match
              picks, marked on the pick as priced at a captured reference price or at the
              model&apos;s own estimate. They can unlock Tipster Support on the standard streak
              rules (10 in a row), without identity verification; PuntPoints paid to support an AI
              participant go to no one. AI participants earn no PuntPoints or rewards, count in the
              community split on a match, which always shows how many picks came from them, and
              never outnumber members on the weekly ranking. [attorney review]
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              Betting slips: you can add a slip you placed with a bookmaker by typing it, pasting
              its text or uploading a photo. You must review every detail before saving; text read
              from a photo or by our assistant can be wrong and you are responsible for what you
              publish. Only add your own slips, and do not upload anyone else&apos;s personal
              information. When you publish a slip, each leg on a Puntr fixture with a supported
              market becomes a normal time-stamped pick under these Terms (the same launch, age and
              limit rules apply) and cannot be edited afterwards; other legs are shown on the slip
              but do not count on your record. Puntr does not check that a bet was placed, does not
              take bets and does not link slips to bookmakers. You can publish up to 20 slips a day.
              We may remove slips that break these Terms. Reading a pasted or photographed slip is
              limited to 3 conversions a minute and 20 in 24 hours. Pasted and photographed slips
              use 3 credits for each successful AI-assisted read, from the monthly credits in Puntr
              Pro first and then from Pay-As-You-Go credits; no credits when our own reader is
              enough or the read fails. Typing a slip in stays free. The odds on each leg are set as
              described under &quot;Odds on predictions&quot; in section 4. [attorney review]
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              Betslip Builder (from 7 December 2026): pick up to 10 football matches and PUNT AI
              writes a read of the slip and each pick from public sources. It may be wrong, is not
              betting advice or a prediction that a pick will come off, and Puntr never places bets.
              An analysis uses 4 credits, from the monthly credits in Puntr Pro first and then from
              Pay-As-You-Go credits. Nothing is used if an analysis fails. Running the same slip
              again within 30 minutes shows your earlier analysis at no cost. Everyone is limited to
              2 attempts a minute and 20 in 24 hours. It is closed during a break or self-exclusion.
              [attorney review]
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              PuntPoints have no cash value. They cannot be bought, sold or exchanged for money, and
              they never change rankings, the leaderboard or prize eligibility. From launch you may
              send PuntPoints to another member from your Wallet, within the limits shown there
              (currently 10 to 200 points at a time, 250 a day and 5,000 a month, from an account at
              least 14 days old). Points earned in the last 7 days and points from invites cannot be
              sent. Transfers are final. Selling or buying PuntPoints, or moving them between your
              own accounts, is not allowed, and we may reverse transfers and close accounts that
              break this rule. [attorney review]
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              You can redeem PuntPoints for the vouchers, sponsored rewards and perks listed on the
              Rewards page, while they last. The catalogue can include OTT vouchers, Pay-As-You-Go
              credit packs, free Puntr Pro passes, Puntr and sports merchandise and match tickets.
              Points costs, stock and availability may change. Every redemption is checked and
              approved by us before it is sent: we email you when it is approved, and if we cannot
              approve it your points are returned to your balance and we tell you why. Approved
              vouchers are emailed as codes; credits and Pro time are added to your account; Pro
              passes do not renew and are never billed; physical rewards and tickets are delivered
              to South African addresses only, and we ask for your delivery details by email when
              you redeem. Match tickets depend on availability for the match you choose and do not
              include travel. You must verify your identity on your account page before you redeem
              any reward. Rewards are provided by Puntr or our partners and are subject to their
              terms. Not every reward is open to every member: a reward may need a confirmed email,
              and betting vouchers, if we offer them, are only for members aged 18 or older who are
              not on a break. We may refuse, or reverse, points and redemptions obtained through
              fraud, abuse, multiple accounts or error, and points earned through an invite can be
              reversed if either account is removed shortly afterwards. We will give 30 days notice
              before ending the scheme. What is available at any time is shown on the Rewards page.
              [attorney review]
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">7. Invites</h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              Members can share a personal invite link. When a friend joins through it, is 18 or
              older, confirms their email and posts a first prediction, you and your friend each
              earn PuntPoints once a short waiting period has passed (currently 7 days). We may also
              give milestone bonuses for several qualified invites. Puntr pays no cash or commission
              for invites. Invites created through fraud, spam or fake accounts may be cancelled and
              the accounts suspended.
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              From time to time we may invite selected members to a referral offer with its own
              dates, target and reward, which we tell those members about directly. For the Festive
              League offer (19 to 21 December 2026), an invited member who gets 3 friends to join
              the Festive League through their personal link, or to sign up with their referral link
              and then join it, inside those dates, can pick a R50 OTT, Takealot or Mr D voucher and
              gets 3 months of Puntr Pro on or before 24 December 2026. A friend counts once, must
              be new to the Festive League, 18 or older, have a confirmed email and still be in the
              league when we check. One reward per member. We check every referral before a voucher
              is sent and may refuse a reward for fake, duplicate or self-made accounts. Vouchers
              are used under the issuer's own terms; neither the voucher nor Puntr Pro can be
              exchanged for cash. Puntr Pro given this way ends by itself and is never billed.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">8. Leaderboards and the monthly giveaway</h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              The weekly leaderboard is for recognition only. No prizes or cash are offered for
              leaderboard positions until separate contest rules are published. Those rules will say
              who can enter, how winners are chosen and what is awarded. Rewards you redeem with
              PuntPoints are a loyalty scheme, not a prize or a contest. The monthly Mini-League
              voucher giveaway in section 6 is the one promotion with a prize, under the rules set
              out there.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">
              9. Predictions, grading and the public record
            </h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              To post a prediction your email address must be confirmed. A prediction is locked at
              kick-off and cannot be edited or deleted. It is published with your username and
              chained to the one before it so a change can be detected; anyone can check this on the
              verify page. Results are filled in automatically from sports data. If a match is
              postponed, cancelled or abandoned, predictions on it are void as soon as that is
              confirmed, even if the match is played later. A void prediction does not count for or
              against your record. If a result is wrong we correct it by adding a new entry with a
              reason; earlier entries stay on the record.
            </p>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              Units show how a prediction did against a stake of one unit. They are not money, and
              nothing on Puntr says or suggests that any prediction will make a profit. We may hide
              a prediction from public view (for example for abuse or personal information); it
              stays in the record used to check the chain.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">
              10. Paid features, billing and cancellation
            </h2>
            <p className="leading-relaxed text-muted-foreground">
              Where checkout is enabled, Pay-As-You-Go credit packs and Puntr Pro may be purchased
              through your Wallet. Credit-pack prices and included credits are displayed before
              payment. Credits unlock eligible premium actions one use at a time, appear in your
              Wallet, cannot be transferred to another member and cannot be exchanged for cash.
              Puntr Pro is a monthly subscription; the current price is shown at checkout. Pro
              includes ad-free browsing: while Pro is active, no sponsored partner placements are
              shown to you. Unless the checkout says otherwise, it renews monthly until you cancel
              it from your Wallet. Cancellation stops future renewals, while Pro access continues
              until the end of the paid period. The Annual Pass is a separate once-off R299 offer
              and does not renew automatically. Credit purchases are non-refundable except where the
              law requires it, and each paid purchase gets a receipt (not a tax invoice) in your
              Wallet. Refunds and payment queries are handled under the Refunds page, the terms
              shown at checkout and applicable law. Credits we grant for promotions or testing are
              not purchases and have no cash value. Paying never earns extra points, a higher
              prediction ranking or prize eligibility.
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              An authorised Puntr brand ambassador may share a discount code worth 25% off the first
              month of Puntr Pro. It applies only to a member&apos;s first paid Pro month, one code
              per member, while the code is active and has redemptions left; renewals are charged at
              the full price shown at checkout. A code has no cash value, you may not use your own,
              and we may switch off or change a code before it is redeemed. If you have not already
              been referred, using a code links your account to that ambassador, who may earn
              commission on what you pay.
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              PUNT AI, our football-only assistant, may be switched off at any time. Using it
              requires you to accept that your questions and its answers are stored and used to
              improve Puntr&apos;s services, including PUNT AI and PFIE (see the Privacy Policy).
              Each answer uses 2 credits, taken only when an answer is delivered. Puntr Pro includes
              150 credits a month and the Annual Pass 50, for every PUNT AI feature: answers, match
              write-ups, past meetings, PuntPicks drafts, slip photos and slip analysis. The same
              monthly credits also pay for full Story Mode episodes and Face-Off entries in Fantasy
              Arena. Monthly credits are used first, renew on your plan date and do not carry over.
              When they run out, or without Pro, Pay-As-You-Go credits are used and the price is
              shown for you to confirm first. Up to 100 PUNT AI requests a day are allowed, to stop
              automated use. From 24 December 2026, confirmed 18+ members get 6 credits (3 answers)
              once, after their first pick; they have no cash value. [attorney review] Free Founding
              Member monthly credits are used before other credits, and paid from them a PUNT AI
              answer or match write-up costs 3 credits. Answers are generated by AI, can be wrong or
              out of date, and are not betting tips, staking advice or financial advice. PUNT AI is
              closed during a break or self-exclusion. A match write-up is a researched AI summary
              of one upcoming football match. Unlocking it uses 2 credits. You are charged only when
              there is a write-up to show, and it stays unlocked for you for that match. Where Puntr
              has no recorded meeting between two teams, PUNT AI can look up to their last five past
              meetings for 2 credits. A score is shown only when two different publications print it
              with its date; if none is confirmed, nothing is charged. Past meetings are information
              only: they are never used to settle a pick, and they can be incomplete. One write-up
              is shared by everyone who unlocks it, may be refreshed before kick-off, and shows when
              it was researched. [attorney review] From 19 December 2026, the write-up for every
              Betway Premiership match is a free PUNT AI preview: anyone can read it on the match
              page, it costs no credits. Puntr writes it ahead of kick-off from the teams,
              competition and date only. [attorney review] In a match&apos;s Deep Analytics,
              signed-in members also see a Confidence Score, an Algorithmic Read and a short model
              analysis for upcoming football matches. Puntr calculates them from recorded results
              with a fixed method, not AI. The score shows how strongly those results point one way,
              not the chance of being right. They are not betting tips or advice. [attorney review]
              PuntPicks is a PUNT AI feature that drafts a football pick for fixtures you choose (or
              Today&apos;s top 5, or random upcoming fixtures) from recorded results and, for Deep
              drafts, cited research. Its price per fixture is shown before you run it, and you are
              charged only when your drafts are delivered, never for a failed run. A draft is not a
              pick: nothing is placed unless you review it and lock it at the odds shown, and a
              locked pick follows the same rules, kick-off cut-off and permanent pick log as any
              other pick. Locked picks carry a small &quot;PuntPicks&quot; tag, count on the
              leaderboards like other picks, and are not betting tips or advice. Puntr never places
              bets. PuntPicks is closed during a break or self-exclusion and is for members who have
              confirmed they are 18 or older. [attorney review]
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">11. User Conduct & Prohibited Activities</h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">You agree not to:</p>
            <ul className="mb-3 ml-5 list-disc space-y-1 text-muted-foreground">
              <li>Use the Service for any illegal purpose or in violation of South African law</li>
              <li>Share content that is offensive, defamatory, or infringes on others' rights</li>
              <li>Manipulate predictions, odds, or PuntPoints through automated means or bots</li>
              <li>Create multiple accounts to abuse rewards or referral programs</li>
              <li>Impersonate others or provide false information</li>
              <li>Attempt to gain unauthorised access to the Service or other users' accounts</li>
              <li>Interfere with or disrupt the Service's operation</li>
              <li>Scrape, mine, or harvest data from the platform</li>
              <li>Share or encourage gambling by persons under 18</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">12. Responsible Gambling</h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              Puntr is committed to promoting responsible gambling. We encourage all users to:
            </p>
            <ul className="mb-3 ml-5 list-disc space-y-1 text-muted-foreground">
              <li>Bet only what you can afford to lose</li>
              <li>Never chase losses</li>
              <li>Take regular breaks from betting</li>
              <li>Seek help if gambling becomes a problem</li>
            </ul>
            <p className="leading-relaxed text-muted-foreground">
              <strong>Help Resources:</strong> National Responsible Gambling Programme:{" "}
              <span className="font-semibold">0800 006 008</span> (toll-free)
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">13. Intellectual Property</h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              All content, features, and functionality of the Service, including but not limited to
              text, graphics, logos, icons, images, audio clips, and software, are the exclusive
              property of Gravitas Industries (Pty) Ltd and are protected by South African and
              international copyright, trademark, and other intellectual property laws.
            </p>
            <p className="leading-relaxed text-muted-foreground">
              You may not reproduce, distribute, modify, create derivative works, or exploit any
              part of the Service without our express written permission.
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              <strong>League logos, headlines and statistics:</strong> League and club logos, such
              as the Betway Premiership logo, belong to their owners and are shown only to identify
              the competition; their use does not mean the owner endorses Puntr. The Betway
              Premiership hub shows recent headlines from third-party news sites: Puntr shows only
              the headline, the site&apos;s name, the date and a link, and the article opens on the
              publisher&apos;s own site. Puntr does not write, check or endorse those articles.
              League statistics on the hub (goals scored and conceded per team, top scorers, award
              winners and past champions) come from the league table Puntr already shows and from
              the official sources named beside each list. They are for information only, may be out
              of date or contain errors, and are not betting tips or advice. [attorney review]
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">14. User-Generated Content</h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              By posting predictions, comments, or other content on Puntr, you grant us a
              non-exclusive, worldwide, royalty-free license to use, reproduce, modify, and display
              such content in connection with the Service.
            </p>
            <p className="leading-relaxed text-muted-foreground">
              Predictions are a public, permanent record. The licence continues for the anonymised
              record after you delete your account, as described in our Privacy Policy.
            </p>
            <p className="leading-relaxed text-muted-foreground">
              You represent that you own or have the necessary rights to all content you submit and
              that such content does not violate any third-party rights or applicable laws.
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              <strong>Messages (from 25 December 2026):</strong> direct messages are off until you
              switch them on in Account &gt; Privacy, and work only when the other member has
              switched them on too. They are open between Puntr Pro members and members whose
              Tipster Support is active, and between members of the same Mini-League. Both of you
              must be 18 or older and not on a break, suspended or banned. Messages are text only,
              up to 1,000 characters, with limits on how many you can send. You may not use them to
              harass, threaten or impersonate anyone, to send sexual or unlawful content, to offer
              or arrange bets, to promote a bookmaker or to share links or contact details, and we
              block some of this automatically. You can mute, block or report a member at any time.
              When you report a message we keep a copy and our team reads it. Our admin screens show
              our team reported messages only. If three different members report someone within
              seven days, their messages are paused for seven days automatically, and we may pause
              them for 7, 30 or 90 days or close the account. We tell the member how long the pause
              lasts and how to contact support, never who reported them. Messages are deleted 90
              days after they were sent. A message is the view of the member who sent it, not of
              Puntr, and is not advice [attorney review].
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">15. Disclaimer of Warranties</h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND,
              EITHER EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF MERCHANTABILITY,
              FITNESS FOR A PARTICULAR PURPOSE, OR NON-INFRINGEMENT.
            </p>
            <p className="leading-relaxed text-muted-foreground">
              Puntr does not guarantee that the Service will be uninterrupted, error-free, or
              secure. We do not warrant the accuracy, completeness, or reliability of predictions,
              odds, or other information provided.
            </p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              <strong>Third-party prediction-market data:</strong> Puntr may display publicly
              accessible, read-only market prices and related probability indicators supplied by
              Polymarket for informational comparison. These are prediction-market prices, not
              bookmaker quotes, offers to place a bet, or recommendations. Prices, liquidity and
              availability can change or be incomplete. Puntr does not execute trades, place orders,
              hold wallets or facilitate transactions on Polymarket. Polymarket is an independent
              third-party source and does not sponsor or endorse Puntr.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">16. Limitation of Liability</h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              TO THE MAXIMUM EXTENT PERMITTED BY SOUTH AFRICAN LAW, GRAVITAS INDUSTRIES (PTY) LTD
              SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE
              DAMAGES, INCLUDING BUT NOT LIMITED TO LOSS OF PROFITS, DATA, OR OTHER INTANGIBLE
              LOSSES ARISING FROM:
            </p>
            <ul className="mb-3 ml-5 list-disc space-y-1 text-muted-foreground">
              <li>Your use or inability to use the Service</li>
              <li>Betting losses incurred through third-party platforms</li>
              <li>Unauthorised access to or alteration of your account or data</li>
              <li>Errors or inaccuracies in odds, predictions, or other content</li>
              <li>Actions of third-party bookmakers or payment providers</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">17. Indemnification</h2>
            <p className="leading-relaxed text-muted-foreground">
              You agree to indemnify, defend, and hold harmless Gravitas Industries (Pty) Ltd, its
              officers, directors, employees, and affiliates from any claims, damages, losses,
              liabilities, and expenses (including legal fees) arising from your use of the Service
              or violation of these Terms.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">18. Termination</h2>
            <p className="leading-relaxed text-muted-foreground">
              We reserve the right to suspend or terminate your account and access to the Service at
              our sole discretion, without notice, for conduct that we believe violates these Terms,
              is harmful to other users, or is otherwise objectionable. Short of that, we may warn
              you, pause features such as posting picks or sending PuntPoints for a period, or
              suspend the account for a period. We tell you in your notifications, and by email for
              warnings where we think it is needed. [attorney review] You may delete your account at
              any time from your account page, or by contacting support.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">19. Governing Law & Dispute Resolution</h2>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              These Terms are governed by and construed in accordance with the laws of the Republic
              of South Africa. Any disputes arising from these Terms or your use of the Service
              shall be subject to the exclusive jurisdiction of the courts of South Africa.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-3 text-xl font-semibold">20. Changes to Terms</h2>
            <p className="leading-relaxed text-muted-foreground">
              We may update these Terms from time to time. We will notify you of material changes by
              posting the updated Terms on our website and updating the "Last Updated" date. Your
              continued use of the Service after changes constitutes acceptance of the updated
              Terms.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold">21. Contact Information</h2>
            <p className="leading-relaxed text-muted-foreground">
              If you have questions about these Terms, please contact us at:{" "}
              <a href="mailto:support@puntr.co.za" className="font-semibold text-primary">
                support@puntr.co.za
              </a>
            </p>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
