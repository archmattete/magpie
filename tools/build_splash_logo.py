import re, sys
src = open('/home/user/magpie/icon.svg').read()
d = re.search(r' d="([^"]+)"', src).group(1)
subs = [x for x in re.split(r'(?=M)', d.strip()) if x]
S = 337.91 / 800
def P(pts): return ' '.join(f'{x*S+2.27:.2f},{y*S-43.24:.2f}' for x, y in pts)
def pt(x, y): return f'{x*S+2.27:.2f} {y*S-43.24:.2f}'
HEAD = [(230,100),(630,90),(630,292),(500,298),(465,290),(445,266),(395,252),(330,258),(250,252)]
WING = [(335,288),(452,276),(565,372),(532,398),(452,394),(400,372),(345,332)]
head_holes = [24,25,26,27,28,29,30,31]
wing_hole = 21
# il corpo resta un po' sotto al collo: niente linea chiara di giunzione
MASK = [(x, y - 5) if (x, y) in [(395,252),(330,258),(250,252)] else (x, y) for x, y in HEAD]
WX, WY = 350, 300      # spalla
HX = 333               # asse della testa
CREAM, INK = '#ecebe6', '#141414'
debug = len(sys.argv) > 1
holes = lambda ids: ''.join(f'<path d="{subs[i]}"/>' for i in ids)
style = '' if debug else f"""<style>
.wing {{ transform-origin: {pt(WX,WY).replace(' ','px ')}px; animation: flap 1.3s .05s ease-in-out both; }}
.head {{ transform-origin: {pt(HX,200).replace(' ','px ')}px; animation: turn 1.3s .05s cubic-bezier(.5,0,.3,1) both; }}
@keyframes flap {{ 0%, 6% {{ transform: none; }} 16% {{ transform: rotate(-12deg); }} 27% {{ transform: none; }} 37% {{ transform: rotate(-12deg); }} 48%, 100% {{ transform: none; }} }}
@keyframes turn {{ 0%, 58% {{ transform: none; }} 76%, 100% {{ transform: scaleX(-1); }} }}
@media (prefers-reduced-motion: reduce) {{ .wing, .head {{ animation: none; }} }}
</style>"""
out = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="2.27 -43.24 337.91 337.91">{style}
<defs><clipPath id="ch"><polygon points="{P(HEAD)}"/></clipPath><clipPath id="cw"><polygon points="{P(WING)}"/></clipPath>
<mask id="nohead"><rect x="0" y="-50" width="345" height="350" fill="#fff"/><polygon points="{P(MASK)}" fill="#000"/></mask>
<path id="all" fill-rule="evenodd" d="{d}"/></defs>
<rect x="2.27" y="-43.24" width="337.91" height="337.91" fill="{CREAM}"/>
<g fill="{INK}" mask="url(#nohead)"><use href="#all"/><path d="{subs[wing_hole]}" stroke="{INK}" stroke-width="1.2"/></g>
<g class="wing"><g fill="{"#f0a" if debug else CREAM}" clip-path="url(#cw)">{holes([wing_hole])}</g><use href="#all" fill="{"#0a0" if debug else INK}" clip-path="url(#cw)"/></g>
<g class="head"><g fill="{"#0af" if debug else CREAM}" clip-path="url(#ch)">{holes(head_holes)}</g><use href="#all" fill="{"#a00" if debug else INK}" clip-path="url(#ch)"/></g>
</svg>'''
open(sys.argv[1] if debug else '/home/user/magpie/splash-logo.svg', 'w').write(out)
