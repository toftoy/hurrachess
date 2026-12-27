"""Ekte trær og bakt himmelsikt fra laserdata (DOM 1 m minus DTM 1 m). Kjøres etter build.py, i mappa med <navn>_dom.npy/_dtm.npy/_c.txt.
  canopy.py <navn> <json> <ut_ao.png>
JSON får `tr` (base64 int16 x4 per tre: x*10, z*10, høyde*10, kronebredde*10 med fortegn - = bartre) i stedet for `trees`.
AO-bildet: R = andel av himmelen som synes fra bakken (vegger, terreng og trær skygger), 1024 px over hele området."""
import sys, json, base64
import numpy as np
from PIL import Image, ImageDraw
name, jp, out = sys.argv[1:4]
half = float(open(name + '_c.txt').read().split()[2])
dtm = np.load(name + '_dtm.npy').astype(np.float32); dom = np.load(name + '_dom.npy').astype(np.float32)
J = json.load(open(jp)); N = dtm.shape[0]
sea = ~np.isfinite(dtm) | (dtm < .4)
dtm = np.where(np.isfinite(dtm) & (dtm > -50), dtm, 0); dom = np.where(np.isfinite(dom) & (dom > -50), dom, dtm)
S = 2
def raster(draw):
    im = Image.new('L', (N * S, N * S)); draw(ImageDraw.Draw(im)); return np.asarray(im.resize((N, N), Image.BOX)) > 60
px = lambda v: (v + half) * S
def bld(d):
    for b in J['b']:
        for k, r in enumerate(b['r']):
            p = [(px(r[i] / 10), px(r[i + 1] / 10)) for i in range(0, len(r), 2)]
            if len(p) > 2: d.polygon(p, fill=0 if k else 255); d.line(p + [p[0]], fill=255, width=3 * S)
def roads(kinds, br, pad):
    def f(d):
        for r in J['roads']:
            if r[0] in kinds and (br is None or bool(r[4]) == br):
                p = [(px(r[2][i] / 10), px(r[2][i + 1] / 10)) for i in range(0, len(r[2]), 2)]
                d.line(p, fill=255, width=max(1, int((r[1] + pad) * S)))
    return f
mB = raster(bld); mR = raster(roads((0, 1), False, .5)); mBr = raster(roads((0, 1, 2, 3), True, 8))
chm = np.where(mB | mBr | sea, 0, np.clip(dom - dtm, 0, 45))
def sh(a, dy, dx):
    r = np.zeros_like(a); H, W = a.shape
    r[max(0, dy):H + min(0, dy), max(0, dx):W + min(0, dx)] = a[max(0, -dy):H - max(0, dy), max(0, -dx):W - max(0, dx)]; return r
# himmelsikt: 16 retninger, største horisontvinkel, middel av cos²; bygg fullt, trær halvt
base = np.where(mBr, dom, dtm); occB = np.where(mB | mBr, dom, dtm); occT = dom
def svf(occ):
    s = np.zeros_like(base)
    for a in np.arange(16) * np.pi / 8:
        t = np.zeros_like(base)
        for d in (1.5, 3, 5, 8, 12, 17, 24, 34, 48):
            t = np.maximum(t, (sh(occ, int(round(np.sin(a) * d)), int(round(np.cos(a) * d))) - base - .3) / d)
        s += 1 / (1 + t * t)
    return s / 16
vB = svf(occB)
R = [(j, i) for j in range(-3, 4) for i in range(-3, 4)]
sm = sum(sh(chm, j, i) for j, i in R if abs(i) < 2 and abs(j) < 2) / 9
mx = np.max([sh(sm, j, i) for j, i in R if i * i + j * j <= 4 and (i or j)], axis=0)
in2 = [(j, i) for j, i in R if i * i + j * j <= 5]; ring = [(j, i) for j, i in R if 5 < i * i + j * j <= 10]
cover = sum((sh(chm, j, i) > .45 * sm).astype(np.float32) for j, i in in2) / len(in2)
rm = sum(sh(chm, j, i) for j, i in ring) / len(ring)
lap = np.abs(4 * chm - sh(chm, 1, 0) - sh(chm, -1, 0) - sh(chm, 0, 1) - sh(chm, 0, -1)); rough = sum(sh(lap, j, i) for j, i in in2) / len(in2)
c = (sm >= mx) & (sm > 2.6) & (cover > .4) & (rough > .9) & ~mR & (vB > .45)
ys, xs = np.nonzero(c); top = np.maximum(chm[ys, xs], sm[ys, xs]); o = np.argsort(-top)
grid = {}; T = []
for k in o:
    y, x, h = int(ys[k]), int(xs[k]), float(min(top[k], 32)); r = float(np.clip(.26 * h, 2.2, 5.5)); g = (y // 6, x // 6)
    if any((y - a) ** 2 + (x - b) ** 2 < r * r for j in (-1, 0, 1) for i in (-1, 0, 1) for a, b in grid.get((g[0] + j, g[1] + i), [])): continue
    grid.setdefault(g, []).append((y, x)); T.append((x + .5 - half, y + .5 - half, h, r, float(rm[y, x] / max(h, 1))))
T = np.array(T); print(name, 'trær funnet', len(T), 'høyde', np.percentile(T[:, 2], [5, 50, 95]).round(1))
MAX = 9000
if len(T) > MAX:  # behold alle høye og de som står fritt, tynn resten
    keep = np.random.default_rng(3).random(len(T)) * 4 + T[:, 2] * .35; T = T[np.argsort(-keep)[:MAX]]
con = T[:, 4] < np.percentile(T[:, 4], 38)
a = np.stack([T[:, 0] * 10, T[:, 1] * 10, T[:, 2] * 10, np.clip(T[:, 3] * 2.1, 2.4, 11) * 10 * np.where(con, -1, 1)], 1).round().astype('<i2')
J['tr'] = base64.b64encode(a.tobytes()).decode(); J['trees'] = []
json.dump(J, open(jp, 'w'), separators=(',', ':'), ensure_ascii=False)
v = .55 * vB + .45 * svf(occT)
# inne i husene: fyll innover fra bakken rundt, så veggene ikke får verdien fra under huset
w = (~mB).astype(np.float32); f = v * w
for _ in range(14):
    n = sum(sh(w, j, i) for j, i in ((0, 1), (1, 0), (0, -1), (-1, 0))); q = sum(sh(f, j, i) for j, i in ((0, 1), (1, 0), (0, -1), (-1, 0)))
    new = (w == 0) & (n > 0); f = np.where(new, q / np.maximum(n, 1), f); w = np.where(new, 1, w)
f = np.where(w > 0, f, .5)
Image.fromarray((np.clip(f, 0, 1) * 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(out, quality=82)
print('himmelsikt', np.percentile(f[~mB], [5, 25, 50, 90]).round(2))
