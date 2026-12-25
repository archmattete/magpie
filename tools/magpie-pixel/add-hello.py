# Pose per "Ciao Maggie": di fronte col becco aperto (fsing) e con le ali aperte (ffA larghe, ffB in alto), anche cantando (ffAs, ffBs).
# Le ali vengono dalle pose di schiena bkflapA/B, il corpo dalla posa front. Uso: python3 tools/magpie-pixel/add-hello.py (una volta sola)
from PIL import Image
W, H, N = 37, 41, 35
im = Image.open('magpie-sprites.png').convert('RGBA'); assert im.width == W * N, 'pose già aggiunte'
fr = lambda i: im.crop((W * i, 0, W * i + W, H))
def sing(f):
    f = f.copy(); beak, mouth = (0x68, 0x6a, 0x7c, 255), (0xe0, 0x60, 0x7a, 255)
    for x, y, c in ((17, 19, beak), (18, 19, beak), (19, 19, beak), (17, 20, beak), (18, 20, mouth), (19, 20, beak), (18, 21, beak)): f.putpixel((x, y), c)
    return f
def wings(i):
    src, out = fr(i), Image.new('RGBA', (W, H))
    for y in range(26):
        for x in range(W):
            if x <= 13 or x >= 23: out.putpixel((x, y), src.getpixel((x, y)))
    out.alpha_composite(fr(11)); return out
new = [sing(fr(11)), wings(20), wings(21), sing(wings(20)), sing(wings(21))]
S = Image.new('RGBA', (W * (N + 5), H)); S.paste(im, (0, 0))
for k, f in enumerate(new): S.paste(f, (W * (N + k), 0))
S.save('magpie-sprites.png', optimize=True)
