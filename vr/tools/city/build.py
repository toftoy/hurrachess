"""Gjør Overture-data + Kartverket-DTM om til en kompakt by for VR.
Utdata: vr/assets/city/<navn>.json (terreng, bygninger, trær, lykter) og <navn>_g.jpg (malt bakketekstur).
Lokale koordinater: x = øst (m), z = sør (m), relativt til senter i EPSG:25833."""
import sys, os, json, base64, math, pickle, hashlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import shapely.wkb as wkb
from shapely.geometry import Polygon, MultiPolygon, box, Point, LineString, MultiLineString
from shapely.ops import transform as stransform
from pyproj import Transformer

name, step, texN = sys.argv[1], float(sys.argv[2]), int(sys.argv[3])
OUT = '/home/user/hurrachess/vr/assets/city/'
e0, n0, half = map(float, open(name + '_c.txt').read().split())
dtm = np.load(name + '_dtm.npy')  # rad 0 = nord
N1 = dtm.shape[0]
ov = pickle.load(open(name + '_ov.pkl', 'rb'))
tr = Transformer.from_crs(4326, 25833, always_xy=True)
def loc(geom):
    g = wkb.loads(geom) if isinstance(geom, bytes) else geom
    return stransform(lambda x, y, z=None: (np.asarray(tr.transform(x, y)[0]) - e0, n0 - np.asarray(tr.transform(x, y)[1])), g)
AREA = box(-half, -half, half, half)

def hAt(x, z):
    """DTM-høyde i lokal (x,z). Rad = (z+half), kol = (x+half)."""
    c = np.clip(x + half - .5, 0, N1 - 1.001); r = np.clip(z + half - .5, 0, N1 - 1.001)
    c0 = np.floor(c).astype(int); r0 = np.floor(r).astype(int); fc = c - c0; fr = r - r0
    a = dtm[r0, c0]; b = dtm[r0, c0 + 1]; cc = dtm[r0 + 1, c0]; d = dtm[r0 + 1, c0 + 1]
    return (a * (1 - fc) + b * fc) * (1 - fr) + (cc * (1 - fc) + d * fc) * fr

# ---------- terreng: nedsamplet rutenett ----------
G = int(round(2 * half / step)) + 1
gx = np.linspace(-half, half, G)
X, Z = np.meshgrid(gx, gx)
Hg = hAt(X, Z)
# glatt litt med 1 m-DTM rundt (unngå trapper ved nedsampling): snitt av 3x3 punkter
o = step / 3
Hg = (Hg + hAt(X + o, Z) + hAt(X - o, Z) + hAt(X, Z + o) + hAt(X, Z - o)) / 5
terr = np.clip(np.round(Hg * 20), -32000, 32000).astype(np.int16)  # 5 cm

# ---------- bygninger ----------
PAL = {  # Bergen: hvite, gule, røde og okergule trehus; murbygg i tegl, puss og grått
    'house': ['#f2efe6', '#f4eedf', '#e9d9a8', '#d9b65f', '#b8483a', '#f2efe6', '#c9d6d8', '#e8e2d0'],
    'wood': ['#f2efe6', '#e9d9a8', '#d9a441', '#a8392c', '#f4eedf', '#c25b2c', '#efe6c8'],
    'brick': ['#9b5a43', '#8c4a36', '#a8664c', '#7d5a4a'],
    'plaster': ['#e6dccb', '#d8cbb2', '#c9c2b5', '#e9e1d2', '#bdb3a3', '#d6c7a8'],
    'modern': ['#b7bcc2', '#9aa1a8', '#c8c6c0', '#7f878f', '#d4d2cb'],
    'shed': ['#8a3a2c', '#6b5a48', '#9a8f80', '#a8392c'],
}
def pick(lst, key):
    return lst[int(hashlib.md5(key.encode()).hexdigest(), 16) % len(lst)]
import colorsys
def tame(c, smax=.5, lmin=.22, lmax=.9):
    # OSM-farger som #ff0000 er altfor mettet: demp metning og lyshet til malingsfarger
    if c is None: return None
    h, l, sat = colorsys.rgb_to_hls(*[v / 255 for v in c])
    r = colorsys.hls_to_rgb(h, min(max(l, lmin), lmax), min(sat, smax))
    return [int(round(v * 255)) for v in r]
def hexrgb(s):
    try:
        s = s.lstrip('#'); return tame([int(s[i:i + 2], 16) for i in (0, 2, 4)])
    except Exception: return None

bryggenZone = None
if name == 'bryggen':
    # de gamle trehusene på Bryggen: smugene mellom gårdsrekkene heter «…gården» (Finnegården, Bredsgården, Bugården …)
    from shapely.ops import unary_union
    lines = []
    for p in ov['segment']:
        nm = ((p.get('names') or {}).get('primary') or '')
        if nm.endswith('gården') and p.get('class') in ('footway', 'pedestrian', 'steps', 'service') and not nm.startswith(('Nordre Muregården', 'Vossegården', 'Holtegården', 'Bautansgården', 'Kroepelien')):
            g = loc(p['geometry'])
            if g.centroid.x > 0: lines.append(g.buffer(14))  # bare østsiden av Vågen
    bryggenZone = unary_union(lines) if lines else None
    print('bryggen-sone', round(bryggenZone.area) if bryggenZone else 0)
BRYG = ['#9a2f1f', '#b0402a', '#dc9a32', '#e8b84a', '#f1ebdd', '#e9d6a8', '#a33a22', '#d58a2e', '#f3eee4']

# ---------- DOM (overflatemodell): ekte takhøyder ----------
import os
dom = np.load(name + '_dom.npy') if os.path.exists(name + '_dom.npy') else None
def domPix(P, shrink=.8):
    # DOM-verdier (absolutt høyde) inne i fotavtrykket, krympet så trær og takutstikk ved kanten ikke telles
    Q = P.buffer(-shrink)
    if Q.is_empty or Q.area < 2: Q = P.buffer(-.3)
    if Q.is_empty: return None, None
    minx, minz, maxx, maxz = Q.bounds
    c0 = max(0, int(np.floor(minx + half))); c1 = min(dom.shape[1], int(np.ceil(maxx + half)) + 1)
    r0 = max(0, int(np.floor(minz + half))); r1 = min(dom.shape[0], int(np.ceil(maxz + half)) + 1)
    if c1 <= c0 or r1 <= r0: return None, None
    m = Image.new('L', (c1 - c0, r1 - r0), 0); d = ImageDraw.Draw(m)
    polys = list(Q.geoms) if isinstance(Q, MultiPolygon) else [Q]
    for q in polys:
        d.polygon([(x + half - c0, z + half - r0) for x, z in q.exterior.coords], fill=1)
        for i in q.interiors: d.polygon([(x + half - c0, z + half - r0) for x, z in i.coords], fill=0)
    mk = np.asarray(m, bool)
    return dom[r0:r1, c0:c1][mk], (r0, c0, mk)

def roofDefault(cls, area, floors):
    if cls in ('house', 'detached', 'semidetached_house', 'cabin', 'farm', 'shed', 'garage', 'hut', 'church', 'chapel', 'terrace'):
        return 'gabled'
    if area < 260 and (floors or 2) <= 4: return 'gabled'
    if area < 600 and (floors or 3) <= 5: return 'hipped'
    return 'flat'

blds = []
skipped = 0
allB = [b for b in ov['building'] if not b.get('is_underground')]
for b in allB:
    g = loc(b['geometry'])
    if g.is_empty: continue
    polys = list(g.geoms) if isinstance(g, MultiPolygon) else [g]
    for P in polys:
        if not P.is_valid: P = P.buffer(0)
        if P.is_empty or not P.intersects(AREA): continue
        if not AREA.contains(P.centroid): continue
        P = P.simplify(.15)
        if P.area < 6: skipped += 1; continue
        cls = b.get('class') or b.get('subtype') or ''
        fl = b.get('num_floors')
        h = b.get('height')
        if h is None:
            if fl: h = fl * 3.0 + (1.2 if fl > 1 else .6)
            elif cls in ('garage', 'shed', 'carport', 'garages'): h = 2.8
            elif cls in ('house', 'detached'): h = 7.5
            elif P.area > 800: h = 14
            else: h = 9
        ext = np.array(P.exterior.coords)[:-1]
        hs = hAt(ext[:, 0], ext[:, 1])
        base = float(np.min(hs)) - .3
        top = float(np.max(hs))  # bygg i bratt terreng: høyden regnes fra øvre side
        rs0 = b.get('roof_shape')
        domRh = None
        if dom is not None:
            v, _ = domPix(P)
            if v is not None and len(v) >= 4:
                p95, p50, p15 = np.percentile(v, [95, 50, 15])
                ht = p95 - top
                if 2 < ht < 120:
                    spread = p95 - p15
                    h = float(p95 - base)
                    if not rs0:
                        rs0 = 'flat' if spread < 1.6 or P.area > 1500 else None
                        if spread >= 1.6: domRh = float(min(spread * 1.15, 8))
        if not fl: fl = max(1, int((h - (top - base)) / 3.1))
        rs = rs0 or roofDefault(cls, P.area, fl)
        if rs in ('half_hipped', 'mansard', 'pyramidal', 'round', 'dome', 'onion', 'saltbox'): rs = 'hipped' if rs != 'saltbox' else 'gabled'
        if rs in ('gambrel',): rs = 'gabled'
        if rs not in ('flat', 'gabled', 'hipped', 'skillion'): rs = 'flat'
        if P.interiors and rs != 'flat': rs = 'flat'
        mr = P.minimum_rotated_rectangle
        rc = np.array(mr.exterior.coords)[:4]
        e1 = rc[1] - rc[0]; e2 = rc[2] - rc[1]
        L1, L2 = np.linalg.norm(e1), np.linalg.norm(e2)
        ax = e1 / L1 if L1 >= L2 else e2 / L2
        W = min(L1, L2); Lg = max(L1, L2)
        if W > 26 and rs != 'flat': rs = 'flat'
        rh = b.get('roof_height')
        if rs == 'flat': rh = 0
        elif rh is None: rh = domRh if domRh else min(W * (.42 if rs == 'gabled' else .36), 5.5)
        wall = max(2.2, h - rh)
        eave = base + wall  # absolutt høyde for takfoten
        ctr = np.array(mr.centroid.coords[0])
        # farge
        fc = hexrgb(b.get('facade_color') or '')
        mat = b.get('facade_material') or ''
        smallRes = cls in ('house', 'detached', 'semidetached_house', 'terrace') or (P.area < 220 and fl <= 3)
        if fc is None:
            if mat == 'brick': fc = hexrgb(pick(PAL['brick'], b['id']))
            elif mat in ('wood',) or (smallRes and cls not in ('garage',)): fc = hexrgb(pick(PAL['wood'] if name == 'bryggen' else PAL['house'], b['id']))
            elif cls in ('garage', 'shed', 'carport'): fc = hexrgb(pick(PAL['shed'], b['id']))
            elif cls in ('office', 'commercial', 'retail', 'hotel', 'industrial', 'university', 'hospital', 'parking') or P.area > 900: fc = hexrgb(pick(PAL['modern'] + PAL['plaster'], b['id']))
            else: fc = hexrgb(pick(PAL['plaster'] + PAL['brick'][:2], b['id']))
        rcol = hexrgb(b.get('roof_color') or '')
        if rcol is None:
            rcol = hexrgb(pick(['#3a3a3e', '#4a4446', '#5a3328', '#2f3236', '#6b3a2a', '#45484c'], b['id'] + 'r')) if rs != 'flat' else hexrgb(pick(['#55585c', '#606366', '#4b4e52'], b['id'] + 'r'))
        wood = 1 if (mat == 'wood' or (smallRes and mat == '')) else 0
        nm0 = ((b.get('names') or {}).get('primary') or '')
        bryg = 0; school = 0
        if bryggenZone is not None and bryggenZone.contains(P.centroid) and P.area < 900 and 'museum' not in nm0.lower() and h < 22:
            bryg = 1; wood = 1; rs = 'gabled'
            # alle gårdene står vinkelrett på kaia: mønet går mot vest-sørvest, gavlen mot Vågen
            D = np.array([.8, -.6])
            e1n = e1 / L1; e2n = e2 / L2
            if abs(e1n @ D) >= abs(e2n @ D): ax, Lg, W = e1n, L1, L2
            else: ax, Lg, W = e2n, L2, L1
            if ax @ D < 0: ax = -ax
            fc = tame([int(pick(BRYG, b['id'])[i:i + 2], 16) for i in (1, 3, 5)], .72)
            rcol = hexrgb(pick(['#a4492c', '#9a4630', '#b0563a', '#8e4430', '#a85a3c'], b['id'] + 'r'))  # tegltak (fotoet)
            if not rh or rh < W * .45: rh = min(W * .55, 7.5)  # bratte tak
            wall = max(2.2, h - rh); eave = base + wall
        # uthus: garasjer og boder uten vinduer, lave; carport (outbuilding/roof) = tak på stolper
        ob = 1 if cls in ('garage', 'garages', 'shed') and not bryg else 0
        cport = 1 if (cls in ('carport',) or (b.get('subtype') == 'outbuilding' and cls == 'roof')) and not bryg else 0
        if ob or cport:
            rs = 'flat' if (cport or rs == 'flat' or P.area > 60) else rs
            rh = 0 if rs == 'flat' else min(rh or .8, .9)
            eave = max(base + (2.4 if cport else 2.75), top + (2.1 if cport else 2.3)); wall = eave - base
            if cls == 'shed': wood = 1; fc = fc if b.get('facade_color') else hexrgb(pick(['#7a3a2a', '#8a7a62', '#5f5a52', '#9a4a32'], b['id']))
        if nm0 == 'Hellen skole':
            school = 1; fc = [226, 220, 200]; rs = 'flat'; rh = 0; wall = max(2.2, h); eave = base + wall
        shop = 1 if cls in ('retail', 'commercial') or (b.get('subtype') == 'commercial') else 0
        rings = [ext] + [np.array(i.coords)[:-1] for i in P.interiors]
        def enc(r):
            if Polygon(r).exterior.is_ccw: pass
            return [int(round(v * 10)) for xy in r for v in xy]
        blds.append({
            'r': [enc(r) for r in rings], 'b': round(base, 2), 'w': round(wall, 2), 'e': round(eave, 2), 'h': round(rh, 2),
            't': rs[0], 'a': [round(float(ax[0]), 4), round(float(ax[1]), 4)], 'c': [round(float(ctr[0]), 2), round(float(ctr[1]), 2)],
            'W': round(W, 2), 'L': round(Lg, 2), 'fc': fc, 'rc': rcol, 'fl': int(fl), 'f': wood + 2 * shop + 4 * bryg + 16 * school + 32 * ob + 128 * cport,
            'top': round(top - base, 2)})
        if ob and cls != 'shed': blds[-1]['gar'] = 1
print('bygninger', len(blds), 'hoppet over', skipped)

# ---------- Bryggen-fasader fra foto: frontrekka (ingen bygning mellom gavlen og kaia), nord til sør ----------
if name == 'bryggen':
    from shapely.geometry import LineString as LS
    bp = [Polygon(np.array(b['r'][0]).reshape(-1, 2) / 10) for b in blds]
    front = []
    for i, b in enumerate(blds):
        if not b['f'] & 4: continue
        a = np.array(b['a']); c = np.array(b['c']); f = c - a * b['L'] / 2
        ray = LS([f - a * .6, f - a * 14])
        if not any(j != i and bp[j].distance(ray) < 1 and bp[j].intersects(ray) for j in range(len(bp))) and f[0] < 100 and f[1] < 0:
            front.append((f[1], i))
    front.sort()
    NF = 12  # gavler i atlaset (tools/city/gables.json)
    for k, (_, i) in enumerate(front[-NF:]):
        blds[i]['fa'] = k
    print('fotofasader', len(front), [blds[i]['W'] for _, i in front[-NF:]])

# ---------- trær og lykter ----------
rng = np.random.default_rng(7)
trees = []
for p in ov['land']:
    if p.get('class') == 'tree':
        g = loc(p['geometry'])
        if AREA.contains(g): trees.append([round(g.x, 1), round(g.y, 1), round(float(rng.uniform(.8, 1.3)), 2), 0, 1])
forest = []
for p in ov['land']:  # land_cover (satellitt, 10 m) satte skog midt i byen
    if (p.get('subtype') in ('forest',)) or p.get('class') in ('wood', 'forest'):
        g = loc(p['geometry']).intersection(AREA)
        if not g.is_empty: forest.append(g)
bpolys = [Polygon(np.array(b['r'][0]).reshape(-1, 2) / 10) for b in blds]
from shapely.strtree import STRtree
btree = STRtree(bpolys)
for g in forest:
    n = int(g.area / 110)
    minx, miny, maxx, maxy = g.bounds
    k = 0
    for _ in range(n * 3):
        if k >= n: break
        x, z = rng.uniform(minx, maxx), rng.uniform(miny, maxy)
        pt = Point(x, z)
        if not g.contains(pt): continue
        if hAt(x, z) < .3: continue
        if len(btree.query(pt, predicate='intersects')): continue
        trees.append([round(x, 1), round(z, 1), round(float(rng.uniform(.7, 1.4)), 2), 1 if rng.random() < .55 else 0, 0]); k += 1
if len(trees) > 4500:
    keep = [t for t in trees if t[4] == 1]
    rest = [t for t in trees if t not in keep]
    idx = rng.choice(len(rest), 4500 - len(keep), replace=False)
    trees = keep + [rest[i] for i in sorted(idx)]
print('trær', len(trees))
lamps = []
for p in ov['infrastructure']:
    if p.get('class') == 'street_lamp':
        g = loc(p['geometry'])
        if AREA.contains(g): lamps.append([round(g.x, 1), round(g.y, 1)])
# langs veier uten registrerte lykter: én per 28 m på bilveier
roadW = {'motorway': 12, 'trunk': 10, 'primary': 9, 'secondary': 8, 'tertiary': 7, 'residential': 5.5, 'unclassified': 5, 'living_street': 4.5,
         'service': 3.5, 'pedestrian': 6, 'footway': 2.2, 'path': 1.6, 'steps': 2, 'cycleway': 2.2, 'track': 2.5, 'unknown': 3, 'bridleway': 1.6}
segs = []
for s in ov['segment']:
    g = loc(s['geometry']).intersection(AREA.buffer(20))
    if g.is_empty: continue
    sub = s.get('subtype'); cl = s.get('class') or 'unknown'
    lines = list(g.geoms) if hasattr(g, 'geoms') else [g]
    for ln in lines:
        if ln.geom_type != 'LineString': continue
        segs.append((sub, cl, ln))
if len(lamps) < 60:
    for sub, cl, ln in segs:
        if sub == 'road' and cl in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street'):
            d = 10
            while d < ln.length:
                p = ln.interpolate(d); off = roadW.get(cl, 5) / 2 + .8
                p2 = ln.interpolate(min(ln.length, d + 1)); dx, dz = p2.x - p.x, p2.y - p.y; l = math.hypot(dx, dz) or 1
                x, z = p.x - dz / l * off, p.y + dx / l * off
                if AREA.contains(Point(x, z)): lamps.append([round(x, 1), round(z, 1)])
                d += 30
print('lykter', len(lamps))


# ---------- stjerner (8) ved kjente steder, og startpunkt ----------
NOTE = ('church', 'civic', 'chapel', 'cathedral', 'religious', 'public', 'education', 'school', 'museum', 'transportation', 'hotel')
named = []
for b in allB:
    nm = (b.get('names') or {}).get('primary')
    if not nm: continue
    g = loc(b['geometry']); c = g.centroid
    if not AREA.buffer(-40).contains(c): continue
    pri = 0 if (b.get('class') in NOTE or b.get('subtype') in NOTE) else 1
    named.append((pri, -g.area, nm, c.x, c.y))
named.sort()
roadPts = []
for sub, cl, ln in segs:
    if sub != 'road': continue
    d = 0
    while d <= ln.length:
        p = ln.interpolate(d); roadPts.append((p.x, p.y)); d += 4
roadPts = np.array(roadPts)
def nearRoad(x, z):
    d = np.hypot(roadPts[:, 0] - x, roadPts[:, 1] - z)
    ok = (np.abs(roadPts[:, 0]) < half - 20) & (np.abs(roadPts[:, 1]) < half - 20)
    d[~ok] = 1e9
    i = int(np.argmin(d)); return roadPts[i]
orbs = []
for pri, a, nm, x, z in named:
    rx, rz = nearRoad(x, z)
    if math.hypot(rx - x, rz - z) > 45: continue
    if any(math.hypot(rx - o[0], rz - o[1]) < 110 for o in orbs): continue
    orbs.append([round(float(rx), 1), round(float(rz), 1), nm])
    if len(orbs) >= 8: break
while len(orbs) < 8:
    i = rng.integers(len(roadPts)); rx, rz = roadPts[i]
    if abs(rx) > half - 40 or abs(rz) > half - 40 or hAt(rx, rz) < .3: continue
    if any(math.hypot(rx - o[0], rz - o[1]) < 140 for o in orbs): continue
    orbs.append([round(float(rx), 1), round(float(rz), 1), ''])
print('stjerner', [o[2] for o in orbs])
P0 = np.array([float(v) for v in sys.argv[4].split(',')])
sx, sz = nearRoad(*P0)
yaw = math.atan2(-(P0[0] - sx), -(P0[1] - sz))
if len(sys.argv) > 5 and sys.argv[5] == 'look':
    # stå på vei 40-75 m unna målet og se mot det
    d = np.hypot(roadPts[:, 0] - P0[0], roadPts[:, 1] - P0[1])
    R = float(sys.argv[6]) if len(sys.argv) > 6 else 55
    cand = np.where((d > R * .75) & (d < R * 1.35))[0]
    i = cand[np.argmin(np.abs(d[cand] - R))]
    sx, sz = roadPts[i]
    yaw = math.atan2(-(P0[0] - sx), -(P0[1] - sz))
if len(sys.argv) > 6 and sys.argv[5] == 'at':
    # stå på et bestemt punkt (f.eks. fortauet foran en butikk) og se mot målet
    sx, sz = [float(v) for v in sys.argv[6].split(',')]
    yaw = math.atan2(-(P0[0] - sx), -(P0[1] - sz))
start = [round(float(sx), 1), round(float(sz), 1), round(yaw, 3)]

# ---------- bakketekstur ----------
S = texN
img = Image.new('RGB', (S, S))
px = lambda x, z: ((x + half) / (2 * half) * S, (z + half) / (2 * half) * S)
# grunnfarge fra høyde og helning (gress, lyng, berg)
yy, xx = np.mgrid[0:S, 0:S]
lx = (xx + .5) / S * 2 * half - half; lz = (yy + .5) / S * 2 * half - half
hh = hAt(lx, lz)
gy, gx_ = np.gradient(hh, 2 * half / S)
slope = np.hypot(gx_, gy)
rnd = rng.random((S // 8 + 1, S // 8 + 1))
rnd = np.kron(rnd, np.ones((8, 8)))[:S, :S]
grass = np.array([78, 98, 52]); heath = np.array([96, 92, 62]); rock = np.array([118, 116, 110]); urb = np.array([80, 77, 74])
t = np.clip((slope - .45) / .6, 0, 1)[..., None]
base = grass * (1 - t) + rock * t
hv = np.clip((hh - 90) / 80, 0, 1)[..., None]
base = base * (1 - hv * .5) + heath * hv * .5
# byområder: tett bebyggelse gir brostein/asfalt i stedet for gress
bm = Image.new('L', (S, S), 0); bd = ImageDraw.Draw(bm)
for bp in bpolys: bd.polygon([px(x, z) for x, z in bp.exterior.coords], fill=255)
dens = np.asarray(bm.filter(ImageFilter.GaussianBlur(S / (2 * half) * 14)), dtype=np.float32) / 255
u = np.clip(dens * 2.6 - .15, 0, 1)
if name == 'bryggen': u = np.maximum(u, np.clip((40 - hh) / 20, 0, 1))  # hele sentrum er brolagt
u = u[..., None]
base = base * (1 - u) + urb * u
base *= (.9 + .2 * rnd)[..., None]
# skyggerelieff (svakt)
lightd = np.array([-.5, -.7]); shade = np.clip(1 - (gx_ * lightd[0] + gy * lightd[1]) * .35, .7, 1.2)[..., None]
base *= shade
img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))
dr = ImageDraw.Draw(img)
def poly(g, col):
    gs = list(g.geoms) if hasattr(g, 'geoms') else [g]
    for p in gs:
        if p.geom_type != 'Polygon': continue
        dr.polygon([px(x, z) for x, z in p.exterior.coords], fill=col)
        for i in p.interiors: dr.polygon([px(x, z) for x, z in i.coords], fill=None)
LU = {'garden': (84, 104, 56), 'grass': (86, 112, 58), 'park': (80, 108, 56), 'playground': (150, 120, 88), 'pitch': (70, 120, 70),
      'cemetery': (76, 96, 60), 'pedestrian': (104, 100, 94), 'plaza': (108, 103, 96), 'residential': None, 'school': (130, 126, 118),
      'kindergarten': (110, 112, 90), 'industrial': (120, 118, 112), 'retail': (140, 136, 128), 'parking': (88, 88, 90), 'flowerbed': (110, 90, 70)}
for p in ov['land_use']:
    c = LU.get(p.get('class'))
    if c is None: continue
    g = loc(p['geometry']).intersection(AREA.buffer(10))
    if not g.is_empty: poly(g, c)
for g in forest: poly(g, (52, 70, 40))
for p in ov['land']:
    if p.get('class') in ('stone', 'cliff', 'bare_rock', 'rock') and p['geometry']:
        g = loc(p['geometry']).intersection(AREA.buffer(10))
        if not g.is_empty and g.geom_type in ('Polygon', 'MultiPolygon'): poly(g, (120, 118, 112))
# fortau langs bilveier, så asfalt, så gangveier
order = [('road', ('footway', 'path', 'steps', 'cycleway', 'track', 'bridleway')), ('road', None)]
for sub, cl, ln in segs:
    if sub == 'road' and cl not in ('footway', 'path', 'steps', 'cycleway', 'track', 'bridleway', 'pedestrian'):
        w = roadW.get(cl, 4) + 3.2
        dr.line([px(x, z) for x, z in ln.coords], fill=(118, 114, 108), width=max(1, int(w / (2 * half) * S)), joint='curve')
for sub, cl, ln in segs:
    if sub == 'road' and cl in ('pedestrian',):
        dr.line([px(x, z) for x, z in ln.coords], fill=(104, 100, 94), width=max(1, int(6 / (2 * half) * S)), joint='curve')
for sub, cl, ln in segs:
    if sub == 'road' and cl not in ('footway', 'path', 'steps', 'cycleway', 'track', 'bridleway', 'pedestrian'):
        w = roadW.get(cl, 4)
        dr.line([px(x, z) for x, z in ln.coords], fill=(58, 58, 62), width=max(1, int(w / (2 * half) * S)), joint='curve')
for sub, cl, ln in segs:
    if sub == 'road' and cl in ('footway', 'path', 'steps', 'cycleway', 'track', 'bridleway'):
        w = roadW.get(cl, 2)
        col = (164, 152, 128) if cl in ('path', 'track', 'bridleway') else (122, 118, 112)
        dr.line([px(x, z) for x, z in ln.coords], fill=col, width=max(1, int(w / (2 * half) * S)), joint='curve')
    if sub == 'rail':
        dr.line([px(x, z) for x, z in ln.coords], fill=(80, 72, 64), width=max(1, int(2.5 / (2 * half) * S)))
for P in bpolys: dr.polygon([px(x, z) for x, z in P.exterior.coords], fill=(70, 68, 66))
# sjø og vann
sea = (hh <= .05)
arr = np.array(img).astype(np.float32)
arr[sea] = [20, 40, 52]
img = Image.fromarray(arr.astype(np.uint8)).filter(ImageFilter.SMOOTH)
img.save(OUT + name + '_g.jpg', quality=82)

waters = []
for p in ov['water']:
    if p.get('class') in ('ocean', 'sea', 'bay'): continue
    g = loc(p['geometry'])
    if g.geom_type not in ('Polygon', 'MultiPolygon'): continue
    g = g.intersection(AREA)
    for q in (g.geoms if hasattr(g, 'geoms') else [g]):
        if q.geom_type != 'Polygon' or q.area < 20: continue
        ex = np.array(q.exterior.coords)[:-1]
        waters.append({'r': [int(round(v * 10)) for xy in ex for v in xy], 'y': round(float(np.median(hAt(ex[:, 0], ex[:, 1]))) + .1, 2)})

# ---------- veier som geometri i byen.js: [type, bredde, [x*10,z*10,...], (y*100 per punkt på broer)] ----------
# type: 0 hovedvei (midtstripe), 1 bilvei, 2 gangvei/fortau/trapp (heller), 3 sti/grus, 4 trebrygge (smugene på Bryggen)
from shapely.ops import substring
KIND = {'motorway': 0, 'trunk': 0, 'primary': 0, 'secondary': 0, 'tertiary': 0, 'residential': 1, 'unclassified': 1, 'living_street': 1,
        'service': 1, 'unknown': 1, 'pedestrian': 2, 'footway': 2, 'steps': 2, 'cycleway': 2, 'path': 3, 'track': 3, 'bridleway': 3}
roads = []
for sg in ov['segment']:
    if sg.get('subtype') != 'road': continue
    cl = sg.get('class') or 'unknown'
    if cl not in KIND: continue
    nm = ((sg.get('names') or {}).get('primary') or '')
    kind = 4 if (name == 'bryggen' and nm.endswith('gården')) else KIND[cl]
    full = loc(sg['geometry'])
    if full.geom_type != 'LineString' or full.length < 1: continue
    cuts = []  # (fra, til, merke) i andeler
    for fl in sg.get('road_flags') or []:
        v = fl.get('values') or []; bt = fl.get('between') or [0, 1]
        if 'is_tunnel' in v or 'is_indoor' in v: cuts.append((bt[0], bt[1], 't'))
        elif 'is_bridge' in v: cuts.append((bt[0], bt[1], 'b'))
    marks = sorted(set([0., 1.] + [c[0] for c in cuts] + [c[1] for c in cuts]))
    for a0, a1 in zip(marks[:-1], marks[1:]):
        if a1 - a0 < 1e-4: continue
        m = (a0 + a1) / 2; tag = next((c[2] for c in cuts if c[0] <= m <= c[1]), '')
        if tag == 't': continue
        piece = substring(full, a0, a1, normalized=True).intersection(AREA.buffer(5))
        for ln in (piece.geoms if hasattr(piece, 'geoms') else [piece]):
            if ln.geom_type != 'LineString' or ln.length < .8: continue
            ln = ln.simplify(.25)
            # tett ut til maks 6 m, så høyden kan følge veien
            pts = [np.array(ln.coords[0])]
            for q in list(ln.coords)[1:]:
                q = np.array(q); n = int(np.ceil(np.hypot(*(q - pts[-1])) / 6))
                a = pts[-1]
                for k in range(1, n + 1): pts.append(a + (q - a) * k / n)
            xy = np.array(pts)
            d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(xy, axis=0).T))])
            if tag == 'b':  # bro: rett linje mellom brohodene (DTM har ikke broa)
                y0, y1 = float(hAt(xy[0, 0], xy[0, 1])), float(hAt(xy[-1, 0], xy[-1, 1]))
                y = y0 + (y1 - y0) * d / (d[-1] or 1)
            else:  # DTM 1 m langs veien, glattet over ca. 12 m; endepunktene står fast så kryss møtes
                y = hAt(xy[:, 0], xy[:, 1]).astype(float)
                if len(y) > 2:
                    ys = y.copy()
                    for i in range(1, len(y) - 1):
                        w = np.exp(-((d - d[i]) / 6) ** 2); ys[i] = (w * y).sum() / w.sum()
                    y = ys
            e = [kind, roadW.get(cl, 4), [int(round(v * 10)) for q in xy for v in q], [int(round(v * 100)) for v in y], 1 if tag == 'b' else 0]
            roads.append(e)
# ---------- NVDB (Statens vegvesen, NLOD): målte 3D-senterlinjer for bilveiene, antall felt, egne kjørebaner på firefeltsveier.
# Finnes <navn>_nvdb.json (nvdb.py), erstatter den Overtures bilveier der de overlapper. Tunnel: Z mer enn 4 m under terrenget
# (kuttes), bro: Z mer enn 2,5 m over (flagg 1). Gangfelt fra NVDB erstatter Overtures.
import os, re
nv = json.load(open(name + '_nvdb.json')) if os.path.exists(name + '_nvdb.json') else None
nvCross = []
if nv:
    def nvpts(s):
        p = np.array([list(map(float, q.split())) for q in re.search(r'\((.*)\)', s['geometri']['wkt']).group(1).split(',')])
        return np.c_[p[:, 0] - e0, n0 - p[:, 1], p[:, 2]]
    nvRoads, nvLines = [], []
    for s in nv['net']:
        tv = s.get('typeVeg'); lv = s.get('detaljnivå')
        if tv == 'Gangfelt':
            p = nvpts(s); L = float(np.hypot(*(p[-1, :2] - p[0, :2])))
            if L < 2 or L > 30: continue
            m = (p[0] + p[-1]) / 2
            if abs(m[0]) > half or abs(m[1]) > half: continue
            nvCross.append([round(m[0], 2), round(m[1], 2), round(float(m[2]), 2), round(math.atan2(p[-1, 1] - p[0, 1], p[-1, 0] - p[0, 0]) + math.pi / 2, 3), round(L, 1)])
            continue
        if tv not in ('Enkel bilveg', 'Kanalisert veg', 'Rampe', 'Gågate') or lv not in ('Vegtrase og kjørebane', 'Kjørebane'): continue
        cat = ((s.get('vegsystemreferanse') or {}).get('vegsystem') or {}).get('vegkategori')
        nf = len([f for f in (s.get('feltoversikt') or []) if re.match(r'^\d+[SK]?$', f)])
        # kjøreretning: odde felt går i metreringsretningen (= retningen på geometrien), like felt mot
        fm = [int(re.match(r'^(\d+)', f).group(1)) for f in (s.get('feltoversiktMetreringsretning') or []) if re.match(r'^\d+', f) and 'V' not in f and 'H' not in f]
        lanes = [sum(1 for f in fm if f % 2), sum(1 for f in fm if f % 2 == 0)] if fm else [1, 1]
        big = cat in ('E', 'R', 'F')
        w = (nf * 3.25 + 1.0) if big and nf else (nf * 3.0 + .5 if nf else 3.5)
        kind = 2 if tv == 'Gågate' else (0 if big and tv != 'Rampe' and nf >= 2 else 1)
        p = nvpts(s)
        # tett ut til maks 4 m
        q = [p[0]]
        for b in p[1:]:
            n = int(np.ceil(np.hypot(*(b[:2] - q[-1][:2])) / 4)); a0 = q[-1]
            for k in range(1, n + 1): q.append(a0 + (b - a0) * k / n)
        p = np.array(q)
        g = hAt(p[:, 0], p[:, 1]); dz = p[:, 2] - g
        tag = np.where(dz < -4, 't', np.where(dz > 2.5, 'b', ''))
        # broflagget utvides 2 punkter i hver ende, så brohodet kommer med
        bi = np.where(tag == 'b')[0]
        for i in bi:
            for j in range(max(0, i - 2), min(len(tag), i + 3)):
                if tag[j] == '': tag[j] = 'b'
        i = 0
        while i < len(p):
            j = i
            while j + 1 < len(p) and tag[j + 1] == tag[i]: j += 1
            if tag[i] != 't' and j - i >= 1:
                seg = p[max(0, i - (1 if i and tag[i - 1] != 't' else 0)):j + 1]
                keep = (abs(seg[:, 0]) < half + 5) & (abs(seg[:, 1]) < half + 5)
                if keep.sum() >= 2:
                    seg = seg[np.argmax(keep):len(keep) - np.argmax(keep[::-1])]
                    y = seg[:, 2].copy()
                    if len(y) > 2:  # glatt litt (NVDB har trinn på 0,2 m)
                        d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(seg[:, :2], axis=0).T))]); ys = y.copy()
                        for k in range(1, len(y) - 1):
                            ww = np.exp(-((d - d[k]) / 3) ** 2); ys[k] = (ww * y).sum() / ww.sum()
                        y = ys
                    nvRoads.append([kind, round(w, 1), [int(round(v * 10)) for q in seg[:, :2] for v in q], [int(round(v * 100)) for v in y], 1 if tag[i] == 'b' else 0, 1 if lv == 'Kjørebane' else 0, lanes])
                    nvLines.append(LineString(seg[:, :2]))
            i = j + 1
    from shapely.ops import unary_union as _uu
    cover = _uu(nvLines).buffer(7)
    old = len(roads)
    def covered(r):
        ln = LineString(np.array(r[2]).reshape(-1, 2) / 10)
        return ln.intersection(cover).length > .5 * ln.length
    roads = [r for r in roads if r[0] >= 2 or not covered(r)] + nvRoads
    print('NVDB bilveier', len(nvRoads), 'broer', sum(r[4] for r in nvRoads), 'Overture-bilveier fjernet', old + len(nvRoads) - len(roads), 'gangfelt', len(nvCross))
# lyskryss og fotgjengerfelt: punkt på nærmeste bilvei, med retning og bredde
carSegs = [(LineString(np.array(r[2]).reshape(-1, 2) / 10), r) for r in roads if r[0] < 2 and not r[4]]
from shapely.strtree import STRtree as _STR
_tree = _STR([g for g, _ in carSegs])
signals, crossings = [], []
for p in ov['infrastructure']:
    c = p.get('class')
    if c not in ('traffic_signals', 'crossing'): continue
    g = loc(p['geometry'])
    if g.geom_type != 'Point' or not AREA.contains(g): continue
    i = _tree.nearest(g); ln, r = carSegs[int(i)]
    if ln.distance(g) > 3: continue
    t = ln.project(g); a = ln.interpolate(max(0, t - 1)); b = ln.interpolate(min(ln.length, t + 1)); q = ln.interpolate(t)
    ang = math.atan2(b.y - a.y, b.x - a.x)
    yy = np.array(r[3]) / 100; dd = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(np.array(ln.coords), axis=0).T))])
    y = float(np.interp(t, dd, yy))
    (signals if c == 'traffic_signals' else crossings).append([round(q.x, 2), round(q.y, 2), round(y, 2), round(ang, 3), r[1]])
if nvCross: crossings = nvCross

# ---------- busslommer, holdeplasser og leskur (NVDB 47, 487, 25) ----------
bays, stops, shelters, rails = [], [], [], []
if nv:
    def ev(o, k):
        return next((e.get('verdi') for e in o['egenskaper'] if e['navn'] == k), None)
    def wktpts(w):
        nums = re.findall(r'-?\d+\.?\d*(?:\s+-?\d+\.?\d*){1,2}', w)
        p = np.array([list(map(float, q.split()))[:2] for q in nums])
        return np.c_[p[:, 0] - e0, n0 - p[:, 1]]
    carL = [(LineString(np.array(r[2]).reshape(-1, 2) / 10), r) for r in roads if r[0] < 2 and not r[4] and len(r[2]) >= 4]
    from shapely.strtree import STRtree as _ST2
    _t2 = _ST2([g for g, _ in carL])
    def onroad(pt):
        i = _t2.nearest(Point(pt)); ln, r = carL[int(i)]
        t = ln.project(Point(pt)); q = ln.interpolate(t); a = ln.interpolate(max(0, t - 1)); b = ln.interpolate(min(ln.length, t + 1))
        dx, dz = b.x - a.x, b.y - a.y; l = math.hypot(dx, dz) or 1; dx /= l; dz /= l
        side = 1 if (-dz * (pt[0] - q.x) + dx * (pt[1] - q.y)) > 0 else -1
        return ln, r, t, side, math.hypot(pt[0] - q.x, pt[1] - q.y)
    def along(ln, r, t0, t1, stepm=2.):
        dd = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(np.array(ln.coords), axis=0).T))]); yy = np.array(r[3]) / 100
        n = max(2, int(math.ceil((t1 - t0) / stepm)) + 1); out = []
        for t in np.linspace(t0, t1, n):
            q = ln.interpolate(t); out += [round(q.x, 2), round(q.y, 2), round(float(np.interp(t, dd, yy)), 2)]
        return out
    for o in nv['lomme']:
        use = ev(o, 'Bruksområde') or ''
        if use == 'Havarilomme': continue
        p = wktpts(o['geometri']['wkt'])
        if len(p) < 2 or np.abs(p).max() > half: continue
        ln, r, _, side, dist = onroad(p.mean(0))
        if dist > r[1] / 2 + 8: continue
        tt = [ln.project(Point(q)) for q in p]; t0, t1 = min(tt), max(tt)  # linje eller flate (hele lomma med avsmalning)
        if t1 - t0 < 10: continue
        bays.append({'w': r[1], 's': side, 'b': 1 if use == 'Busslomme' else 0, 'p': along(ln, r, t0, t1)})
    for o in nv['holdeplass']:
        if (ev(o, 'Type transportmiddel') or 'Buss') != 'Buss': continue
        p = wktpts(o['geometri']['wkt']); m = p.mean(0)
        if np.abs(m).max() > half - 5: continue
        ln, r, t, side, dist = onroad(m)
        if dist > r[1] / 2 + 10: continue
        nm = ev(o, 'Navn') or ev(o, 'Holdeplassnavn_Uoffisielt') or ''
        L = float(ev(o, 'Plattform, lengde') or 16); L = min(max(L, 10), 30)
        bd = 0.
        for b in bays:
            bp = np.array(b['p']).reshape(-1, 3)
            if b['s'] == side and b['b'] and np.hypot(*(bp[:, :2] - m).T).min() < 25: bd = 3.2
        stops.append({'n': nm, 'w': r[1], 's': side, 'bd': bd, 'rt': 1 if ev(o, 'Sanntidsinformasjon') == 'Ja' else 0,
                      'p': along(ln, r, max(0, t - L / 2), min(ln.length, t + L / 2))})
    for o in nv['leskur']:
        w = o['geometri']['wkt']; p = wktpts(w)
        if w.startswith('POLYGON') and len(p) >= 4:
            q = p[:-1] if np.allclose(p[0], p[-1]) else p; c = q.mean(0)
            e = [(q[(i + 1) % len(q)] - q[i]) for i in range(len(q))]; k = int(np.argmax([np.hypot(*v) for v in e]))
            L = float(np.hypot(*e[k])); D = float(min(np.hypot(*v) for v in e)); ang = math.atan2(e[k][1], e[k][0])
        else:
            c = p[0]; L, D, ang = 4.2, 1.6, None
        if np.abs(c).max() > half - 3: continue
        ln, r, t, side, dist = onroad(c)
        if dist > r[1] / 2 + 15: continue
        a = ln.interpolate(max(0, t - 1)); b = ln.interpolate(min(ln.length, t + 1)); ra = math.atan2(b.y - a.y, b.x - a.x)
        if ang is None: ang = ra
        q = ln.interpolate(t); fx, fz = q.x - c[0], q.y - c[1]; fl = math.hypot(fx, fz) or 1
        # bak lomme og plattform: flytt ut fra veien hvis leskuret havner på kjørebane, lomme eller plattform
        bd = 3.2 if any(b['b'] and b['s'] == side and np.hypot(*(np.array(b['p']).reshape(-1, 3)[:, :2] - c).T).min() < 25 for b in bays) else 0
        pl = 2.4 if any(x['s'] == side and np.hypot(*(np.array(x['p']).reshape(-1, 3)[:, :2] - c).T).min() < 25 for x in stops) else 1.9
        need = r[1] / 2 + bd + pl + min(max(D, 1.2), 2.4) / 2 + .15
        if fl < need: c = c - np.array([fx, fz]) / fl * (need - fl); fx, fz = q.x - c[0], q.y - c[1]; fl = math.hypot(fx, fz) or 1
        shelters.append([round(float(c[0]), 2), round(float(c[1]), 2), round(ang, 3), round(min(max(L, 2.5), 8), 2), round(min(max(D, 1.2), 2.4), 2), round(fx / fl, 3), round(fz / fl, 3)])
    print('busslommer', len(bays), 'holdeplasser', len(stops), 'leskur', len(shelters))
    # ---------- gatelys (NVDB 87) slås sammen med OSM-lyktene, og alle får retning mot veien ----------
    # lamps: [x, z, høyde, vinkel (stolpe→vei), type]  type 0 stolpe med arm (x,z er lyshodet), 1 i vaier/på vegg (ingen stolpe), 2 parklykt
    nvl = 0
    for o in nv['lys']:
        if 'unnel' in (ev(o, 'Bruksområde') or ''): continue
        p = wktpts(o['geometri']['wkt'])
        if not len(p): continue
        x, z = float(p[0][0]), float(p[0][1])
        if abs(x) > half or abs(z) > half: continue
        pl = ev(o, 'Plassering') or ''
        lamps = [l for l in lamps if math.hypot(l[0] - x, l[1] - z) > 6]
        lamps.append([round(x, 1), round(z, 1), 'w' if pl in ('Henger i vaier', 'Festet til vegg/bygning') else 'n']); nvl += 1
    L2 = []
    for l in lamps:
        x, z = l[0], l[1]
        if len(l) > 2 and l[2] == 'w': L2.append([x, z, 7.0, 0, 1]); continue
        ln, r, t, side, dist = onroad((x, z)); hw = r[1] / 2
        if dist < hw + 8:
            q = ln.interpolate(t)
            if dist < hw + .5:  # lykta står i veien: flytt stolpen ut til veikanten
                a0 = ln.interpolate(max(0, t - 1)); b0 = ln.interpolate(min(ln.length, t + 1)); dx, dz = b0.x - a0.x, b0.y - a0.y; dl = math.hypot(dx, dz) or 1
                x, z = q.x - dz / dl * side * (hw + .6), q.y + dx / dl * side * (hw + .6)
            a = math.atan2(q.y - z, q.x - x); arm = 1.3
            L2.append([round(x + math.cos(a) * arm, 2), round(z + math.sin(a) * arm, 2), 7.5 if r[0] == 0 else 6.0, round(a, 3), 0])
        else:
            L2.append([x, z, 3.6, 0, 2])
    lamps = L2
    # ---------- rekkverk (NVDB 5): [type, xz*10]  0 betongmur, 1 New Jersey, 2 stålskinne, 3 stabbesteiner ----------
    rails = []
    from shapely.ops import unary_union as _uu2
    bridgeZone = _uu2([LineString(np.array(r[2]).reshape(-1, 2) / 10).buffer(r[1] / 2 + 3) for r in roads if r[4]] or [Point(9e9, 9e9).buffer(1)])
    for o in nv['rekkverk']:
        if ev(o, 'Plassering på bru'): continue
        ty = ev(o, 'Rekkverkstype') or ''
        k = 3 if 'Stabbe' in ty else 1 if 'New Jersey' in ty else 0 if 'Betong' in ty else 2
        nums = re.findall(r'-?\d+\.?\d*(?:\s+-?\d+\.?\d*){1,2}', o['geometri']['wkt'])
        P = np.array([list(map(float, q.split())) for q in nums])
        xy = np.c_[P[:, 0] - e0, n0 - P[:, 1]]
        if P.shape[1] == 3:  # bro- eller tunnelrekkverk (Z langt fra terrenget) hoppes over
            if np.abs(P[:, 2] - hAt(xy[:, 0], xy[:, 1])).max() > 2.5: continue
        g = LineString(xy).intersection(AREA).difference(bridgeZone)  # broene har egne rekkverk (2D-linjer ville fått bakkehøyden under broa)
        for ln in (g.geoms if hasattr(g, 'geoms') else [g]):
            if ln.geom_type != 'LineString' or ln.length < 2: continue
            rails.append([k, [int(round(v * 10)) for q in ln.coords for v in q]])
    print('gatelys', len(lamps), '(NVDB', nvl, ') rekkverk', len(rails), 'km', round(sum(LineString(np.array(r[1]).reshape(-1, 2) / 10).length for r in rails) / 1000, 2))
    # små «bygninger» i Overture som egentlig er leskur (DOM gir dem trehøyde) fjernes
    if shelters:
        SC = np.array([[q[0], q[1]] for q in shelters]); n0b = len(blds)
        def _isshelter(B):
            q = np.array(B['r'][0]).reshape(-1, 2) / 10
            return len(q) > 2 and Polygon(q).area < 30 and np.hypot(*(SC - np.array(Polygon(q).centroid.coords[0])).T).min() < 8
        blds = [B for B in blds if not _isshelter(B)]
        print('leskur-bygninger fjernet', n0b - len(blds))
print('lyskryss', len(signals), 'gangfelt', len(crossings))
print('veier', len(roads), 'km', round(sum(LineString(np.array(r[2]).reshape(-1, 2) / 10).length for r in roads) / 1000, 1))

from shapely.ops import unary_union
carNet = unary_union([ln for sub, cl, ln in segs if sub == 'road' and cl not in ('footway', 'path', 'steps', 'cycleway', 'track', 'bridleway', 'pedestrian')])
ng = 0
for B in blds:
    if not B.pop('gar', 0): continue
    r = np.array(B['r'][0]).reshape(-1, 2) / 10
    best = None
    for i in range(len(r)):
        a, c = r[i], r[(i + 1) % len(r)]
        if np.hypot(*(c - a)) < 2.4: continue
        m = (a + c) / 2; d = carNet.distance(Point(*m))
        if best is None or d < best[0]: best = (d, m)
    if best is not None: B['gm'] = [round(float(best[1][0]), 2), round(float(best[1][1]), 2)]; ng += 1
print('garasjeporter', ng)

# butikker o.l. fra Overture places (places.py): butikkvinduer i første etasje og skilt
shops = []
SHOPCAT = {'food_and_beverage_store', 'pharmacy_and_drug_store', 'shopping', 'fashion_and_apparel_store', 'cafe', 'convenience_store', 'supermarket', 'grocery_store', 'bakery'}
if os.path.exists(name + '_pl.json'):
    for x, z, nm, cat in json.load(open(name + '_pl.json')):
        if cat in SHOPCAT and abs(x) < half - 5 and abs(z) < half - 5: shops.append([x, z, nm])
    print('butikker', len(shops))

meta = {'name': name, 'half': half, 'G': G, 'step': step, 'terr': base64.b64encode(terr.tobytes()).decode(),
        'b': blds, 'orbs': orbs, 'start': start, 'trees': trees, 'lamps': lamps, 'water': waters, 'roads': roads, 'signals': signals, 'crossings': crossings, 'bays': bays, 'stops': stops, 'shelters': shelters, 'rails': rails, 'shops': shops,
        'credit': 'Kartverket (høydedata DTM 1 m, CC BY 4.0) · Overture Maps Foundation / © OpenStreetMap-bidragsytere (ODbL)' + (' · Statens vegvesen NVDB (NLOD)' if nv else '')}
json.dump(meta, open(OUT + name + '.json', 'w'), separators=(',', ':'))
if os.path.exists(name + '_hz.npy'):  # fjernterreng (horizon.py)
    import subprocess; subprocess.run([sys.executable, '-I', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'horizon.py'), name, 'add', OUT + name + '.json'], check=True)
import os
print('json', os.path.getsize(OUT + name + '.json') // 1024, 'kB  tekstur', os.path.getsize(OUT + name + '_g.jpg') // 1024, 'kB')

# Bryggen: rydd fremste rad (fotofasadene) til rektangler kant i kant langs kaia
if name == 'bryggen':
    import subprocess, os
    subprocess.run([sys.executable, '-I', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'frontrow.py'), OUT + name + '.json'], check=True)
