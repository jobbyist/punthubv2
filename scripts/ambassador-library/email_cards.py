"""Images between paragraphs for the ambassador emails (1200x630, public/newsroom/sections). Run: python3 scripts/ambassador-library/email_cards.py"""
import base64, pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
LOGO = "data:image/png;base64," + base64.b64encode((ROOT / "public/brand/puntr-wordmark-dark.png").read_bytes()).decode()
CARDS = [
 ("ambassador-dashboard", "Your dashboard", "Everything", "in one place.", ["Your Festive League link", "Graphics and captions", "Live results and targets"]),
 ("ambassador-festive", "Festive League", "One league.", "Every member.", ["26 December to 7 January", "Free to play", "Picks lock at kick-off"]),
 ("ambassador-private-league", "Your own Mini-League", "Your people.", "Your table.", ["Name it for your followers", "Share it on WhatsApp", "3 points per correct pick"]),
 ("ambassador-co-captain", "Festive League", "You're in,", "co-captain.", ["Share your link", "Make your picks", "Lead the table talk"]),
]
def html(tag, a, b, rows):
    li = "".join(f'<div style="display:flex;align-items:center;gap:18px;padding:20px 0;{"border-top:1px solid #e5e5e5;" if i else ""}"><span style="flex:none;width:36px;height:36px;border-radius:12px;background:#16A34A;color:#fff;display:grid;place-items:center;font:800 18px Montserrat">{i+1}</span><span style="font:600 25px/1.3 Inter;color:#0D0D0D">{r}</span></div>' for i, r in enumerate(rows))
    return f"""<!doctype html><meta charset="utf-8"><body style="margin:0;width:1200px;height:630px;background:#0D0D0D;color:#fff;font-family:Inter;box-sizing:border-box;padding:56px 64px;display:flex;flex-direction:column;justify-content:space-between;border-top:10px solid #16A34A">
<img src="{LOGO}" style="width:150px"><div style="display:flex;align-items:center;gap:48px"><div style="flex:1"><div style="color:#16A34A;font-weight:700;font-size:22px;letter-spacing:2px;text-transform:uppercase">{tag}</div>
<h1 style="font:800 66px/1.08 Montserrat;margin:18px 0 0">{a}<br><span style="color:#16A34A">{b}</span></h1></div>
<div style="width:470px;box-sizing:border-box;background:#fff;border-radius:24px;padding:14px 30px">{li}</div></div>
<div style="font-size:18px;color:#d1d5db">18+ only. T&amp;Cs apply. National Responsible Gambling Programme helpline: 0800 006 008.</div></body>"""
with sync_playwright() as pw:
    browser = pw.chromium.launch(); page = browser.new_page(viewport={"width": 1200, "height": 630})
    for name, *spec in CARDS:
        page.set_content(html(*spec), wait_until="networkidle")
        page.screenshot(path=str(ROOT / f"public/newsroom/sections/{name}.png"))
    browser.close()
