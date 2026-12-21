# Genera magpie-lowpoly.svg: gazza low poly originale (triangoli piatti, palette MAGPIE). Uso: python3 tools/build_lowpoly_magpie.py
import sys
# gazza low poly originale. Luce dall'alto a sinistra; i neri sono grigi-blu scuri per staccarsi dal fondo #060606
P = dict(
 bt=(20,62), bu=(42,53), bd=(43,64), bm=(32,59),
 fh=(48,44), cr=(60,36), hb=(76,42), np=(86,58), th=(54,78), ey=(60,53), ch=(47,69),
 nk=(72,70), br=(62,96), sh=(92,74), ub=(106,70), mb=(124,82),
 b1=(74,112), b2=(88,126), b3=(104,130), vt=(118,124),
 sp1=(96,84), sp2=(116,90), sp3=(102,104),
 w1=(126,98), w2=(142,108), wt=(156,120), w3=(130,116), w4=(114,114),
 tb=(134,108), tb2=(126,122),
 t4=(168,146), t1=(184,154), t2=(214,190), t3=(204,196), t5=(176,166),
)
T = [
 ('bt','bu','bm','#4a4a58'),('bt','bm','bd','#24242c'),('bu','bd','bm','#33333d'),
 ('bu','fh','ey','#3c3c4a'),('fh','cr','ey','#515164'),('cr','hb','ey','#34506e'),('hb','np','ey','#2a2a36'),
 ('bu','ey','bd','#2e2e38'),('bd','ey','ch','#22222a'),('ch','ey','th','#1a1a21'),('ey','np','nk','#24242e'),('ey','nk','th','#17171d'),
 ('th','nk','br','#1f1f27'),('nk','np','sh','#2b2b37'),('nk','sh','br','#18181f'),
 ('np','hb','ub','#3a4f6e'),('np','ub','sh','#262a38'),('ub','mb','sp2','#2c3d58'),('ub','sp2','sh','#1f2532'),
 ('br','sh','b1','#cfd2db'),('b1','sh','sp3','#eeeff3'),('b1','sp3','b2','#dcdee6'),('b2','sp3','b3','#c3c7d2'),('b3','sp3','w4','#aab0bf'),('b3','w4','vt','#8f96a8'),
 ('sh','sp1','sp3','#f7f7fa'),('sh','sp2','sp1','#e4e6ec'),('sp1','sp2','sp3','#d0d3dc'),
 ('sp2','mb','w1','#2c6a92'),('sp2','w1','w4','#3a9cc8'),('sp3','sp2','w4','#22567c'),('w1','mb','tb','#5a3f7e'),('w1','tb','w2','#33608f'),
 ('w4','w1','w3','#2a86a8'),('w1','w2','w3','#2f4d7a'),('w3','w2','wt','#5fae70'),('w4','w3','vt','#1d3f5e'),('w3','wt','tb2','#24503e'),('w3','tb2','vt','#1a2a3a'),
 ('tb','t4','w2','#3f7a5a'),('w2','t4','wt','#2a5240'),('tb','t1','t4','#6a4a92'),('t4','t1','t5','#8a5aa6'),('t1','t2','t5','#3a9cc8'),('t5','t2','t3','#2c6a92'),('wt','t4','t5','#34436a'),('tb2','wt','t5','#253247'),('tb2','t5','t3','#1a2230'),
]
def tri(lst):
  return ''.join(f'<path d="M{P[a][0]} {P[a][1]}L{P[b][0]} {P[b][1]}L{P[c][0]} {P[c][1]}Z" fill="{col}" stroke="{col}"/>' for a,b,c,col in lst)
legs='<g stroke="#2a2a33" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M94 124L91 148M88 149L99 149"/><path d="M106 128L108 148M103 149L115 149"/></g>'
eye='<circle cx="60" cy="53" r="3.3" fill="#08080a"/><circle cx="61.2" cy="51.9" r="1.2" fill="#fff"/>'
twig='<path d="M66 152L88 149L126 150L150 156L124 154L90 154Z" fill="#3b3434"/><path d="M66 152L90 154L124 154L150 156L126 158L88 157Z" fill="#272224"/><path d="M126 150L140 140L134 151Z" fill="#3b3434"/><path d="M140 140L146 136L144 142Z" fill="#5fae70"/>'
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="14 30 206 172">{twig}{legs}<g stroke-linejoin="round" stroke-width=".6">{tri([t for t in T if 't' not in (t[0][0]+t[1][0]+t[2][0])])}<g id="tail" style="transform-origin:134px 108px;transform-box:view-box">{tri([t for t in T if 't' in (t[0][0]+t[1][0]+t[2][0])])}</g></g><g id="eye" style="transform-origin:60px 53px;transform-box:view-box">{eye}</g></svg>'
open(__import__('os').path.join(__import__('os').path.dirname(__file__),'..','magpie-lowpoly.svg'),'w').write(svg)
