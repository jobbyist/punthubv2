"""Shared brand pieces for the PuntPicks assets. Needs Playwright Chromium; Montserrat and Inter are installed system fonts."""
import base64, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
b64 = lambda p: base64.b64encode((ROOT / p).read_bytes()).decode()
WORDMARK_DARK = f"data:image/png;base64,{b64('public/brand/puntr-wordmark-dark.png')}"
RG = "18+ only. T&amp;Cs apply. National Responsible Gambling Programme helpline: 0800 006 008."
CSS = """
*{box-sizing:border-box;margin:0;padding:0}
body{background:#0D0D0D;color:#fff;font-family:Inter,sans-serif;overflow:hidden}
h1,h2,h3,.d{font-family:Montserrat,sans-serif;font-weight:800;line-height:1.05;letter-spacing:-.02em}
.g{color:#16A34A}.pitch{position:absolute;color:#16A34A;opacity:.28}
.tag{display:inline-block;background:#16A34A;color:#fff;font-family:Montserrat;font-weight:800;text-transform:uppercase;letter-spacing:.12em}
.mark{display:inline-grid;place-items:center;background:#16A34A;color:#fff}
.rg{position:absolute;left:0;right:0;bottom:0;color:rgba(255,255,255,.72);font-size:13px;line-height:1.4}
"""
SPARK = '<svg viewBox="0 0 24 24" width="60%" height="60%" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="square"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/></svg>'
PITCH = '<svg class="pitch" viewBox="0 0 200 200" style="%s"><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="100" cy="100" r="90"/><circle cx="100" cy="100" r="40"/><path d="M100 10v180"/></g></svg>'
def logo(size):  # PuntPicks wordmark, size = mark px
    return f'<span style="display:inline-flex;align-items:center;gap:{size*.3}px" class="d"><span class="mark" style="width:{size}px;height:{size}px">{SPARK}</span><span style="font-size:{size*.85}px">Punt<span class="g">Picks</span></span></span>'
