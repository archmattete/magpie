# aggiunge la posa "sleep" in fondo a magpie-sprites.png: dalla posa "stand", senza zampe e accucciata
# (tutto giù di 4 pixel: la pancia poggia sul bordo e la coda pende oltre), occhio chiuso e becco appena abbassato
import numpy as np
from PIL import Image
im = Image.open('magpie-sprites.png').convert('RGBA'); FW, FH = 37, 41
if im.width == 16 * FW:
    a = np.array(im)[:, 0:FW].copy()
    a[29:34, 11:21] = 0                                        # via le zampe
    b = np.zeros_like(a); b[4:] = a[:-4]                       # si accuccia
    b[21, 9] = (23, 24, 30, 255)                               # occhio chiuso
    beak = b[20:24, 0:6].copy(); b[20:24, 0:6] = 0; b[21:25, 1:7][beak[:, :, 3] > 0] = beak[beak[:, :, 3] > 0]   # becco giù di un pixel, verso il petto
    out = Image.new('RGBA', (17 * FW, FH)); out.paste(im, (0, 0)); out.paste(Image.fromarray(b), (16 * FW, 0)); out.save('magpie-sprites.png')
