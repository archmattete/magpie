# Icona di Maggie's Library: un libro verde acqua in isometria a pixel, con Maggie di fronte in copertina (logo C, scelto dall'utente).
# Uso, dalla radice del repository: python3 tools/library/icon.py   (le altre prove sono nel ramo claude/library-logo, icon-iso.py)
import math, re
from PIL import Image, ImageDraw
BG = '#0d5263'; H = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
INK, PAGE, LINE, CREAM, GOLD = map(H, ('#1b2136', '#f3efe2', '#cfc9b8', '#f4ead0', '#f0c75e'))
MID, DARK, LIGHT = map(H, ('#2fa9a2', '#1b6c6d', '#8ce0d6'))
w, h, t, N, X, Y = 25, 38, 9, 80, 30, 70   # copertina, spessore, tela, spigolo più vicino
P = re.findall(r"'([^']+)'", re.search(r"const POSES = \[(.*?)\]", open('magpie.js').read(), re.S)[1]); j = P.index('front')
s = Image.open('magpie-sprites.png').convert('RGBA').crop((j * 37, 0, j * 37 + 37, 41)); s = s.crop(s.getbbox())
cv = Image.new('RGBA', (w, h), MID); D = ImageDraw.Draw(cv)
D.line((3, 0, 3, h), fill=DARK); D.line((0, 0, w, 0), fill=LIGHT); D.line((0, h - 1, w, h - 1), fill=DARK)
D.rectangle((6, 4, w - 4, h - 5), fill=CREAM, outline=GOLD); cv.alpha_composite(s, ((w + 3) // 2 - s.width // 2, (h - s.height) // 2))
im = Image.new('RGBA', (N, N)); p = im.load()
def spine(u, v): return DARK if v in (0, h - 1) else GOLD if v in (4, h - 5) or h * .30 < v < h * .52 and 2 <= u < t - 2 else DARK
for v in range(h):
    for u in range(t): q = t - 1 - u; p[X - 1 - q, Y - q // 2 - (h - 1 - v)] = spine(u, v)
    for u in range(w): p[X + u, Y - u // 2 - (h - 1 - v)] = cv.getpixel((u, v))
for y in range(Y - h - (w + t) // 2 - 1, Y - h + 1):   # il taglio delle pagine
    for x in range(X - t, X + w):
        d = x - X + .5; m = 2 * (Y - h - y) - .5; a, b = (m + d) / 2, (m - d) / 2
        if 0 <= a < w and 0 <= b < t: a, b = int(a), int(b); p[x, y] = LIGHT if b == 0 or a < 2 else MID if b >= t - 1 else LINE if b % 3 == 0 else PAGE
o = im.copy()
for y in range(1, N - 1):
    for x in range(1, N - 1):
        if not p[x, y][3] and any(p[x + i, y + k][3] for i, k in ((1, 0), (-1, 0), (0, 1), (0, -1))): o.putpixel((x, y), INK)
c = o.crop(o.getbbox()); R = max(math.hypot(x + .5 - c.width / 2, y + .5 - c.height / 2) for x in range(c.width) for y in range(c.height) if c.getpixel((x, y))[3])
def square(m):
    m += (m - c.width) % 2; a = Image.new('RGBA', (m, m), BG); a.alpha_composite(c, ((m - c.width) // 2, (m - c.height) // 2)); return a
def save(a, z, f): k = -(-z // a.width) * 2; a.resize((a.width * k,) * 2, 0).resize((z, z), 1).convert('RGB').save(f, optimize=True)
for z in (192, 512):   # maskable: tutto il libro nella zona sicura (cerchio all'80%), perché Android ritaglia i bordi
    save(square(round(max(c.size) * 1.12)), z, f'tools/library/launcher/icon2-{z}.png'); save(square(math.ceil(2 * R / .8)), z, f'tools/library/launcher/icon2-mask-{z}.png')
save(square(round(max(c.size) * 1.12)), 512, 'tools/library/img/icona-libreria.png')
