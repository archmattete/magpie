# Icone originali con il tratto di Phosphor (griglia 256, linea 16, estremità tonde), convertite in un solo tracciato pieno
import json, math, re
from shapely.geometry import LineString, Polygon, Point, box
from shapely.affinity import rotate, translate, scale
from shapely.ops import unary_union
W = 8
rr = lambda x, y, w, h, r=10: box(x + r, y + r, x + w - r, y + h - r).buffer(r, quad_segs=8)
line = lambda *p: LineString(p).buffer(W, quad_segs=6)
edge = lambda g: g.exterior.buffer(W, quad_segs=6)
def under(back, *front):   # contorno del dietro, interrotto con un respiro attorno a chi sta davanti
    return back.exterior.difference(unary_union(front).buffer(17)).buffer(W, quad_segs=6)
dia = lambda x, y, a=16, b=22: Polygon([(x, y - b), (x + a, y), (x, y + b), (x - a, y)])
def d(g):
    g = g.simplify(.12); P = g.geoms if hasattr(g, 'geoms') else [g]; f = lambda r: 'M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in list(r.coords)[:-1]) + 'Z'
    return ''.join(f(p.exterior) + ''.join(map(f, p.interiors)) for p in P)
burst = [(math.cos(a) * r, math.sin(a) * r) for i in range(20) for a in [i * math.pi / 10 - math.pi / 2] for r in [[100, 70][i % 2]]]
B = Polygon([(128 + x * 1.06, 124 + y * .94) for x, y in burst])
oval = scale(Point(0, 0).buffer(1, quad_segs=32), 98, 72); oval = translate(oval, 128, 108); tail = Polygon([(84, 160), (62, 222), (132, 178)])
c1 = rotate(rr(42, 36, 108, 162, 12), -14, origin=(96, 117)); c2 = rotate(rr(110, 54, 108, 162, 12), 12, origin=(164, 135))
m = rr(86, 48, 84, 128, 11); L = rotate(m, -24, origin=(128, 236)); R = rotate(m, 24, origin=(128, 236))
I = {
 'comics': {
  'Pagina a vignette': unary_union([edge(rr(44, 32, 168, 192, 12)), line((44, 112), (212, 112)), line((140, 32), (116, 112)), line((104, 112), (128, 224))]),
  'Fumetto': edge(oval.union(tail)),   # scelto dall'utente, senza «!»
  'Esplosione POW': unary_union([edge(B), line((128, 88), (128, 128)), Point(128, 156).buffer(12)]),
  'Vignetta con fumetto': unary_union([edge(rr(36, 40, 184, 176, 12)), edge(rr(92, 72, 100, 56, 24).union(Polygon([(112, 120), (100, 156), (146, 122)]))), line((36, 186), (96, 172), (150, 190), (220, 172))]),
 },
 'cards': {
  'Due carte a ventaglio': unary_union([edge(c1), under(c2, c1), rotate(dia(96, 117, 18, 25), -14, origin=(96, 117)).buffer(3)]),
  'Tre carte a ventaglio': unary_union([edge(m), under(L, m), under(R, m), dia(128, 112).buffer(3)]),
  'Carta con rombo': unary_union([edge(rr(58, 28, 140, 200, 14)), dia(128, 128, 26, 36).exterior.buffer(W)]),
  'Carta da collezione': unary_union([edge(rr(54, 24, 148, 208, 14)), edge(rr(82, 52, 92, 78, 6)), line((86, 164), (170, 164)), line((86, 194), (138, 194))]),
 }}
# Scelte dall'utente: finiscono in icons.js. Uso, dalla radice: python3 tools/icons/originali.py
js = open('icons.js').read()
for k, g in (('fumetti', I['comics']['Fumetto']), ('carte', I['cards']['Due carte a ventaglio'])): js, n = re.subn(rf"(\n  {k}: )'[^']+'", lambda m: f"{m[1]}'{d(g)}'", js); assert n == 1
open('icons.js', 'w').write(js)
