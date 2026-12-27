# Libri a pixel in isometria 2:1. Assi: a = verso destra e indietro, b = verso sinistra e indietro, z = in alto; origine nello spigolo più vicino
import re, sys
from PIL import Image, ImageDraw
O = sys.argv[1]; N = 130
P = re.findall(r"'([^']+)'", re.search(r"const POSES = \[(.*?)\]", open('magpie.js').read(), re.S)[1]); SH = Image.open('magpie-sprites.png').convert('RGBA')
def pose(n, flip=False):
    j = P.index(n); c = SH.crop((j * 37, 0, j * 37 + 37, 41)); c = c.crop(c.getbbox()); return c.transpose(0) if flip else c
H = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
K, W, S = H('#1b2136'), H('#f3efe2'), H('#cfc9b8')
VIO = [H(x) for x in ('#9a5cc2', '#6b3a8c', '#c795e4', '#f0c75e')]; BLU = [H(x) for x in ('#2f8fbd', '#1d5f80', '#6fc3e2', '#f0c75e')]; COR = [H(x) for x in ('#e0714f', '#a84a33', '#f6a586', '#ffe3a0')]
VER = [H(x) for x in ('#3fa862', '#256b41', '#8bdc9c', '#f0c75e')]
ACQ = [H(x) for x in ('#2fa9a2', '#1b6c6d', '#8ce0d6', '#f0c75e')]   # verde acqua
CREAM = H('#f4ead0')
class Img:
    def __init__(s): s.im = Image.new('RGBA', (N, N)); s.p = s.im.load()
    def put(s, x, y, c):
        if 0 <= x < N and 0 <= y < N and c and c[3] > 100: s.p[x, y] = c[:3] + (255,)
    def right(s, x0, y0, w, h, f):   # faccia sul piano a-z; f(u da sinistra, v dall'alto)
        for u in range(w):
            for v in range(h): s.put(x0 + u, y0 - u // 2 - (h - 1 - v), f(u, v))
    def left(s, x0, y0, w, h, f):    # faccia sul piano b-z; u da sinistra
        for u in range(w):
            q = w - 1 - u
            for v in range(h): s.put(x0 - 1 - q, y0 - q // 2 - (h - 1 - v), f(u, v))
    def top(s, x0, y0, wa, wb, f):   # faccia orizzontale; f(a, b)
        for y in range(y0 - (wa + wb) // 2 - 1, y0 + 1):
            for x in range(x0 - wb, x0 + wa):
                d = x - x0 + .5; t = 2 * (y0 - y) - .5; a, b = (t + d) / 2, (t - d) / 2
                if 0 <= a < wa / 1 and 0 <= b < wb / 1: s.put(x, y, f(int(a), int(b)))
def cover(w, h, col, spr, panel, title=True):
    c, d, l, g = col; im = Image.new('RGBA', (w, h), c); D = ImageDraw.Draw(im)
    D.line((3, 0, 3, h), fill=d)                                   # la piega vicino al dorso
    D.rectangle((0, 0, w - 1, 0), fill=l); D.rectangle((0, h - 1, w - 1, h - 1), fill=d)
    x0, x1 = 6, w - 4
    D.rectangle((x0, 4, x1, h - 5), outline=g)
    if panel: D.rectangle((x0 + 1, 5, x1 - 1, h - 6), fill=panel)
    cx = (x0 + x1 + 1) // 2; im.alpha_composite(spr, (cx - spr.width // 2, (h - spr.height) // 2))
    return im.load()
def spine(col, n, along):   # nervature e un'etichetta
    c, d, l, g = col
    def f(k, t, L, T):
        if k in (0, L - 1): return d
        if k in (4, L - 5): return g
        if L * .30 < k < L * .52 and 2 <= t < T - 2: return g
        return l if t == 0 and not along else d
    return f
def stand(I, x0, y0, w, t, h, col, spr=None, panel=CREAM):
    cv = cover(w, h, col, spr, panel) if spr else None; sp = spine(col, 0, True)
    I.left(x0, y0, t, h, lambda u, v: sp(v, u, h, t))
    I.right(x0, y0, w, h, (lambda u, v: cv[u, v]) if cv else (lambda u, v: col[2] if v == 0 else col[0]))
    I.top(x0, y0 - h, w, t, lambda a, b: col[2] if b == 0 or a < 2 else col[0] if b >= t - 1 else (S if b % 3 == 0 else W))
def lie(I, x0, y0, w, l, t, col, spr=None, panel=CREAM):   # sdraiato: dorso a sinistra, pagine a destra, copertina sopra
    sp = spine(col, 0, False); cv = cover(w, l, col, spr, panel) if spr else None
    I.left(x0, y0, l, t, lambda u, v: col[2] if v == 0 else sp(u, v, l, t))
    I.right(x0, y0, w, t, lambda u, v: col[0] if v == 0 else col[1] if v == t - 1 else col[1] if u < 2 else (S if v % 3 == 0 else W))
    I.top(x0, y0 - t, w, l, (lambda a, b: cv[a, l - 1 - b]) if cv else (lambda a, b: col[0]))
def outline(im):
    a = im.split()[3].load(); o = im.copy(); q = o.load()
    for y in range(N):
        for x in range(N):
            if not a[x, y] and any(0 <= x + i < N and 0 <= y + j < N and a[x + i, y + j] for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))): q[x, y] = K
    return o
def layer(base, fn):
    I = Img(); fn(I); base.alpha_composite(outline(I.im))
def A(p='front', flip=False, w=30, h=44, t=11):   # in piedi, uno accanto all'altro
    b = Image.new('RGBA', (N, N)); s = pose(p, flip)
    layer(b, lambda I: stand(I, 50 - t, 110 - t // 2, w - 2, t - 1, h + 5, BLU)); layer(b, lambda I: stand(I, 50, 110, w, t, h, VIO, s)); return b
def B(p='front', flip=False, w=30, h=42, t=11):   # uno in piedi sopra uno sdraiato
    b = Image.new('RGBA', (N, N)); s = pose(p, flip)
    layer(b, lambda I: lie(I, 60, 120, w + 8, t + 22, 9, BLU)); layer(b, lambda I: stand(I, 60 - 7, 120 - 9 - 7, w, t, h, VIO, s)); return b
def C(p='front', flip=False, w=36, l=42):   # sdraiati, impilati, Maggie sulla copertina di sopra
    b = Image.new('RGBA', (N, N)); s = pose(p, flip)
    layer(b, lambda I: lie(I, 63, 110, w + 2, l + 2, 10, BLU)); layer(b, lambda I: lie(I, 60, 98, w, l, 10, VIO, s)); return b
def solo(p='front', flip=False, w=26, h=40, t=11, col=VER):   # un libro solo, verticale
    b = Image.new('RGBA', (N, N)); s = pose(p, flip); layer(b, lambda I: stand(I, 50, 110, w, t, h, col, s)); return b
def duo(front=VER, back=BLU):   # C con anche l'altro libro dietro
    b = Image.new('RGBA', (N, N)); s = pose('front')
    layer(b, lambda I: stand(I, 50 - 9, 110 - 4, 24, 8, 42, back)); layer(b, lambda I: stand(I, 50, 110, 25, 9, 38, front, s)); return b
def icon(b, bg='#0d5263', m=None):
    c = b.crop(b.getbbox()); m = m or max(c.size) + 14; o = Image.new('RGBA', (m, m), bg); o.alpha_composite(c, ((m - c.width) // 2, (m - c.height) // 2)); return o
if __name__ == '__main__':
    L = [A(), A('stand', True, 48, 48, 12), B(), B('stand', True, 48, 46, 12), C(), C('stand', True, 48, 46)]
    out = Image.new('RGB', (3 * 430 + 10, 2 * 430 + 10), '#777')
    for i, f in enumerate(L):
        ic = icon(f); print(ic.size); out.paste(ic.resize((420, 420), 0).convert('RGB'), (10 + (i // 2) * 430, 10 + (i % 2) * 430)); out.paste(ic.resize((64, 64), 1).convert('RGB'), (10 + (i // 2) * 430, 10 + (i % 2) * 430))
    out.save(O + '/foglio.png')
