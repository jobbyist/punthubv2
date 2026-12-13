"""Reels (1080x1920 MP4, silent: add platform audio in the app). python3 scripts/puntpicks-assets/reels.py [outdir]. Needs Playwright Chromium and ffmpeg."""
import sys, pathlib, subprocess, shutil, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from common import *
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "puntpicks-reels"); OUT.mkdir(parents=True, exist_ok=True)
BASE = f"""<style>{CSS}
body{{width:1080px;height:1920px;position:relative}}
.sc{{position:absolute;left:80px;right:80px;top:300px;opacity:0;transform:translateY(40px);transition:opacity .45s,transform .45s}}
.sc.on{{opacity:1;transform:none}}
.rg{{left:80px;right:80px;bottom:230px;font-size:15px}}
.chip{{border:3px solid #fff;padding:26px 34px;font-family:Montserrat;font-weight:800;font-size:46px;margin-top:22px;opacity:0;transform:translateX(-60px);transition:all .4s}}
.chip.on{{opacity:1;transform:none}}.chip.sel{{background:#16A34A;border-color:#16A34A}}
.bar{{height:22px;background:rgba(255,255,255,.18);margin-top:14px}}.bar i{{display:block;height:100%;width:0;background:#16A34A;transition:width 1.1s}}
.card{{background:#fff;color:#0D0D0D;padding:48px;border-top:12px solid #16A34A}}
.btn{{display:inline-block;font-family:Montserrat;font-weight:800;font-size:54px;padding:28px 80px;transition:all .25s}}
.lock{{background:#16A34A;color:#fff}}.lock.pressed{{transform:scale(.94);background:#1E9752}}
.big{{font-size:118px}}.sub{{font-size:40px;line-height:1.4;color:rgba(255,255,255,.86);margin-top:34px}}
.pitchbg{{position:absolute;right:-340px;top:640px;width:1000px;height:1000px;color:#16A34A;opacity:.25}}
</style>
<svg class="pitchbg" viewBox="0 0 200 200"><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="100" cy="100" r="90"/><circle cx="100" cy="100" r="40"/><path d="M100 10v180"/></g></svg>
<div style="position:absolute;left:80px;top:100px"><img src="{WORDMARK_DARK}" style="height:44px"></div>
<div class="rg">{RG}</div>"""
def page(body, script): return BASE + body + f"<script>const T0=performance.now();const at=(ms,fn)=>setTimeout(fn,ms);const on=(id,ms,off)=>{{at(ms,()=>document.getElementById(id).classList.add('on'));if(off)at(off,()=>document.getElementById(id).classList.remove('on'))}};{script}</script>"
REEL1 = page(f"""
<div class="sc" id="s1"><span class="tag" style="padding:12px 26px;font-size:28px">New</span><div style="margin:36px 0">{logo(96)}</div><h1 class="big">PUNT AI<br>drafts.<br><span class="g">You lock.</span></h1></div>
<div class="sc" id="s2"><div class="d g" style="font-size:60px">1 &middot; Choose</div><h1 style="font-size:96px;margin-top:20px">Pick your<br>fixtures.</h1>
<div class="chip" id="c1">Pick fixtures</div><div class="chip" id="c2">Today's top 5</div><div class="chip" id="c3">Surprise me</div></div>
<div class="sc" id="s3"><div class="d g" style="font-size:60px">2 &middot; Review</div><h1 style="font-size:96px;margin:20px 0 40px">PUNT AI<br>drafts a pick.</h1>
<div class="card"><div style="font-size:26px;color:#525252;font-weight:600">Illustrative example</div><div class="d" style="font-size:52px;margin-top:10px">Home FC v Away United</div>
<div class="d" style="font-size:44px;margin-top:26px">Draft: Home win</div><div style="font-size:28px;margin-top:20px;font-weight:700" class="g">Confidence 62%</div><div class="bar" style="background:#e5e5e5"><i id="bar"></i></div>
<p style="font-size:29px;line-height:1.45;margin-top:22px;color:#262626">Recent recorded results lean towards the home side. 3 sources cited.</p></div></div>
<div class="sc" id="s4"><div class="d g" style="font-size:60px">3 &middot; Lock</div><h1 style="font-size:96px;margin:20px 0 50px">You decide.</h1>
<div class="card"><div class="d" style="font-size:52px">Home FC v Away United</div><div class="d" style="font-size:44px;margin:16px 0 40px">Draft: Home win</div><div style="display:flex;gap:20px;align-items:center"><span class="btn lock" id="lk">Lock</span><span id="done" class="d g" style="font-size:44px;opacity:0;transition:opacity .3s">Locked &#10003;</span></div></div>
<p class="sub">Nothing is placed without your tap.</p></div>
<div class="sc" id="s5"><div style="margin-bottom:40px">{logo(88)}</div><h1 class="big" style="font-size:104px">Predict smarter.<br><span class="g">Prove it.</span></h1><p class="sub">Find PuntPicks in the Tools menu, the Matchday Hub and on every match page.</p></div>
""","""
on('s1',300,2800);on('s2',3100,6300);at(3500,()=>c1.classList.add('on'));at(4000,()=>c2.classList.add('on'));at(4500,()=>{c3.classList.add('on');c2.classList.add('sel')});
on('s3',6600,10100);at(7400,()=>bar.style.width='62%');
on('s4',10400,13600);at(11600,()=>lk.classList.add('pressed'));at(11900,()=>{lk.classList.remove('pressed');done.style.opacity=1});
on('s5',13900);""")
REEL2 = page(f"""
<div class="sc" id="s1"><div style="margin-bottom:36px">{logo(96)}</div><h1 class="big">Quick<br>or <span class="g">Deep.</span></h1></div>
<div class="sc" id="s2"><h1 style="font-size:150px" class="g">Quick</h1><p class="sub" style="font-size:50px">Recorded results, plus research already gathered for the fixture.</p></div>
<div class="sc" id="s3"><h1 style="font-size:150px" class="g">Deep</h1><p class="sub" style="font-size:50px">Fresh, cited research on the fixture. Shared with other members and reused until kick-off.</p></div>
<div class="sc" id="s4"><h1 style="font-size:100px">Charged only when your drafts are delivered.</h1><p class="sub" style="font-size:50px">A failed run costs nothing. The price is shown before you run.</p></div>
<div class="sc" id="s5"><div style="margin-bottom:40px">{logo(88)}</div><h1 class="big" style="font-size:104px">PUNT AI drafts.<br><span class="g">You lock.</span></h1><p class="sub">Predict what's next. Prove your worth.</p></div>
""","""
on('s1',300,2600);on('s2',2900,5800);on('s3',6100,9400);on('s4',9700,12600);on('s5',12900);""")
def render(name, html, secs):
    tmp = pathlib.Path(tempfile.mkdtemp())
    with sync_playwright() as p:
        b = p.chromium.launch()
        try:
            ctx = b.new_context(viewport={"width":1080,"height":1920}, record_video_dir=str(tmp), record_video_size={"width":1080,"height":1920})
            pg = ctx.new_page(); pg.set_content(html); pg.wait_for_timeout(int(secs*1000)); ctx.close()
        finally:
            b.close()
    webm = next(tmp.glob("*.webm"))
    subprocess.run(["ffmpeg","-y","-loglevel","error","-ss","0.4","-i",str(webm),"-t",str(secs-0.5),"-c:v","libx264","-preset","veryfast","-crf","20","-pix_fmt","yuv420p","-r","30","-movflags","+faststart","-an",str(OUT/name)],check=True)
    shutil.rmtree(tmp)
render("puntpicks-reel-1-draft-review-lock.mp4", REEL1, 18)
render("puntpicks-reel-2-quick-or-deep.mp4", REEL2, 16.5)
print(sorted(x.name for x in OUT.iterdir()))
