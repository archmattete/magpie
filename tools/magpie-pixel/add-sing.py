# Teste che cantano: inclinate (ftiltLs/Rs), di lato (fproLs/Rs) e di lato in su (fproLus/Rus), col becco aperto. Uso: python3 tools/magpie-pixel/add-sing.py (una volta)
from PIL import Image
W, H, N = 37, 41, 40
im = Image.open('magpie-sprites.png').convert('RGBA'); assert im.width == W * N, 'pose già aggiunte'
C = {'#': (0x2e, 0x34, 0x4a, 255), 'm': (0x68, 0x6a, 0x7c, 255), 'l': (0x90, 0x92, 0xa2, 255), 'p': (0xe0, 0x60, 0x7a, 255), '.': (0, 0, 0, 0)}
def edit(i, rows, mirror=False):
    f = im.crop((W * i, 0, W * i + W, H))
    for y, (x0, s) in rows.items():
        for k, c in enumerate(s):
            if c != ' ': f.putpixel((37 - (x0 + k) if mirror else x0 + k, y), C[c])
    return f
SIDE = {17: (9, '###'), 18: (8, '#llmm#'), 19: (8, '.##pp'), 20: (8, '..#ppm'), 21: (8, '.#mmm#'), 22: (9, '####')}
UP = {17: (8, '###p'), 18: (8, '#lmmm'), 19: (9, '####')}
new = [edit(13, {20: (16, 'mpp'), 21: (17, 'mm')}), edit(14, {20: (18, 'ppm'), 21: (18, 'mm')}), edit(24, SIDE), edit(25, SIDE, True), edit(29, UP), edit(31, UP, True)]
S = Image.new('RGBA', (W * (N + 6), H)); S.paste(im, (0, 0))
for k, f in enumerate(new): S.paste(f, (W * (N + k), 0))
S.save('magpie-sprites.png', optimize=True)
