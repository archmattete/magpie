# aggiunge in fondo a magpie-sprites.png le teste che guardano in alto e in basso (per il nido: Maggie guarda il dito anche in verticale):
# fproLu / fproLd / fproRu / fproRd = profilo col becco in su o in giù (45°), ruotando la testa di profilo in stile RotSprite;
# fup / fdown = di fronte con la testa all'indietro (becco in su) o china (becco in giù), disegnate a mano. Il corpo resta "front".
import numpy as np
from PIL import Image
FW, FH, P = 37, 41, 'magpie-sprites.png'
POSES = ['stand', 'blink', 'tail', 'crouch', 'hop', 'peck', 'up', 'mid', 'down', 'walk1', 'walk2', 'front', 'fblink', 'ftiltL', 'ftiltR', 'ftiltR2', 'sleep', 'bk146', 'bk157', 'bk169', 'bkflapA', 'bkflapB', 'fq3L', 'fq3R', 'fproL', 'fproR', 'fpurr', 'fpurrL', 'fpurrR']
im = np.array(Image.open(P).convert('RGBA'))[:, :FW * len(POSES)]
fr = lambda n: im[:, POSES.index(n) * FW:(POSES.index(n) + 1) * FW].copy()
front, pro = fr('front'), fr('fproL')
C = {'0': '#2e344a', '1': '#7275a6', '2': '#3d7898', '3': '#5f5175', '4': '#413653', '5': '#50537a', '6': '#26556f', '7': '#272a37',
     '8': '#3e4252', '9': '#eceef4', 'a': '#17181e', 'b': '#202129', 'c': '#686a7c', 'd': '#191b23'}
key = lambda c: np.array([*bytes.fromhex(c[1:]), 255], np.uint8)
H0, H1 = 13, 20                                   # righe della testa (il collo parte dalla riga 20)
def bare():
    b = front.copy(); b[H0:H1, 5:32] = 0; return b
H1b = H1
def rot(head, ang, cx, cy, S=8):
    """ruota a pixel: ingrandisce S volte, ruota senza sfumare, poi riduce prendendo il colore più frequente di ogni blocco"""
    big = Image.fromarray(head).resize((FW * S, FH * S), Image.NEAREST).rotate(ang, Image.NEAREST, center=(cx * S + S / 2, cy * S + S / 2))
    a = np.array(big).reshape(FH, S, FW, S, 4).transpose(0, 2, 1, 3, 4).reshape(FH, FW, S * S, 4)
    out = np.zeros((FH, FW, 4), np.uint8)
    for y in range(FH):
        for x in range(FW):
            px = [tuple(p) for p in a[y, x] if p[3] > 128]
            if len(px) >= S * S * .4: out[y, x] = max(set(px), key=px.count)
    return out
head = np.zeros_like(pro); head[H0:H1] = pro[H0:H1]
def profile(ang):
    r = rot(head, ang, 17, 17); b = bare(); m = r[:, :, 3] > 128; m[H1:] &= b[H1:, :, 3] < 128; m[H1 + 5:] = False; b[m] = r[m]; return b   # sotto il collo solo dove non c è il corpo (il becco in giù)
def grid(rows, y0, x0):
    b = bare()
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch in C: b[y0 + j, x0 + i] = key(C[ch])
    return b
up = grid(["..00000..", ".011c220.", "0345c6780", "079ccc970", "07aaabbb0", "077abbbb0"], 14, 14)
down = grid(["..00000..", ".0111220.", "034556780", "045566770", "079a7a970"], 15, 14)
down[20, 16:21] = [key(C[c]) for c in 'dcccd']; down[21, 18] = key(C['c'])
# mh = lambda a: np.concatenate([a[:H0], np.where(np.arange(FW)[None, :, None] < 0, 0, a[H0:H1][:, ::-1][:, list(range(1, FW)) + [0]]), a[H1:]]) if False else mirhead(a)
def mirhead(a):   # specchia solo la testa attorno all'asse del corpo (x = 18)
    b = bare(); b[H0 - 1:H1 + 1] = 0; h = a[H0 - 1:H1 + 1]   # anche la riga del collo (20), dove la testa ora si appoggia
    for y in range(H1 + 1 - (H0 - 1)):
        for x in range(FW):
            if h[y, x, 3] > 128 and 0 <= 36 - x < FW: b[H0 - 1 + y, 36 - x] = h[y, x]
    return b
O, B = key(C['0']), key(C['b'])
def tidy(a, rotated):
    """attacca bene la testa al collo: la abbassa di un pixel (il collo non sembra allungarsi), riempie i buchi, chiude il contorno
    e raccorda la gola al collo con una curva morbida"""
    h = np.zeros_like(a); h[H0 + 1:H1 + 6] = a[H0:H1 + 5]
    b = bare(); b[H0:H1] = 0
    low = h[H1 + 1:]; low[b[H1 + 1:, :, 3] > 128] = 0; low[:, 14:24] = 0          # sotto il collo resta solo il becco in giù, fuori dal corpo
    h[H1:H1 + 1][a[H1 - 1:H1, :, 3] < 128] = 0 if False else h[H1:H1 + 1][a[H1 - 1:H1, :, 3] < 128]
    op = lambda q: q[:, :, 3] > 128
    m = op(h)
    hy = [y for y in range(H0, H1 + 1) if m[y].any()]
    if rotated:   # buchi dentro la testa
        for y in hy:
            xs = np.where(m[y])[0]
            for x in range(xs[0], xs[-1] + 1):
                if not m[y, x] and m[y, :x].any() and m[y, x + 1:].any(): h[y, x] = B
    m = op(h)
    # raccordo col collo: dalla gola al collo (righe fino a 20) colma la fascia del collo, allargandola di un pixel per riga verso l'alto
    for y in range(H1, hy[0], -1):
        w = H1 - y
        x0, x1 = 15 - w // 2, 21 + w // 2
        row = m[y]
        for x in range(x0 + 1, x1):
            if not row[x] and (m[y - 1, max(0, x - 1):x + 2].any() or y == H1): h[y, x] = B
    m = op(h)
    # contorno: ogni pixel della testa che confina col vuoto riceve un pixel di contorno all'esterno, se manca
    if rotated:
        add = []
        for y in range(H0 - 1, H1 + 1):
            for x in range(1, FW - 1):
                if m[y, x] or b[y, x, 3] > 128: continue
                nb = [(y + dy, x + dx) for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0))]
                if any(m[yy, xx] and tuple(h[yy, xx, :3]) not in (tuple(O[:3]),) and tuple(h[yy, xx, :3]) != tuple(key(C['c'])[:3]) for yy, xx in nb): add.append((y, x))
        for y, x in add: h[y, x] = O
    m = op(h); b[m] = h[m]; return b
# i 45° (becco in su / in giù) disegnati a mano sul profilo già abbassato, perché la rotazione automatica staccava la testa dal collo
LU = {14: {10: '0'}, 15: {9: '0', 10: 'l', 11: '0', 15: '0', 16: '0', 17: '0', 18: '0'},
      16: {10: '0', 11: 'l', 12: 'c', 13: '0', 14: '0', 15: '1', 16: '2', 17: '2', 18: '2', 19: '0'},
      17: {11: '0', 12: 'c', 13: 'c', 14: '7', 15: '9', 16: '6', 17: '6', 18: '7', 19: '2', 20: '0'},
      18: {12: '0', 13: '7', 14: '7', 15: '7', 16: '7', 17: '7', 18: '7', 19: '7', 20: '2', 21: '0'},
      19: {13: '0', 14: '7', 15: 'd', 16: 'a', 17: 'b', 18: 'b', 19: 'b', 20: '7', 21: '2', 22: '0'},
      20: {14: '0', 15: 'b', 16: 'd', 17: 'a', 18: 'a', 19: 'b', 20: '7', 21: '7', 22: '0'}}
LD = {15: {15: '0', 16: '0', 17: '0', 18: '0'}, 16: {14: '0', 15: '1', 16: '2', 17: '2', 18: '2', 19: '0'},
      17: {12: '0', 13: '0', 14: '3', 15: '5', 16: '6', 17: '6', 18: '7', 19: '2', 20: '0'},
      18: {11: '0', 12: '7', 13: '7', 14: '7', 15: '9', 16: '7', 17: '7', 18: '7', 19: '7', 20: '2', 21: '0'},
      19: {11: '0', 12: 'c', 13: 'c', 14: '7', 15: 'd', 16: 'a', 17: 'b', 18: 'b', 19: 'b', 20: '7', 21: '2', 22: '0'},
      20: {10: '0', 11: 'l', 12: 'c', 13: '0', 14: 'b', 15: 'd', 16: 'a', 17: 'a', 18: 'b', 19: '7', 20: '7', 21: '7', 22: '0'},
      21: {9: '0', 10: 'l', 11: '0'}, 22: {10: '0'}}
C['l'] = '#9092a9'
def drawn(rows, mirror=False):
    b = bare(); b[20, 5:32] = 0
    for y, row in rows.items():
        for x, ch in row.items(): b[y, 36 - x if mirror else x] = key(C[ch])
    return b
Lu, Ld = drawn(LU), drawn(LD)
Pl, Q3 = tidy(fr('fproL'), False), tidy(fr('fq3L'), False)
out = np.concatenate([im, Lu, Ld, drawn(LU, True), drawn(LD, True), up, down], axis=1)
# il profilo e il tre quarti già presenti: abbassati di un pixel e raccordati al collo
for n, a in (('fproL', Pl), ('fq3L', Q3)):
    out[:, POSES.index(n) * FW:(POSES.index(n) + 1) * FW] = a
out[:, POSES.index('fproR') * FW:(POSES.index('fproR') + 1) * FW] = mirhead(Pl)
out[:, POSES.index('fq3R') * FW:(POSES.index('fq3R') + 1) * FW] = mirhead(Q3)
Image.fromarray(out).save(P); print(out.shape)
