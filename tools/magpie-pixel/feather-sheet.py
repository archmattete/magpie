# magpie-feathers.png: tutte le piume dell'app col bordino. 20 righe (5 forme × 4 colori) × 16 viste, celle 34×34.
# Righe: forma*4 + colore. Forme: attuale, specchiata, più dritta, inclinata (disegno 23×23 centrato), dritta (34×34). Colori: bianco, blu, viola, verde.
import sys, subprocess, tempfile, os
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); C = 34; OUT = (0x2e, 0x34, 0x4a, 255)
hx = lambda h: np.array([int(h[i:i+2], 16) for i in (1, 3, 5)])
PALS = [['#56596d','#7275a6','#9092a9','#b4b7c6','#d0d3da','#e5e7ed','#ffffff'], ['#26556f','#2b7998','#3d7898','#43a5cc','#62a4b6','#88dbf1','#d8f4ff'],
        ['#413653','#50537a','#5f5175','#7275a6','#9092a9','#b9a8e0','#ece6fa'], ['#2e344a','#2c4a48','#2f6b5a','#3f9a62','#5fb38a','#8fd6b4','#dcf5e8']]
P = [np.array([hx(c) for c in p]) for p in PALS]
def recolor(im, src, dst):
    a = np.array(im.convert('RGBA'))
    for y, x in zip(*np.where(a[:, :, 3] > 0)): a[y, x, :3] = P[dst][int(np.argmin(((P[src] - a[y, x, :3].astype(int))**2).sum(1)))]
    return Image.fromarray(a)
def cell(im):   # centra il disegno nella cella e aggiunge il bordino
    o = Image.new('RGBA', (C, C)); k = (C - im.width)//2; o.paste(im, (k, k)); a = o.copy().load()
    s = {(x, y) for x in range(C) for y in range(C) if a[x, y][3] > 128}
    for x, y in s:
        for i, j in ((1,0),(-1,0),(0,1),(0,-1)):
            if (x+i, y+j) not in s and 0 <= x+i < C and 0 <= y+j < C: o.putpixel((x+i, y+j), OUT)
    return o
sh = Image.new('RGBA', (16*C, 20*C))
for f, (name, src) in enumerate([('fall-current-white', 0), ('fall-mirrored-blue', 1), ('fall-upright-blue', 1), ('fall-tilted-blue', 1)]):
    im = Image.open(f'{D}/{name}.png').convert('RGBA')
    for c in range(4):
        r = recolor(im, src, c)
        for n in range(16): sh.paste(cell(r.crop((n*21, 0, n*21+21, 21))), (n*C, (f*4+c)*C))
def quill(c):
    t = tempfile.mktemp('.png'); return t, subprocess.Popen([sys.executable, f'{D}/feather-quill-turn.py', c, t, 'bare'])
for c, (t, p) in enumerate([quill(k) for k in ('white', 'blue', 'violet', 'green')]):
    assert p.wait() == 0; im = Image.open(t)
    for n in range(16): sh.paste(cell(im.crop((n*32, 0, n*32+32, 32))), (n*C, (16+c)*C))
    os.remove(t)
sh.save(sys.argv[1], optimize=True); print(sh.size, os.path.getsize(sys.argv[1]))
