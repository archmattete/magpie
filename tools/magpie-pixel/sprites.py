from PIL import Image, ImageDraw
# 8 bit: 4 colori + trasparente, 24x16, rivolta a sinistra
PAL8 = {'.':None,'K':(14,14,20),'W':(240,240,236),'B':(58,140,200),'G':(90,90,104)}
S8 = [
"......KKKK",
".....KKKKKK",
"....KKWKKKKK",
"GGGKKKKKKKKKK",
".GGKKKKKKKKKKK",
"....KKKKKKKWWWW",
"....KKKKKKWWWBBK",
"...WWKKKKKBBBBBBK",
"...WWWWKKBBBBBBBBK",
"...WWWWWWKBBBBWWWKK",
"....WWWWWWKKKKWWWKKBB",
".....WWWWWKKKKKKKKKBBBB",
"......KKKK........KKBBBBB",
"......K..K..........KKBBBBK",
"......K..K.............KKBK",
".....KK.KK",
]
# 16 bit: contorno, sfumature, coda iridescente, 32x24
PAL16 = {'.':None,
 'o':(22,24,36),   # contorno
 'k':(30,30,40), 'K':(48,50,64), 'n':(92,104,140),   # neri con riflesso bluastro
 'w':(196,200,212),'W':(244,244,240),             # bianchi
 'b':(28,52,84),'B':(44,90,140),'c':(104,170,214), # blu ala
 'g':(26,64,62),'G':(48,118,98),'p':(112,84,166),'P':(44,48,84), # coda verde/viola
 'y':(70,70,82),'Y':(120,120,134),'e':(255,255,255)}
S16 = [
"......ooooo",
".....onnnnno",
"....onKKnnKko",
"....nKKoeKKkko",
"oYYYKKKooKKKkkko",
".ooyyKKKKKKKKkkko",
"....okKKKKKKKkkkkoo",
".....okKKKKKKkkkkWWnoo",
".....okKKKKKkkkWWWWWwnoo",
".....okKKKKKkkbWWWWwwbbbno",
"....oWWkKKKkkbBbwwbbBBBBbbo",
"...oWWWWkkkkbBBBBBBBBBccBbbo",
"...oWWWWWWWkbBBBBBBBBBBBcBbkoo",
"...oWWWWWWWWkbBBBBBBBBWWWWbkkkoo",
"...owWWWWWWWWkbbBBBBWWWWWWkkkgGGoo",
"....owWWWWWWWwkkbbbbbbbkkkkggGGGGPoo",
"....owwWWWWWWwwkkkkkkkkkkoggGGGGPPPPoo",
".....owwwwwwwkkkoooooooooooggGGGPPPPPPoo",
"......ooooookkko........oogGGPPPPPPPPPpoo",
"..........oyo.oyo..........ooggPPPPPPPppoo",
"..........oyo.oyo.............oooogPPPpppoo",
".........oyyyooyyyo.................oooooooo",
"........oyy.yoyy.yy",
]
def render(rows, pal, scale):
    h, w = len(rows), max(len(r) for r in rows)
    im = Image.new('RGBA', (w, h), (0,0,0,0))
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            c = pal.get(ch)
            if c: im.putpixel((x, y), c + (255,))
    return im.resize((w*scale, h*scale), Image.NEAREST)
def sheet(items, out):
    W = sum(i.width for i in items) + 60*(len(items)+1); H = max(i.height for i in items) + 80
    bg = Image.new('RGB', (W, H), (8,8,10)); x = 60
    for i in items: bg.paste(i, (x, H-40-i.height), i); x += i.width + 60
    bg.save(out)
SF = [
"..............oo.oo.oo",
".............okookookoo",
"............okkokkokkkoo",
"............oWWoWWoWWWko",
"............oWWWWWWWWWko",
".............oWWWWWWWWbo",
".............obBBBBBBBbo",
"..............obBBcBBbo",
"..............obBBBBbbo",
"....ooooo......obBBBbo",
"...onnnnno.....obBBbo",
"..onKKnnKKo...okbBbko",
"..nKKoeKKKkoookkbbkkoo",
"YYYKKooKKKkkkkkkkkkkkkkoo",
".ooyKKKKKKKKkkkkkWWWWkkkkkoooo",
"...okKKKKKKKkkWWWWWWkkkkkkggGGoooo",
"....okWWWWWWWWWWWWWWWkkkkggGGGPPPPooo",
".....oWWWWWWWWWWWWWWkkkoogGGPPPPPPPPpoo",
"......owWWWWWWWWWwkkkoo..oogPPPPPPPppoo",
".......oowwwwwwkkkoo.......ooooppppooo",
".........ooooooo.oyo..........oooooo",
".................oyyo",
]
if __name__=='__main__':
  a = render(S8, PAL8, 12); b = render(S16, PAL16, 8)
  c = render(SF, PAL16, 8)
  sheet([a, b, c], 'try.png')
