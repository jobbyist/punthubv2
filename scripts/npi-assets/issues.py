"""NO PUNT INTENDED. issue images: the portrait magazine cover, the share image and one card per section.

Same Puntr cover system as scripts/newsroom-assets/section_card.py (ink, green, white, square corners, Montserrat and
Inter from node_modules/@fontsource), with the NO PUNT INTENDED. masthead: the words in Montserrat 800 and a green
square full stop. Every fact on a card comes from its issue in src/content/npi (numbers checked by the tests there).

  python3 scripts/npi-assets/issues.py      # every volume in VOLS
  python3 scripts/npi-assets/issues.py 2    # only Vol. 2
"""
import pathlib, sys

from PIL import Image, ImageDraw

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "newsroom-assets"))
from section_card import font, wrap, check, cross  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "public/npi"
INK, WHITE, GREEN = (13, 13, 13), (255, 255, 255), (22, 163, 74)
MUTED, GRID, DIM = (214, 214, 214), (24, 24, 24), (150, 150, 150)
PANEL_TEXT, PANEL_MUTED, RULE = (13, 13, 13), (82, 82, 82), (229, 229, 229)
RG = "18+ only. National Responsible Gambling Programme helpline: 0800 006 008. Puntr never takes bets."


def grid(d, w, h, step=48):
    for x in range(0, w, step):
        d.line([(x, 0), (x, h)], fill=GRID, width=1)
    for y in range(0, h, step):
        d.line([(0, y), (w, y)], fill=GRID, width=1)


def masthead(d, x, y, size, color=WHITE, one_line=True):
    """NO PUNT INTENDED with the green square full stop. Returns the right edge and bottom."""
    f = font("montserrat", 800, size)
    words = ["NO PUNT INTENDED"] if one_line else ["NO", "PUNT", "INTENDED"]
    lh = int(size * 0.98)
    right = x
    for i, w in enumerate(words):
        d.text((x, y + i * lh), w, font=f, fill=color)
        right = max(right, x + d.textlength(w, font=f))
    last = words[-1]
    lx = x + d.textlength(last, font=f) + size * 0.08
    by = y + (len(words) - 1) * lh + f.getbbox("D")[3]
    s = size * 0.2
    d.rectangle([lx, by - s, lx + s, by], fill=GREEN)
    return right + size * 0.3, y + len(words) * lh


def cover(v: dict) -> Image.Image:
    W, H = 1200, 1600
    im = Image.new("RGB", (W, H), INK)
    d = ImageDraw.Draw(im)
    grid(d, W, H)
    d.ellipse([520, 520, 1500, 1500], outline=(14, 58, 28), width=8)
    d.rectangle([0, 0, W, 14], fill=GREEN)

    # Strap above the masthead.
    sf = font("inter", 700, 22)
    d.text((72, 52), "A PUNTR WEEKLY", font=sf, fill=GREEN)
    right_txt = f"VOL. {v['volume']} · {v['month']} · FREE"
    d.text((W - 72 - d.textlength(right_txt, font=sf), 52), right_txt, font=sf, fill=MUTED)
    mf = 118
    while font("montserrat", 800, mf).getlength("NO PUNT INTENDED") + mf * 0.32 > W - 144:
        mf -= 2
    masthead(d, 68, 100 + (118 - mf) // 2, mf)
    d.line([(72, 236), (W - 72, 236)], fill=(60, 60, 60), width=2)

    # Pillar tag.
    tf = font("inter", 800, 20)
    tag = v["pillar"].upper()
    tw = d.textlength(tag, font=tf)
    d.rectangle([72, 268, 72 + tw + 32, 268 + 40], fill=GREEN)
    d.text((88, 276), tag, font=tf, fill=WHITE)

    # Hero numbers.
    h1, h2 = v["hero"]
    for size in range(250, 120, -10):
        nf = font("montserrat", 900, size)
        if d.textlength(h1, font=nf) <= W - 150:
            break
    d.text((60, 300), h1, font=nf, fill=WHITE)
    if v.get("equals"):
        d.text((80, 560), "=", font=font("montserrat", 800, 120), fill=MUTED)
        gx = 190
    else:
        gx = 64
    for size in range(210, 100, -10):
        gf = font("montserrat", 900, size)
        if d.textlength(h2, font=gf) <= W - gx - 72:
            break
    d.text((gx, 520 + (210 - size) // 2), h2, font=gf, fill=GREEN)
    lf = font("inter", 500, 26)
    d.text((80, 770), v["hero_caption"], font=lf, fill=MUTED)

    # Headline.
    l1, l2 = v["headline"]
    for size in range(150, 70, -6):
        hf = font("montserrat", 900, size)
        if max(d.textlength(l1, font=hf), d.textlength(l2, font=hf)) <= W - 140:
            break
    d.text((64, 830 + (150 - size)), l1, font=hf, fill=WHITE)
    d.text((64, 975), l2, font=hf, fill=WHITE)
    sub = font("inter", 500, 30)
    y = 1150
    for line in wrap(d, v["dek"], sub, 1000)[:2]:
        d.text((72, y), line, font=sub, fill=MUTED)
        y += 40

    # Cover lines in a 2x2 grid.
    cl = v["cover_lines"]
    kf, bf = font("montserrat", 800, 38), font("inter", 500, 22)
    colw = (W - 144 - 40) // 2
    for i, (k, body) in enumerate(cl):
        cx = 72 + (i % 2) * (colw + 40)
        yy = 1260 + (i // 2) * 120
        d.rectangle([cx, yy + 6, cx + 8, yy + 92], fill=GREEN)
        d.text((cx + 24, yy), k, font=kf, fill=WHITE)
        for j, line in enumerate(wrap(d, body, bf, colw - 24)[:2]):
            d.text((cx + 24, yy + 50 + j * 28), line, font=bf, fill=MUTED)

    # Footer bar.
    d.rectangle([0, 1520, W, H], fill=WHITE)
    wm = Image.open(ROOT / "public/brand/puntr-wordmark.png").convert("RGBA")
    wm = wm.resize((int(wm.width * 34 / wm.height), 34), Image.LANCZOS)
    im.paste(wm, (72, 1542), wm)
    ff = font("inter", 600, 19)
    foot = "puntr.co.za · 18+ only · Helpline 0800 006 008"
    d.text((72 + wm.width + 28, 1548), foot, font=ff, fill=PANEL_TEXT)
    # Decorative barcode.
    bx = W - 72 - 150
    import random

    rnd = random.Random(1)
    x = bx
    while x < W - 72:
        bw = rnd.choice([2, 3, 4, 6])
        d.rectangle([x, 1536, x + bw - 1, 1580], fill=INK)
        x += bw + rnd.choice([2, 3, 4])
    return im


def share(v: dict) -> Image.Image:
    """The Open Graph / share image: a landscape take on the cover, with the cover itself on the right."""
    W, H = 1200, 630
    im = Image.new("RGB", (W, H), INK)
    d = ImageDraw.Draw(im)
    grid(d, W, H)
    d.ellipse([300, 260, 900, 860], outline=(14, 58, 28), width=6)
    d.rectangle([0, 0, W, 10], fill=GREEN)

    # The cover, as on the magazine page, with a thin green edge.
    c = cover(v)
    ch = 520
    cw = int(c.width * ch / c.height)
    c = c.resize((cw, ch), Image.LANCZOS)
    cx, cy = W - 64 - cw, 44
    d.rectangle([cx - 6, cy - 6, cx + cw + 6, cy + ch + 6], fill=GREEN)
    im.paste(c, (cx, cy))

    left = cx - 64 - 64
    sf = font("inter", 700, 17)
    d.text((64, 44), f"A PUNTR WEEKLY · VOL. {v['volume']} · FREE", font=sf, fill=GREEN)
    mf = 60
    while font("montserrat", 800, mf).getlength("NO PUNT INTENDED") + mf * 0.32 > left:
        mf -= 2
    masthead(d, 62, 74, mf)
    tf = font("inter", 800, 16)
    tag = v["pillar"].upper()
    tw = d.textlength(tag, font=tf)
    d.rectangle([64, 160, 64 + tw + 26, 160 + 32], fill=GREEN)
    d.text((77, 166), tag, font=tf, fill=WHITE)

    l1, l2 = v["headline"]
    for size in range(104, 40, -4):
        hf = font("montserrat", 900, size)
        if max(d.textlength(l1, font=hf), d.textlength(l2, font=hf)) <= left:
            break
    lh = int(size * 1.0)
    d.text((62, 214), l1, font=hf, fill=WHITE)
    d.text((62, 214 + lh), l2, font=hf, fill=WHITE)
    y = 214 + 2 * lh + 22
    sub = font("inter", 500, 23)
    for line in wrap(d, v["dek"], sub, left)[:3]:
        d.text((66, y), line, font=sub, fill=MUTED)
        y += 32
    assert y < 540, f"vol {v['volume']}: share text too tall"

    # Footer bar, as on the cover.
    d.rectangle([0, 568, W, H], fill=WHITE)
    wm = Image.open(ROOT / "public/brand/puntr-wordmark.png").convert("RGBA")
    wm = wm.resize((int(wm.width * 28 / wm.height), 28), Image.LANCZOS)
    im.paste(wm, (64, 585), wm)
    d.text((64 + wm.width + 24, 589), "puntr.co.za · Free to read · 18+ only · Helpline 0800 006 008 · Puntr never takes bets",
           font=font("inter", 600, 16), fill=PANEL_TEXT)
    return im


def section(spec: dict, v: dict) -> Image.Image:
    W, H = 1200, 630
    im = Image.new("RGB", (W, H), INK)
    d = ImageDraw.Draw(im)
    d.ellipse([640, 150, 1440, 950], outline=(14, 58, 28), width=6)
    d.rectangle([0, 0, W, 8], fill=GREEN)
    masthead(d, 70, 50, 30)
    d.text((72, 90), f"VOL. {v['volume']} · {v['short'].upper()}", font=font("inter", 600, 14), fill=DIM)

    left_w = 560
    tag = spec["tag"].upper()
    tf = font("inter", 700, 15)
    tw = d.textlength(tag, font=tf)
    d.rectangle([72, 132, 72 + tw + 28, 132 + 34], fill=GREEN)
    d.text((86, 139), tag, font=tf, fill=WHITE)

    for size in range(54, 33, -2):
        hf = font("montserrat", 800, size)
        l1 = wrap(d, spec["head"], hf, left_w)
        l2 = wrap(d, spec["head2"], hf, left_w) if spec.get("head2") else []
        if len(l1) + len(l2) <= 4:
            break
    y, lh = 190, int(size * 1.12)
    for line in l1:
        d.text((72, y), line, font=hf, fill=WHITE)
        y += lh
    for line in l2:
        d.text((72, y), line, font=hf, fill=GREEN)
        y += lh
    if spec.get("sub"):
        sf = font("inter", 400, 21)
        y += 16
        for line in wrap(d, spec["sub"], sf, left_w)[:4]:
            d.text((72, y), line, font=sf, fill=MUTED)
            y += 30
    assert y < 572, f"{spec['file']}: left column too tall"

    px0, py0, px1, py1 = 676, 56, 1128, 560
    d.rectangle([px0, py0, px1, py1], fill=WHITE)
    d.rectangle([px0, py0, px1, py0 + 6], fill=GREEN)
    d.text((px0 + 28, py0 + 30), spec["panel"].upper(), font=font("montserrat", 800, 19), fill=GREEN)
    rows = spec["rows"]
    lf, df, nf = font("inter", 600, 20), font("inter", 400, 17), font("montserrat", 800, 18)
    top, bottom = py0 + 78, py1 - 22
    rh = (bottom - top) / len(rows)
    for i, (label, detail) in enumerate(rows):
        ry = top + i * rh
        if i:
            d.line([(px0 + 28, ry), (px1 - 28, ry)], fill=RULE, width=1)
        dl = wrap(d, detail, df, px1 - px0 - 28 - 52 - 28) if detail else []
        block = 26 + len(dl) * 23
        cy = ry + (rh - block) / 2
        mx, ms = px0 + 28, 34
        my = ry + (rh - ms) / 2
        neg = spec.get("mark") == "x"
        d.rectangle([mx, my, mx + ms, my + ms], fill=INK if neg else GREEN)
        if neg:
            cross(d, mx, my, ms)
        elif spec.get("numbered"):
            n = str(i + 1)
            d.text((mx + ms / 2 - d.textlength(n, font=nf) / 2, my + 6), n, font=nf, fill=WHITE)
        else:
            check(d, mx, my, ms)
        tx = mx + ms + 18
        d.text((tx, cy), label, font=lf, fill=PANEL_TEXT)
        for j, line in enumerate(dl):
            d.text((tx, cy + 27 + j * 23), line, font=df, fill=PANEL_MUTED)
        assert block <= rh + 2, f"{spec['file']}: row '{label}' too tall"
    d.text((72, 590), RG, font=font("inter", 400, 14), fill=(190, 190, 190))
    return im


VOL1_SECTIONS = [
    {
        "file": "vol-1-s1.png", "tag": "01 · The basics", "head": "Stake times price", "head2": "is what comes back.",
        "sub": "A decimal price includes your stake. If the result doesn't happen, the stake is gone.",
        "panel": "R100 at 2.10", "rows": [
            ("Comes back: R210", "Only if the result happens"),
            ("Profit: R110", "R210 minus the R100 stake"),
            ("If it loses: R0", "No return for coming close"),
        ],
    },
    {
        "file": "vol-1-s2.png", "tag": "02 · The conversion", "head": "100 ÷ price", "head2": "= the chance.",
        "sub": "Every decimal price is a probability in disguise.",
        "panel": "Price to chance", "rows": [
            ("1.50 = 66.7%", "About 2 in 3"),
            ("2.00 = 50%", "A coin toss"),
            ("2.10 = 47.6%", "Just under half"),
            ("4.00 = 25%", "About 1 in 4"),
        ],
    },
    {
        "file": "vol-1-s3.png", "tag": "03 · The hidden cut", "head": "105.7%,", "head2": "not 100%.",
        "sub": "An illustrative market adds up to more than 100%. The extra 5.7 points is the margin.",
        "panel": "Illustrative 1X2", "rows": [
            ("Home 2.10 = 47.6%", ""),
            ("Draw 3.30 = 30.3%", ""),
            ("Away 3.60 = 27.8%", ""),
            ("Total 105.7%", "About R94.60 back for every R100"),
        ],
    },
    {
        "file": "vol-1-s4.png", "tag": "04 · The big idea", "head": "Likely isn't", "head2": "a good price.",
        "sub": "The price shows what the market thinks, not what will happen.",
        "panel": "Ask yourself", "numbered": True, "rows": [
            ("Your chance first", "Before you look at any price"),
            ("Then compare", "Convert the price and see where you differ"),
            ("Check your record", "After the whistle, see who was closer"),
        ],
    },
    {
        "file": "vol-1-s5.png", "tag": "05 · The multiplier", "head": "Combine picks,", "head2": "multiply the margin.",
        "sub": "Picks at 1.90 each, against fair 2.00 prices.",
        "panel": "Short of fair", "rows": [
            ("1 pick: 1.90 vs 2.00", "About 5% short"),
            ("3 picks: 6.86 vs 8.00", "About 14% short"),
            ("5 picks: 24.76 vs 32.00", "About 23% short"),
        ],
    },
    {
        "file": "vol-1-s6.png", "tag": "06 · Myth check", "head": "Four myths", "head2": "about odds.",
        "sub": "Each one sounds sensible. None of them holds up.",
        "panel": "Not true", "mark": "x", "rows": [
            ("Short odds are safe", "1.25 still loses about 1 in 5"),
            ("A win is due", "Each match is its own event"),
            ("Favourites cost the bookie", "The margin is in every result"),
            ("Moving prices are tips", "Prices move for many reasons"),
        ],
    },
    {
        "file": "vol-1-s7.png", "tag": "07 · Matchday", "head": "Make your calls.", "head2": "Prove your reads.",
        "sub": "Puntr never takes bets. Picks lock at kick-off and are graded on the real result.",
        "panel": "This weekend", "numbered": True, "rows": [
            ("Pick a match", "In the Matchday Hub"),
            ("Lock your pick", "Before kick-off"),
            ("Play your mates", "In a free Mini-League"),
        ],
    },
]


VOL2_SECTIONS = [
    {
        "file": "vol-2-s1.png", "tag": "01 · The calendar", "head": "More matches,", "head2": "less rest.",
        "sub": "In December the gaps between matches shrink, and squads cover far more minutes.",
        "panel": "What changes", "rows": [
            ("Line-ups change more", "The team you rated may not play"),
            ("Travel matters more", "Short turnarounds add to the load"),
            ("Squad depth counts", "The players outside the usual eleven"),
        ],
    },
    {
        "file": "vol-2-s2.png", "tag": "02 · Team selection", "head": "Who comes in", "head2": "matters most.",
        "sub": "Rotation isn't always a weaker team. Read the changes before you judge them.",
        "panel": "Ask about a line-up", "numbered": True, "rows": [
            ("Who comes in?", "Experience or a debut"),
            ("Which position?", "Defence and goalkeeper matter most"),
            ("How many changes?", "Two keep a shape, seven may not"),
            ("What's this manager's habit?", "Past Decembers are a guide"),
        ],
    },
    {
        "file": "vol-2-s3.png", "tag": "03 · Fatigue", "head": "Tired legs:", "head2": "a reason for caution.",
        "sub": "Fatigue is real but hard to see from outside. Look at the evidence around it.",
        "panel": "Check before kick-off", "rows": [
            ("Days since the last match", ""),
            ("Minutes for key players", "Over the last week"),
            ("Travel", "A long trip on a short turnaround"),
            ("Known injuries", "From before the festive run"),
        ],
    },
    {
        "file": "vol-2-s4.png", "tag": "04 · The big idea", "head": "Adjust,", "head2": "don't over-react.",
        "sub": "One missing player rarely flips a match. Prices already move with team news.",
        "panel": "Illustrative drift", "rows": [
            ("1.80 = 55.6%", "Before team news"),
            ("2.00 = 50.0%", "Star striker rested"),
            ("2.20 = 45.5%", "Five changes announced"),
        ],
    },
    {
        "file": "vol-2-s5.png", "tag": "05 · Matchday", "head": "A festive", "head2": "checklist.",
        "sub": "Six habits for the busiest month of the football year.",
        "panel": "Before you pick", "numbered": True, "rows": [
            ("Check the gap", "Days since each team played"),
            ("Wait for the line-up", "The biggest piece of news"),
            ("Mind the travel", "On short turnarounds"),
            ("Keep a record", "So many matches to learn from"),
        ],
    },
    {
        "file": "vol-2-s6.png", "tag": "06 · Myth check", "head": "Three festive", "head2": "myths.",
        "sub": "They sound right in December. They don't hold up.",
        "panel": "Not true", "mark": "x", "rows": [
            ("Rotated means given up", "Rotation is usually planning"),
            ("December is pure chaos", "Stronger teams still win more often"),
            ("A chance to win back losses", "Never chase losses"),
        ],
    },
    {
        "file": "vol-2-s7.png", "tag": "07 · Money and mind", "head": "Keep the festive", "head2": "season fun.",
        "sub": "More matches, more free time and bonuses: decide your limits before payday.",
        "panel": "Before the festive run", "rows": [
            ("Set a budget", "Before payday, not after"),
            ("Take breaks", "Or self-exclude any time on Puntr"),
            ("Need to talk?", "0800 006 008, free and confidential"),
        ],
    },
]

VOL3_SECTIONS = [
    {
        "file": "vol-3-s1.png", "tag": "01 · The reason", "head": "Memory keeps the wins.", "head2": "Records keep it all.",
        "sub": "We remember the big calls and forget the misses. Review your year with numbers.",
        "panel": "A fair record", "rows": [
            ("Written before kick-off", "So hindsight can't edit it"),
            ("Graded on the real result", "Wins and misses alike"),
            ("Kept all season", "Every pick counts"),
        ],
    },
    {
        "file": "vol-3-s2.png", "tag": "02 · The numbers", "head": "Your year in", "head2": "four numbers.",
        "sub": "An illustrative year: 120 picks, 54 right, average price 2.30.",
        "panel": "Illustrative year", "rows": [
            ("Picks made: 120", ""),
            ("Picks right: 54", ""),
            ("Hit rate: 45.0%", "54 divided by 120"),
            ("Implied chance: 43.5%", "100 divided by 2.30"),
        ],
    },
    {
        "file": "vol-3-s3.png", "tag": "03 · Luck and skill", "head": "Luck can look", "head2": "like skill.",
        "sub": "Over a small number of picks, luck explains a lot, in both directions.",
        "panel": "Read it fairly", "rows": [
            ("Not one month", "Good or bad, it's a small sample"),
            ("Compare with the prices", "Not with 50%"),
            ("Look for patterns", "By league, favourites or long shots"),
        ],
    },
    {
        "file": "vol-3-s4.png", "tag": "04 · Calibration", "head": "When you said 70%,", "head2": "did it happen?",
        "sub": "Group your calls by confidence and count how often each group came in.",
        "panel": "Illustrative check", "rows": [
            ("Said 50%: came in 47.5%", "19 of 40 calls"),
            ("Said 70%: came in 60.0%", "18 of 30 calls"),
            ("Said 90%: came in 70.0%", "7 of 10 calls"),
        ],
    },
    {
        "file": "vol-3-s5.png", "tag": "05 · Money check", "head": "An honest look", "head2": "at what you spent.",
        "sub": "Add up deposits and withdrawals. If you can't, that's worth noticing too.",
        "panel": "Take seriously", "mark": "x", "rows": [
            ("Spending more than planned", "More than once"),
            ("Chasing losses", "Or using money meant for bills"),
            ("Borrowing or hiding it", "From people close to you"),
            ("Call 0800 006 008", "Free and confidential"),
        ],
    },
    {
        "file": "vol-3-s6.png", "tag": "06 · The plan", "head": "A simple plan", "head2": "for 2027.",
        "sub": "Decide the rules while you're calm, not on matchday.",
        "panel": "Your 2027 rules", "numbered": True, "rows": [
            ("Monthly budget", "The cost of entertainment"),
            ("Deposit limits", "So the budget is enforced"),
            ("Time limits", "As well as money limits"),
            ("Quarterly review", "With your four numbers"),
        ],
    },
    {
        "file": "vol-3-s7.png", "tag": "07 · Myth check", "head": "Three end-of-year", "head2": "myths.",
        "sub": "Comforting ideas that don't survive a look at the numbers.",
        "panel": "Not true", "mark": "x", "rows": [
            ("A good year is due", "Each year is its own event"),
            ("Only bad luck stopped me", "Luck cuts both ways"),
            ("A system will fix it", "No system removes the margin"),
        ],
    },
]

VOL4_SECTIONS = [
    {
        "file": "vol-4-s1.png", "tag": "01 · The streak", "head": "12 out of 15", "head2": "proves little.",
        "sub": "If 1,000 people each call 15 coin tosses, about 18 go 12-3 or better by luck alone.",
        "panel": "Coin tosses, 15 calls", "rows": [
            ("1,000 people", "No skill at all"),
            ("About 18 go 12-3 or better", "1.8%, by luck alone"),
            ("They're the ones you hear about", "Nobody posts 7-8"),
        ],
    },
    {
        "file": "vol-4-s2.png", "tag": "02 · Sample size", "head": "How many picks", "head2": "is enough?",
        "sub": "Where luck alone usually leaves a 50/50 record, about 95% of the time.",
        "panel": "Usual range of hit rate", "rows": [
            ("20 picks: 28% to 72%", "A story, not evidence"),
            ("100 picks: 40% to 60%", "Still a lot of luck"),
            ("400 picks: 45% to 55%", "Now it starts to say something"),
        ],
    },
    {
        "file": "vol-4-s3.png", "tag": "03 · The price matters", "head": "70% right can", "head2": "still lose.",
        "sub": "100 picks of R10 each. The hit rate means nothing without the prices.",
        "panel": "Back for R1,000", "rows": [
            ("70% at 1.30: R910", "A loss of R90"),
            ("40% at 3.00: R1,200", "Lower hit rate, more back"),
            ("Ask for both", "Hit rate and prices, every time"),
        ],
    },
    {
        "file": "vol-4-s4.png", "tag": "04 · Receipts", "head": "Screenshots", "head2": "aren't records.",
        "sub": "A screenshot shows one slip someone chose to share. A record shows them all.",
        "panel": "A trustworthy record", "rows": [
            ("Every pick", "Including the misses"),
            ("Locked before kick-off", "With the time on it"),
            ("Graded automatically", "On the real result"),
        ],
    },
    {
        "file": "vol-4-s5.png", "tag": "05 · Red flags", "head": "Six signs of", "head2": "selling hope.",
        "sub": "Easy to spot once you know them.",
        "panel": "Walk away from", "mark": "x", "rows": [
            ("Locks and certain wins", "Nothing in football is certain"),
            ("Only winning slips", "Where are the losers?"),
            ("Pay now, spots limited", "Pressure isn't evidence"),
            ("Fixed-match claims", "A scam at best"),
        ],
    },
    {
        "file": "vol-4-s6.png", "tag": "06 · The mirror", "head": "Judge your own", "head2": "picks too.",
        "sub": "The most important tipster to judge fairly is you.",
        "panel": "Your record", "numbered": True, "rows": [
            ("Pick before kick-off", "So it locks"),
            ("Note the price", "Read the hit rate against it"),
            ("Wait for a big sample", "A few hundred picks"),
        ],
    },
    {
        "file": "vol-4-s7.png", "tag": "07 · Myth check", "head": "Three tipster", "head2": "myths.",
        "sub": "They sound convincing. They don't survive the numbers.",
        "panel": "Not true", "mark": "x", "rows": [
            ("High hit rate means good", "Not without the prices"),
            ("Paid tips are better", "A price tag isn't evidence"),
            ("Some games are locks", "Even 1.10 loses 1 in 11"),
        ],
    },
]

VOL5_SECTIONS = [
    {
        "file": "vol-5-s1.png", "tag": "01 · Budget first", "head": "Set the number", "head2": "before matchday.",
        "sub": "Money you can afford to lose, after bills and savings, decided before payday.",
        "panel": "A budget that works", "rows": [
            ("Set before payday", "Not on matchday"),
            ("After bills and savings", "Never before"),
            ("Enforced by a limit", "Not just intended"),
        ],
    },
    {
        "file": "vol-5-s2.png", "tag": "02 · Stake size", "head": "Small stakes", "head2": "last longer.",
        "sub": "A R1,000 monthly budget at different stake sizes.",
        "panel": "Bets in the budget", "rows": [
            ("R10 stakes: 100 bets", "1% of the budget"),
            ("R20 stakes: 50 bets", "2% of the budget"),
            ("R250 stakes: 4 bets", "One bad weekend ends the month"),
        ],
    },
    {
        "file": "vol-5-s3.png", "tag": "03 · The margin", "head": "What the margin", "head2": "costs you.",
        "sub": "In a 105.7% market, about R94.60 of every R100 staked comes back on average.",
        "panel": "A month of bets", "rows": [
            ("40 bets of R20", "R800 staked"),
            ("Average cost: about R43", "The bookmaker's share"),
            ("Paid win or lose", "The cost of entertainment"),
        ],
    },
    {
        "file": "vol-5-s4.png", "tag": "04 · Limits", "head": "Limits that hold", "head2": "when you don't.",
        "sub": "Set them on a calm day, so they're there on a bad one.",
        "panel": "Set them now", "numbered": True, "rows": [
            ("Deposit limit", "Matched to your budget"),
            ("Loss limit", "Where offered"),
            ("Reality checks", "A reminder after a set time"),
            ("Breaks", "For a day or much longer"),
        ],
    },
    {
        "file": "vol-5-s5.png", "tag": "05 · Doubling up", "head": "Doubling up", "head2": "can't win.",
        "sub": "Start at R10 and double after every loss, all to win back R10.",
        "panel": "Losses in a row", "rows": [
            ("3 losses: R70 gone", "Next stake R80"),
            ("5 losses: R310 gone", "Next stake R320"),
            ("6 losses: R630 gone", "Next stake R640"),
        ],
    },
    {
        "file": "vol-5-s6.png", "tag": "06 · Money and mind", "head": "When the budget", "head2": "stops working.",
        "sub": "Signals that the plan has stopped doing its job.",
        "panel": "Take seriously", "mark": "x", "rows": [
            ("Topping up mid-month", "Beyond the plan"),
            ("Chasing losses", "Betting bigger to win it back"),
            ("Borrowing or hiding it", "From people close to you"),
            ("Call 0800 006 008", "Free and confidential"),
        ],
    },
    {
        "file": "vol-5-s7.png", "tag": "07 · Myth check", "head": "Three bankroll", "head2": "myths.",
        "sub": "Plans that sound clever but can't change the maths.",
        "panel": "Not true", "mark": "x", "rows": [
            ("Bigger stakes win it back", "They make losses bigger too"),
            ("A system beats the margin", "No plan removes it"),
            ("Bonus money is free", "Read the play-through rules"),
        ],
    },
]

VOL6_SECTIONS = [
    {
        "file": "vol-6-s1.png", "tag": "01 · One shot", "head": "What one xG", "head2": "number means.",
        "sub": "The chance that a shot like this one becomes a goal. Models differ a little.",
        "panel": "Rough xG", "rows": [
            ("Penalty: about 0.79", "Some models a little lower"),
            ("Close range, central: 0.3 to 0.6", "In the six-yard box"),
            ("From distance: 0.02 to 0.05", "Outside the area"),
        ],
    },
    {
        "file": "vol-6-s2.png", "tag": "02 · Adding up", "head": "From shots to", "head2": "a match total.",
        "sub": "Add every shot's xG together for a team's expected goals.",
        "panel": "Illustrative home side", "rows": [
            ("Penalty: 0.79", ""),
            ("Two good chances: 0.45 + 0.30", ""),
            ("Ten long shots: 0.56", ""),
            ("Total: 2.1 xG", "Away side: 0.4 from 8 shots"),
        ],
    },
    {
        "file": "vol-6-s3.png", "tag": "03 · The scoreline", "head": "A 1-1 draw,", "head2": "2.1 v 0.4 xG.",
        "sub": "Goals decide matches. Chances tell you more about the next one.",
        "panel": "Read it fairly", "rows": [
            ("One match is tiny", "Look at five to ten games"),
            ("Check both ends", "xG for and against"),
            ("Above its xG?", "Good finishing, luck, or both"),
        ],
    },
    {
        "file": "vol-6-s4.png", "tag": "04 · Many or one", "head": "Same xG,", "head2": "different story.",
        "sub": "Both teams have 0.9 xG. Who scores at least once more often?",
        "panel": "Chance of at least one goal", "rows": [
            ("Three chances of 0.30", "About 66%"),
            ("One chance of 0.90", "90%"),
        ],
    },
    {
        "file": "vol-6-s5.png", "tag": "05 · Blind spots", "head": "What xG", "head2": "can't see.",
        "sub": "xG measures shots. Plenty of football happens without one.",
        "panel": "Missing from xG", "mark": "x", "rows": [
            ("Chances with no shot", "The cross nobody touched"),
            ("Who is shooting", "Striker or centre-back"),
            ("Game state", "A team 2-0 up sits back"),
        ],
    },
    {
        "file": "vol-6-s6.png", "tag": "06 · Using it", "head": "Use xG", "head2": "sensibly.",
        "sub": "A tool, not a verdict.",
        "panel": "Good habits", "numbered": True, "rows": [
            ("Use a run of games", "Five to ten at least"),
            ("Look at both ends", "For and against"),
            ("Check the context", "Red cards, injuries, leads"),
            ("The market knows xG", "Prices usually reflect it"),
        ],
    },
    {
        "file": "vol-6-s7.png", "tag": "07 · Myth check", "head": "Three xG", "head2": "myths.",
        "sub": "Useful numbers, often over-sold.",
        "panel": "Not true", "mark": "x", "rows": [
            ("xG predicts the score", "It describes the chances"),
            ("High xG means a win is due", "Each match is its own event"),
            ("xG is a secret edge", "Everyone uses it"),
        ],
    },
]

VOL7_SECTIONS = [
    {
        "file": "vol-7-s1.png", "tag": "01 · The rivalry", "head": "What makes", "head2": "a derby.",
        "sub": "Shared streets, shared history, and bragging rights until the next meeting.",
        "panel": "Great rivalries", "rows": [
            ("Chiefs v Pirates", "The Soweto derby"),
            ("Celtic v Rangers", "Glasgow"),
            ("Arsenal v Tottenham", "North London"),
        ],
    },
    {
        "file": "vol-7-s2.png", "tag": "02 · The form book", "head": "The table", "head2": "matters less.",
        "sub": "Why rivalry narrows the gap between two sides.",
        "panel": "On derby day", "rows": [
            ("Motivation evens out", "Both sides raise their game"),
            ("Home advantage shrinks", "Shared city, split crowd"),
            ("Caution", "Losing hurts more than winning helps"),
        ],
    },
    {
        "file": "vol-7-s3.png", "tag": "03 · Pressure", "head": "Nerves, cards", "head2": "and caution.",
        "sub": "Big occasions change how players behave, especially early on.",
        "panel": "Often seen", "rows": [
            ("Cagey first halves", "Nobody wants the big mistake"),
            ("More fouls and cards", "Intensity runs high"),
            ("Set pieces matter", "Tight games turn on one moment"),
        ],
    },
    {
        "file": "vol-7-s4.png", "tag": "04 · Fan bias", "head": "Your heart is a", "head2": "poor forecaster.",
        "sub": "We overrate our own team, most of all against a rival.",
        "panel": "Call it fairly", "numbered": True, "rows": [
            ("Write your chance first", "Before the prices"),
            ("Think like a neutral", "What would they give you?"),
            ("Compare with the market", "100 divided by the price"),
        ],
    },
    {
        "file": "vol-7-s5.png", "tag": "05 · Worked example", "head": "Reading a", "head2": "derby market.",
        "sub": "An illustrative derby, not a real match.",
        "panel": "Price and implied chance", "rows": [
            ("Home 2.60", "38.5%"),
            ("Draw 3.00", "33.3%"),
            ("Away 2.90", "34.5%"),
            ("Total 106.3%", "A margin of about 6.3 points"),
        ],
    },
    {
        "file": "vol-7-s6.png", "tag": "06 · Off the pitch", "head": "Rivalry", "head2": "with respect.",
        "sub": "The best derbies are loud, proud and safe.",
        "panel": "On derby day", "rows": [
            ("Banter, not abuse", "Online and in the stands"),
            ("Plan your trip", "Travel together"),
            ("Budget before the build-up", "Need to talk? 0800 006 008"),
        ],
    },
    {
        "file": "vol-7-s7.png", "tag": "07 · Myth check", "head": "Three derby", "head2": "myths.",
        "sub": "Rivalry rewrites the usual rules.",
        "panel": "Not true", "mark": "x", "rows": [
            ("Higher in the table wins", "Rivalry narrows the gap"),
            ("A home derby is a banker", "Home advantage shrinks"),
            ("Wanting it more wins it", "Both teams want it"),
        ],
    },
]

VOLS = [
    {
        "volume": 1, "month": "DECEMBER 2026", "pillar": "Betting literacy", "short": "Odds Decoded",
        "hero": ("2.10", "47.6%"), "equals": True, "hero_caption": "The chance hiding inside every price.",
        "headline": ("ODDS", "DECODED"),
        "dek": "What a price says, what it hides, and why likely isn't the same as a good price.",
        "share_caption": "100 ÷ price = the chance",
        "cover_lines": [
            ("105.7%", "The margin hiding in every market"),
            ("× 3", "Why accumulators multiply the margin"),
            ("MYTHS", "Short odds aren't safe, and three more"),
            ("QUIZ", "Test yourself, plus a glossary"),
        ],
        "sections": VOL1_SECTIONS,
    },
    {
        "volume": 2, "month": "DECEMBER 2026", "pillar": "Prediction craft", "short": "The Festive Fixture Pile-Up",
        "hero": ("XI", "ROTATED"), "equals": False, "hero_caption": "Who starts matters more in December.",
        "headline": ("THE FESTIVE", "PILE-UP"),
        "dek": "Rotation, tired legs and crowded calendars, and how to adjust a prediction without over-reacting.",
        "share_caption": "Who comes in matters most",
        "cover_lines": [
            ("ROTATION", "Four questions for a changed line-up"),
            ("FATIGUE", "What to check before a festive match"),
            ("ADJUST", "Why one missing star rarely flips a match"),
            ("CHECKLIST", "Six habits for the busiest month"),
        ],
        "sections": VOL2_SECTIONS,
    },
    {
        "volume": 3, "month": "DECEMBER 2026", "pillar": "Money and mind", "short": "Your Year in Review",
        "hero": ("2026", "REVIEWED"), "equals": False, "hero_caption": "Your record, read honestly.",
        "headline": ("YOUR YEAR", "IN REVIEW"),
        "dek": "Your record, your calibration, your spending and a simple plan for 2027.",
        "share_caption": "Your record, read honestly",
        "cover_lines": [
            ("4 NUMBERS", "Your whole year at a glance"),
            ("70%?", "A simple calibration check"),
            ("MONEY", "An honest spending check"),
            ("2027", "A plan made while you're calm"),
        ],
        "sections": VOL3_SECTIONS,
    },
    {
        "volume": 4, "month": "JANUARY 2027", "pillar": "Data and integrity", "short": "No Such Thing as a Lock",
        "hero": ("12-3", "STREAK"), "equals": False, "hero_caption": "A hot streak isn't a record.",
        "headline": ("NO SUCH THING", "AS A LOCK"),
        "dek": "How to judge a tipster: sample size, the prices they took, and why a time-stamped record beats a screenshot.",
        "share_caption": "A streak isn't a record",
        "cover_lines": [
            ("SAMPLE", "Why 20 picks tell you almost nothing"),
            ("70% AT 1.30", "A high hit rate that still loses money"),
            ("RECEIPTS", "Time-stamped records versus screenshots"),
            ("RED FLAGS", "Six signs a tipster is selling hope"),
        ],
        "sections": VOL4_SECTIONS,
    },
    {
        "volume": 5, "month": "JANUARY 2027", "pillar": "Money and mind", "short": "Bankroll Without the Myths",
        "hero": ("BUDGET", "FIRST"), "equals": False, "hero_caption": "Set it before matchday, not after.",
        "headline": ("BANKROLL", "WITHOUT MYTHS"),
        "dek": "Budgets, stake sizes and limits that hold, and why no staking plan can beat the margin.",
        "share_caption": "Set the budget first",
        "cover_lines": [
            ("BUDGET", "Money you can afford to lose, set in advance"),
            ("FLAT STAKES", "Why small, steady stakes last longer"),
            ("LIMITS", "Deposit, time and loss limits that hold"),
            ("MYTHS", "Doubling up and other plans that can't win"),
        ],
        "sections": VOL5_SECTIONS,
    },
    {
        "volume": 6, "month": "JANUARY 2027", "pillar": "Data and integrity", "short": "Expected Goals Explained",
        "hero": ("0.79", "xG"), "equals": False, "hero_caption": "Roughly what a penalty is worth.",
        "headline": ("EXPECTED", "GOALS (xG)"),
        "dek": "What xG measures, what it misses, and how to use it without pretending it predicts the score.",
        "share_caption": "Chances, not just goals",
        "cover_lines": [
            ("1 SHOT", "Why a penalty is worth about 0.79 goals"),
            ("2.1 v 0.4", "How to read an xG scoreline"),
            ("BLIND SPOTS", "What xG can't see"),
            ("QUIZ", "Test yourself, plus a glossary"),
        ],
        "sections": VOL6_SECTIONS,
    },
    {
        "volume": 7, "month": "JANUARY 2027", "pillar": "Sports culture", "short": "Derby Day",
        "hero": ("FORM", "BOOK?"), "equals": False, "hero_caption": "Rivalry games play by their own rules.",
        "headline": ("DERBY", "DAY"),
        "dek": "Why rivalry games break the form book, from the Soweto derby to Europe's biggest grudge matches.",
        "share_caption": "Rivalry beats the table",
        "cover_lines": [
            ("SOWETO", "Chiefs v Pirates and why the table lies"),
            ("PRESSURE", "Nerves, cards and cagey first halves"),
            ("TIGHT GAMES", "Why derbies are hard to call"),
            ("FAN BIAS", "Calling a derby when it's your team"),
        ],
        "sections": VOL7_SECTIONS,
    },
]

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    want = sys.argv[1] if len(sys.argv) > 1 else ""
    for v in VOLS:
        if want and str(v["volume"]) != want:
            continue
        n = v["volume"]
        cover(v).save(OUT / f"vol-{n}-cover.png", optimize=True)
        share(v).save(OUT / f"vol-{n}-share.png", optimize=True)
        for spec in v["sections"]:
            section(spec, v).save(OUT / spec["file"], optimize=True)
        print(f"vol {n}: wrote", 2 + len(v["sections"]), "images")
