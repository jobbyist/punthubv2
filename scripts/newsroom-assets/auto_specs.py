"""Section images for AI-written Newsroom articles (owner, 19 Dec 2026: "Merge, add images too").

The content engine cannot draw a picture while it runs, so it picks from this fixed set: one card per competition
and kind of section (`src/lib/content/images.ts` chooses). These cards carry no fact about any match or club, only
the competition, the kind of section and a short guide to reading it, so they stay true in every article.

  python3 scripts/newsroom-assets/section_card.py auto/      # draws these cards into public/newsroom/sections/auto
"""

COMPETITIONS = {
    "psl": "Betway Premiership",
    "epl": "Premier League",
    "ucl": "Champions League",
    "sa": "South African football",
}

THEMES = {
    "result": dict(head="The result,", head2="and what it changed.",
                   sub="What happened on the day, from the sources this article cites.",
                   panel="Reading a result",
                   rows=[("The score", "What happened on the day"), ("The table", "Where it leaves each team"),
                         ("What's next", "Who they play next")],
                   alt="Section card: reading a result, the score, the table and what comes next"),
    "table": dict(head="The table,", head2="read properly.",
                  sub="Points, goal difference and games played tell the story together.",
                  panel="Reading the table",
                  rows=[("Points", "Three for a win, one for a draw"), ("Goal difference", "Separates teams level on points"),
                        ("Games played", "Check before comparing teams")],
                  alt="Section card: reading the table, points, goal difference and games played"),
    "numbers": dict(head="The numbers,", head2="in plain words.",
                    sub="Every figure in this article comes from a source it cites.",
                    panel="Reading the numbers",
                    rows=[("Form", "The most recent results"), ("Goals", "Scored and conceded"),
                          ("xG", "Expected goals: the quality of chances")],
                    alt="Section card: reading the numbers, form, goals and expected goals"),
    "tactics": dict(head="How they play,", head2="not just what happened.",
                    sub="Shape, pressing and control explain a result the score cannot.",
                    panel="Reading the game",
                    rows=[("Shape", "How a team lines up"), ("Pressing", "How it wins the ball back"),
                          ("Control", "Who decides where play happens")],
                    alt="Section card: reading the game, shape, pressing and control"),
    "news": dict(head="Team news,", head2="confirmed or reported.",
                 sub="We say who said it: the club, the league or the press.",
                 panel="Reading team news",
                 rows=[("Confirmed", "Said by the club or the league"), ("Reported", "Said by the press, not yet confirmed"),
                       ("Line-ups", "Official only once they are published")],
                 alt="Section card: reading team news, confirmed, reported and official line-ups"),
    "next": dict(head="What comes next,", head2="and how to call it.",
                 sub="Make your prediction on Puntr before kick-off. The result decides.",
                 panel="On Puntr",
                 rows=[("Predict", "Before kick-off"), ("Settle", "The result decides"),
                       ("Your record", "Public, anyone can check it")],
                 alt="Section card: what comes next, predict before kick-off, the result decides, your record is public"),
    "checked": dict(head="How this article", head2="was checked.",
                    sub="Written from named sources, then checked before it was published.",
                    panel="Our checks",
                    rows=[("Sources", "Every claim cites one"), ("Numbers", "Checked against the sources"),
                          ("Quotes", "Copied word for word"), ("Review", "A second fact check")],
                    alt="Section card: how this article was checked, sources, numbers, quotes and a second fact check"),
}

AUTO_SPECS = [
    dict(file=f"auto/{comp}-{theme}.png", tag=label, **spec)
    for comp, label in COMPETITIONS.items()
    for theme, spec in THEMES.items()
]
