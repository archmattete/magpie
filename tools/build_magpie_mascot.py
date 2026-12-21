# Genera magpie-mascot.svg: la gazza low poly a pezzi per l'animazione (magpie.js).
# Gruppi: #legs(#legA,#legB) · #upper (ruota sulle anche) → #wingFar, #tail, corpo, #head (ruota sul collo, con #eye), #wingOpen, #wing
# Uso: python3 tools/build_magpie_mascot.py
import os, math
P = dict(
 bt=(20,62), bu=(42,53), bd=(43,64), bm=(32,59),
 fh=(48,44), cr=(60,36), hb=(76,42), np=(86,58), th=(54,78), ey=(60,53), ch=(47,69),
 nk=(72,70), br=(62,96), sh=(92,74), ub=(106,70), mb=(124,82),
 b1=(74,112), b2=(88,126), b3=(104,130), vt=(118,124),
 sp1=(96,84), sp2=(116,90), sp3=(102,104),
 w1=(126,98), w2=(142,108), wt=(156,120), w3=(130,116), w4=(114,114),
 tb=(134,108), tb2=(126,122), t4=(168,146), t1=(184,154), t2=(214,190), t3=(204,196), t5=(176,166),
)
HEAD = [('bt','bu','bm','#4a4a58'),('bt','bm','bd','#24242c'),('bu','bd','bm','#33333d'),
 ('bu','fh','ey','#3c3c4a'),('fh','cr','ey','#515164'),('cr','hb','ey','#34506e'),('hb','np','ey','#2a2a36'),
 ('bu','ey','bd','#2e2e38'),('bd','ey','ch','#22222a'),('ch','ey','th','#1a1a21'),('ey','np','nk','#24242e'),('ey','nk','th','#17171d')]
BODY = [('th','nk','br','#1f1f27'),('nk','np','sh','#2b2b37'),('nk','sh','br','#18181f'),
 ('np','hb','ub','#3a4f6e'),('np','ub','sh','#262a38'),('ub','mb','sp2','#2c3d58'),('ub','sp2','sh','#1f2532'),
 ('br','sh','b1','#cfd2db'),('b1','sh','sp3','#eeeff3'),('b1','sp3','b2','#dcdee6'),('b2','sp3','b3','#c3c7d2'),('b3','sp3','w4','#aab0bf'),('b3','w4','vt','#8f96a8'),
 ('sh','sp1','sp3','#f7f7fa'),('sh','sp2','sp1','#e4e6ec'),('sp1','sp2','sp3','#d0d3dc')]
WING = [('sp2','mb','w1','#2c6a92'),('sp2','w1','w4','#3a9cc8'),('sp3','sp2','w4','#22567c'),('w1','mb','tb','#5a3f7e'),('w1','tb','w2','#33608f'),
 ('w4','w1','w3','#2a86a8'),('w1','w2','w3','#2f4d7a'),('w3','w2','wt','#5fae70'),('w4','w3','vt','#1d3f5e'),('w3','wt','tb2','#24503e'),('w3','tb2','vt','#1a2a3a')]
TAIL = [('tb','t4','w2','#3f7a5a'),('w2','t4','wt','#2a5240'),('tb','t1','t4','#6a4a92'),('t4','t1','t5','#8a5aa6'),('t1','t2','t5','#3a9cc8'),('t5','t2','t3','#2c6a92'),('wt','t4','t5','#34436a'),('tb2','wt','t5','#1e2a3c'),('tb2','t5','t3','#1a2230')]
# ala aperta, in coordinate locali con origine sulla spalla (106,86): x verso la coda, y verso l'alto (negativo)
O = dict(s=(0,0), l1=(6,-16), wr=(14,-38), pt=(16,-64), c1=(18,-12), c2=(28,-30), c3=(38,-48), c4=(52,-58),
 f1=(18,-84), f2=(32,-94), f3=(48,-98), f4=(64,-94), f5=(78,-84), r1=(84,-68), r2=(80,-50), r3=(70,-34), r4=(54,-18), r5=(32,-4))
OPEN = [
 ('s','l1','c1','#3a4f6e'),('l1','wr','c2','#2c3d58'),('l1','c2','c1','#3a9cc8'),('c1','c2','r5','#2a86a8'),('s','c1','r5','#22567c'),
 ('wr','pt','c3','#262a38'),('wr','c3','c2','#2c6a92'),('c2','c3','r4','#33608f'),('c2','r4','r5','#5fae70'),('c3','c4','r3','#5a3f7e'),('c3','r3','r4','#2f4d7a'),
 ('pt','f1','c3','#1f1f27'),('f1','f2','c3','#eeeff3'),('c3','f2','c4','#2b2b37'),('f2','f3','c4','#dcdee6'),('c4','f3','f4','#18181f'),('c4','f4','f5','#c3c7d2'),
 ('c4','f5','r1','#22222a'),('c4','r1','r2','#3a4f6e'),('c4','r2','r3','#24503e')]
def tri(lst, pts=P): return ''.join(f'<path d="M{pts[a][0]} {pts[a][1]}L{pts[b][0]} {pts[b][1]}L{pts[c][0]} {pts[c][1]}Z" fill="{col}" stroke="{col}"/>' for a,b,c,col in lst)
def dark(col, f=.45):
    c=col.lstrip('#'); r,g,b=(int(c[i:i+2],16) for i in (0,2,4)); return '#%02x%02x%02x' % (int(r*f), int(g*f), int(b*f)+6)
pt = lambda *k: ' '.join(f'{P[x][0]},{P[x][1]}' for x in k)
under = f'<polygon points="{pt("sp1","ub","mb","tb","tb2","vt","b3","sp3")}" fill="#151a24" stroke="#151a24"/>'
neckfill = f'<polygon points="{pt("hb","np","sh","br","th","ch")}" fill="#1a1a21" stroke="#1a1a21" stroke-width="3"/>'
legs = ('<g id="legs" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none">'
        '<g id="legB" stroke="#1f1f27"><path d="M106 128L107 148M101 149L113 149"/></g>'
        '<g id="legA" stroke="#2e2e38"><path d="M96 126L95 148M89 149L101 149"/></g></g>')
eye = '<g id="eye"><circle cx="60" cy="53" r="3.3" fill="#08080a"/><circle cx="61.2" cy="51.9" r="1.2" fill="#fff"/></g>'
openw = tri(OPEN, O)
far = tri([(a,b,c,dark(col)) for a,b,c,col in OPEN], O)
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="14 30 206 172" overflow="visible">{legs}'
  f'<g id="upper" stroke-linejoin="round" stroke-width=".6">'
  f'<g id="wingFar" style="display:none">{far}</g>'
  f'<g id="tail">{tri(TAIL)}</g>{under}{neckfill}<g id="body">{tri(BODY)}</g>'
  f'<g id="head">{tri(HEAD)}{eye}</g>'
  f'<g id="wing">{tri(WING)}</g><g id="wingOpen" style="display:none">{openw}</g></g></svg>')
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'magpie-mascot.svg'), 'w').write(svg)
