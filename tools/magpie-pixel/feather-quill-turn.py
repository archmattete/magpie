# giro completo (16 viste) della piuma dritta di feather-quill.py, ridisegnata alla grandezza dell'app (32×32):
# ruota attorno al rachide; le barbe sono a coppa, quindi anche di taglio si vede il loro arco e non una linea piatta.
# Uso: python3 feather-quill-turn.py blue uscita.png [bare]   (bare: senza contorno, con la punta più chiara perché si veda sul nero)
import math, sys, numpy as np
from PIL import Image
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from importlib import import_module
PAL = import_module('feather-quill').PAL; rgb = import_module('feather-quill').rgb
FS, N, HR, CUP = 32, 16, 8, .62
BARE = 'bare' in sys.argv
if BARE: PAL['blue'] = PAL['blue'][:3] + (('#50537a', '#7275a6'),) + PAL['blue'][4:]
Q, T = (11.6, 30.0), (20.4, 2.0)
ux, uy = T[0]-Q[0], T[1]-Q[1]; L = math.hypot(ux, uy); ux /= L; uy /= L; nx, ny = -uy, ux
B0 = 6.0; VL = L - B0
def mat(a, r):   # parte e livello di colore nel punto (a lungo il rachide, r di lato), None = vuoto
    v = (a-B0)/VL; ad = abs(r); s = a - B0 - .9*ad; left = r < 0
    if v < .1: return ('down', 1 if ad > 1.4 else 0) if ad < 3.4 and s > -3.8 and int(s + 20) % 3 else None
    if ad > hw(a, left): return None
    if left and 7.6 < s < 8.8 and ad > 1.5: return None
    if not left and 12 < s < 13.2 and ad > 1.4: return None
    band = int(s // 1.6) % 3
    if s > VL*.62: return ('tip', 0 if (band == 0 or not left) else 1)
    return ('body', 2 if left and band else 1 if (left or band) else 0)
def hw(a, left):
    v = (a-B0)/VL
    return (4.6 if left else 3.9) * min(1, .55 + max(0, v)*1.6) * max(0, 1 - max(0, (v-.55)/.47)**2.2)
def frame(th, pal):
    out, shaft, body, tip, down = PAL[pal]; COL = {'body': body, 'tip': tip, 'down': down}
    R = FS*HR; zb = np.full((R, R), -1e9); keys = []; ix = np.full((R, R), -1); idx = {}
    ct, st = math.cos(th), math.sin(th)
    for a in np.arange(0, L, .06):
        for r in np.arange(-5, 5.01, .06):
            if a < B0 - 4: continue
            m = mat(a, r)
            if not m: continue
            w = 4.4; z = CUP*w*(r/w)**2; dz = 2*CUP*r/w
            p, zz = r*ct - z*st, r*st + z*ct
            nz = (ct - dz*st)/math.hypot(1, dz)            # quanto è girata verso di noi
            lev = m[1] - (1 if nz < 0 else 0)              # il rovescio è un tono più scuro
            c = COL[m[0]][max(0, min(len(COL[m[0]])-1, lev))]
            X, Y = int((Q[0]+a*ux+p*nx)*HR), int((Q[1]+a*uy+p*ny)*HR)
            if c not in idx: idx[c] = len(keys); keys.append(c)
            for i in (X, X+1):
                for j in (Y, Y+1):
                    if 0 <= i < R and 0 <= j < R and zz > zb[j, i]: zb[j, i] = zz; ix[j, i] = idx[c]
    px = {}
    for y in range(FS):
        for x in range(FS):
            b = ix[y*HR:(y+1)*HR, x*HR:(x+1)*HR].ravel(); b = b[b >= 0]
            if len(b) >= HR*HR*.42: px[x, y] = rgb(keys[int(np.bincount(b).argmax())])
            rx, ry = x+.5-Q[0], y+.5-Q[1]; a = rx*ux+ry*uy; d = rx*nx+ry*ny
            if 0 <= a <= L*.92 and abs(d) < .52: px[x, y] = rgb(shaft)
    for x, y in [(x, y) for x in range(1, FS-1) for y in range(1, FS-1) if (x, y) not in px]:   # chiude i buchini interni
        n = [(x-1, y), (x+1, y), (x, y-1), (x, y+1)]
        if sum(q in px for q in n) == 4: px[x, y] = px[n[0]]
    # via i pixel staccati dalla piuma
    seen, best = set(), set()
    for p0 in px:
        if p0 in seen: continue
        st_, g = [p0], {p0}
        while st_:
            x, y = st_.pop()
            for i in (-1, 0, 1):
                for j in (-1, 0, 1):
                    q = (x+i, y+j)
                    if q in px and q not in g: g.add(q); st_.append(q)
        seen |= g; best = g if len(g) > len(best) else best
    im = Image.new('RGBA', (FS, FS), (0, 0, 0, 0))
    for x, y in ([] if BARE else best):
        for i, j in ((1,0),(-1,0),(0,1),(0,-1)):
            if (x+i, y+j) not in best and 0 <= x+i < FS and 0 <= y+j < FS: im.putpixel((x+i, y+j), rgb(out))
    for q in best: im.putpixel(q, px[q])
    return im
sh = Image.new('RGBA', (FS*N, FS), (0, 0, 0, 0))
for k in range(N): sh.paste(frame(2*math.pi*k/N, sys.argv[1]), (k*FS, 0))
sh.save(sys.argv[2])
