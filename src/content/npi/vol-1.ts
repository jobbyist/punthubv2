import type { NpiIssue } from "@/lib/npi-issue";

/**
 * NO PUNT INTENDED. Vol. 1, Odds Decoded (Betting literacy pillar). Planned for 18 Dec 2026 in the 5 Dec publication
 * plan; written and published 19 Dec 2026. Every worked number is checked in `src/content/npi/vol-1.test.ts`.
 * All prices are illustrative, never a real match or a real bookmaker's price.
 */
export const VOL_1: NpiIssue = {
  volume: 1,
  slug: "vol-1-odds-decoded",
  title: "Odds Decoded",
  subtitle:
    "How betting odds really work: what a price says, what it hides, and why likely isn't the same as a good price.",
  pillar: "Betting literacy",
  publishedAt: "2026-12-19T14:00:00+02:00",
  byline: "The Puntr editors",
  cover: "/npi/vol-1-cover.png",
  coverAlt:
    "NO PUNT INTENDED. Vol. 1 magazine cover. The headline reads Odds Decoded, with a large price of 2.10 shown as a 47.6% chance, and cover lines for the margin, accumulators and a myth check. 18+.",
  shareImage: "/npi/vol-1-share.png",
  pdfPath: "vol-1-odds-decoded.pdf",
  audioUrl: null,
  seoTitle: "Odds Decoded: how betting odds work | NO PUNT INTENDED.",
  seoDescription:
    "NO PUNT INTENDED. Vol. 1 explains decimal odds, implied probability and the bookmaker's margin in plain language, with worked examples. Free to read. 18+.",
  editorNote: [
    "Welcome to NO PUNT INTENDED., Puntr's guide for South African football fans who want to understand the game before they call it. Every volume takes one idea, explains it without jargon, and leaves you with something you can use on matchday.",
    "We start with the number everyone sees and few people read properly: the price. By the end of this issue you'll be able to turn any decimal price into a chance in your head, spot the margin a bookmaker builds into every market, and tell the difference between a likely result and a good price.",
    "None of this is betting advice, and nothing here makes anyone a winner. Understanding odds is about seeing sport more clearly. If you bet, do it for fun, with money you can afford to lose. You must be 18 or older.",
  ],
  sections: [
    {
      id: "the-number",
      kicker: "01 · The basics",
      title: "The number on the screen",
      standfirst:
        "A decimal price tells you what comes back if a result happens. That's all it promises.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-1-s1.png",
          alt: "Section card: a stake of R100 at a price of 2.10 returns R210 if it wins, which is R110 profit and the R100 stake back.",
        },
        {
          type: "p",
          text: "South African bookmakers show prices as decimal odds, like 2.10 or 3.30. The rule behind them is short: **your stake times the price is what comes back if the result happens**. The stake is included in that number.",
        },
        {
          type: "p",
          text: "Take a home win priced at 2.10. A R100 stake returns R210 if the home side wins: your R100 back plus R110 profit. If the result doesn't happen, the R100 is gone. There is no partial return for coming close.",
        },
        {
          type: "table",
          caption: "What a R100 stake returns at different prices, if the result happens",
          head: ["Price", "Comes back", "Of which profit"],
          rows: [
            ["1.25", "R125", "R25"],
            ["2.00", "R200", "R100"],
            ["2.10", "R210", "R110"],
            ["4.00", "R400", "R300"],
            ["10.00", "R1,000", "R900"],
          ],
        },
        {
          type: "p",
          text: "That's the part most people already know. The more useful part is hidden in the same number: **every price is also a chance, in disguise**.",
        },
      ],
    },
    {
      id: "price-to-probability",
      kicker: "02 · The conversion",
      title: "From price to probability",
      standfirst: "Divide 100 by the price and you have the chance the price is built on.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-1-s2.png",
          alt: "Section card: 100 divided by the price gives the implied chance. A price of 2.10 is a 47.6% chance and 4.00 is 25%.",
        },
        {
          type: "p",
          text: 'A price of 2.00 pays double your stake. That would be a fair deal on a coin toss, where each side has a 50% chance. So a price of 2.00 says "about 50%". The same logic works for every price: **100 divided by the price is the implied probability**, the chance the price is built on.',
        },
        {
          type: "p",
          text: "At 2.10 that's 100 ÷ 2.10 = 47.6%. At 4.00 it's 25%. At 1.25 it's 80%. You don't need a calculator for most of these once you know a few anchors.",
        },
        {
          type: "table",
          caption: "Common prices and the chance each one implies",
          head: ["Price", "Implied chance", "Roughly"],
          rows: [
            ["1.25", "80.0%", "4 in 5"],
            ["1.50", "66.7%", "2 in 3"],
            ["2.00", "50.0%", "a coin toss"],
            ["2.10", "47.6%", "just under half"],
            ["3.00", "33.3%", "1 in 3"],
            ["4.00", "25.0%", "1 in 4"],
            ["10.00", "10.0%", "1 in 10"],
          ],
        },
        {
          type: "feature",
          feature: "tools",
          text: "Want a second opinion on a match before you work out the chances? Ask PUNT AI, or turn a slip into tracked picks, in the Puntr toolkit.",
        },
        {
          type: "callout",
          tone: "key",
          title: "Three shortcuts worth remembering",
          items: [
            '2.00 is the line: below it the price says "more likely than not", above it "less likely than not".',
            "Double the price and you halve the chance: 2.00 is 50%, 4.00 is 25%, 8.00 is 12.5%.",
            'A price of 10.00 doesn\'t mean "never". It means about once in every ten tries.',
          ],
        },
        { type: "h3", text: "Other formats you'll see" },
        {
          type: "p",
          text: "Some UK sites use fractional odds and American sites use plus and minus numbers. They describe the same thing. Fractional 11/10 means R11 profit for every R10 staked, which is a decimal price of 2.10 (add 1 to the fraction). American +110 means R110 profit on R100, also 2.10. American −150 means you stake R150 to make R100 profit, which is about 1.67.",
        },
      ],
    },
    {
      id: "the-margin",
      kicker: "03 · The hidden cut",
      title: "The margin hiding in every market",
      standfirst:
        "Add up the chances in any market and you'll get more than 100%. The extra is the bookmaker's margin.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-1-s3.png",
          alt: "Section card: home 2.10, draw 3.30 and away 3.60 add up to 105.7%. The extra 5.7 points is the bookmaker's margin.",
        },
        {
          type: "p",
          text: "A football match has three possible results: home win, draw or away win. Exactly one of them will happen, so their real chances must add up to 100%. Bookmaker prices don't. Here is an illustrative market, not a real match:",
        },
        {
          type: "table",
          caption: "An illustrative 1X2 market and what it adds up to",
          head: ["Result", "Price", "Implied chance"],
          rows: [
            ["Home win", "2.10", "47.6%"],
            ["Draw", "3.30", "30.3%"],
            ["Away win", "3.60", "27.8%"],
            ["Total", "", "105.7%"],
          ],
        },
        {
          type: "p",
          text: "The total is 105.7%, not 100%. The extra 5.7 percentage points is the **margin**, also called the overround or the vig. It's how a bookmaker makes money whatever the result: every price is a little shorter than a fair price would be.",
        },
        {
          type: "quote",
          text: "The margin isn't on one outcome. It's built into all of them, so it's there whether the favourite wins or not.",
        },
        { type: "h3", text: "Taking the margin out" },
        {
          type: "p",
          text: "To get a rough fair view, divide each implied chance by the total, 1.057. That gives about 45% for the home win, 29% for the draw and 26% for the away win, which add up to 100%. Turned back into prices, that's roughly 2.22, 3.49 and 3.81, slightly longer than what's on offer.",
        },
        {
          type: "p",
          text: "Another way to say the same thing: with a 105.7% market, for every R100 staked across all three results in proportion to the prices, about R94.60 is paid back. The rest is the bookmaker's share. This is a simple method. In practice bookmakers often put more of the margin on long shots than on favourites, so the true fair chances can differ a little.",
        },
        {
          type: "callout",
          tone: "key",
          title: "What to take from it",
          items: [
            "Every market adds up to more than 100%. The bigger the total, the bigger the margin.",
            "The margin is why most people who bet regularly lose money over time.",
            "Two-way markets, like over or under 2.5 goals, have a margin too: 1.90 and 1.90 add up to 105.3%.",
          ],
        },
      ],
    },
    {
      id: "likely-vs-good",
      kicker: "04 · The big idea",
      title: "Likely isn't the same as a good price",
      standfirst:
        "A short price tells you a result is likely. It doesn't tell you the price is worth anything.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-1-s4.png",
          alt: "Section card: a likely result and a good price are different questions. The price shows what the market thinks, not what will happen.",
        },
        {
          type: "p",
          text: "Say a strong side is 1.25 to beat a struggling one. That's an 80% implied chance. The result is likely, and everyone can see it. The price already knows. Backing it isn't clever just because the team will probably win; one time in five, roughly, it won't, and that one time costs the whole stake.",
        },
        {
          type: "p",
          text: "So a price only makes sense to you if **your honest estimate of the chance is higher than the chance the price implies**. If you think the home side wins 55% of the time and the price says 47.6%, you disagree with the market. If you think 45%, you agree with it, and the margin means you're paying for the privilege.",
        },
        {
          type: "p",
          text: "Disagreeing with the market and being right, again and again, is very hard. Prices move with team news, line-ups, weather and the weight of money, and the people setting them do this all day. That's not a reason to stop thinking about matches. It's a reason to be honest about how often your reads are right, which is exactly what a public, time-stamped record shows.",
        },
        {
          type: "quote",
          text: "The price tells you what the market thinks. It doesn't tell you what will happen.",
        },
        {
          type: "callout",
          tone: "try",
          title: "Try it without spending a cent",
          items: [
            "Before a match, write down your own chance for each result, before you look at any prices.",
            "Then convert the prices and compare. Where do you disagree, and why?",
            "After the final whistle, note who was closer. Over a season, your record tells you more than any single result.",
          ],
        },
        {
          type: "feature",
          feature: "matchday",
          text: "Write down your chance, then make your pick. It locks at kick-off, and your record shows how often your reads are right.",
        },
      ],
    },
    {
      id: "accumulators",
      kicker: "05 · The multiplier",
      title: "Accumulators: the margin multiplies too",
      standfirst: "Combining picks multiplies the prices, and it multiplies the margin with them.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-1-s5.png",
          alt: "Section card: three picks at 1.90 combine to 6.86. With fair 2.00 prices they would combine to 8.00, so the multi pays about 14% less than fair.",
        },
        {
          type: "p",
          text: "An accumulator, or multi, combines several picks into one. Every pick has to come in, and the prices are multiplied together. Three picks at 1.90 make 1.90 × 1.90 × 1.90 = 6.86.",
        },
        {
          type: "p",
          text: "Now imagine each of those picks is really a 50/50, so a fair price would be 2.00. Three fair picks would combine to 8.00. You're offered 6.86, about 14% less than fair. Add more picks and the gap grows: five picks at 1.90 make 24.76, against a fair 32.00, about 23% less.",
        },
        {
          type: "table",
          caption: "Picks at 1.90 each, against fair 2.00 prices",
          head: ["Picks", "Offered", "Fair", "Short of fair"],
          rows: [
            ["1", "1.90", "2.00", "5%"],
            ["3", "6.86", "8.00", "14%"],
            ["5", "24.76", "32.00", "23%"],
          ],
        },
        {
          type: "feature",
          feature: "slips",
          text: "Paste a multi from your bookmaker and track every leg as a Puntr pick, so you see exactly which leg let it down.",
        },
        {
          type: "p",
          text: "Big multis look exciting because the number at the bottom is large. The chance of all the picks coming in is small, and the margin taken out is bigger with every pick you add.",
        },
      ],
    },
    {
      id: "myths",
      kicker: "06 · Myth check",
      title: "Four things people get wrong about odds",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-1-s6.png",
          alt: "Section card: four myths about odds, checked. Short prices aren't safe, a losing run doesn't make a win due, and the margin is in every outcome.",
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: short odds are safe",
          items: [
            "A price of 1.25 still loses about one time in five. Short prices are likely, never certain, and the margin is still in them.",
          ],
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: a losing run means a win is due",
          items: [
            "Each match is its own event. Five losses in a row don't change the chance of the sixth. Chasing losses is how a fun hobby becomes a problem.",
          ],
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: bookmakers lose when the favourite wins",
          items: [
            "The margin sits in every result, so the bookmaker's share is built in whichever side wins.",
          ],
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: a price that moves means someone knows something",
          items: [
            "Prices move for many reasons: team news, injuries, the weather or simply where money is going. A moving price is information to think about, not a signal to follow.",
          ],
        },
      ],
    },
    {
      id: "on-puntr",
      kicker: "07 · Matchday",
      title: "Use it this weekend on Puntr",
      standfirst:
        "Puntr never takes bets. It's where you make your calls, lock them at kick-off and see how good your reads really are.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-1-s7.png",
          alt: "Section card: make your picks before kick-off, compare your chances with the market, and see your record after settlement on Puntr.",
        },
        {
          type: "list",
          ordered: true,
          items: [
            "Open the [Matchday Hub](/discover) and choose a match. Before you look at any prices, decide your own chance for each result.",
            "Make your pick. It locks at kick-off and is graded on the real result, so your record is honest.",
            "Paste or type a bookmaker slip into the [Betting Slip Converter](/slips) to track it as Puntr picks and see what each price implies.",
            "Start a free [Mini-League](/leagues) with your mates and see who reads the game best over the festive fixtures.",
          ],
        },
        {
          type: "callout",
          tone: "care",
          title: "Keep it fun",
          items: [
            "Set a budget before matchday and stick to it. Never bet money you need for anything else.",
            "Don't chase losses, and take breaks. You can take a break or self-exclude from [Responsible play](/responsible-play) at any time.",
            "If betting stops being fun, call the National Responsible Gambling Programme on 0800 006 008. It's free and confidential. 18+ only.",
          ],
        },
      ],
    },
  ],
  quiz: [
    { question: "What chance does a price of 4.00 imply?", answer: "25%. 100 ÷ 4.00 = 25." },
    {
      question: "A market is priced home 1.80, draw 3.50, away 4.50. What does it add up to?",
      answer: "About 106.3%: 55.6% + 28.6% + 22.2%. The margin is about 6.3 points.",
    },
    {
      question:
        "Two picks at 2.00 each are combined. What's the combined price, and what chance does it imply?",
      answer: "4.00, which implies 25%. Both have to come in, so the chance falls fast.",
    },
  ],
  glossary: [
    {
      term: "Decimal odds",
      meaning: "The amount returned per R1 staked if the result happens, stake included.",
    },
    {
      term: "Implied probability",
      meaning: "The chance a price is built on: 100 divided by the price.",
    },
    {
      term: "Margin (overround)",
      meaning:
        "How far a market's implied chances add up to more than 100%. It's the bookmaker's built-in share.",
    },
    {
      term: "Fair price",
      meaning: "A price with the margin taken out, where the chances add up to exactly 100%.",
    },
    {
      term: "Favourite",
      meaning: "The result with the shortest price, so the highest implied chance.",
    },
    { term: "Long shot", meaning: "A result with a long price and a low implied chance." },
    {
      term: "Accumulator (multi)",
      meaning: "Several picks combined into one. Prices multiply, and every pick must come in.",
    },
    { term: "Stake", meaning: "The amount put on a result." },
  ],
  next: {
    volume: 2,
    title: "The Festive Fixture Pile-Up",
    body: "Rotation, fatigue and crowded calendars: how a busy December changes team selection, and how to adjust a prediction without over-reacting.",
  },
};
