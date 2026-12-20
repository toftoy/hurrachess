"""Rydder fremste rad på Bryggen: husene med fotofasade (fa 0..11) erstattes med rektangler
som står kant i kant, med gavlene på en jevn kailinje (andregradskurve gjennom de faktiske frontene).
Bruk: python3 -I frontrow.py assets/city/bryggen.json"""
import json, sys, math
import numpy as np
p = sys.argv[1]
d = json.load(open(p))
F = sorted([b for b in d['b'] if b.get('fa') is not None], key=lambda b: b['fa'])
a = np.array([.8, -.6]); a /= np.linalg.norm(a)      # innover (mot land); kaia ligger i -a
s_ = np.array([-a[1], a[0]])                          # langs kaia
info = []
for b in F:
    P = np.array(b['r'][0], float).reshape(-1, 2) / 10
    u = P @ a; s = P @ s_
    f = u.min()
    near = u < f + 2.5
    info.append(dict(b=b, f=f, s0=s[near].min(), s1=s[near].max(), depth=u.max() - f,
                     area=abs((P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]).sum()) / 2))
info.sort(key=lambda i: i['s0'])
# del grensene mellom naboer som nesten møtes
for i in range(len(info) - 1):
    A, B = info[i], info[i + 1]
    if B['s0'] - A['s1'] < 2.0:
        m = (A['s1'] + B['s0']) / 2; A['s1'] = m; B['s0'] = m
# jevn kailinje: andregradskurve f(s) gjennom frontene (vektet mot de fremste)
S = np.array([(i['s0'] + i['s1']) / 2 for i in info]); Fv = np.array([i['f'] for i in info])
c = np.polyfit(S, Fv, 2)
for _ in range(3):  # hus som stikker ut får mer vekt (fronten skal ligge mot kaia)
    r = Fv - np.polyval(c, S); w = np.where(r < 0, 2.0, 1.0); c = np.polyfit(S, Fv, 2, w=w)
fit = lambda s: np.polyval(c, s)
for i in info:
    b = i['b']
    e0 = a * fit(i['s0']) + s_ * i['s0']; e1 = a * fit(i['s1']) + s_ * i['s1']
    t = e1 - e0; W = float(np.linalg.norm(t)); t /= W
    n = np.array([t[1], -t[0]])
    if n @ a < 0: n = -n
    D = i['depth']
    if i['area'] < .7 * W * D or D > 24 or D < 9: D = 15.0
    D = float(min(max(D, 10), 22))
    R = [e0, e1, e1 + n * D, e0 + n * D]
    ar = sum(R[k][0] * R[(k + 1) % 4][1] - R[(k + 1) % 4][0] * R[k][1] for k in range(4))
    if ar > 0: R = R[::-1]
    b['r'] = [[int(round(v * 10)) for q in R for v in q]]
    ctr = (e0 + e1) / 2 + n * D / 2
    b['c'] = [round(float(ctr[0]), 2), round(float(ctr[1]), 2)]
    b['a'] = [round(float(n[0]), 4), round(float(n[1]), 4)]
    b['W'] = round(W, 2); b['L'] = round(D, 2)
    print(b['fa'], 'W %.1f D %.1f flytt %.1f m' % (W, D, fit((i['s0'] + i['s1']) / 2) - i['f']))
# kailinjen til byen.js (kaidekk, pullerter, lykter): u = x·a, s = x·s_, fronten er u = c0*s²+c1*s+c2
d['quay'] = {'a': [float(a[0]), float(a[1])], 'c': [float(v) for v in c], 's0': float(info[0]['s0']), 's1': float(info[-1]['s1'])}
json.dump(d, open(p, 'w'), separators=(',', ':'))
