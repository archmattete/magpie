# aggiunge la posa "sleep" in fondo a magpie-sprites.png: la gazza che dorme, disegnata a mano come gli uccelli veri,
# sdraiata e gonfia, la testa affondata nelle spalle, il becco appoggiato sul petto, l'occhio chiuso e la coda distesa
from PIL import Image
PAL = {'O': '#17181e', 'K': '#202129', 'k': '#2e344a', 'n': '#3a3c4c', 'p': '#7275a6', 'W': '#eff0f4', 'w': '#d0d3da', 'v': '#9092a9',
       'B': '#2b7998', 'b': '#26556f', 'c': '#62a4b6', 'C': '#88dbf1', 'g': '#788a8e', 'G': '#56596d'}
SLEEP = [
    "..........OOOO",
    ".........OknkkO",
    "........OkknpkkO",
    ".......OkkkkkkkkOO",
    ".......OkOOkkkkkkkOO",
    ".....OOkkkkkkkkkkkkkOO",
    "...OggOkkkkkkkkkcBBBkkO",
    "....OGOWWkkkkkkkBBCBBbkkO",
    ".....OWWWWWWkkkBBBBBBBbkkOO",
    ".....OWWWWWWWWkkbBBBBBbbkkkOO",
    "......OWWWWWWWWkkbbBBbbkkkkkkOO",
    ".......OwWWWWWWWWkkbbbkkkkkkkkcOO",
    "........OvwWWWWWWkkkkkkkkkOOkkccBO",
    ".........OOOOOOOOOOOOOOOOO..OOkcBBO",
    "............................OkcBBO",
    ".............................OkcBO",
    "..............................OOO",
]
TOP = 19                                    # riga della testa; la pancia poggia sulla riga 32 (i "piedi" dello sprite)
im = Image.open('magpie-sprites.png').convert('RGBA'); FW, FH = 37, 41
im = im.crop((0, 0, 16 * FW, FH))                 # le 16 pose di base (se c'era già una "sleep", la rifà)
if True:
    c = Image.new('RGBA', (FW, FH), (0, 0, 0, 0))
    for j, row in enumerate(SLEEP):
        for i, ch in enumerate(row):
            if ch in PAL: c.putpixel((i, TOP + j), tuple(int(PAL[ch][k:k + 2], 16) for k in (1, 3, 5)) + (255,))
    out = Image.new('RGBA', (17 * FW, FH)); out.paste(im, (0, 0)); out.paste(c, (16 * FW, 0)); out.save('magpie-sprites.png')
