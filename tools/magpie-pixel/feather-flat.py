# disegno di partenza di una piuma piatta e dritta (25×25, stessa palette e stessa diagonale della piuma attuale):
# calamo nudo in alto a destra, vessillo a lancia simmetrico attorno al rachide dritto, punta in basso a sinistra,
# piumino alla base e una piccola fessura tra le barbe. Poi: SRC=feather-flat.png python3 feather-variants.py 0 0 0 v5
import math
from PIL import Image
RAMP = ['#56596d', '#7275a6', '#9092a9', '#b4b7c6', '#d0d3da', '#e5e7ed', '#ffffff']
S = 25; Q = (21.0, 3.0); T = (4.0, 21.0)                  # calamo (in alto a destra) e punta (in basso a sinistra)
ux, uy = T[0] - Q[0], T[1] - Q[1]; L = math.hypot(ux, uy); ux, uy = ux / L, uy / L; nx, ny = -uy, ux
im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
for y in range(S):
    for x in range(S):
        px, py = x + .5 - Q[0], y + .5 - Q[1]; t = (px * ux + py * uy) / L; d = px * nx + py * ny
        if t < 0 or t > 1.02: continue
        if abs(d) < .6: im.putpixel((x, y), tuple(int(RAMP[1 if t < .25 else 2][i:i + 2], 16) for i in (1, 3, 5)) + (255,)); continue   # rachide
        if t < .25: continue                                 # calamo nudo
        v = (t - .25) / .77; side = 1 if d > 0 else .8       # un lato un po' più stretto
        w = 3.9 * side * math.sin(math.pi * min(1, v) * .5 + .15) ** .8 * (1 - max(0, v - .75) / .3) ** .7
        if abs(d) > w: continue
        if d < 0 and .52 < v < .58: continue                 # piccola fessura tra le barbe
        e = abs(d) / max(w, .1)
        c = 3 if v < .12 else 6 if e < .55 else 5 if e < .8 else 4   # piumino alla base, poi bianco col bordo più grigio
        im.putpixel((x, y), tuple(int(RAMP[c][i:i + 2], 16) for i in (1, 3, 5)) + (255,))
im.save('feather-flat.png'); print('ok')
