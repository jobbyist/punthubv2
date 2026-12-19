import type { NpiIssue } from "@/lib/npi-issue";

/**
 * NO PUNT INTENDED. Vol. 4, No Such Thing as a Lock: How to Judge a Tipster (Data and integrity). Scheduled for
 * Fri 8 Jan 2027, 12:00 SAST, as in the 5 Dec publication plan. Worked numbers are checked in issues.test.ts.
 * Illustrative tipsters only: no real person, account or service is named.
 */
export const VOL_4: NpiIssue = {
  volume: 4,
  slug: "vol-4-no-such-thing-as-a-lock",
  title: "No Such Thing as a Lock",
  subtitle:
    "How to judge a tipster: why a hot streak tells you little, why the prices they took matter as much as their wins, and why a time-stamped record beats a screenshot.",
  pillar: "Data and integrity",
  publishedAt: "2027-01-08T12:00:00+02:00",
  byline: "The Puntr editors",
  cover: "/npi/vol-4-cover.png",
  coverAlt:
    "NO PUNT INTENDED. Vol. 4 magazine cover. The headline reads No Such Thing as a Lock, with a 12-3 streak and cover lines for sample size, hit rate at short prices, receipts and red flags. 18+.",
  shareImage: "/npi/vol-4-share.png",
  pdfPath: "vol-4-no-such-thing-as-a-lock.pdf",
  audioUrl: null,
  seoTitle: "How to judge a tipster: sample size, prices and records | NO PUNT INTENDED.",
  seoDescription:
    "NO PUNT INTENDED. Vol. 4: why a hot streak proves little, how short prices hide losses, and how to check a tipster's record before you trust it. 18+.",
  editorNote: [
    "Every weekend someone posts a winning slip and calls the next one a lock. Screenshots of green ticks travel fast. The losing slips rarely get posted at all.",
    "This issue is about judging any tipster fairly, including the one in your own head. We'll look at how many picks it takes before a record means anything, why the prices someone took matter as much as how often they won, and what makes a record trustworthy in the first place.",
    "There are no locks in football. Nothing here is a tip, and nothing here makes betting a way to make money. You must be 18 or older to bet, and only ever with money you can afford to lose.",
  ],
  sections: [
    {
      id: "streaks",
      kicker: "01 · The streak",
      title: "Why 12 out of 15 proves less than it looks",
      standfirst: "Give enough people a coin and some of them will look like geniuses.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-4-s1.png",
          alt: "Section card: if 1,000 people each call 15 coin tosses, about 18 of them get 12 or more right by luck alone.",
        },
        {
          type: "p",
          text: "Imagine 1,000 people each calling 15 coin tosses. Nobody has any skill: every call is a pure 50/50. How many of them get at least 12 right? The maths says about **1.8%**, so roughly **18 people** out of 1,000 finish 12-3 or better by luck alone.",
        },
        {
          type: "p",
          text: "Now imagine those 18 each start a tips channel. Their records are real, and they're impressive. They also tell you nothing about the next 15 calls. That's the trap with streaks: the people we hear about are the ones the dice favoured, and we never see the hundreds who went 7-8.",
        },
        {
          type: "quote",
          text: "A streak tells you what happened. It doesn't tell you why.",
        },
        {
          type: "feature",
          feature: "leaderboards",
          text: "Puntr's leaderboards rank members on their whole graded record, not their best week, so a hot streak can't hide a cold season.",
        },
      ],
    },
    {
      id: "sample-size",
      kicker: "02 · Sample size",
      title: "How many picks before a record means something?",
      standfirst: "More than most people think. A few dozen picks leave a lot of room for luck.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-4-s2.png",
          alt: "Section card: with 20 picks at even chances, luck alone can move the hit rate from about 28% to 72%. With 400 picks the range shrinks to about 45% to 55%.",
        },
        {
          type: "p",
          text: "The fewer picks in a record, the more luck can swing it. Take someone whose picks are all true 50/50 calls. Over **20 picks**, luck alone will usually leave their hit rate somewhere between about **28% and 72%**. Over **100 picks**, the usual range narrows to about **40% to 60%**. Over **400 picks**, it's about **45% to 55%**.",
        },
        {
          type: "table",
          caption: "Where luck alone usually leaves a 50/50 record (about 95% of the time)",
          head: ["Picks", "Usual range of hit rate"],
          rows: [
            ["20", "28% to 72%"],
            ["100", "40% to 60%"],
            ["400", "45% to 55%"],
          ],
        },
        {
          type: "p",
          text: "So a 65% hit rate over 20 picks is well inside what luck produces. The same 65% held over several hundred picks, made the same way and recorded before kick-off, is much harder to explain away. Patience is the only honest test.",
        },
        {
          type: "callout",
          tone: "key",
          title: "A quick rule of thumb",
          items: [
            "Under 50 picks: treat the record as a story, not evidence.",
            "A few hundred picks: the record starts to say something.",
            "Always ask how the picks were chosen, and whether any were left out.",
          ],
        },
      ],
    },
    {
      id: "hit-rate-and-price",
      kicker: "03 · The price matters",
      title: "Winning 70% of the time can still lose money",
      standfirst: "A hit rate means nothing until you know the prices behind it.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-4-s3.png",
          alt: "Section card: 70 wins from 100 picks at a price of 1.30 returns R910 for R1,000 staked. Short prices need a very high hit rate.",
        },
        {
          type: "p",
          text: "Remember from Vol. 1 that every price is also a chance: 100 divided by the price. A price of **1.30** implies about **76.9%**. So a tipster who only picks heavy favourites at 1.30 needs to be right more than three times in four just to stand still.",
        },
        {
          type: "p",
          text: "Say they make 100 picks at 1.30 with R10 on each, and 70 come in. That sounds excellent. But 70 winners × R13 is **R910** back for **R1,000** staked: a loss of R90, even with a 70% hit rate. Another tipster who wins 40% of the time at prices of 3.00 gets **R1,200** back from the same R1,000. The lower hit rate did better, because of the prices.",
        },
        {
          type: "table",
          caption: "Two illustrative records, 100 picks of R10 each",
          head: ["Tipster", "Hit rate", "Price", "Back for R1,000"],
          rows: [
            ["A", "70%", "1.30", "R910"],
            ["B", "40%", "3.00", "R1,200"],
          ],
        },
        {
          type: "p",
          text: "Neither record proves skill on its own: both could be luck over 100 picks. The point is that a hit rate without prices is half a record. Ask for both, every time.",
        },
        {
          type: "feature",
          feature: "slips",
          text: "Turn a bookmaker slip into tracked Puntr picks, so the prices you took are kept next to every result.",
        },
      ],
    },
    {
      id: "receipts",
      kicker: "04 · Receipts",
      title: "Screenshots versus time-stamped records",
      standfirst: "A record is only as honest as the way it was kept.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-4-s4.png",
          alt: "Section card: a screenshot shows one slip someone chose to share. A time-stamped record shows every pick, locked before kick-off.",
        },
        {
          type: "p",
          text: "A screenshot shows one slip that someone chose to share, after they knew the result. It can't show the slips they didn't post, and it can't prove when the pick was made. That's why a wall of green ticks says very little about how good someone really is.",
        },
        {
          type: "p",
          text: "A trustworthy record has three things: **every** pick is in it, each pick was **locked before kick-off**, and each was **graded on the real result** by someone other than the tipster. Anything less leaves room to edit the past, even without meaning to.",
        },
        {
          type: "callout",
          tone: "key",
          title: "What a trustworthy record shows",
          items: [
            "Every pick, including the misses.",
            "The time each pick was made, before kick-off.",
            "The price available at the time, not the best price found later.",
            "Results graded automatically, not typed in by the tipster.",
          ],
        },
        {
          type: "feature",
          feature: "tipsterSupport",
          text: "Every tipster on Puntr has a public, auto-graded record. Back the ones whose numbers hold up, not the ones with the loudest screenshots.",
        },
      ],
    },
    {
      id: "red-flags",
      kicker: "05 · Red flags",
      title: "Six signs a tipster is selling hope",
      standfirst: "Some warning signs are easy to spot once you know them.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-4-s5.png",
          alt: "Section card: six red flags, including the word lock, promises of certain wins, no full record and pressure to pay now.",
        },
        {
          type: "list",
          ordered: true,
          items: [
            "**The word lock, or promises of certain wins.** Nothing in football is certain.",
            "**Only winning slips are shown.** Ask where the losing ones are.",
            "**No prices in the record.** Without prices, a hit rate can hide losses.",
            "**Pressure to pay now.** Countdowns and limited spots are sales tactics, not evidence.",
            "**Fixed-match or inside-information claims.** At best a scam, at worst a crime.",
            "**Advice to chase losses or borrow money.** No honest tipster tells you to do either.",
          ],
        },
        {
          type: "callout",
          tone: "care",
          title: "If you've already paid",
          items: [
            "Stop paying for tips that rely on any of the signs above.",
            "Never send money or ID documents to someone who contacts you about tips out of the blue.",
            "If betting has started to cost more than you planned, call the National Responsible Gambling Programme on 0800 006 008. It's free and confidential.",
          ],
        },
      ],
    },
    {
      id: "judge-yourself",
      kicker: "06 · The mirror",
      title: "Judge your own picks the same way",
      standfirst: "The most important tipster to judge fairly is you.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-4-s6.png",
          alt: "Section card: judge your own picks like a tipster. Record every pick before kick-off, note the price and wait for a big sample.",
        },
        {
          type: "p",
          text: "Everything in this issue applies to your own picks too. Most of us remember our best calls and forget the rest, as Vol. 3 explained. A fair look at your own record needs every pick, the price at the time, and enough picks to mean something.",
        },
        {
          type: "list",
          ordered: true,
          items: [
            "Make your picks in the [Matchday Hub](/discover) before kick-off, so they lock.",
            "Note the price, so your hit rate can be read against it.",
            "Wait for a few hundred picks before deciding you're good, or bad.",
            "Compare yourself with friends over a whole season, not one weekend.",
          ],
        },
        {
          type: "feature",
          feature: "duels",
          text: "Think your read on a match is better than a friend's? Settle it with a Duel, graded on the real result.",
        },
      ],
    },
    {
      id: "myths",
      kicker: "07 · Myth check",
      title: "Three tipster myths",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-4-s7.png",
          alt: "Section card: three tipster myths, checked. A high hit rate isn't enough, a paid tip isn't better by default, and there are no locks.",
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: a high hit rate means a good tipster",
          items: ["Not without the prices. 70% at 1.30 still loses, as section 3 shows."],
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: paid tips must be better than free ones",
          items: [
            "A price tag isn't evidence. Judge every tipster by a full, time-stamped record, whatever they charge.",
          ],
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: some games are locks",
          items: [
            "Even a price of 1.10 implies about a 1 in 11 chance of losing. Upsets happen every weekend.",
          ],
        },
      ],
    },
  ],
  quiz: [
    {
      question: "A tipster won 70 of 100 picks, all at 1.30, with R10 on each. What came back?",
      answer: "R910 for R1,000 staked: 70 × R13. A 70% hit rate still lost R90.",
    },
    {
      question: "Someone went 12-3 over 15 picks. Is that enough to call them skilled?",
      answer:
        "No. Even with pure 50/50 guesses, about 18 in every 1,000 people manage 12 or more out of 15.",
    },
    {
      question: "What are the three things a trustworthy record needs?",
      answer:
        "Every pick, each locked before kick-off, and each graded on the real result by someone other than the tipster.",
    },
  ],
  glossary: [
    {
      term: "Tipster",
      meaning: "Someone who shares predictions, free or paid, for others to follow.",
    },
    {
      term: "Sample size",
      meaning: "How many picks a record is based on. The bigger it is, the less luck can explain.",
    },
    {
      term: "Hit rate",
      meaning: "The share of picks that came in: picks right divided by picks made.",
    },
    {
      term: "Return",
      meaning: "What comes back from all the stakes in a record, compared with what was staked.",
    },
    {
      term: "Survivorship bias",
      meaning: "Seeing only the people or slips that succeeded, because the rest are never shown.",
    },
    {
      term: "Time-stamped",
      meaning: "Recorded with the exact time it was made, so it can be checked against kick-off.",
    },
  ],
  next: {
    volume: 5,
    title: "Bankroll Without the Myths",
    body: "Budgets, stake sizes and limits that hold, and why no staking plan can beat the margin.",
  },
};
