import type { NpiIssue } from "@/lib/npi-issue";

/**
 * NO PUNT INTENDED. Vol. 7, Derby Day (Sports culture). Scheduled for Fri 29 Jan 2027, 12:00 SAST, as in the 5 Dec
 * publication plan. General football knowledge only: no head-to-head counts, recent results or fixture dates, because
 * those change and can't be checked here. Every match in the worked examples is illustrative.
 */
export const VOL_7: NpiIssue = {
  volume: 7,
  slug: "vol-7-derby-day",
  title: "Derby Day",
  subtitle:
    "Why rivalry games break the form book, from the Soweto derby to Europe's biggest grudge matches, and how to call one when it's your own team.",
  pillar: "Sports culture",
  publishedAt: "2027-01-29T12:00:00+02:00",
  byline: "The Puntr editors",
  cover: "/npi/vol-7-cover.png",
  coverAlt:
    "NO PUNT INTENDED. Vol. 7 magazine cover. The headline reads Derby Day, asking Form Book?, with cover lines for the Soweto derby, pressure, tight games and fan bias. 18+.",
  shareImage: "/npi/vol-7-share.png",
  pdfPath: "vol-7-derby-day.pdf",
  audioUrl: null,
  seoTitle: "Derby day: why rivalry games break the form book | NO PUNT INTENDED.",
  seoDescription:
    "NO PUNT INTENDED. Vol. 7: why derbies like Chiefs v Pirates are so hard to call, how pressure changes a match, and how to predict your own team honestly. 18+.",
  editorNote: [
    "Some matches matter more than three points. Ask anyone in Soweto the week before Kaizer Chiefs meet Orlando Pirates, and you'll hear it in every taxi and at every braai.",
    "Derbies are the best days of the football year, and among the hardest to call. The league table says one thing; the occasion says another. This issue looks at why rivalry games so often ignore form, what pressure does to a match, and how to make a fair prediction when your heart is on one side.",
    "It's about enjoying and understanding the game, not a tip. You must be 18 or older to bet, and only ever with money you can afford to lose.",
  ],
  sections: [
    {
      id: "what-makes-a-derby",
      kicker: "01 · The rivalry",
      title: "What makes a derby a derby",
      standfirst: "Shared streets, shared history and a result that lasts until the next one.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-7-s1.png",
          alt: "Section card: what makes a derby. Shared city, shared history, and bragging rights that last until the next meeting.",
        },
        {
          type: "p",
          text: "A derby is a match between local rivals, usually clubs from the same city or region. The fans live next to each other, work together and share taxis. The result isn't just three points: it's months of bragging rights at work and at home.",
        },
        {
          type: "p",
          text: "South Africa's biggest is the **Soweto derby** between Kaizer Chiefs and Orlando Pirates. The history runs deep: Chiefs were founded in 1970 by Kaizer Motaung, a former Pirates player. Around the world the same feeling drives Celtic against Rangers in Glasgow, Arsenal against Tottenham in north London, and Everton against Liverpool on Merseyside.",
        },
        {
          type: "quote",
          text: "The table says who's better this season. A derby asks who wants it more today.",
        },
        {
          type: "feature",
          feature: "duels",
          text: "Derby bragging rights at the office? Settle it with a Puntr Duel on the match, graded on the real result.",
        },
      ],
    },
    {
      id: "form-book",
      kicker: "02 · The form book",
      title: "Why the table matters less on derby day",
      standfirst:
        "Motivation evens out, home advantage shrinks and nobody is the underdog in their own head.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-7-s2.png",
          alt: "Section card: why form matters less in a derby. Both sides are fully motivated, home advantage shrinks and both know each other well.",
        },
        {
          type: "p",
          text: "In an ordinary league match, the better side usually has more to play for and plays harder for longer. In a derby, both teams arrive fully motivated, whatever their league position. That narrows the gap between them.",
        },
        {
          type: "list",
          ordered: true,
          items: [
            "**Motivation evens out.** A struggling side raises its game for this one.",
            "**Home advantage shrinks.** When both clubs share a city, the crowd is split, and some derbies are played at a shared stadium such as FNB Stadium in Johannesburg.",
            "**Familiarity.** The players and coaches know each other well, and surprises are fewer.",
            "**Caution.** Losing a derby hurts more than winning one helps, so teams often play it safe.",
          ],
        },
        {
          type: "callout",
          tone: "key",
          title: "What that means for a prediction",
          items: [
            "Pull your confidence in the favourite back a little.",
            "Give the draw a fair hearing: cagey, tight games make it more plausible than the table suggests.",
            "Check whether the bookmaker prices already reflect this. They usually do.",
          ],
        },
      ],
    },
    {
      id: "pressure",
      kicker: "03 · Pressure",
      title: "Nerves, cards and cagey first halves",
      standfirst: "Big occasions change how players behave, especially early on.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-7-s3.png",
          alt: "Section card: pressure on derby day. Cagey first halves, more fouls and cards, and set pieces that matter more.",
        },
        {
          type: "p",
          text: "Watch the first 20 minutes of most derbies and you'll see it: long balls, safe passes and tackles flying in. Nobody wants to make the mistake that gets replayed for years. Many derbies only open up after the first goal, or after a red card changes the shape of the game.",
        },
        {
          type: "p",
          text: "Intensity also tends to mean more fouls and more cards, and tight, tense matches often turn on a set piece or a single error rather than a flowing move. None of this is a rule, but it's worth having in mind before you make a call.",
        },
        {
          type: "feature",
          feature: "matchday",
          text: "Make your derby call in the Matchday Hub before kick-off. It locks when the match starts, so there's no changing your mind at half-time.",
        },
      ],
    },
    {
      id: "fan-bias",
      kicker: "04 · Fan bias",
      title: "Calling a derby when it's your team",
      standfirst: "Your heart is a terrible forecaster, and it's loudest on derby day.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-7-s4.png",
          alt: "Section card: fan bias. We overrate our own team, especially against a rival. Write your chance down before you look at the prices.",
        },
        {
          type: "p",
          text: "Most fans think their own team's chances are better than they are, and the feeling is strongest against a rival. It's not a character flaw, it's how loyalty works. It just makes for poor predictions.",
        },
        {
          type: "list",
          ordered: true,
          items: [
            "**Write your chance down first**, for each result, before you look at the prices.",
            "**Ask what a neutral would say.** If you supported the other side, what would you give your team?",
            "**Compare with the prices** using 100 divided by the price, from Vol. 1. If you're far more hopeful than the market, that's probably loyalty talking.",
            "**Check your record.** After a few derbies, see how your calls on your own team compare with your calls on other matches.",
          ],
        },
        {
          type: "callout",
          tone: "try",
          title: "A simple honesty test",
          items: [
            "Make a prediction for the derby in the [Matchday Hub](/discover).",
            "Then make one for a match you don't care about.",
            "Over a season, see which set of calls comes in more often.",
          ],
        },
      ],
    },
    {
      id: "worked-example",
      kicker: "05 · Worked example",
      title: "Reading a derby market",
      standfirst: "An illustrative derby where the table and the prices tell different stories.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-7-s5.png",
          alt: "Section card: an illustrative derby market. Home 2.60, draw 3.00 and away 2.90 add up to about 106.3%, with the draw priced shorter than usual.",
        },
        {
          type: "p",
          text: "Say the home side is well above its rival in the table, yet the market for the derby looks close. Here's an illustrative example, not a real match:",
        },
        {
          type: "table",
          caption: "An illustrative derby market",
          head: ["Result", "Price", "Implied chance"],
          rows: [
            ["Home win", "2.60", "38.5%"],
            ["Draw", "3.00", "33.3%"],
            ["Away win", "2.90", "34.5%"],
            ["Total", "", "106.3%"],
          ],
        },
        {
          type: "p",
          text: "The market adds up to about **106.3%**, so there's a margin of about **6.3 points**, a little more than the 5.7 in Vol. 1's example. Notice the draw at 3.00, implying a third: the market expects a tight game too. The gap in the table has mostly disappeared from the prices. That's the derby effect in numbers.",
        },
        {
          type: "feature",
          feature: "leagues",
          text: "Running a derby sweepstake with friends? A free Mini-League keeps score all season, and members play for the monthly voucher giveaway.",
        },
      ],
    },
    {
      id: "off-the-pitch",
      kicker: "06 · Off the pitch",
      title: "Rivalry with respect",
      standfirst: "The best derbies are loud, proud and safe.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-7-s6.png",
          alt: "Section card: rivalry with respect. Banter, not abuse. Plan your travel and look after each other on derby day.",
        },
        {
          type: "p",
          text: "Derby day is one of the great shared experiences in South African life. Keep it that way: banter, not abuse, online and in the stands. Plan your trip to the stadium early, travel together, and look after the people around you.",
        },
        {
          type: "p",
          text: "Big occasions also bring big temptation to bet more than usual. Decide your budget before the week of the match, not after the build-up. If betting stops being fun, call the National Responsible Gambling Programme on 0800 006 008. It's free and confidential.",
        },
        {
          type: "feature",
          feature: "forum",
          text: "Talk derby with other fans in the Puntr forum: team news, predictions and banter, kept friendly.",
        },
      ],
    },
    {
      id: "myths",
      kicker: "07 · Myth check",
      title: "Three derby myths",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-7-s7.png",
          alt: "Section card: three derby myths, checked. Form doesn't decide derbies alone, a home derby isn't a banker, and passion isn't a prediction.",
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: the team higher in the table always wins the derby",
          items: [
            "The better side still wins more often than not, but by a smaller margin than in other games. Rivalry narrows the gap.",
          ],
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: a home derby is a banker",
          items: [
            "Home advantage shrinks when both sides share a city or a stadium. There are no bankers on derby day.",
          ],
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: wanting it more means winning",
          items: [
            "Both teams want it. Passion makes for a great occasion, not a reliable prediction.",
          ],
        },
      ],
    },
  ],
  quiz: [
    {
      question: "Why does home advantage often shrink in a derby?",
      answer:
        "Both clubs share a city, so the crowd is split, and some derbies are played at a shared stadium.",
    },
    {
      question:
        "A derby is priced home 2.60, draw 3.00, away 2.90. What does the market add up to?",
      answer: "About 106.3%: 38.5% + 33.3% + 34.5%. The margin is about 6.3 points.",
    },
    {
      question: "What's the first step to a fair prediction on your own team's derby?",
      answer:
        "Write down your chance for each result before you look at the prices, then compare with what the prices imply.",
    },
  ],
  glossary: [
    {
      term: "Derby",
      meaning: "A match between local rivals, usually clubs from the same city or region.",
    },
    {
      term: "Soweto derby",
      meaning:
        "The match between Kaizer Chiefs and Orlando Pirates, South Africa's biggest rivalry.",
    },
    {
      term: "Form book",
      meaning: "Recent results and league position, used as a guide to how a team will do.",
    },
    {
      term: "Home advantage",
      meaning: "The extra edge a team usually gets from playing at its own ground.",
    },
    {
      term: "Fan bias",
      meaning: "Rating your own team's chances higher than the evidence supports.",
    },
    {
      term: "Banker",
      meaning: "Slang for a result someone thinks can't lose. In football, there's no such thing.",
    },
  ],
  next: {
    volume: 8,
    title: "Coming in February",
    body: "A new volume every Friday. Watch this space, or sign up below to get each one by email.",
  },
};
