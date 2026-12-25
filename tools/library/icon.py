# Icona della Libreria di Maggie: Maggie a pixel sui libri come nel logo, senza carte né ramo. Uso: python3 tools/library/icon.py <cartella>
import sys
from PIL import Image
N, M = 48, 48; O = sys.argv[1]
K, W, S = '#2e344a', '#eceef4', '#c9ccd6'
def draw(bg):
    im = Image.new('RGBA', (N, N))
    def r(x, y, w, h, c): im.paste(Image.new('RGBA', (w, h), c), (x, y))
    def book(x, y, w, h, c, d, l):   # dorso arrotondato a sinistra, pagine a destra
        r(x + 1, y, w - 1, h, K); r(x, y + 1, 1, h - 2, K); r(x + 1, y + 1, w - 2, h - 2, c); r(x + 1, y + 1, w - 2, 1, l); r(x + 1, y + h - 2, w - 2, 1, d)
        for q in (4, 9): r(x + q, y + 1, 1, h - 2, l)
        r(x + 14, y + 1, w - 15, h - 2, K); r(x + 15, y + 2, w - 16, h - 4, W)
        for q in range(y + 3, y + h - 2, 2): r(x + 17, q, w - 18, 1, S)
    book(9, 30, 25, 7, '#2a7fa6', '#1d5f80', '#5ab0d2'); book(6, 36, 31, 8, '#8a4fb0', '#69388a', '#b584d4')
    s = Image.open('magpie-sprites.png').convert('RGBA').crop((0, 0, 37, 41)); im.alpha_composite(s, (8, 30 - 34))
    x0, y0, x1, y1 = im.getbbox(); c = im.crop((x0, y0, x1, y1)); im = Image.new('RGBA', (M, M), bg); im.alpha_composite(c, ((M - c.width) // 2, (M - c.height) // 2))   # al centro
    return im
for k, bg in (('chiara', '#ecebe6'), ('petrolio', '#0d5263'), ('notte', '#0a0c0f')):
    draw(bg).resize((576, 576), 0).convert('RGB').save(f'{O}/icona-{k}.png')
# icone della paginetta di avvio (fondo petrolio, scelto dall'utente); maskable: più margine, perché Android ritaglia i bordi
L = 'tools/library/launcher/'
for z in (192, 512):
    for name, m in (('icon', 48), ('icon-mask', 56)):
        a = Image.new('RGBA', (m, m), '#0d5263'); a.alpha_composite(draw('#0d5263'), ((m - 48) // 2,) * 2); k = -(-z // m)
        a.resize((m * k, m * k), 0).resize((z, z), 1).convert('RGB').quantize(64).save(f'{L}{name}-{z}.png')
