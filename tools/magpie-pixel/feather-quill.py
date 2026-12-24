# piuma piatta e dritta, disegno originale: calamo in basso, rachide chiaro, barbe oblique a fasce, fessure, piumino alla base,
# punta di un altro colore e contorno come quello di Maggie. Quattro colorazioni dalla palette della gazza.
import math, sys
from PIL import Image, ImageDraw, ImageFont
W, H = 24, 42
Q, T = (6.5, 40.0), (17.5, 2.5)                       # calamo in basso, punta in alto (dritta, appena inclinata)
ux, uy = T[0]-Q[0], T[1]-Q[1]; L = math.hypot(ux, uy); ux /= L; uy /= L
B0 = 8.0; VL = L - B0                                 # dove comincia il vessillo, e quanto è lungo
# contorno, rachide, corpo (scuro, medio, chiaro), punta (scura, media), piumino (medio, chiaro)
PAL = {
 'white':  ('#2e344a', '#9092a9', ('#b4b7c6', '#e5e7ed', '#ffffff'), ('#26556f', '#3d7898'), ('#b4b7c6', '#eceef4')),
 'blue':   ('#2e344a', '#d8f4ff', ('#26556f', '#2b7998', '#43a5cc'), ('#272a37', '#413653'), ('#62a4b6', '#88dbf1')),
 'violet': ('#2e344a', '#d0d3da', ('#50537a', '#5f5175', '#7275a6'), ('#26556f', '#43a5cc'), ('#9092a9', '#b4b7c6')),
 'green':  ('#2e344a', '#dcf5e8', ('#2f6b5a', '#3f9a62', '#5fb38a'), ('#413653', '#7275a6'), ('#8fd6b4', '#dcf5e8')),
}
def rgb(h): return tuple(int(h[i:i+2], 16) for i in (1, 3, 5)) + (255,)
def feather(pal):
    out, shaft, body, tip, down = PAL[pal]; px = {}
    for y in range(H):
        for x in range(W):
            rx, ry = x+.5-Q[0], y+.5-Q[1]; a = rx*ux + ry*uy; d = -rx*uy + ry*ux; ad = abs(d)
            if a < 0 or a > L: continue
            v = (a - B0) / VL; s = a - B0 - .9*ad      # s: da dove nasce la barba sul rachide (le barbe salgono in obliquo)
            left = d < 0
            if ad < .55 and v < .93: px[x, y] = rgb(shaft); continue
            if v < 0 and not (s > -5 and ad < 3.6): continue
            if v < .1:                                 # piumino: ciuffetti staccati alla base
                if ad < 4.6 and s > -5.2 and int(s*1.0 + 20) % 3 != 0: px[x, y] = rgb(down[1] if ad > 2 else down[0])
                continue
            w = (5.6 if left else 4.7) * min(1, (.55 + v*1.6)) * (1 - max(0, (v-.55)/.47)**2.2)
            if ad > w: continue
            if left and 11.0 < s < 12.4 and ad > 1.8: continue     # fessure tra le barbe
            if not left and 17.0 < s < 18.4 and ad > 1.6: continue
            band = int(s // 2) % 3
            if s > VL*.62: c = tip[0] if (band == 0 or not left) else tip[1]
            else: c = body[2] if left and band else body[1] if (left or band) else body[0]
            px[x, y] = rgb(c)
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for (x, y) in px:                                  # contorno
        for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
            q = (x+dx, y+dy)
            if q not in px and 0 <= q[0] < W and 0 <= q[1] < H: im.putpixel(q, rgb(out))
    for q, c in px.items(): im.putpixel(q, c)
    return im
if __name__ == '__main__':
    Z = 14; f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 24)
    names = {'white': 'White', 'blue': 'Wing blue', 'violet': 'Tail violet', 'green': 'Green sheen'}
    o = Image.new('RGBA', (4*(W*Z+16)+16, H*Z+76), (11, 11, 14, 255)); d = ImageDraw.Draw(o)
    for i, k in enumerate(PAL):
        im = feather(k); im.save(f'{sys.argv[1]}/quill-{k}.png'); x = 16+i*(W*Z+16)
        d.text((x+8, 18), names[k], font=f, fill=(220, 220, 230))
        c = Image.new('RGBA', (W*Z, H*Z), (24, 26, 34, 255)); c.alpha_composite(im.resize((W*Z, H*Z), Image.NEAREST)); o.alpha_composite(c, (x, 60))
    o.convert('RGB').save(f'{sys.argv[1]}/quill-grid.png')
