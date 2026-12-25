precision highp float;
uniform vec2 uRes; uniform vec2 uRot; uniform float uSport; uniform float uZoom;
uniform vec3 uLo, uMid, uHi; uniform vec3 uMetal;
uniform sampler2D tTop, tBg, tMask, tBack, tLab;
in vec2 vUv; out vec4 oCol;
// Millimetres. Holder, card and label sizes.
const vec3 HB = vec3(41., 66., 3.6); const float HR = 5.5, BV = .9;
const vec2 CS = vec2(31.5, 44.), CC = vec2(0., -13.2); const float CR = 3., CT = .42;
const vec2 LS = vec2(35., 10.5), LC = vec2(0., 48.6);
const vec4 WIN = vec4(100., 118., 1060., 1080.) / vec4(1260., 1760., 1260., 1760.);
float h1(vec2 p){ p = fract(p * vec2(.1031, .1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
vec2 h2(vec2 p){ return vec2(h1(p), h1(p + 17.7)); }
float rr(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float sdH(vec3 p){ vec2 w = vec2(rr(p.xy, HB.xy - BV, HR - BV), abs(p.z) - HB.z + BV); return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - BV; }
vec3 nH(vec3 p){ vec2 e = vec2(.03, -.03); return normalize(e.xyy*sdH(p+e.xyy)+e.yyx*sdH(p+e.yyx)+e.yxy*sdH(p+e.yxy)+e.xxx*sdH(p+e.xxx)); }
vec3 spec(float h){ return clamp(abs(fract(h + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.); }
// The studio: one big soft light, a strip on the right and a faint floor.
vec3 env(vec3 d){
  vec2 e = d.xy / max(d.z, .15); e.x += e.y * .55;
  float a = smoothstep(.10, .0, min(rr(e - vec2(-.80, .2), vec2(.17, .9), .05), rr(e - vec2(-.50, .2), vec2(.045, .9), .03))) * step(0., d.z);
  float b = smoothstep(.12, .0, rr(d.xy / max(d.z, .15) - vec2(1.05, .05), vec2(.07, .9), .05)) * step(0., d.z);
  float c = smoothstep(.75, 1., d.y) * .35 + smoothstep(-.2, -1., d.z) * .1;
  return vec3(1., .985, .96) * a + vec3(.86, .94, 1.) * b * .8 + c * vec3(.8, .9, 1.);
}
// Foil: x = groove angle, y = random phase, z = how bright this flake is.
vec3 foilMap(vec2 p){
  vec2 px = floor(p * 5.4) / 5.4;                       // the crackle is made of tiny square flakes
  float n = h1(px * 5.4);
  if (uSport < .5) {                                    // football: sparks that burst from many points
    vec2 g = p / 13., id = floor(g); float best = 9., ang = 0., ph = 0.;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = id + vec2(i, j), o = (c + .15 + .7 * h2(c)) - g; float d = dot(o, o);
      if (d < best) { best = d; vec2 q = px / 13. - (c + .15 + .7 * h2(c)); ang = atan(q.y, q.x); ph = h1(c + 3.1); }
    }
    float k = floor(ang * 15. + ph * 6.); float k2 = h1(vec2(k, floor(ph * 91.))); return vec3(ang + (k2 - .5) * .9 + (n - .5) * .6, k2 * .8 + .1, .35 + .95 * h1(vec2(k + 5., floor(ph * 77.))) + .25 * exp(-best * 14.));
  }
  if (uSport < 1.5) {                                   // rugby: cut diamond facets
    vec2 g = mat2(1., 0., -.5774, 1.1547) * p / 7.2, id = floor(g), f = fract(g); float up = step(1., f.x + f.y);
    vec2 c = id * 2. + up; float s = h1(c + 1.3); vec2 l = up > .5 ? 1. - f : f; float e = min(min(l.x, l.y), 1. - l.x - l.y);
    float t = e * 3.; float sub = floor(atan(l.y - .333, l.x - .333) * .9549 + 3.);
    return vec3(s * 3.1416 + sub * 1.047 + (n - .5) * .35, h1(c + sub * 7.), .55 + .55 * h1(c + sub) + .5 * smoothstep(.12, .02, t));
  }
  vec2 s = vec2(9., 4.5), g = p / s; float row = floor(g.y); // basketball: rows of ripples, like a net
  float best = 99.; vec2 q = vec2(0.); float id = 0.;
  for (int j = 0; j <= 2; j++) { float r = row - float(j) + 0.; float off = mod(r, 2.) * .5; float cx = (floor(g.x - off) + .5 + off) * s.x; vec2 c = vec2(cx, r * s.y); vec2 v = p - c; if (length(v) < 4.95 + .0) { q = px - c; id = r * 7. + cx; best = length(v); } }
  float ring = floor(length(q) * 1.5); float a = atan(q.y, q.x);
  return vec3(a + (n - .5) * .5, .3 + .4 * h1(vec2(ring, id)), .5 + .55 * h1(vec2(ring + 9., id)) + .1 * n);
}
vec3 foil(vec3 base, vec2 p, vec3 h, float amt){
  vec3 m = foilMap(p); vec2 g = vec2(cos(m.x), sin(m.x));
  float s = dot(h.xy, g) * 3.2 + (m.y - .5) * .7;
  float b = exp(-s * s * 3.2) * m.z, w = exp(-s * s * 26.) * m.z;
  vec3 rain = spec(s * .55 + m.y * .28 + p.y * .006 + h.x * .8);
  float flake = step(.965, h1(floor(p * 5.4) + floor(h.xy * 26. + m.y * 9.)));
  vec3 c = mix(uLo * .8, uMid * 1.05, .32 + .4 * m.z * (1. - b));
  c = mix(c, uHi, b * .62) + uHi * w * .42 + rain * (b * .17 + w * .2) + flake * .5 * (b + .25);
  return mix(base, c, amt);
}
vec3 metal(vec3 base, vec3 h, vec2 p){ float s = sin((h.x * 5. + h.y * 4. + p.x * .05 - p.y * .035) * 2.4); return base * (.62 + .5 * smoothstep(-.4, 1., s)) + uMetal * pow(max(s, 0.), 10.) * .75; }
vec4 card(vec3 ro, vec3 rd, vec3 hv, out float hitT){
  hitT = 1e5; vec4 o = vec4(0.);
  vec3 bmin = vec3(CC - CS, -CT), bmax = vec3(CC + CS, CT), a = (bmin - ro) / rd, b = (bmax - ro) / rd, t0 = min(a, b), t1 = max(a, b);
  float tn = max(max(t0.x, t0.y), t0.z), tf = min(min(t1.x, t1.y), t1.z);
  if (tn < tf && tf > 0.) {
    vec3 p = ro + rd * tn; vec2 q = p.xy - CC;
    if (rr(q, CS, CR) < 0.) {
      hitT = tn;
      if (tn == t0.z) {
        bool front = rd.z < 0.; vec3 h = hv; if (!front) h.x = -h.x;
        vec2 uv = q / CS * .5 + .5; if (!front) uv.x = 1. - uv.x; vec2 pf = vec2(front ? q.x : -q.x, q.y);
        vec3 mk = texture(tMask, uv).rgb;
        if (front) {
          vec4 t = texture(tTop, uv); vec2 dz = rd.xy / -rd.z; float A = max(t.a, 1e-3);
          vec3 c = foil(t.rgb, pf, h, mk.r); c = mix(c, metal(t.rgb, h, pf), mk.g);
          vec2 bq = uv + dz * 3.4 / (CS * 2.); vec2 bu = vec2((bq.x - WIN.x) / WIN.z, (bq.y - (1. - WIN.y - WIN.w)) / WIN.w); bu = (bu - .5) * .93 + .5;
          vec3 g = texture(tBg, bu).rgb; vec3 m = foilMap(pf + 40.); float s = dot(h.xy, vec2(cos(m.x), sin(m.x))) * 3.2 + (m.y - .5) * .8, w = exp(-s * s * 14.) * m.z;
          w *= uSport == 1. ? .45 : 1.; g += (g * .55 + .04 * uHi) * w * .7 + spec(s + m.y * .3) * w * .05;
          c = mix(g, c, t.a); float sh = exp(-pow((h.x * 1.2 + h.y * .6) * 3. - (pf.x + pf.y * .5) * .045, 2.) * 5.); c += sh * .09 * (1. - mk.r);
          o = vec4(c, 1.);
        } else { vec3 t = texture(tBack, uv).rgb; float ln = smoothstep(.0, .25, distance(t, uMid * .4)); vec3 f = foil(t, pf, h, mk.b * .82); o = vec4(mix(f, f * .35 + t * 1.05, smoothstep(.22, .5, dot(t, vec3(.35, .5, .15)))), 1.); }
      } else o = vec4(vec3(.86, .87, .84) * (.55 + .45 * abs(rd.x)), 1.);
    }
  }
  float tl = (CT * sign(ro.z) - ro.z) / rd.z; vec2 l = (ro + rd * tl).xy - LC;
  if (tl > 0. && tl < hitT && rr(l, LS, 2.6) < 0.) { vec2 uv = l / LS * .5 + .5; bool f = rd.z < 0.; if (!f) uv.x = 1. - uv.x; vec4 t = texture(tLab, vec2(uv.x, uv.y * .5 + (f ? .5 : 0.))); hitT = tl; o = vec4(t.rgb, 1.); }
  return o;
}
void main(){
  vec2 q = (vUv * 2. - 1.) * vec2(uRes.x / uRes.y, 1.) / uZoom;
  float cy = cos(uRot.y), sy = sin(uRot.y), cx = cos(uRot.x), sx = sin(uRot.x);
  mat3 R = mat3(cy, 0., -sy, 0., 1., 0., sy, 0., cy) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx); // card to world, inverse is transpose
  mat3 M = mat3(1.,0.,0., 0.,cx,sx, 0.,-sx,cx) * mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy);
  mat3 I = transpose(M);
  vec3 wo = vec3(0., 0., 330.), wd = normalize(vec3(q * 74., 0.) - wo), ro = I * wo, rd = I * wd;
  // march to the holder
  float t = 250.; float d = 1.; float mn = 1e3; bool hit = false;
  for (int i = 0; i < 48; i++) { d = sdH(ro + rd * t); mn = min(mn, d); if (d < .012) { hit = true; break; } t += d; if (t > 420.) break; }
  float px = 148. / uRes.y / uZoom * .75; float cov = hit ? 1. : clamp(1. - mn / px, 0., 1.);
  if (cov <= 0.) { oCol = vec4(0.); return; }
  if (!hit) { t = 330.; vec3 p0 = ro + rd * t; }
  vec3 p = ro + rd * t, n = hit ? nH(p) : -rd; vec3 wn = M * n;
  float F = .04 + .96 * pow(1. - clamp(dot(-rd, n), 0., 1.), 5.);
  vec3 refl = env(reflect(wd, wn));
  // moulded wells round the card and the label
  float face = smoothstep(.8, .98, abs(n.z));
  float wc = rr(p.xy - CC, CS + 1.7, CR + 1.4), wl = rr(p.xy - LC, LS + 1.5, 3.8), wo2 = rr(p.xy, HB.xy - 3., HR - 1.8);
  float ridge = 0.; vec2 gd = vec2(0.);
  float e1 = smoothstep(.42, .0, abs(wc)), e2 = smoothstep(.42, .0, abs(wl)), e3 = smoothstep(.5, .0, abs(wo2));
  ridge = max(max(e1, e2), e3) * face;
  vec3 rf = refract(rd, n, 1. / 1.12); if (!hit) rf = rd;
  vec3 L = normalize(vec3(-.45, .7, 1.)); vec3 hv = I * normalize(L - wd * 1.); hv.z = abs(hv.z);
  float ht; vec4 c = card(p, rf, hv, ht);
  // where the light leaves the holder
  vec3 iq = (sign(rf) * HB - p) / rf; float te = min(min(iq.x, iq.y), iq.z); vec3 pe = p + rf * te; bool side = te < iq.z - .001;
  float clear = c.a > 0. ? 0. : 1.;
  float edge = smoothstep(2.6, .0, -rr(p.xy, HB.xy, HR)) * face + (1. - face);
  vec3 glass = vec3(.80, .90, .87);
  float ga = clear * (.055 + .15 * edge + (side ? .34 : 0.));
  vec3 gc = glass * (.6 + .4 * clamp(wn.y * .5 + .6, 0., 1.)) * (side ? 1.35 : 1.05);
  if (wc < 0. && clear > .5) { ga += .20; gc *= .28; }                       // the well behind the card is a little darker
  vec3 col = c.rgb * c.a + gc * ga; float al = c.a + ga;
  float rl = ridge * (.10 + .55 * dot(env(reflect(wd, normalize(wn + vec3(.35, .3, 0.) * (e1 + e2 - e3)))), vec3(.33)));
  col += rl * vec3(.95, 1., .98) * (c.a > 0. ? .8 : 1.); al = max(al, min(1., al + rl * .7));
  float g = .30 * face + 1.0 * (1. - face);
  float rim = smoothstep(.55, .0, abs(rr(p.xy, HB.xy - .5, HR))) * face; vec3 rfl = refl * min(1., F * 2.2 + .07) * (1. + g) + rim * vec3(.20, .24, .23) * (.6 + wn.y + .5 * wn.x); col += rfl; al = min(1., al + dot(rfl, vec3(.4)));
  col = mix(col, .82 + .18 * (1. - exp(-(col - .82) / .18)), step(.82, col)); // soft shoulder, colours below it stay true
  al = clamp(al, 0., 1.);
  oCol = vec4(min(col, 1.) * cov, al * cov);
}
