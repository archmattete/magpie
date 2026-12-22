# aggiunge tre pose "di schiena" in fondo a magpie-sprites.png, ricavate dalla posa "front" (stessa sagoma, stessi colori):
# back = vista da dietro, nuca; backL / backR = vista da dietro con la testa girata di profilo a sinistra / a destra (si vede il becco)
import numpy as np
from PIL import Image
FW, FH = 37, 41
P = ['stand', 'blink', 'tail', 'crouch', 'hop', 'peck', 'up', 'mid', 'down', 'walk1', 'walk2', 'front', 'fblink', 'ftiltL', 'ftiltR', 'ftiltR2', 'sleep']
im = Image.open('magpie-sprites.png').convert('RGBA'); im = im.crop((0, 0, len(P) * FW, FH))
A = np.array(im); front = A[:, P.index('front') * FW:(P.index('front') + 1) * FW]
PAL = {'0': '#2e344a', '1': '#7275a6', '2': '#3d7898', '3': '#5f5175', '4': '#413653', '5': '#50537a', '6': '#26556f', '7': '#272a37', '8': '#3e4252',
       '9': '#eceef4', 'a': '#17181e', 'b': '#202129', 'c': '#686a7c', 'd': '#191b23', 'e': '#2a2c33', 'f': '#363741', 'g': '#ffffff', 'h': '#eff0f4',
       'i': '#e5e7ed', 'j': '#2b7998', 'k': '#d0d3da', 'l': '#2c3549', 'm': '#3a3c4c', 'n': '#56596d', 'o': '#62a4b6', 'p': '#88dbf1', 'q': '#0e0e14'}
RGB = {k: tuple(int(v[i:i + 2], 16) for i in (1, 3, 5)) for k, v in PAL.items()}
# testa da dietro (righe 14-20, colonne 13-23): nuca scura con riflessi blu-viola, niente occhi né becco
HEAD = [
    "...00000...",
    "..0111220..",
    ".035556780.",
    ".045557780.",
    ".078877880.",
    ".077788780.",
    "..0e7778f0.",
]
# testa girata di profilo verso sinistra: la nuca resta, si vedono l'occhio sul lato e il becco che sporge
HEADL = [
    "..00000....",
    ".0111220...",
    "035556780..",
    "045957780..",
    "cc7877880..",
    "0cc788780..",
    ".00e7778f0.",
]
# corpo da dietro (righe 21-37): dorso nero, spalle bianche (scapolari), ali blu ripiegate, coda lunga al centro
BODY = [
    "..0ebdaabf0",
    ".0hhabbbahh0",
    ".0h6abdba6h0",
    ".06jabdbaj60",
    ".06jadbdaj60",
    ".06jaddbaj60",
    ".0lljaddjll0",
    ".0ll6aoa6ll0",
    "..00baoab00.",
    "....0opo0...",
    "....0opo0...",
    "...0n2o2n0..",
    "....0opo0...",
    "....0opo0...",
    ".....0p0....",
    ".....0o0....",
    "......0.....",
]
def build(head):
    c = np.zeros((FH, FW, 4), np.uint8)
    for j, row in enumerate(head + BODY):
        for i, ch in enumerate(row):
            if ch in RGB: c[14 + j, 13 + i] = RGB[ch] + (255,)
    return c
back, backL = build(HEAD), build(HEADL)
backR = back.copy()                                        # a destra: la testa di sinistra specchiata attorno al centro (colonna 18)
hl = build(HEADL)[14:21]; backR[14:21] = 0; backR[14:21, 0:37] = hl[:, ::-1]
backR[14:21] = np.roll(backR[14:21], 37 - 37 + (2 * 18 + 1 - 37), axis=1)
out = Image.new('RGBA', ((len(P) + 3) * FW, FH)); out.paste(im, (0, 0))
for k, a in enumerate([back, backL, backR]): out.paste(Image.fromarray(a), ((len(P) + k) * FW, 0))
out.save('magpie-sprites.png')
