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
mh = lambda a: np.concatenate([a[:H0], np.where(np.arange(FW)[None, :, None] < 0, 0, a[H0:H1][:, ::-1][:, list(range(1, FW)) + [0]]), a[H1:]]) if False else mirhead(a)
def mirhead(a):   # specchia solo la testa attorno all'asse del corpo (x = 18)
    b = bare(); h = a[H0:H1]
    for y in range(H1 - H0):
        for x in range(FW):
            if h[y, x, 3] > 128 and 0 <= 36 - x < FW: b[H0 + y, 36 - x] = h[y, x]
    return b
Lu, Ld = profile(-40), profile(40)
out = np.concatenate([im, Lu, Ld, mirhead(Lu), mirhead(Ld), up, down], axis=1)
Image.fromarray(out).save(P); print(out.shape)
