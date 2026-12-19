"""NO PUNT INTENDED. print PDFs (A4), one per issue, with WeasyPrint.

The PDFs are not kept in this public repository: readers get them only through the email form, from the private
`npi` storage bucket (Admin > NO PUNT INTENDED uploads them). Same words as the web page: the issue data comes from
src/content/npi through a small Bun export.

  bun -e 'import {BUNDLED_ISSUES} from "./src/content/npi"; console.log(JSON.stringify(BUNDLED_ISSUES))' > /tmp/issues.json
  python3 scripts/npi-assets/pdf.py /tmp/issues.json /tmp/npi-pdfs     # writes <slug>.pdf for each issue
"""
import html
import json
import pathlib
import re
import sys

from weasyprint import HTML

ROOT = pathlib.Path(__file__).resolve().parents[2]
FS = ROOT / "node_modules/@fontsource"
PUBLIC = ROOT / "public"


def esc(s: str) -> str:
    return html.escape(s, quote=True)


def inline(s: str) -> str:
    """`**bold**` and `[label](/path)` (links become puntr.co.za links in print)."""
    out = esc(s)
    out = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", out)
    out = re.sub(r"\[([^\]]+)\]\((/[^)\s]*)\)", r'<a href="https://puntr.co.za\2">\1</a>', out)
    return out


def img(src: str) -> str:
    return (PUBLIC / src.lstrip("/")).as_uri()


def font_faces() -> str:
    faces = []
    for fam, weights in (("montserrat", (700, 800, 900)), ("inter", (400, 600, 700))):
        name = "Montserrat" if fam == "montserrat" else "Inter"
        for w in weights:
            path = (FS / fam / "files" / f"{fam}-latin-{w}-normal.woff").as_uri()
            faces.append(f"@font-face{{font-family:{name};font-weight:{w};src:url({path})}}")
    return "\n".join(faces)


CSS = """
@page { size: A4; margin: 18mm 17mm 20mm;
  @bottom-left { content: "NO PUNT INTENDED. · Vol. VOLUME · puntr.co.za"; font: 600 7.5pt Inter; color: #6b6b6b; }
  @bottom-right { content: "18+ only · Helpline 0800 006 008 · " counter(page); font: 600 7.5pt Inter; color: #6b6b6b; } }
@page cover { margin: 0; @bottom-left { content: none } @bottom-right { content: none } }
body { font: 400 10.5pt/1.62 Inter; color: #0d0d0d; }
.cover { page: cover; height: 297mm; width: 210mm; background: #0d0d0d; display: flex; align-items: center; justify-content: center; }
.cover img { height: 297mm; width: auto; display: block; margin: 0 auto; }
h1, h2, h3, .k, .mast { font-family: Montserrat; }
.mast { font-weight: 800; font-size: 9pt; letter-spacing: .14em; text-transform: uppercase; color: #16a34a; }
.k { page-break-after: avoid; break-after: avoid; font-weight: 800; font-size: 8pt; letter-spacing: .16em; text-transform: uppercase; color: #16a34a; margin: 0 0 2mm; }
h1 { font-weight: 900; font-size: 30pt; line-height: 1; text-transform: uppercase; margin: 3mm 0 4mm; }
h1 .dot { display: inline-block; width: 4mm; height: 4mm; background: #16a34a; margin-left: 1.5mm; }
h2 { font-weight: 800; font-size: 19pt; line-height: 1.08; margin: 0 0 2mm; page-break-after: avoid; break-after: avoid; }
.stand { break-after: avoid; }
h3 { font-weight: 800; font-size: 12pt; margin: 4mm 0 1mm; page-break-after: avoid; }
.dek { font-size: 12pt; color: #3a3a3a; margin: 0 0 4mm; }
.meta { font-size: 8.5pt; color: #6b6b6b; border-top: 2px solid #0d0d0d; padding-top: 2mm; margin-bottom: 6mm; }
.stand { font-weight: 600; font-size: 11pt; color: #4b4b4b; margin: 0 0 3mm; }
section { margin-top: 9mm; }
section.sec { page-break-before: auto; }
p { margin: 0 0 3mm; }
a { color: #16a34a; font-weight: 600; text-decoration: none; }
figure { margin: 3mm 0 4mm; page-break-inside: avoid; }
figure img { width: 100%; display: block; border: 0.5pt solid #e5e5e5; }
table { width: 100%; border-collapse: collapse; font-size: 9.5pt; margin: 2mm 0 4mm; page-break-inside: avoid; }
caption { caption-side: top; text-align: left; font: 800 7.5pt Montserrat; letter-spacing: .12em; text-transform: uppercase; color: #6b6b6b; padding-bottom: 1.5mm; }
th { background: #0d0d0d; color: #fff; text-align: left; padding: 1.6mm 2.4mm; font-weight: 700; }
td { padding: 1.6mm 2.4mm; border-bottom: 0.5pt solid #e5e5e5; }
td:first-child { font-weight: 600; }
tr:nth-child(even) td { background: #f5f5f5; }
blockquote { border-top: 1.2mm solid #16a34a; border-bottom: 1.2mm solid #16a34a; margin: 5mm 0; padding: 4mm 0; font: 800 15pt/1.2 Montserrat; page-break-inside: avoid; }
.callout { border-left: 1.2mm solid #16a34a; background: #f0f9f3; padding: 3mm 4mm; margin: 3mm 0 4mm; page-break-inside: avoid; }
.callout.myth { border-left-color: #0d0d0d; background: #f3f3f3; }
.callout .t { font: 800 7.5pt Montserrat; letter-spacing: .14em; text-transform: uppercase; color: #16a34a; }
.callout .h { font: 800 11pt Montserrat; margin: 1mm 0; }
.callout ul { margin: 1mm 0 0; padding-left: 4mm; }
ol, ul { padding-left: 6mm; margin: 0 0 3mm; }
li { margin-bottom: 1.2mm; }
.dropcap { font-size: 12pt; }
.quiz { background: #0d0d0d; color: #fff; padding: 6mm; page-break-inside: avoid; }
.quiz h2 { color: #fff; }
.quiz li { margin-bottom: 3mm; }
.quiz .a { color: #9fe3b8; font-size: 9.5pt; }
.gloss { columns: 2; column-gap: 8mm; }
.gloss div { break-inside: avoid; border-top: 1.2pt solid #0d0d0d; padding-top: 1.5mm; margin-bottom: 3mm; }
.gloss b { font-family: Montserrat; }
.next { border: 1.2mm solid #16a34a; padding: 5mm; page-break-inside: avoid; }
.feat { background: #0d0d0d; color: #fff; padding: 4mm 5mm; margin: 4mm 0; page-break-inside: avoid; border-left: 2mm solid #16a34a; }
.feat .t { font: 800 7.5pt Inter; letter-spacing: 0.14em; text-transform: uppercase; color: #16a34a; }
.feat .h { font-family: Montserrat; font-weight: 800; font-size: 12pt; margin-top: 1mm; }
.feat p { margin: 1mm 0 0; font-size: 9.5pt; color: #e5e5e5; }
.feat .u { font: 700 9pt Inter; color: #16a34a; margin-top: 1.5mm; }
.rg { margin-top: 8mm; font-size: 8.5pt; color: #4b4b4b; border-top: 0.5pt solid #d4d4d4; padding-top: 3mm; }
"""


_COMMON = json.loads((pathlib.Path(__file__).resolve().parents[2] / "src/locales/en-ZA/common.json").read_text())
FEATURES = _COMMON["npi"]["mag"]["feature"]
FEATURE_KICKER = FEATURES["kicker"]
# Same paths as src/lib/npi-features.ts.
FEATURE_PATHS = {
    "matchday": "/discover", "leagues": "/leagues", "slips": "/slips", "tools": "/tools",
    "tipsterSupport": "/tipster-support", "leaderboards": "/leaderboards", "duels": "/duels",
    "puntPoints": "/puntpoints", "pools": "/pools", "forum": "/forum", "responsiblePlay": "/responsible-play",
}


def block(b: dict) -> str:
    t = b["type"]
    if t == "p":
        return f"<p>{inline(b['text'])}</p>"
    if t == "h3":
        return f"<h3>{esc(b['text'])}</h3>"
    if t == "list":
        tag = "ol" if b.get("ordered") else "ul"
        return f"<{tag}>" + "".join(f"<li>{inline(i)}</li>" for i in b["items"]) + f"</{tag}>"
    if t == "table":
        head = "".join(f"<th>{esc(h)}</th>" for h in b["head"])
        rows = "".join("<tr>" + "".join(f"<td>{esc(c)}</td>" for c in r) + "</tr>" for r in b["rows"])
        return f"<table><caption>{esc(b['caption'])}</caption><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table>"
    if t == "quote":
        return f"<blockquote>“{esc(b['text'])}”</blockquote>"
    if t == "callout":
        label = {"key": "Key points", "myth": "Myth check", "try": "Try this", "care": "Keep it fun"}[b["tone"]]
        items = b["items"]
        body = f"<p>{inline(items[0])}</p>" if len(items) == 1 else "<ul>" + "".join(f"<li>{inline(i)}</li>" for i in items) + "</ul>"
        return f'<div class="callout {b["tone"]}"><div class="t">{label}</div><div class="h">{esc(b["title"])}</div>{body}</div>'
    if t == "image":
        return f'<figure><img src="{img(b["src"])}" alt="{esc(b["alt"])}"></figure>'
    if t == "feature":
        f = FEATURES[b["feature"]]
        line = inline(b["text"]) if b.get("text") else esc(f["line"])
        return (f'<div class="feat"><div class="t">{esc(FEATURE_KICKER)}</div><div class="h">{esc(f["title"])}</div>'
                f'<p>{line}</p><div class="u">puntr.co.za{FEATURE_PATHS[b["feature"]]}</div></div>')
    return ""


def issue_html(i: dict) -> str:
    css = CSS.replace("VOLUME", str(i["volume"]))
    parts = [f"<html><head><meta charset='utf-8'><title>NO PUNT INTENDED. Vol. {i['volume']}: {esc(i['title'])}</title>",
             f"<style>{font_faces()}{css}</style></head><body>"]
    parts.append(f'<div class="cover"><img src="{img(i["cover"])}" alt="{esc(i["coverAlt"])}"></div>')
    parts.append(f'<div class="mast">NO PUNT INTENDED. · A Puntr weekly · Vol. {i["volume"]} · {esc(i["pillar"])}</div>')
    parts.append(f'<h1>{esc(i["title"])}<span class="dot"></span></h1><p class="dek">{esc(i["subtitle"])}</p>')
    parts.append(f'<div class="meta">{esc(i["byline"])} · puntr.co.za/no-punt-intended/{i["slug"]} · {i["minutes"]} min read</div>')
    parts.append('<div class="k">From the editors</div>')
    for n, p in enumerate(i["editorNote"]):
        parts.append(f'<p class="{"dropcap" if n == 0 else ""}">{inline(p)}</p>')
    parts.append("<h3>In this issue</h3><ol>" + "".join(f"<li>{esc(s['title'])}</li>" for s in i["sections"]) + "<li>Quick quiz and glossary</li></ol>")
    for s in i["sections"]:
        parts.append(f'<section class="sec"><div class="k">{esc(s["kicker"])}</div><h2>{esc(s["title"])}</h2>')
        if s.get("standfirst"):
            parts.append(f'<p class="stand">{esc(s["standfirst"])}</p>')
        parts.extend(block(b) for b in s["blocks"])
        parts.append("</section>")
    if i["quiz"]:
        qs = "".join(f"<li><b>{esc(q['question'])}</b><br><span class='a'>Answer: {esc(q['answer'])}</span></li>" for q in i["quiz"])
        parts.append(f'<section class="quiz"><div class="k">Test yourself</div><h2>Quick quiz</h2><ol>{qs}</ol></section>')
    if i["glossary"]:
        gl = "".join(f"<div><b>{esc(g['term'])}</b><br>{esc(g['meaning'])}</div>" for g in i["glossary"])
        parts.append(f'<section><div class="k">Words to know</div><h2>Glossary</h2><div class="gloss">{gl}</div></section>')
    n = i["next"]
    parts.append(f'<section class="next"><div class="k">Coming next · Vol. {n["volume"]}</div><h2>{esc(n["title"])}</h2><p>{esc(n["body"])}</p></section>')
    parts.append('<p class="rg">For information only. Nothing in NO PUNT INTENDED. is betting advice, and past results never predict future ones. '
                 "Puntr never takes or places bets. 18+ only. If betting stops being fun, call the National Responsible Gambling Programme "
                 "on 0800 006 008, free and confidential. © Puntr, puntr.co.za.</p>")
    parts.append("</body></html>")
    return "".join(parts)


if __name__ == "__main__":
    issues = json.load(open(sys.argv[1]))
    out = pathlib.Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    for i in issues:
        i.setdefault("minutes", max(1, round(sum(len(p.split()) for p in i["editorNote"]) / 220)))
        HTML(string=issue_html(i), base_url=str(ROOT)).write_pdf(out / f"{i['slug']}.pdf")
        print("wrote", i["slug"])
