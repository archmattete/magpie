# Il nido di Maggie: cielo al crepuscolo con palo e fili (magpie-nest-sky.png) e il nido di rami (magpie-nest.png), 200x150 pixel d'arte.
# Tutto disegnato a codice (seme fisso). Uso: python3 tools/magpie-pixel/nest-scene.py
import math, random
from PIL import Image
W, H, CX, RIM = 200, 150, 100, 48
R = random.Random(12)
hexc = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
# --- cielo ---
sky = Image.new('RGBA', (W, H)); S = sky.load()
bands = [hexc(c) for c in ('#1d2547', '#27335e', '#344577', '#46598c', '#5f6c9c', '#8079a4', '#a688a6', '#c99aa3', '#e2b1a0')]
for y in range(H):
    for x in range(W):
        v = (y / H) ** .95 * (len(bands) - 1); i = int(v); f = v - i
        S[x, y] = bands[min(len(bands) - 1, i + (f > (BAYER[y % 4][x % 4] + .5) / 16))]
for _ in range(34):
    x, y = R.randrange(W), int(R.random() ** 1.5 * 60); S[x, y] = hexc(R.choice(['#cfd9f5', '#9fb0dc', '#7f90c0']))
def cloud(cx, cy, w, col):
    for dy in range(-2, 3):
        hw = w * (1 - (abs(dy) / 3) ** 1.5) * (1 if dy >= 0 else .6)
        for x in range(int(cx - hw), int(cx + hw)):
            if 0 <= x < W and R.random() > .04: S[x, cy + dy] = col
cloud(32, 104, 24, hexc('#93809f')); cloud(50, 107, 17, hexc('#b48fa2')); cloud(172, 88, 22, hexc('#7f7aa3')); cloud(158, 128, 26, hexc('#d8a5a2'))
def line(P, x0, y0, x1, y1, col, sag=0):
    n = int(max(abs(x1 - x0), abs(y1 - y0))) * 2 + 1
    for i in range(n + 1):
        u = i / n; x = round(x0 + (x1 - x0) * u); y = round(y0 + (y1 - y0) * u + sag * 4 * u * (1 - u))
        if 0 <= x < W and 0 <= y < H: P[x, y] = col
wire = hexc('#2b2f4c')
line(S, 0, 92, 100, 126, wire, 5); line(S, 100, 126, 200, 100, wire, 6); line(S, 0, 138, 100, 130, wire, 5); line(S, 100, 130, 200, 146, wire, 4)
# palo di legno
pole = ['#3b2c2b', '#5b453c', '#7d6350', '#94775d', '#a68868', '#a68868', '#94775d', '#7d6350', '#6a5245', '#5b453c', '#4a3732', '#33272a']
for y in range(76, H):
    for i, c in enumerate(pole): S[CX - 6 + i, y] = hexc(c)
for _ in range(16):
    x, y = CX - 5 + R.randrange(10), R.randrange(84, H - 8)
    for j in range(R.randrange(4, 12)):
        if y + j < H: S[x, y + j] = hexc(R.choice(['#4a3732', '#5b453c']))
for y in (125, 126, 129, 130):
    for i in range(-1, 13): S[CX - 6 + i, y] = hexc('#c3c9d6' if y in (125, 129) and 2 < i < 8 else '#767d92' if y in (125, 129) else '#3a3f58')
sky.convert('RGB').quantize(48, dither=0).save('magpie-nest-sky.png', optimize=True)
# --- nido ---
nest = Image.new('RGBA', (W, H)); N = nest.load()
RAMP = [hexc(c) for c in ('#1f1519', '#33231f', '#4a3229', '#654632', '#83603f', '#a57f55', '#c7a273')]
def half(y):   # mezza larghezza della coppa a quella altezza
    u = (y - RIM) / 40
    return 0 if u < 0 or u > 1 else 47 * (1 - u ** 2.3) ** .62 * (.86 + .14 * min(1, u * 5))
for y in range(RIM, RIM + 41):
    for x in range(W):
        if abs(x - CX) < half(y) - 3 - R.random() * 3: N[x, y] = RAMP[0 if R.random() < .7 else 1]
def twig(x, y, a, L, tone, bend=0, thick=False):
    for i in range(int(L * 1.6)):
        t = i / 1.6; aa = a + bend * t / L; x += math.cos(aa) / 1.6; y += math.sin(aa) / 1.6; X, Y = round(x), round(y)
        if not (0 <= X < W and 0 <= Y < H): continue
        N[X, Y] = RAMP[max(0, min(6, tone - (R.random() < .16)))]
        if Y + 1 < H and (thick or N[X, Y + 1][3]) : N[X, Y + 1] = RAMP[max(0, tone - 2)]
def light(x, y): return 2.1 + 2.0 * (1 - (y - RIM) / 40) - .8 * (x - CX) / 47
for k in range(430):     # l'intreccio: dal fondo verso la luce, rami quasi orizzontali che seguono la coppa
    y = RIM + 1 + R.random() ** 1.15 * 38; hw = half(y)
    if hw < 6: continue
    x = CX + R.uniform(-1, 1) * (hw - 4); s = (x - CX) / 47
    a = R.gauss(0, .42) + s * -.35 * ((y - RIM) / 40 + .2); a += math.pi if R.random() < .5 else 0
    twig(x, y, a, R.uniform(7, 19), round(light(x, y) - 1.7 + 2.3 * k / 430 + R.uniform(-.7, .9)), R.uniform(-.5, .5))
for k in range(46):      # rametti che spuntano ai lati, sotto e sul bordo
    side = R.choice([-1, 1]); y = RIM + R.random() ** 1.4 * 30; x = CX + side * (half(y) - 7)
    a = (0 if side > 0 else math.pi) + side * (R.uniform(-.75, .5) + (y - RIM) / 40 * .7)
    twig(x, y, a, R.uniform(9, 19), R.choice([1, 2, 3, 3, 4]), R.uniform(-.5, .5))
for k in range(12): twig(CX + R.uniform(-22, 22), RIM + 33, math.pi / 2 + R.uniform(-.9, .9), R.uniform(6, 12), R.choice([1, 2, 3]))
for k in range(44):      # il bordo, più chiaro
    x = CX + R.uniform(-43, 34); twig(x, RIM + 2 + R.random() * 4 + ((x - CX) / 47) ** 2 * 2, R.gauss(0, .2), R.uniform(8, 17), R.choice([3, 4, 5, 5, 6]), R.uniform(-.3, .3))
for x, a, L in ((62, -2.3, 12), (70, -1.9, 8), (133, -.8, 13), (126, -1.2, 8), (57, -2.7, 13), (143, -.45, 13)): twig(x, RIM + 4, a, L, 4, .2)
nest.save('magpie-nest.png', optimize=True)
