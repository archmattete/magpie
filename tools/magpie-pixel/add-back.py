# aggiunge in fondo a magpie-sprites.png tre viste della gazza di schiena, a tre quarti, disegnate a pixel con la stessa tavolozza:
# bk146 / bk157 / bk169 = girata di 146°, 157°, 169° (0° = di fronte, 90° = di profilo a sinistra, 180° = di schiena).
# La testa resta girata verso sinistra (becco e occhio da quel lato), come chi guarda qualcosa davanti a sé.
import numpy as np
from PIL import Image
FW, FH, BASE = 37, 41, 17
PAL={'0':'#2e344a','1':'#7275a6','2':'#3d7898','3':'#5f5175','4':'#50537a','5':'#26556f','6':'#272a37','7':'#9092a9','8':'#3e4252','9':'#eceef4','a':'#686a7c','b':'#191b23','c':'#17181e','d':'#202129','e':'#363741','f':'#d0d3da','g':'#e5e7ed','i':'#eff0f4','j':'#2c3549','k':'#2b7998','l':'#62a4b6','m':'#788a8e','n':'#a4babf','o':'#1e2a3b','p':'#334257','q':'#3a3c4c','r':'#56596d','s':'#88dbf1','t':'#43a5cc','u':'#413653'}
RGB = {k: tuple(int(v[i:i + 2], 16) for i in (1, 3, 5)) for k, v in PAL.items()}
V={
146:[
"............0000",
"...........012220",
".........0034556200",
".......007869666620",
"......07aa6bcddd620",
".......0000bccd66680",
"..........0bcccc66d500",
"..........0icccccd6kk20",
"..........0iiccddd5kkl0",
"..........0ficcddd5kkl0",
"...........0fiddddkkkl0",
"...........0fdddd5kk220",
"............0dddd5kk2m0",
"............0jddd5jjmn0",
".............0jdd0oop0",
"..............0q00ooo0",
"..............0q0.0ool0",
".............0rqr00ols0",
"..............000.0oms0",
"..................0dls0",
"..................0dls0",
"..................0kls0",
"...................0kt0",
"...................0kt0",
"....................00"],
157:[
".............00000",
"............0122220",
"...........03455620",
".........00a9866666200",
".........0aa6bcdd6620",
"..........000dbccd6680",
"...........0bccccdd6d50",
"...........0icccccdd5ki0",
"...........0iiccdddd5kk0",
"...........0fiicddddkk20",
"...........05fcddddd5k20",
"...........05kddddddkk20",
"...........0j5kddddd5kj0",
"............0jjddddd5jm0",
".............00ddoodd00",
"..............0q0oo0q0",
"..............0q0ol0q0",
".............0rqrlsrqr0",
"..............00.ol.00",
"................0ols0",
"................0ols0",
"................0lls0",
".................0lt0",
".................0st0",
"..................00"],
169:[
"..............00000",
".............0122220",
"............034556620",
"...........0a8666666620",
"...........0a6bccdd6620",
"............0dbcccd6680",
"............0bccccdd6d0",
"...........0iccccccdd5i0",
"...........0iiccdddd5ki0",
"...........05ficdddd5kk0",
"...........05kcddddd5k20",
"...........05kdddddd5k20",
"...........0j5kddddd5kj0",
"............0jjddddd5jj0",
".............00dddodd00",
"..............0q0oo0q0",
"..............0q0ol0q0",
".............0rqrlsrqr0",
"..............00.ol.00",
"................0ols0",
"................0ols0",
"................0lls0",
"................0lts0",
".................0s0",
"..................0"],
}
im = Image.open('magpie-sprites.png').convert('RGBA').crop((0, 0, BASE * FW, FH))
sheet = Image.new('RGBA', ((BASE + 3) * FW, FH)); sheet.paste(im, (0, 0))
for n, k in enumerate((146, 157, 169)):
    c = np.zeros((FH, FW, 4), np.uint8)
    for j, row in enumerate(V[k]):
        for x, ch in enumerate(row):
            if ch in RGB: c[14 + j, x] = RGB[ch] + (255,)
    sheet.paste(Image.fromarray(c), ((BASE + n) * FW, 0))
sheet.save('magpie-sprites.png')

# due pose in cui sbatte le ali, sempre girata a 157°: bkflapA = ali aperte di lato, bkflapB = ali alzate.
# Le ali partono dalle spalle; vicino al corpo sono nere e blu, le punte bianche (le remiganti della gazza in volo).
def wing(c, sx, sy, tx, ty, w):
    L = max(abs(tx - sx), abs(ty - sy)) + 1
    pts = {}
    for k in range(L * 3):
        u = k / (L * 3 - 1); x = sx + (tx - sx) * u; y = sy + (ty - sy) * u
        half = w * (1 - .55 * u)
        nx, ny = -(ty - sy), (tx - sx); n = (nx * nx + ny * ny) ** .5; nx /= n; ny /= n
        for o in np.linspace(-half, half, 9):
            px, py = int(round(x + nx * o)), int(round(y + ny * o))
            col = 'i' if u > .72 else ('k' if (u > .35 and o > 0) or u > .55 else 'd')
            if (px, py) not in pts or col == 'i': pts[(px, py)] = col
    for (px, py), col in pts.items():
        if 0 <= px < FW and 0 <= py < FH: c[py, px] = RGB[col] + (255,)
    for (px, py) in pts:                                   # contorno
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (px + dx, py + dy)
            if q not in pts and 0 <= q[0] < FW and 0 <= q[1] < FH and c[q[1], q[0], 3] == 0: c[q[1], q[0]] = RGB['0'] + (255,)
base = np.array(sheet)[:, (BASE + 1) * FW:(BASE + 2) * FW].copy()
def flap(wings):                                           # ali disegnate dietro: il corpo e la testa restano sopra
    c = np.zeros_like(base)
    for w in wings: wing(c, *w)
    m = base[:, :, 3] > 0; c[m] = base[m]; return c
A = flap([(13, 23, 2, 21, 2.2), (22, 23, 34, 21, 2.2)])
B = flap([(13, 22, 5, 9, 2.2), (22, 22, 31, 9, 2.2)])
sheet2 = Image.new('RGBA', ((BASE + 5) * FW, FH)); sheet2.paste(sheet, (0, 0))
sheet2.paste(Image.fromarray(A), ((BASE + 3) * FW, 0)); sheet2.paste(Image.fromarray(B), ((BASE + 4) * FW, 0))
sheet2.save('magpie-sprites.png')
