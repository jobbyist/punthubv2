"""Section images for Newsroom articles (owner rule, 19 Dec 2026: images between sections).

Draws a 1200x630 card in the Puntr cover style: ink background, wordmark, green tag, a two-part
headline (white, then green), one supporting line, a white fact panel and the 18+ line. Square corners.
Uses Pillow and the Montserrat/Inter files from node_modules/@fontsource (run `bun install` first).

  python3 scripts/newsroom-assets/section_card.py           # draws every card in specs.py
  python3 scripts/newsroom-assets/section_card.py mini      # only files whose name contains "mini"
  python3 scripts/newsroom-assets/section_card.py auto/     # the fixed set for AI-written articles (auto_specs.py)
"""
import pathlib, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "public/newsroom/sections"
FS = ROOT / "node_modules/@fontsource"
INK, WHITE, GREEN = (10, 10, 10), (255, 255, 255), (22, 163, 74)
MUTED, PANEL_TEXT, PANEL_MUTED, RULE = (214, 214, 214), (13, 13, 13), (82, 82, 82), (229, 229, 229)
RG = "18+ only. T&Cs apply. National Responsible Gambling Programme helpline: 0800 006 008."
W, H = 1200, 630


def font(family: str, weight: int, size: int) -> ImageFont.FreeTypeFont:
    # Basic layout: Raqm spaces some letter pairs wrongly with these WOFF files at small sizes.
    path = FS / family / "files" / f"{family}-latin-{weight}-normal.woff"
    return ImageFont.truetype(str(path), size, layout_engine=ImageFont.Layout.BASIC)


def wrap(draw, text, f, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = f"{cur} {w}".strip()
        if draw.textlength(t, font=f) <= width or not cur:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def check(draw, x, y, s):
    draw.line([(x + s * 0.24, y + s * 0.52), (x + s * 0.43, y + s * 0.70), (x + s * 0.76, y + s * 0.32)], fill=WHITE, width=3)


def cross(draw, x, y, s):
    draw.line([(x + s * 0.3, y + s * 0.3), (x + s * 0.7, y + s * 0.7)], fill=WHITE, width=3)
    draw.line([(x + s * 0.7, y + s * 0.3), (x + s * 0.3, y + s * 0.7)], fill=WHITE, width=3)


def card(spec: dict) -> Image.Image:
    im = Image.new("RGB", (W, H), INK)
    d = ImageDraw.Draw(im)
    # Faint centre-circle, as on the release covers.
    d.ellipse([640, 150, 1440, 950], outline=(14, 58, 28), width=6)
    d.rectangle([0, 0, W, 8], fill=GREEN)

    wm = Image.open(ROOT / "public/brand/puntr-wordmark-dark.png").convert("RGBA")
    wm = wm.resize((int(wm.width * 34 / wm.height), 34), Image.LANCZOS)
    im.paste(wm, (72, 56), wm)

    left_w = 560
    tag = spec["tag"].upper()
    tf = font("inter", 700, 15)
    tw = d.textlength(tag, font=tf)
    d.rectangle([72, 124, 72 + tw + 28, 124 + 34], fill=GREEN)
    d.text((86, 131), tag, font=tf, fill=WHITE)

    # Headline: shrink until both parts fit in four lines.
    for size in range(54, 33, -2):
        hf = font("montserrat", 800, size)
        l1 = wrap(d, spec["head"], hf, left_w)
        l2 = wrap(d, spec["head2"], hf, left_w) if spec.get("head2") else []
        if len(l1) + len(l2) <= 4:
            break
    y = 184
    lh = int(size * 1.12)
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

    # Fact panel.
    px0, py0, px1, py1 = 676, 56, 1128, 560
    d.rectangle([px0, py0, px1, py1], fill=WHITE)
    d.rectangle([px0, py0, px1, py0 + 6], fill=GREEN)
    pt = font("montserrat", 800, 19)
    d.text((px0 + 28, py0 + 30), spec["panel"].upper(), font=pt, fill=GREEN)
    rows = spec["rows"]
    lf, df = font("inter", 600, 20), font("inter", 400, 17)
    top, bottom = py0 + 78, py1 - 22
    rh = (bottom - top) / len(rows)
    numbered = spec.get("numbered", False)
    nf = font("montserrat", 800, 18)
    for i, (label, detail) in enumerate(rows):
        ry = top + i * rh
        if i:
            d.line([(px0 + 28, ry), (px1 - 28, ry)], fill=RULE, width=1)
        dl = wrap(d, detail, df, px1 - px0 - 28 - 52 - 28) if detail else []
        block = 26 + len(dl) * 23
        cy = ry + (rh - block) / 2
        mx, ms = px0 + 28, 34
        my = ry + (rh - ms) / 2
        negative = spec.get("mark") == "x"
        d.rectangle([mx, my, mx + ms, my + ms], fill=INK if negative else GREEN)
        if negative:
            cross(d, mx, my, ms)
        elif numbered:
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


if __name__ == "__main__":
    sys.path.insert(0, str(pathlib.Path(__file__).parent))
    from specs import EMAIL_SPECS, SPECS
    from auto_specs import AUTO_SPECS

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "auto").mkdir(parents=True, exist_ok=True)
    want = sys.argv[1] if len(sys.argv) > 1 else ""
    for s in SPECS + EMAIL_SPECS + AUTO_SPECS:
        if want in s["file"]:
            card(s).save(OUT / s["file"], optimize=True)
            print("wrote", s["file"])
