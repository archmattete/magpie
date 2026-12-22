# gazza vista di fronte, low poly, stesse coordinate del modello di profilo (piedi a y=149)
def tri(pts,c): return '<polygon points="'+' '.join(f'{x},{y}' for x,y in pts)+f'" fill="{c}" stroke="{c}" stroke-width=".6" stroke-linejoin="round"/>'
P=dict(t=(120,36),tl=(102,43),tr=(138,43),l=(97,59),r=(143,59),bl=(104,76),br=(136,76),b=(120,82),c=(120,56))
H=[('t','tl','c','#515164'),('t','c','tr','#34506e'),('tl','l','c','#3c3c4a'),('tr','c','r','#2a2a36'),('l','bl','c','#2e2e38'),('r','c','br','#22222a'),('bl','b','c','#1a1a21'),('br','c','b','#17171d')]
head=''.join(tri([P[a],P[b],P[c]],col) for a,b,c,col in H)
head+=tri([(113,63),(127,63),(120,79)],'#ffff00')            # becco verso di noi (segnato, diventa grigio)
head+='<circle cx="105" cy="58" r="4.3" fill="#ff00ff"/><circle cx="135" cy="58" r="4.3" fill="#ff00ff"/>'
head+='<circle cx="106" cy="56.6" r="1.8" fill="#00ff00"/><circle cx="136" cy="56.6" r="1.8" fill="#00ff00"/>'
body=''.join([
 tri([(96,80),(144,80),(120,96)],'#1f1f27'), tri([(96,80),(120,96),(93,104)],'#18181f'), tri([(144,80),(147,104),(120,96)],'#22222a'),
 tri([(93,104),(120,96),(120,112)],'#1a1a21'), tri([(147,104),(120,112),(120,96)],'#1f1f27'),
 tri([(93,104),(120,112),(100,132)],'#e4e6ec'), tri([(147,104),(140,132),(120,112)],'#cfd2db'),
 tri([(100,132),(120,112),(120,139)],'#eeeff3'), tri([(140,132),(120,139),(120,112)],'#dcdee6'),
 # ali ai lati, con la macchia bianca della spalla
 tri([(84,84),(96,80),(93,104)],'#2c6a92'), tri([(84,84),(93,104),(86,124)],'#22567c'), tri([(93,104),(100,132),(86,124)],'#1d3f5e'),
 tri([(84,86),(95,82),(92,97)],'#f7f7fa'),
 tri([(156,84),(147,104),(144,80)],'#3a9cc8'), tri([(156,84),(154,124),(147,104)],'#2a86a8'), tri([(147,104),(154,124),(140,132)],'#1d3f5e'),
 tri([(156,86),(148,97),(145,82)],'#e4e6ec'),
])
tail=tri([(115,126),(126,126),(141,174),(132,178)],"#2c3d58")+tri([(136,162),(141,174),(132,178),(130,168)],"#3a9cc8")
legs=('<g stroke="#00ffff" stroke-width="3.4" stroke-linecap="round" fill="none">'
      '<path d="M112 136L111 149M105 150L117 150"/><path d="M128 136L129 149M123 150L135 150"/></g>')
svg=(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -60 240 270">{tail}{legs}<g id="fbody" transform="translate(120 0) scale(.84 1) translate(-120 0)">{body}</g>'
     f'<g id="fhead">{head}</g></svg>')
open('front.svg','w').write(svg)
