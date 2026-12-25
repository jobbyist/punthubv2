import type { NpiIssue } from "@/lib/npi-issue";

/**
 * NO PUNT INTENDED. Vol. 6, Expected Goals (xG) Explained (Data and integrity). Scheduled for Fri 22 Jan 2027,
 * 12:00 SAST, as in the 5 Dec publication plan. Shot values are rough, model-agnostic ranges and every match is
 * illustrative; worked numbers are checked in issues.test.ts.
 */
export const VOL_6: NpiIssue = {
  volume: 6,
  slug: "vol-6-expected-goals",
  title: "Expected Goals (xG) Explained",
  subtitle:
    "What xG measures, what it misses, and how to use it to understand a match without pretending it predicts the score.",
  pillar: "Data and integrity",
  publishedAt: "2027-01-22T12:00:00+02:00",
  byline: "The Puntr editors",
  cover: "/npi/vol-6-cover.png",
  coverAlt:
    "NO PUNT INTENDED. Vol. 6 magazine cover. The headline reads Expected Goals (xG), with 0.79 xG and cover lines for penalties, xG scorelines, blind spots and a quiz. 18+.",
  shareImage: "/npi/vol-6-share.png",
  pdfPath: "vol-6-expected-goals.pdf",
  audioUrl: null,
  seoTitle: "Expected goals (xG) explained simply | NO PUNT INTENDED.",
  seoDescription:
    "NO PUNT INTENDED. Vol. 6: what expected goals (xG) measures, how to read an xG scoreline, what xG can't see, and how to use it sensibly. 18+.",
  editorNote: [
    "Expected goals, or xG, is everywhere now: on TV graphics, in match reports and in arguments on social media. It's one of the most useful ideas in modern football analysis, and one of the most misunderstood.",
    "This issue explains xG from the ground up. What one number on one shot means, how a team's total is built, how to read an xG scoreline after a match, and, just as important, what xG can't see.",
    "As always, it's about understanding the game, not a tip. A good xG number doesn't mean a team will win next week. You must be 18 or older to bet, and only ever for fun.",
  ],
  sections: [
    {
      id: "one-shot",
      kicker: "01 · One shot",
      title: "What one xG number means",
      standfirst: "xG is the chance that a shot like this one becomes a goal.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-6-s1.png",
          alt: "Section card: a shot worth 0.30 xG is scored about 3 times in 10 from that kind of position. A penalty is worth about 0.79.",
        },
        {
          type: "p",
          text: "Every shot gets a number between 0 and 1: the share of similar shots, in past matches, that ended up as goals. A shot worth **0.30 xG** is one that's scored about **3 times in 10** from that kind of chance. A shot worth 0.03 goes in about 3 times in 100.",
        },
        {
          type: "p",
          text: "The models look at things like where the shot was taken, the angle to goal, whether it was a header or a kick, and how the chance was created. A penalty sits at about **0.79** in widely used models, and a little lower in some others, because roughly three in four penalties are scored.",
        },
        {
          type: "table",
          caption: "Rough xG values by type of chance (models differ)",
          head: ["Chance", "Rough xG"],
          rows: [
            ["Penalty", "about 0.76 to 0.79"],
            ["Close range, central, in the six-yard box", "about 0.3 to 0.6"],
            ["Central, inside the penalty area", "about 0.1 to 0.2"],
            ["From outside the area", "about 0.02 to 0.05"],
          ],
        },
        {
          type: "quote",
          text: "xG doesn't ask whether a shot went in. It asks how often a shot like it does.",
        },
      ],
    },
    {
      id: "adding-up",
      kicker: "02 · Adding up",
      title: "From shots to a match total",
      standfirst: "Add up every shot's xG and you get a team's expected goals for the match.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-6-s2.png",
          alt: "Section card: a penalty at 0.79, two good chances at 0.45 and 0.30, and ten long shots worth 0.56 together add up to 2.1 xG.",
        },
        {
          type: "p",
          text: "A team's xG for a match is the sum of all its shots. In this illustrative match, one side had a penalty (**0.79**), two good chances (**0.45** and **0.30**) and ten hopeful efforts from distance worth **0.56** together. That adds up to **2.1 xG**.",
        },
        {
          type: "p",
          text: "The other side took eight shots, nearly all from outside the area, for a total of **0.4 xG**. Eight shots sounds busy. Eight long-range shots is mostly noise, and xG says so.",
        },
        {
          type: "table",
          caption: "An illustrative match",
          head: ["", "Home", "Away"],
          rows: [
            ["Shots", "13", "8"],
            ["xG", "2.1", "0.4"],
            ["Goals", "1", "1"],
          ],
        },
        {
          type: "feature",
          feature: "matchday",
          text: "Watching the match? Make your call in the Matchday Hub before kick-off, and see afterwards how your read compared with the result.",
        },
      ],
    },
    {
      id: "scoreline",
      kicker: "03 · The scoreline",
      title: "How to read a 2.1 v 0.4 draw",
      standfirst: "When goals and xG disagree, xG often tells you more about the next match.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-6-s3.png",
          alt: "Section card: a 1-1 draw with xG of 2.1 against 0.4. The home side made far better chances, even though the score was level.",
        },
        {
          type: "p",
          text: "The match above finished **1-1**, but the xG was **2.1 against 0.4**. That doesn't mean the home side \"deserved\" to win: football is decided by goals. It means they created far better chances, and over many matches, teams that create chances like that tend to score more than teams that don't.",
        },
        {
          type: "p",
          text: "That's the most useful thing about xG. Goals are rare and lumpy: a deflection or a keeper's mistake can swing one match. Chances happen far more often, so they settle down faster. Over a run of games, a team's xG for and against is usually a steadier guide to how good it is than its goals alone.",
        },
        {
          type: "callout",
          tone: "key",
          title: "Reading an xG scoreline",
          items: [
            "One match is a tiny sample. Look at xG over five to ten games.",
            "Check xG against as well as xG for: defending matters too.",
            "A team far above its xG for a while may be finishing well, or riding luck. Usually some of each.",
          ],
        },
      ],
    },
    {
      id: "many-or-one",
      kicker: "04 · Many or one",
      title: "Three half-chances or one big chance?",
      standfirst: "Two teams with the same xG can have very different chances of scoring at all.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-6-s4.png",
          alt: "Section card: three chances of 0.30 give about a 66% chance of at least one goal. One chance of 0.90 gives 90%. Both total 0.9 xG.",
        },
        {
          type: "p",
          text: "Team A has three chances worth **0.30** each: **0.9 xG**. Team B has one chance worth **0.90**: also **0.9 xG**. Who's more likely to score at least once?",
        },
        {
          type: "p",
          text: "For Team A, the chance that all three are missed is 0.7 × 0.7 × 0.7 = **34.3%**, so they score at least once about **66%** of the time. Team B scores at least once **90%** of the time. Same xG, different story. Totals are a good start; the shape of the chances adds detail.",
        },
        {
          type: "feature",
          feature: "tools",
          text: "Want a second view on a match? The Puntr toolkit has PUNT AI and other tools to help you think through a fixture before you pick.",
        },
      ],
    },
    {
      id: "blind-spots",
      kicker: "05 · Blind spots",
      title: "What xG can't see",
      standfirst: "xG measures shots. Plenty of football happens without one.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-6-s5.png",
          alt: "Section card: what xG can't see. Chances with no shot, finishing quality, game state and the keeper's view.",
        },
        {
          type: "list",
          ordered: true,
          items: [
            "**Chances with no shot.** A cross that flashes across goal with nobody touching it counts for nothing.",
            "**Who is shooting.** Most basic models treat a top striker and a centre-back the same from the same spot.",
            "**Game state.** A team leading 2-0 may sit back and give away long shots. Its xG against rises, but it's choosing that.",
            "**Defensive pressure.** Many public models can't fully see how close defenders were or where the keeper stood.",
            "**Small samples.** A few games of xG can mislead as much as a few games of goals.",
          ],
        },
        {
          type: "p",
          text: "None of this makes xG useless. It makes it a tool, not a verdict. The best way to use it is alongside watching matches, team news and common sense.",
        },
      ],
    },
    {
      id: "using-it",
      kicker: "06 · Using it",
      title: "How to use xG sensibly",
      standfirst: "A few habits get the most out of xG without over-trusting it.",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-6-s6.png",
          alt: "Section card: use xG over a run of games, look at xG for and against, and remember the market already knows it.",
        },
        {
          type: "list",
          ordered: true,
          items: [
            "**Use a run of games**, not one match. Five to ten is a sensible minimum.",
            "**Look at both ends**: xG for and xG against.",
            "**Check the context**: red cards, injuries and big leads change shot patterns.",
            "**Remember the market knows xG too.** Bookmakers and many bettors use it, so prices usually reflect it already.",
          ],
        },
        {
          type: "callout",
          tone: "try",
          title: "Try it this weekend",
          items: [
            "Before a match, look up both teams' recent xG for and against.",
            "Write down your own chance for each result, then make your pick in the [Matchday Hub](/discover).",
            "After the match, compare the xG with the score and ask what it tells you.",
          ],
        },
        {
          type: "feature",
          feature: "forum",
          text: "Got a take on a team's numbers? Share it in the Puntr forum and see what other fans think.",
        },
      ],
    },
    {
      id: "myths",
      kicker: "07 · Myth check",
      title: "Three xG myths",
      blocks: [
        {
          type: "image",
          src: "/npi/vol-6-s7.png",
          alt: "Section card: three xG myths, checked. xG isn't a prediction of the score, high xG isn't a win due, and xG isn't a secret edge.",
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: xG predicts the score",
          items: [
            "xG describes the chances a team made. The score is decided by finishing, saves and luck.",
          ],
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: a team with high xG and no goals is due",
          items: [
            "Each match is its own event. Good chances suggest good underlying play, not a debt the next match must pay.",
          ],
        },
        {
          type: "callout",
          tone: "myth",
          title: "Myth: xG is a secret edge",
          items: [
            "It's widely used, including by the people who set prices. Understanding it helps you watch football better; it doesn't make betting a way to make money. If betting stops being fun, call 0800 006 008.",
          ],
        },
      ],
    },
  ],
  quiz: [
    {
      question: "A shot is worth 0.10 xG. Roughly how often is a shot like it scored?",
      answer: "About 1 time in 10.",
    },
    {
      question:
        "A team has four chances worth 0.25 each. What's its xG, and how often does it score at least once?",
      answer:
        "1.0 xG. All four are missed 0.75 × 0.75 × 0.75 × 0.75 ≈ 31.6% of the time, so it scores at least once about 68% of the time.",
    },
    {
      question: "Why is xG over ten games more useful than goals over ten games?",
      answer:
        "Chances happen far more often than goals, so xG settles down faster and is less swung by one deflection or mistake.",
    },
  ],
  glossary: [
    {
      term: "Expected goals (xG)",
      meaning: "The chance that a shot becomes a goal, based on similar shots in the past.",
    },
    {
      term: "xG against (xGA)",
      meaning: "The total xG of the shots a team allows its opponents.",
    },
    {
      term: "Big chance",
      meaning: "A chance a player would usually be expected to score, often 0.3 xG or more.",
    },
    {
      term: "Game state",
      meaning: "The score at the time, which changes how teams attack and defend.",
    },
    {
      term: "Finishing",
      meaning: "How well a player turns chances into goals, compared with their xG.",
    },
    {
      term: "Sample size",
      meaning: "How many matches or shots a number is based on. More tells you more.",
    },
  ],
  next: {
    volume: 7,
    title: "Derby Day",
    body: "Why rivalry games break the form book, from the Soweto derby to Europe's biggest grudge matches.",
  },
};
