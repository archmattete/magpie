# abaco delle 5 piume in blu ala, con e senza bordino: 6 viste sul nero dell'app e 2 sul riquadro colorato del valore
# uso: python3 feather-abacus.py cartella-uscita   (legge lì quill-bare.png)
import sys
from PIL import Image, ImageDraw, ImageFont
D = __file__.rsplit('/', 1)[0]; O = sys.argv[1]; OUT = (0x2e, 0x34, 0x4a, 255); Z, C = 5, 36
R = [('Current', f'{O}/1.png'), ('Mirrored', f'{D}/fall-mirrored-blue.png'), ('More upright', f'{D}/fall-upright-blue.png'), ('Tilted', f'{D}/fall-tilted-blue.png'), ('New straight', f'{O}/quill-bare.png')]
f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 24)
def outline(im):
    w, h = im.size; o = Image.new('RGBA', (w+2, h+2)); a = im.load(); s = {(x, y) for x in range(w) for y in range(h) if a[x, y][3] > 128}
    for x, y in s:
        for i, j in ((1,0),(-1,0),(0,1),(0,-1)):
            if (x+i, y+j) not in s: o.putpixel((x+i+1, y+j+1), OUT)
    for x, y in s: o.putpixel((x+1, y+1), a[x, y])
    return o
for name, on in (('without', False), ('with', True)):
    L = 200; im = Image.new('RGBA', (L+8*C*Z+12, 60+5*C*Z), (8, 8, 11, 255)); d = ImageDraw.Draw(im)
    d.text((16, 16), f'{name.capitalize()} outline', font=f, fill=(255, 255, 255))
    for x in range(2*C*Z):
        t = x/(2*C*Z); d.line((L+6*C*Z+12+x, 60, L+6*C*Z+12+x, 60+5*C*Z), fill=(int(28+20*t), int(84-14*t), int(110-50*t), 255))
    for r, (n, p) in enumerate(R):
        sh = Image.open(p).convert('RGBA'); s = sh.height; d.text((16, 60+r*C*Z+C*Z//2-14), n, font=f, fill=(215, 218, 230))
        for c, v in enumerate((0, 2, 4, 6, 8, 12, 0, 10)):
            q = sh.crop((v*s, 0, v*s+s, s)); q = outline(q) if on else q; b = q.getbbox(); q = q.crop(b); q = q.resize((q.width*Z, q.height*Z), Image.NEAREST)
            im.alpha_composite(q, (L+(12 if c > 5 else 0)+c*C*Z+(C*Z-q.width)//2, 60+r*C*Z+(C*Z-q.height)//2))
    im.convert('RGB').save(f'{O}/abacus-{name}.png')
