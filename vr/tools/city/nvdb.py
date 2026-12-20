"""Henter Statens vegvesens NVDB (åpent API, NLOD) for et område: vegnett i 3D og noen objekttyper.
Bruk: python3 nvdb.py <navn>   (leser <navn>_c.txt: e0 n0 half, skriver <navn>_nvdb.json)"""
import json, sys, time, urllib.request, urllib.parse
name = sys.argv[1]
e0, n0, half = map(float, open(name + '_c.txt').read().split())
bb = f'{e0-half:.0f},{n0-half:.0f},{e0+half:.0f},{n0+half:.0f}'
B = 'https://nvdbapiles.atlas.vegvesen.no'
H = {'X-Client': 'vr-bymodell', 'Accept': 'application/json'}
def pages(path, q):
    out, url = [], B + path + '?' + urllib.parse.urlencode(q)
    while url:
        d = json.load(urllib.request.urlopen(urllib.request.Request(url, headers=H), timeout=120))
        o = d.get('objekter', [])
        out += o
        nxt = d.get('metadata', {}).get('neste', {}).get('href')
        if not o or not nxt or len(o) < q['antall']: break
        url = nxt.replace(B + '/vegnett/', B + '/vegnett/api/v4/').replace(B + '/vegobjekter/', B + '/vegobjekter/api/v4/vegobjekter/') if '/api/v4/' not in nxt else nxt
        if 'antall=' not in url: url += f"&antall={q['antall']}"
        time.sleep(.3)
    return out
res = {'net': pages('/vegnett/api/v4/veglenkesekvenser/segmentert', {'kartutsnitt': bb, 'srid': 5973, 'antall': 1000})}
for t, k in [(60, 'bru'), (89, 'signal'), (174, 'gangfelt'), (583, 'bredde'), (87, 'lys'), (47, 'lomme'), (25, 'leskur'), (487, 'holdeplass'), (5, 'rekkverk')]:
    res[k] = pages(f'/vegobjekter/api/v4/vegobjekter/{t}', {'kartutsnitt': bb, 'srid': 5973, 'inkluder': 'egenskaper,geometri,lokasjon', 'antall': 1000})
    print(k, len(res[k]))
print('vegnett', len(res['net']))
json.dump(res, open(name + '_nvdb.json', 'w'))
