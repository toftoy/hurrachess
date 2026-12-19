"""Relieff fra fotofasade-atlaset: høyde fra lokal lyshet (mørke vinduer ligger inne, lyse karmer og bord stikker ut).
Ut: R,G = tangentnormal (x mot høyre, y opp), B = høyde 0..1 (1 = veggflaten, 0 = .12 m inn).
Bruk: python3 -I relief.py <atlas.jpg> <ut_n.jpg>"""
import sys, numpy as np
from PIL import Image, ImageFilter
CW, CH = 256, 512
im = Image.open(sys.argv[1]).convert('RGB'); A = np.asarray(im).astype(np.float32) / 255
H = np.zeros(A.shape[:2], np.float32)
def blur(a, r):  # separabel gauss med speilkant
    x = np.arange(-int(3 * r) - 1, int(3 * r) + 2); g = np.exp(-x * x / (2 * r * r)); g /= g.sum(); p = len(x) // 2
    a = np.pad(a, p, mode='reflect')
    a = np.apply_along_axis(lambda v: np.convolve(v, g, 'valid'), 0, a)
    return np.apply_along_axis(lambda v: np.convolve(v, g, 'valid'), 1, a)
for r in range(A.shape[0] // CH):
    for c in range(A.shape[1] // CW):
        a = A[r * CH:(r + 1) * CH, c * CW:(c + 1) * CW]
        L = a @ np.array([.3, .59, .11], np.float32)
        M = blur(L, 9)
        h = .62 + (L - M) * 2.4
        h -= .35 * np.clip((M - L - .04) / .12, 0, 1) * np.clip((.35 - L) / .2, 0, 1)   # mørkt glass: dypere
        H[r * CH:(r + 1) * CH, c * CW:(c + 1) * CW] = blur(np.clip(h, 0, 1), 1.1)
k = .12 * 32 * 1.6          # meter per høydeenhet * px per meter * overdrivelse
gy, gx = np.gradient(H)
n = np.dstack([-gx * k, gy * k, np.ones_like(H)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
out = np.dstack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, H])
Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(sys.argv[2], quality=88)
print('relieff', H.mean(), H.min(), H.max())
