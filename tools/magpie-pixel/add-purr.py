# aggiunge in fondo a magpie-sprites.png Maggie compiaciuta (per il nido, quando la tocchi): occhi chiusi a trattino,
# fpurr = di fronte, fpurrL / fpurrR = con la testa inclinata a sinistra / destra (dalle pose ftiltL / ftiltR).
import numpy as np
from PIL import Image
FW, P = 37, 'magpie-sprites.png'
POSES = ['stand', 'blink', 'tail', 'crouch', 'hop', 'peck', 'up', 'mid', 'down', 'walk1', 'walk2', 'front', 'fblink', 'ftiltL', 'ftiltR', 'ftiltR2', 'sleep', 'bk146', 'bk157', 'bk169', 'bkflapA', 'bkflapB', 'fq3L', 'fq3R', 'fproL', 'fproR']
im = np.array(Image.open(P).convert('RGBA'))[:, :FW * len(POSES)]
EYE, LID = np.array([0xec, 0xee, 0xf4]), np.array([0x90, 0x92, 0xa9, 255], np.uint8)
def closed(name):
    a = im[:, POSES.index(name) * FW:(POSES.index(name) + 1) * FW].copy()
    eyes = [(y, x) for y, x in zip(*np.where((a[:, :, :3] == EYE).all(2) & (a[:, :, 3] > 128))) if y < 22]
    cx = sum(x for _, x in eyes) / len(eyes)
    for y, x in eyes:   # occhio chiuso: un trattino chiaro di due pixel, verso l'esterno del viso
        a[y, x] = LID; a[y, x + (1 if x > cx else -1)] = LID
    return a
out = np.concatenate([im, closed('front'), closed('ftiltL'), closed('ftiltR')], axis=1)
Image.fromarray(out).save(P); print(out.shape)
