"""Bryggen-fasader fra foto: retter ut hver gavl til en kanonisk celle (256x512) i et atlas.
Cellen: nederst et rektangel (veggen, t 0..TE), øverst en trekant (gavlen, (0,TE),(1,TE),(.5,1)).
Modellen bruker samme uv per hjørne, så trekanten i fotoet passer eksakt i trekanten i 3D.
Bruk: python3 facades.py <foto.jpg> <gables.json> <ut.jpg>"""
import sys, json, numpy as np
from PIL import Image
TE = .62; CW, CH = 256, 512; COLS = 6
src = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)
G = json.load(open(sys.argv[2]))
rows = (len(G) + COLS - 1) // COLS
atlas = np.zeros((rows * CH, COLS * CW, 3), np.float32)

def bary(p, a, b, c):
    v0, v1, v2 = b - a, c - a, p - a
    d = v0[..., 0] * v1[1] - v0[..., 1] * v1[0] if False else v0[0] * v1[1] - v0[1] * v1[0]
    l1 = (v2[..., 0] * v1[1] - v2[..., 1] * v1[0]) / d
    l2 = (v0[0] * v2[..., 1] - v0[1] * v2[..., 0]) / d
    return 1 - l1 - l2, l1, l2

def sample(xy):
    x = np.clip(xy[..., 0], 0, src.shape[1] - 1.001); y = np.clip(xy[..., 1], 0, src.shape[0] - 1.001)
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); ax = (x - x0)[..., None]; ay = (y - y0)[..., None]
    return (src[y0, x0] * (1 - ax) + src[y0, x0 + 1] * ax) * (1 - ay) + (src[y0 + 1, x0] * (1 - ax) + src[y0 + 1, x0 + 1] * ax) * ay

yy, xx = np.mgrid[0:CH, 0:CW]
s = (xx + .5) / CW; t = 1 - (yy + .5) / CH          # t=0 nederst
uv = np.stack([s, t], -1)
for i, g in enumerate(G):
    P = {k: np.array(v, np.float32) for k, v in g.items()}
    out = np.zeros((CH, CW, 3), np.float32)
    # 3D-hjørner i uv: lb(0,0) rb(1,0) re(1,TE) le(0,TE) ap(.5,1)
    U = {'lb': np.array([0, 0.]), 'rb': np.array([1, 0.]), 're': np.array([1, TE]), 'le': np.array([0, TE]), 'ap': np.array([.5, 1.])}
    for tri in (('lb', 'rb', 're'), ('lb', 're', 'le'), ('le', 're', 'ap')):
        w0, w1, w2 = bary(uv, U[tri[0]], U[tri[1]], U[tri[2]])
        m = (w0 >= -.01) & (w1 >= -.01) & (w2 >= -.01)
        xy = w0[..., None] * P[tri[0]] + w1[..., None] * P[tri[1]] + w2[..., None] * P[tri[2]]
        out[m] = sample(xy)[m]
    # fyll utenfor gavltrekanten med kantfarge (mot blødning i mipmaps)
    filled = out.sum(-1) > 0
    for y in range(CH):
        xs = np.where(filled[y])[0]
        if len(xs): out[y, :xs[0]] = out[y, xs[0]]; out[y, xs[-1] + 1:] = out[y, xs[-1]]
    r, c = divmod(i, COLS)
    atlas[r * CH:(r + 1) * CH, c * CW:(c + 1) * CW] = out
# erstatt nederste del av en celle med en annens (container og liknende foran fasaden): "patch": [[til, fra, andel]]
for to, fr, frac in json.load(open(sys.argv[2] + '.patch')) if len(sys.argv) > 2 and __import__('os').path.exists(sys.argv[2] + '.patch') else []:
    h = int(CH * frac); r1, c1 = divmod(to, COLS); r2, c2 = divmod(fr, COLS)
    atlas[(r1 + 1) * CH - h:(r1 + 1) * CH, c1 * CW:(c1 + 1) * CW] = atlas[(r2 + 1) * CH - h:(r2 + 1) * CH, c2 * CW:(c2 + 1) * CW]
Image.fromarray(np.clip(atlas, 0, 255).astype(np.uint8)).save(sys.argv[3], quality=85)
print('atlas', atlas.shape)
