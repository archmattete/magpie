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
# ala aperta, in coordinate locali con origine sulla spalla: x verso la coda, y verso l'alto (negativo).
# Proporzioni da ala vera: braccio corto e largo, mano piegata all'indietro, 7 primarie bianche a punta nera, le 5 esterne separate come dita.
def open_wing():
    P = dict(S=(0,0), E=(-5,-36), Wr=(4,-66), HB=(30,-64), B=(20,10),
     C1=(16,-30), C2=(22,-56), M1=(34,-34), M2=(32,-10), N=(52,-52),
     s1=(56,-44), s2=(54,-30), s3=(50,-16), s4=(42,-4), s5=(32,6),   # punte delle secondarie (smerlatura)
     g1=(48,-38), g2=(46,-24), g3=(40,-10))
    F = [
     (('S','E','C1'),'#2b3446'), (('E','Wr','C2','C1'),'#232b3b'), (('S','C1','B'),'#1a2030'),
     (('C1','C2','M1'),'#2a6a8a'), (('C1','M1','M2'),'#1f5470'), (('C1','M2','B'),'#1c4660'), (('C2','HB','N','M1'),'#3a5c8f'),
     (('M1','N','g1'),'#45407f'), (('M1','g1','g2','M2'),'#2a7a6a'), (('M2','g2','g3'),'#24605a'), (('M2','g3','s5','B'),'#1d4a52'),
     (('N','s1','g1'),'#3a3470'), (('g1','s1','s2','g2'),'#2f4f80'), (('g2','s2','s3','g3'),'#236a62'), (('g3','s3','s4'),'#1d5458'), (('g3','s4','s5'),'#183f4a'),
    ]
    def poly(pts, c): return (pts, c)
    out = [poly([P[k] for k in ks], c) for ks, c in F]
    # remiganti primarie: 7 penne lunghe dalla mano, a ventaglio verso l'alto-indietro; le 5 esterne con le punte separate (dita)
    prim = []
    for i in range(7):
        t = i / 6
        base = (4 + 30 * t, -66 + 6 * t)                     # lungo la mano, dal polso verso l'interno
        ang = math.radians(-96 + 62 * t)                      # esterne quasi verso l'alto, interne verso la coda
        L = 62 - 18 * t if i < 6 else 40
        w = 9 if i < 5 else 12
        d = (math.cos(ang), math.sin(ang)); n = (-d[1], d[0])
        pt = lambda f, s: (base[0] + d[0] * L * f + n[0] * w * s, base[1] + d[1] * L * f + n[1] * w * s)
        white = [pt(0, -.55), pt(0, .55), pt(.62, .55), pt(.62, -.55)]
        black = [pt(.62, -.55), pt(.62, .55), pt(.9, .42), pt(1, .05), pt(.97, -.35)]
        lit = '#f2f3f6' if i % 2 == 0 else '#dcdee6'
        prim.append((white, black, lit, '#121217' if i % 2 == 0 else '#1c1c24'))
    # disegno dalla penna interna verso l'esterna, così le esterne coprono le interne
    for white, black, lit, dk in reversed(prim):
        out.append(poly(white, lit)); out.append(poly(black, dk))
        out.append(poly([white[0], white[3], black[0]], '#0f0f14'))   # vessillo esterno nero, sottile
    cov = [(('Wr','HB','C2'),'#2f3c55')]
    out += [poly([P[k] for k in ks], c) for ks, c in cov]
    out.append(poly([(-6,4),(-7,-36),(2,-68),(8,-64),(2,-34),(2,2)], '#1f232d'))   # bordo d'attacco
    return out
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
def polys(lst, f=None): return ''.join('<polygon points="' + ' '.join(f'{x:.1f},{y:.1f}' for x, y in pts) + f'" fill="{f(c) if f else c}" stroke="{f(c) if f else c}" stroke-width=".5"/>' for pts, c in lst)
openw = polys(open_wing())
far = polys(open_wing(), dark)
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="14 30 206 172" overflow="visible">{legs}'
  f'<g id="upper" stroke-linejoin="round" stroke-width=".6">'
  f'<g id="wingFar" style="display:none">{far}</g>'
  f'<g id="tail">{tri(TAIL)}</g>{under}{neckfill}<g id="body">{tri(BODY)}</g>'
  f'<g id="head">{tri(HEAD)}{eye}</g>'
  f'<g id="wing">{tri(WING)}</g><g id="wingOpen" style="display:none">{openw}</g></g></svg>')
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'magpie-mascot.svg'), 'w').write(svg)
