"""Newsroom cover: python3 scripts/puntpicks-assets/cover.py"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from common import *
from playwright.sync_api import sync_playwright
HTML = f"""<style>{CSS}body{{width:1200px;height:630px;position:relative}}</style>
{PITCH % 'right:-120px;top:-60px;width:620px;height:620px'}
<div style="position:absolute;left:72px;top:64px"><img src="{WORDMARK_DARK}" style="height:34px"></div>
<div style="position:absolute;left:72px;top:150px"><span class="tag" style="padding:6px 14px;font-size:16px">New</span>
<div style="margin-top:22px">{logo(64)}</div>
<h1 style="font-size:60px;margin-top:26px;max-width:760px">PUNT AI drafts.<br><span class="g">You lock.</span></h1>
<p style="margin-top:20px;font-size:22px;max-width:700px;color:rgba(255,255,255,.82)">Draft football picks from recorded results and cited research. Review each one. Lock only what you want.</p></div>
<div class="rg" style="left:72px;right:72px;bottom:34px">{RG}</div>"""
with sync_playwright() as p:
    b = p.chromium.launch()
    try:
        pg = b.new_page(viewport={"width":1200,"height":630})
        pg.set_content(HTML); pg.wait_for_timeout(400)
        pg.screenshot(path=str(ROOT/"public/newsroom/puntpicks.png"))
    finally:
        b.close()
