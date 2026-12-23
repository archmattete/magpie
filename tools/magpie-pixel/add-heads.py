# aggiunge in fondo a magpie-sprites.png le teste girate della gazza di fronte (per il nido, dove si muove solo la testa):
# fq3L / fq3R = testa girata di tre quarti (45°) verso sinistra / destra, fproL / fproR = testa di profilo (90°).
# Il corpo resta quello della posa "front"; il profilo usa la testa della posa "stand", il tre quarti è disegnato a mano.
import numpy as np
from PIL import Image
FW, FH = 37, 41
P = 'magpie-sprites.png'
im = np.array(Image.open(P).convert('RGBA'))
POSES = ['stand', 'blink', 'tail', 'crouch', 'hop', 'peck', 'up', 'mid', 'down', 'walk1', 'walk2', 'front', 'fblink', 'ftiltL', 'ftiltR', 'ftiltR2', 'sleep', 'bk146', 'bk157', 'bk169', 'bkflapA', 'bkflapB']
im = im[:, :FW * len(POSES)]                     # rifà sempre da capo
fr = lambda n: im[:, POSES.index(n) * FW:(POSES.index(n) + 1) * FW].copy()
front, stand = fr('front'), fr('stand')
pal = {}
for y in range(FH):
    for x in range(FW):
        p = front[y, x]
        if p[3] > 128: pal.setdefault(tuple(p[:3]), None)
key = lambda c: np.array([*bytes.fromhex(c[1:]), 255], np.uint8)
C = {'0': '#2e344a', '1': '#7275a6', '2': '#3d7898', '3': '#5f5175', '4': '#413653', '5': '#50537a', '6': '#26556f', '7': '#272a37',
     '8': '#3e4252', '9': '#eceef4', 'a': '#17181e', 'b': '#202129', 'c': '#686a7c', 'd': '#191b23'}
HEAD = (14, 20)                                  # righe della testa (escluso il collo, riga 20)
def bare():
    b = front.copy(); b[HEAD[0]:HEAD[1], 10:30] = 0; return b
def paste(dst, src, y0, y1, x0, x1, dx):
    for y in range(y0, y1):
        for x in range(x0, x1):
            if src[y, x, 3] > 128 and 0 <= x + dx < FW: dst[y, x + dx] = src[y, x]
# tre quarti verso sinistra (x da 12)
Q = ["....00000...",
     "...0111220..",
     "..034556780.",
     "..044467770.",
     "0cca97b7770.",
     ".00d77bbbb0."]
q = bare()
for j, row in enumerate(Q):
    for i, ch in enumerate(row):
        if ch in C: q[HEAD[0] + j, 12 + i] = key(C[ch])
# profilo verso sinistra: la testa della posa "stand", spostata sopra il collo
p = bare(); paste(p, stand, 14, 20, 0, 15, 7)
for y in range(14, 20):                          # richiude il contorno dietro la nuca, dove la testa è stata tagliata
    xs = [x for x in range(FW) if p[y, x, 3] > 128 and x < 24]
    if xs and tuple(p[y, xs[-1], :3]) != tuple(key(C['0'])[:3]): p[y, xs[-1] + 1] = key(C['0'])
mir = lambda a: a[:, ::-1].copy()
def mirhead(a):   # specchia solo la testa attorno all'asse del corpo (x = 18), il corpo resta com'è
    b = bare(); h = a[HEAD[0]:HEAD[1]]
    for y in range(HEAD[1] - HEAD[0]):
        for x in range(FW):
            if h[y, x, 3] > 128:
                nx = 36 - x
                if 0 <= nx < FW: b[HEAD[0] + y, nx] = h[y, x]
    return b
out = np.concatenate([im, q, mirhead(q), p, mirhead(p)], axis=1)
Image.fromarray(out).save(P)
print(out.shape)
