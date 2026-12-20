# Henter Overture places (butikker o.l.) til <navn>_pl.json: [[x, z, navn, kategori], ...]
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import sys, json
from ov import get
from pyproj import Transformer
import shapely.wkb as W
name = sys.argv[1]; e, n, half = map(float, open(name + '_c.txt').read().split())
tr = Transformer.from_crs(25833, 4326, always_xy=True); ti = Transformer.from_crs(4326, 25833, always_xy=True)
lo0, la0 = tr.transform(e - half, n - half); lo1, la1 = tr.transform(e + half, n + half)
out = []
for p in get('places', 'place', [lo0, la0, lo1, la1], ['geometry', 'names', 'basic_category']).to_pylist():
    nm = (p['names'] or {}).get('primary') or ''
    if not nm: continue
    g = W.loads(p['geometry']); x, y = ti.transform(g.x, g.y)
    out.append([round(x - e, 1), round(n - y, 1), nm, p['basic_category'] or ''])
json.dump(out, open(name + '_pl.json', 'w'), ensure_ascii=False)
print(len(out), 'steder')
