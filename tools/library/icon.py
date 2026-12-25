# Icona della Libreria di Maggie: Maggie a pixel sui libri, con le carte nel becco e il ramo fiorito, come nel logo. Uso: python3 tools/library/icon.py <cartella>
import sys
from PIL import Image
N = 48; O = sys.argv[1]
K, W, S = '#2e344a', '#eceef4', '#c9ccd6'
def draw(bg):
    im = Image.new('RGBA', (N, N), bg)
    def r(x, y, w, h, c): im.paste(Image.new('RGBA', (w, h), c), (x, y))
    def book(x, y, w, h, c, d, l):   # dorso arrotondato a sinistra, pagine a destra
        r(x + 1, y, w - 1, h, K); r(x, y + 1, 1, h - 2, K); r(x + 1, y + 1, w - 2, h - 2, c); r(x + 1, y + 1, w - 2, 1, l); r(x + 1, y + h - 2, w - 2, 1, d)
        for q in (4, 9): r(x + q, y + 1, 1, h - 2, l)
        r(x + 14, y + 1, w - 15, h - 2, K); r(x + 15, y + 2, w - 16, h - 4, W)
        for q in range(y + 3, y + h - 2, 2): r(x + 17, q, w - 18, 1, S)
    # ramo fiorito dietro, a sinistra
    for x, y in ((8, 30), (8, 29), (7, 28), (7, 27), (6, 26), (6, 25), (6, 24), (5, 23), (5, 22), (8, 26), (9, 25)): r(x, y, 1, 1, '#6b4a3a')
    def flower(x, y): r(x, y - 1, 1, 3, '#ff9adf'); r(x - 1, y, 3, 1, '#ff9adf'); r(x, y, 1, 1, '#ffe08a')
    flower(5, 20); flower(3, 25); flower(10, 24)
    book(9, 30, 25, 7, '#2a7fa6', '#1d5f80', '#5ab0d2'); book(6, 36, 31, 8, '#8a4fb0', '#69388a', '#b584d4')
    s = Image.open('magpie-sprites.png').convert('RGBA').crop((0, 0, 37, 41)); im.alpha_composite(s, (8, 30 - 34))
    # due carte nel becco, una dietro l'altra
    r(3, 8, 7, 10, K); r(4, 9, 5, 8, '#ffcf5a'); r(6, 10, 7, 10, K); r(7, 11, 5, 8, W); r(8, 12, 3, 3, '#2a7fa6'); r(8, 16, 3, 1, S)
    return im
for k, bg in (('chiara', '#ecebe6'), ('petrolio', '#0d5263'), ('notte', '#0a0c0f')):
    draw(bg).resize((576, 576), 0).convert('RGB').save(f'{O}/icona-{k}.png')
