import importlib.util
from PIL import Image, ImageDraw
spec=importlib.util.spec_from_file_location('sp','sprites.py'); sp=importlib.util.module_from_spec(spec); spec.loader.exec_module(sp)
W,H,DY=52,40,18
OX=4
def blank(): return [['.']*W for _ in range(H)]
def put(grid, rows, dx=0, dy=0, skip=''):
    for y,r in enumerate(rows):
        for x,ch in enumerate(r):
            if ch!='.' and ch not in skip and 0<=y+dy<H and 0<=x+dx<W: grid[y+dy][x+dx]=ch
def poly(grid, pts, ch, f=1, sx=0, sy=0):
    pts=[(x+sx, DY+2+(y-2)*f+sy) for x,y in pts]
    im=Image.new('L',(W,H),0); ImageDraw.Draw(im).polygon(pts,fill=1)
    for y in range(H):
        for x in range(W):
            if im.getpixel((x,y)): grid[y][x]=ch
def outline(grid):
    out=[r[:] for r in grid]
    for y in range(H):
        for x in range(W):
            if grid[y][x]=='.' and any(0<=y+dy<H and 0<=x+dx<W and grid[y+dy][x+dx] not in '.o' for dx,dy in ((1,0),(-1,0),(0,1),(0,-1))): out[y][x]='o'
    return out
BASE=sp.S16
def standing(blink=False, tail=0, crouch=0, peck=0, hop=False):
    g=blank(); oy=DY-12+crouch
    rows=[r for r in BASE]
    body=[r[:26] for r in rows]; tl=[('.'*26)+r[26:] for r in rows]
    put(g, tl, OX, oy-tail)
    head=[r[:12] if y<9 else '' for y,r in enumerate(body)]
    put(g, [r if y>=9 else r[:0].ljust(12,'.')+r[12:] for y,r in enumerate(body)][:19 if hop else 23], OX, oy)
    if hop: put(g, ['..........oyyyyyyo'], OX, oy+19)
    put(g, head, OX-peck//2, oy+peck)
    if blink:
        for y in range(H):
            for x in range(W):
                if g[y][x]=='e': g[y][x]='K'
    return outline([[c if c!='o' else '.' for c in r] for r in g])
def flying(f):
    g=blank(); put(g, BASE[:19], OX, DY-12)
    for y in range(H):
        for x in range(W):
            if x>=13+OX and g[y][x] in 'bBc': g[y][x]='k'
            if x>=17+OX and g[y][x] in 'Ww': g[y][x]='k'
            if g[y][x]=='o': g[y][x]='.'
    put(g, ['..........oyyyyo'], OX, DY+7)
    P=lambda pts,ch: poly(g, pts, ch, f, OX)
    P([(15,2),(17,-4),(19,-7),(29,-5),(25,2)],'b')
    P([(17,1),(19,-4),(25,-3),(23,1)],'B')
    P([(19,-2),(21,-4),(24,-4),(21,-2)],'c')
    P([(19,-7),(21,-11),(27,-15),(34,-16),(33,-10),(29,-5)],'W')
    P([(24,-7),(29,-6),(33,-10),(32,-9),(27,-8)],'w')
    P([(25,-14),(28,-15),(34,-16),(34,-11),(32,-9),(30,-12),(27,-12)],'k')
    if f>0.6:
        for (x,y) in [(29,-16),(31,-15),(33,-13),(34,-12),(26,-15),(32,-10)]:
            yy=round(DY+2+(y-2)*f)
            if 0<=yy<H: g[yy][x+OX]='.'
    return outline(g)
def img(rows, scale): return sp.render([''.join(r) for r in rows], sp.PAL16, scale)
if __name__=='__main__':
    fr=[standing(), standing(blink=True), standing(tail=2), standing(crouch=2), standing(hop=True), standing(peck=4),
        flying(1), flying(.35), flying(-.8)]
    sp.sheet([img(r,6) for r in fr[:5]],'poses1.png'); sp.sheet([img(r,6) for r in fr[5:]],'poses2.png')
