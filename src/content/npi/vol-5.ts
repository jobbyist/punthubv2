import type { NpiIssue } from "@/lib/npi-issue";

/**
 * NO PUNT INTENDED. Vol. 5, Bankroll Without the Myths (Money and mind). Scheduled for Fri 15 Jan 2027, 12:00 SAST,
 * as in the 5 Dec publication plan. Worked numbers are checked in issues.test.ts. Not financial advice.
 */
export const VOL_5: NpiIssue = {
  volume: 5,
  slug: "vol-5-bankroll-without-the-myths",
  title: "Bankroll Without the Myths",
  subtitle:
    "Budgets, stake sizes and limits that actually hold, and why no staking plan, however clever, can beat the margin.",
  pillar: "Money and mind",
  publishedAt: "2027-01-15T12:00:00+02:00",
  byline: "The Puntr editors",
  cover: "/npi/vol-5-cover.png",
  coverAlt:
    "NO PUNT INTENDED. Vol. 5 magazine cover. The headline reads Bankroll Without Myths, with Budget First and cover lines for budgets, flat stakes, limits and staking myths. 18+.",
  shareImage: "/npi/vol-5-share.png",
  pdfPath: "vol-5-bankroll-without-the-myths.pdf",
  audioUrl: null,
  seoTitle: "Betting budgets and stakes, without the myths | NO PUNT INTENDED.",
  seoDescription:
    "NO PUNT INTENDED. Vol. 5: set a betting budget before payday, keep stakes small and steady, use limits that hold, and see why doubling up can't beat the margin. 18+.",
  editorNote: [
    "January is the month of budgets. Payday has come and gone, the festive spending is on the card statement, and a lot of people promise themselves they'll be more careful this year.",
    "If you bet, this issue is about the money side, explained without jargon. Bankroll is just a word for the money you've set aside for betting. We'll cover how to set it, how big each stake should be, the limits that keep it in place, and the staking plans that sound clever but can't change the maths.",
    "None of this makes betting a way to make money: the margin from Vol. 1 is still there. It's about keeping betting a small, planned part of your entertainment. You must be 18 or older to bet.",
  ],
  sections: [
    {
      id: "budget-first",
      kicker: "01 · Budget first",
      title: "Set the number before matchday",
      standfirst: "The best time to decide how much to spend is when nothing is kicking off.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-5-s1.png",
          alt: "Section card: budget first. Decide a monthly amount you can afford to lose, after bills and savings, and set it before payday.",
        },
        {
          type: "p",
          text: "A betting budget is the amount you're comfortable losing in a month, decided in advance. Work it out after rent, food, transport, debt repayments and savings, never before. If nothing is left after those, the honest budget is zero.",
        },
        {
          type: "p",
          text: "Treat the budget as the cost of entertainment, like a cinema ticket or a stadium seat. Money spent on a night out doesn't come back either, and that's fine because you planned it. The same goes for betting: if the budget is spent, the month is done.",
        },
        {
          type: "callout",
          tone: "key",
          title: "A budget that works",
          items: [
            "It's set before payday, not on matchday.",
            "It comes from money left after bills and savings.",
            "Losing all of it wouldn't change your month.",
            "It's written down, or better, enforced by a deposit limit.",
          ],
        },
        {
          type: "feature",
          feature: "responsiblePlay",
          text: "Puntr's Responsible Play page explains deposit limits, breaks and self-exclusion, and where to get free, confidential help.",
        },
      ],
    },
    {
      id: "stake-size",
      kicker: "02 · Stake size",
      title: "Small, steady stakes last longer",
      standfirst: "How much you put on each bet matters as much as the budget itself.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-5-s2.png",
          alt: "Section card: with a R1,000 budget, stakes of R20 give you 50 bets. Stakes of R250 give you four.",
        },
        {
          type: "p",
          text: "Say your monthly budget is **R1,000**. With stakes of **R20**, that's 50 bets: enough to enjoy a month of matches. With stakes of **R250**, it's four. One bad weekend and the month is over by the 10th.",
        },
        {
          type: "p",
          text: "Many careful bettors use **flat stakes**: the same small amount on every bet, often 1% to 2% of the monthly budget. It doesn't make anyone win more. What it does is stop one result from deciding your month, and it makes your record easy to read, because every pick counts the same.",
        },
        {
          type: "table",
          caption: "A R1,000 monthly budget at different stake sizes",
          head: ["Stake", "Share of budget", "Bets in the budget"],
          rows: [
            ["R10", "1%", "100"],
            ["R20", "2%", "50"],
            ["R100", "10%", "10"],
            ["R250", "25%", "4"],
          ],
        },
      ],
    },
    {
      id: "the-margin",
      kicker: "03 · The margin",
      title: "What the margin costs over a month",
      standfirst: "Every stake pays a small share to the bookmaker, win or lose.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-5-s3.png",
          alt: "Section card: in a 105.7% market, about R94.60 of every R100 staked comes back on average. Forty R20 bets cost about R43 in margin.",
        },
        {
          type: "p",
          text: "Vol. 1 showed that a typical football market adds up to about **105.7%**, so on average about **R94.60** of every **R100** staked comes back. The rest is the bookmaker's share. It's small on one bet, and it adds up over many.",
        },
        {
          type: "p",
          text: "Forty bets of R20 is **R800** staked over a month. At that margin, the average cost is about **R43**. Some months you'll be up and some down, but over time the margin is the part you pay every month. That's why a budget is the cost of entertainment, not an investment.",
        },
        {
          type: "quote",
          text: "No staking plan changes the margin. It only changes how fast you meet it.",
        },
        {
          type: "feature",
          feature: "matchday",
          text: "Love calling matches? Predictions in the Matchday Hub are free, lock at kick-off and are graded on the real result.",
        },
      ],
    },
    {
      id: "limits",
      kicker: "04 · Limits",
      title: "Limits that hold when you don't",
      standfirst: "Good intentions fade on a bad Saturday. Limits you set in advance don't.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-5-s4.png",
          alt: "Section card: limits that hold. Deposit limits, time limits, loss limits and reality checks, set while you're calm.",
        },
        {
          type: "p",
          text: "Licensed South African bookmakers let you set limits on your account. Set them on a calm day, so they're in place on the day you'd rather not have them. At many bookmakers, raising a limit takes a while to come into effect, which is the point.",
        },
        {
          type: "list",
          ordered: true,
          items: [
            "**Deposit limit.** A cap on how much you can deposit each day, week or month. Match it to your budget.",
            "**Loss limit.** Where offered, a cap on how much you can lose in a period.",
            "**Time limit or reality check.** A reminder, or a stop, after a set time logged in.",
            "**Breaks and self-exclusion.** Time away when you need it, for a day or much longer.",
          ],
        },
        {
          type: "callout",
          tone: "try",
          title: "Do it this week",
          items: [
            "Set a monthly deposit limit that matches your budget.",
            "Turn on reality checks if your bookmaker offers them.",
            "Put the helpline number in your phone: 0800 006 008.",
          ],
        },
      ],
    },
    {
      id: "staking-myths",
      kicker: "05 · Doubling up",
      title: "Why doubling up after a loss can't win",
      standfirst: "The most famous staking plan is also one of the most dangerous.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-5-s5.png",
          alt: "Section card: doubling up from R10, six losses in a row have cost R630, and the next stake is R640, all to win back R10.",
        },
        {
          type: "p",
          text: "The plan sounds simple: bet R10 at even money. If it loses, double the stake, so one win gets everything back plus R10. It feels safe, because surely you can't lose forever.",
        },
        {
          type: "p",
          text: "You don't have to lose forever. Six losses in a row is enough. Stakes of R10, R20, R40, R80, R160 and R320 add up to **R630** gone, and the plan now asks for **R640** on the next bet, all to win back R10. At 50/50 odds, six losses in a row happen about **1 time in 64** runs, and a season holds many runs.",
        },
        {
          type: "table",
          caption: "Doubling up from R10 after each loss",
          head: ["Losses in a row", "Lost so far", "Next stake"],
          rows: [
            ["1", "R10", "R20"],
            ["3", "R70", "R80"],
            ["5", "R310", "R320"],
            ["6", "R630", "R640"],
          ],
        },
        {
          type: "p",
          text: "The plan wins small amounts often and loses big amounts rarely, and the margin is taken off every stake along the way. It doesn't beat the maths; it hides it until the losing run arrives.",
        },
      ],
    },
    {
      id: "warning-signs",
      kicker: "06 · Money and mind",
      title: "When the budget stops working",
      standfirst: "Budgets are for people in control. Here's how to tell if that's slipping.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-5-s6.png",
          alt: "Section card: when the budget stops working. Topping up, chasing losses, borrowing and hiding it are signs to stop and talk to someone.",
        },
        {
          type: "callout",
          tone: "care",
          title: "Signs worth taking seriously",
          items: [
            "You top up the budget in the middle of the month.",
            "You bet bigger to win back what you lost.",
            "You use money meant for bills, or borrow to bet.",
            "You hide how much you bet from people close to you.",
            "If any of these sound familiar, call the National Responsible Gambling Programme on 0800 006 008. It's free and confidential.",
          ],
        },
        {
          type: "p",
          text: "None of these makes someone a bad person. They're signals that the plan has stopped doing its job. A break, a lower limit or a conversation with someone you trust can reset things. You can take a break or self-exclude any time from [Responsible play](/responsible-play).",
        },
        {
          type: "feature",
          feature: "leagues",
          text: "Want the fun of calling every match without spending a cent? Start a free Mini-League with your mates and keep score all season.",
        },
      ],
    },
    {
      id: "myths",
      kicker: "07 · Myth check",
      title: "Three bankroll myths",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-5-s7.png",
          alt: "Section card: three bankroll myths, checked. Bigger stakes don't fix a bad run, systems don't beat the margin, and a bonus isn't free money.",
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: a bigger stake will win it back faster",
          items: [
            "Bigger stakes make losses bigger too. The margin is the same share of every stake, large or small.",
          ],
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: the right staking system beats the bookmaker",
          items: [
            "Staking plans change when you win and lose, not whether the margin is paid. No plan turns a market that adds up to more than 100% in your favour.",
          ],
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: bonus money is free money",
          items: [
            "Most bonuses come with play-through rules that require you to bet several times the bonus. Read the terms, and count bonus play inside your budget.",
          ],
        },
      ],
    },
  ],
  quiz: [
    {
      question:
        "Your monthly budget is R1,500 and you use flat stakes of 2%. How much is each stake?",
      answer: "R30. 2% of R1,500 is R30, which gives you 50 bets in the month.",
    },
    {
      question:
        "Doubling up from R10, how much has gone after five losses in a row, and what's the next stake?",
      answer: "R310 is gone: R10 + R20 + R40 + R80 + R160. The next stake is R320.",
    },
    {
      question: "When is the best time to set a deposit limit?",
      answer:
        "On a calm day, before payday and before matchday, so it's in place when you need it.",
    },
  ],
  glossary: [
    {
      term: "Bankroll",
      meaning: "The money set aside for betting, separate from money for bills and savings.",
    },
    {
      term: "Flat stakes",
      meaning: "Putting the same small amount on every bet.",
    },
    {
      term: "Deposit limit",
      meaning: "A cap you set with a bookmaker on how much you can deposit in a period.",
    },
    {
      term: "Chasing losses",
      meaning: "Betting more, or more often, to try to win back money already lost.",
    },
    {
      term: "Doubling up",
      meaning: "Doubling the stake after every loss. Also called the Martingale.",
    },
    {
      term: "Play-through",
      meaning: "How many times a bonus must be bet before it can be withdrawn.",
    },
  ],
  next: {
    volume: 6,
    title: "Expected Goals (xG) Explained",
    body: "What xG measures, what it misses, and how to use it without pretending it predicts the score.",
  },
};
