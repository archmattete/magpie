# aggiunge la posa "sleep" in fondo a magpie-sprites.png, ricavata dalla posa "stand" (stesso disegno e stesse sfumature):
# senza zampe, il corpo ruotato più disteso (rotazione a pixel, senza colori nuovi), la testa affondata nelle spalle,
# l'occhio chiuso e la pancia appoggiata a terra
import sys, numpy as np
from PIL import Image
ANG = float(sys.argv[1]) if len(sys.argv) > 1 else 12    # gradi: quanto si distende
SINK = int(sys.argv[2]) if len(sys.argv) > 2 else 3       # pixel: quanto affonda la testa
FW, FH, Z = 37, 41, 8
im = Image.open('magpie-sprites.png').convert('RGBA').crop((0, 0, 16 * FW, FH))
a = np.array(im)[:, 0:FW].copy()
eye = (17, 9)
a[eye] = (254, 1, 254, 255)                                # segno l'occhio per ritrovarlo dopo la rotazione
a[28:34, 11:20] = 0                                        # via le zampe
# testa affondata: i pixel della testa scendono di SINK e coprono il collo
head = a[13:21, 0:15].copy(); hm = head[:, :, 3] > 0
a[13:21, 0:15] = 0                                       # via la testa vecchia (anche il becco), poi la rimetto più in basso
tgt = a[13 + SINK:21 + SINK, 0:15]; tgt[hm] = head[hm]
# rotazione a pixel: ingrandisco senza sfumare, ruoto, rimpicciolisco col colore più frequente
big = Image.fromarray(a).resize((FW * Z, FH * Z), Image.NEAREST).rotate(ANG, resample=Image.NEAREST, center=(15 * Z, 24 * Z))
B = np.array(big); out = np.zeros_like(a)
for y in range(FH):
    for x in range(FW):
        blk = B[y * Z:(y + 1) * Z, x * Z:(x + 1) * Z].reshape(-1, 4); blk = blk[blk[:, 3] > 0]
        if len(blk) >= Z * Z * .45:
            v, cnt = np.unique(blk, axis=0, return_counts=True); out[y, x] = v[cnt.argmax()]
m = (out[:, :, 0] == 254) & (out[:, :, 1] == 1)
out[m] = (32, 33, 41, 255)                                 # occhio chiuso
# la pancia poggia sulla riga 32 (i "piedi" dello sprite)
ys = np.nonzero(out[:, :22, 3])[0]; dy = 32 - ys.max()
res = np.zeros_like(out)
if dy >= 0: res[dy:] = out[:FH - dy]
else: res[:dy] = out[-dy:]
sheet = Image.new('RGBA', (17 * FW, FH)); sheet.paste(im, (0, 0)); sheet.paste(Image.fromarray(res), (16 * FW, 0)); sheet.save('magpie-sprites.png')
