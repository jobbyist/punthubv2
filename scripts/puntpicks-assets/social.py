"""Static social images: python3 scripts/puntpicks-assets/social.py [outdir]. Illustrative cards use invented teams and are labelled."""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from common import *
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "puntpicks-social"); OUT.mkdir(parents=True, exist_ok=True)
LINE = "Predict smarter. Prove it."
def frame(w, h, body, pad=80, pitch=''):
    return f"""<style>{CSS}body{{width:{w}px;height:{h}px;position:relative}}
.rg{{left:{pad}px;right:{pad}px;bottom:{230 if h>1800 else pad*.55}px;font-size:{max(14,w*.0135)}px}}</style>{pitch}{body}
<div class="rg">{RG}</div>"""
def top(pad, w):
    return f'<div style="position:absolute;left:{pad}px;top:{pad*.8}px"><img src="{WORDMARK_DARK}" style="height:{w*.034}px"></div>'
def card(w):
    s = w/1080
    return f"""<div style="background:#fff;color:#0D0D0D;width:{860*s}px;padding:{44*s}px;border-top:{10*s}px solid #16A34A">
<div style="font-size:{22*s}px;color:#525252;font-weight:600">Premier match &middot; Illustrative example</div>
<div class="d" style="font-size:{44*s}px;margin-top:{10*s}px">Home FC v Away United</div>
<div style="margin-top:{26*s}px;display:flex;gap:{18*s}px;align-items:center"><span class="tag" style="padding:{8*s}px {16*s}px;font-size:{20*s}px;letter-spacing:.08em">Draft</span><span class="d" style="font-size:{36*s}px">Home win</span><span style="margin-left:auto;font-weight:700;font-size:{28*s}px" class="g">Confidence 62%</span></div>
<p style="margin-top:{20*s}px;font-size:{25*s}px;line-height:1.45;color:#262626">Recent recorded results lean towards the home side. Cited research agrees.</p>
<div style="margin-top:{14*s}px;font-size:{21*s}px;color:#525252">3 sources cited</div>
<div style="margin-top:{30*s}px;display:flex;gap:{16*s}px"><div class="d" style="background:#16A34A;color:#fff;padding:{18*s}px {46*s}px;font-size:{28*s}px">Lock</div><div class="d" style="border:2px solid #0D0D0D;padding:{16*s}px {40*s}px;font-size:{28*s}px">Skip</div></div></div>"""
assets = {}
# 1. Hero square
assets["01-hero-1x1"] = (1080,1080, frame(1080,1080, top(80,1080)+f"""<div style="position:absolute;left:80px;top:230px;right:80px"><span class="tag" style="padding:10px 22px;font-size:24px">New</span>
<div style="margin-top:34px">{logo(84)}</div>
<h1 style="font-size:104px;margin-top:40px">PUNT AI<br>drafts.<br><span class="g">You lock.</span></h1>
<p style="margin-top:36px;font-size:32px;color:rgba(255,255,255,.85)">Football picks drafted from recorded results and cited research. Nothing is placed without your tap.</p></div>""", 80, PITCH % 'right:-220px;top:-120px;width:900px;height:900px'))
# 2. Review card 4:5
assets["02-review-every-draft-4x5"] = (1080,1350, frame(1080,1350, top(80,1080)+f"""<div style="position:absolute;left:80px;top:200px;right:80px"><div style="margin-bottom:30px">{logo(60)}</div>
<h1 style="font-size:92px">Review<br>every draft.</h1></div>
<div style="position:absolute;left:110px;top:600px">{card(1080)}</div>""", 80, PITCH % 'right:-260px;top:-60px;width:760px;height:760px'))
# 3. Three ways square
def row(n,t,b): return f'<div style="display:flex;gap:28px;align-items:flex-start;border-top:2px solid rgba(255,255,255,.2);padding:30px 0"><span class="d g" style="font-size:64px;width:70px">{n}</span><div><div class="d" style="font-size:44px">{t}</div><div style="font-size:26px;color:rgba(255,255,255,.78);margin-top:8px">{b}</div></div></div>'
assets["03-three-ways-1x1"] = (1080,1080, frame(1080,1080, top(80,1080)+f"""<div style="position:absolute;left:80px;top:190px;right:80px"><h1 style="font-size:78px">Fill your slate<br><span class="g">your way.</span></h1>
<div style="margin-top:40px">{row('1','Pick fixtures','Choose the football fixtures yourself.')}{row('2',"Today's top 5",'The five fixtures where recorded results lean most strongly.')}{row('3','Surprise me','Random upcoming fixtures, drafted from recorded results.')}</div></div>""", 80, ''))
# 4. Quick or Deep story
def panel(t,b,c): return f'<div style="border:3px solid {c};padding:44px;margin-top:36px"><div class="d" style="font-size:72px;color:{c}">{t}</div><div style="font-size:34px;margin-top:16px;line-height:1.4;color:rgba(255,255,255,.88)">{b}</div></div>'
assets["04-quick-or-deep-story-9x16"] = (1080,1920, frame(1080,1920, top(80,1080)+f"""<div style="position:absolute;left:80px;top:260px;right:80px"><div style="margin-bottom:34px">{logo(76)}</div>
<h1 style="font-size:104px">Quick<br>or <span class="g">Deep.</span></h1>
{panel('Quick','Recorded results, plus research already gathered for the fixture.','#fff')}
{panel('Deep','Fresh, cited research on the fixture. Shared with other members and reused until kick-off.','#16A34A')}
<p style="margin-top:44px;font-size:34px;color:rgba(255,255,255,.85)">Charged only when your drafts are delivered. A failed run costs nothing.</p></div>""", 80, PITCH % 'right:-300px;bottom:100px;width:900px;height:900px'))
# 5. You lock story
assets["05-your-tap-story-9x16"] = (1080,1920, frame(1080,1920, top(80,1080)+f"""<div style="position:absolute;left:80px;top:320px;right:80px;text-align:left"><span class="tag" style="padding:10px 22px;font-size:26px">PuntPicks</span>
<h1 style="font-size:132px;margin-top:40px">Nothing is placed<br><span class="g">without your tap.</span></h1>
<p style="margin-top:48px;font-size:40px;line-height:1.4;color:rgba(255,255,255,.85)">PUNT AI drafts. You review. You lock only the ones you want.</p>
<div class="d" style="display:inline-block;background:#16A34A;padding:30px 80px;font-size:56px;margin-top:70px">Lock</div>
<p style="margin-top:80px;font-size:34px" class="d">{LINE}</p></div>""", 80, PITCH % 'right:-340px;top:900px;width:1000px;height:1000px'))
# 6. Brand line 4:5
assets["06-brand-line-4x5"] = (1080,1350, frame(1080,1350, top(80,1080)+f"""<div style="position:absolute;left:80px;top:300px;right:80px"><h1 style="font-size:118px">Predict<br>what's next.<br><span class="g">Prove your worth.</span></h1>
<div style="margin-top:70px">{logo(72)}</div><p style="margin-top:28px;font-size:34px;color:rgba(255,255,255,.85)">Draft with PUNT AI. Lock what you believe in.</p></div>""", 80, PITCH % 'right:-300px;bottom:-100px;width:900px;height:900px'))
with sync_playwright() as p:
    b = p.chromium.launch()
    try:
        for name,(w,h,html) in assets.items():
            pg = b.new_page(viewport={"width":w,"height":h}); pg.set_content(html); pg.wait_for_timeout(300)
            pg.screenshot(path=str(OUT/f"puntpicks-{name}.png")); pg.close()
    finally:
        b.close()
print(sorted(x.name for x in OUT.iterdir()))
