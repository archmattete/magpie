# Logo della splash a pezzi: base (libri, rametto), gazza > [corpo, ala, collo > testa]
import re, sys
src = open('/home/user/magpie/icon.svg').read()
d = re.search(r' d="([^"]+)"', src).group(1)
subs = [x for x in re.split(r'(?=M)', d.strip()) if x]
S = 337.91 / 800
X = lambda x: x * S + 2.27
Y = lambda y: y * S - 43.24
def P(pts): return ' '.join(f'{X(x):.2f},{Y(y):.2f}' for x, y in pts)
def O(x, y): return f'{X(x):.2f}px {Y(y):.2f}px'
CREAM, INK = '#ecebe6', '#141414'
BIRD = [(240,90),(650,80),(700,480),(700,570),(600,570),(540,512),(528,489),(424,489),(419,496),(300,496),(285,440),(258,330),(238,250)]
HEAD = [(230,100),(630,90),(630,292),(500,298),(465,290),(445,266),(395,252),(330,258),(250,252)]
HEADM = [(x, y - 2) if (x, y) in [(395,252),(330,258),(250,252)] else (x, y) for x, y in HEAD]
NECK = [(245,249),(330,255),(396,249),(425,252),(430,282),(335,289),(255,300)]
WING = [(335,288),(452,276),(565,372),(532,398),(452,394),(400,372),(345,332)]
head_holes, wing_hole = [24,25,26,27,28,29,30,31], 21
holes = lambda ids, fill: f'<g fill="{fill}">' + ''.join(f'<path d="{subs[i]}"/>' for i in ids) + '</g>'

def svg(css):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="2.27 -43.24 337.91 337.91"><style>{css}
@media (prefers-reduced-motion: reduce) {{ * {{ animation: none !important; }} }}</style>
<defs><path id="all" fill-rule="evenodd" d="{d}"/>
<clipPath id="cb"><polygon points="{P(BIRD)}"/></clipPath><clipPath id="ch"><polygon points="{P(HEAD)}"/></clipPath>
<clipPath id="cn"><polygon points="{P(NECK)}"/></clipPath><clipPath id="cw"><polygon points="{P(WING)}"/></clipPath>
<mask id="nobird"><rect x="0" y="-50" width="345" height="350" fill="#fff"/><polygon points="{P([(x, y - .8) if y in (489, 496) else (x, y) for x, y in BIRD])}" fill="#000"/></mask>
<mask id="nohead"><rect x="0" y="-50" width="345" height="350" fill="#fff"/><polygon points="{P(HEADM)}" fill="#000"/></mask></defs>
<rect x="2.27" y="-43.24" width="337.91" height="337.91" fill="{CREAM}"/>
<use href="#all" fill="{INK}" mask="url(#nobird)"/>
<g class="bird">
 <g clip-path="url(#cb)"><g mask="url(#nohead)"><use href="#all" fill="{INK}"/><path d="{subs[wing_hole]}" fill="{INK}" stroke="{INK}" stroke-width="1.2"/></g></g>
 <g class="wing"><g clip-path="url(#cw)">{holes([wing_hole], CREAM)}</g><use href="#all" fill="{INK}" clip-path="url(#cw)"/></g>
 <g class="neck"><use href="#all" fill="{INK}" clip-path="url(#cn)"/>
  <g class="head"><g clip-path="url(#ch)">{holes(head_holes, CREAM)}</g><use href="#all" fill="{INK}" clip-path="url(#ch)"/></g></g>
</g></svg>'''

FEET, SHOULDER, NECKP, HEADP = O(375,490), O(350,300), O(335,300), O(330,262)
# A) due battiti d'ala lenti (il corpo si solleva appena), poi la testa si inclina e si gira un poco
A = f'''
.bird {{ transform-origin: {FEET}; animation: body 2.6s .05s ease-in-out both; }}
.wing {{ transform-origin: {SHOULDER}; animation: flap 2.6s .05s ease-in-out both; }}
.neck {{ transform-origin: {NECKP}; animation: neck 2.6s .05s ease-in-out both; }}
.head {{ transform-origin: {HEADP}; animation: head 2.6s .05s ease-in-out both; }}
@keyframes flap {{ 0%, 5% {{ transform: none; }} 17% {{ transform: rotate(-10deg); }} 29% {{ transform: rotate(1deg); }} 41% {{ transform: rotate(-10deg); }} 53%, 100% {{ transform: none; }} }}
@keyframes body {{ 0%, 5% {{ transform: none; }} 17% {{ transform: rotate(-1deg); }} 29% {{ transform: none; }} 41% {{ transform: rotate(-1deg); }} 53%, 100% {{ transform: none; }} }}
@keyframes neck {{ 0%, 52% {{ transform: none; }} 70%, 84% {{ transform: rotate(-3deg); }} 100% {{ transform: rotate(-1.5deg); }} }}
@keyframes head {{ 0%, 52% {{ transform: none; }} 70% {{ transform: rotate(-7deg) scaleX(.94); }} 84% {{ transform: rotate(-5deg) scaleX(.9); }} 100% {{ transform: rotate(-3deg) scaleX(.95); }} }}
'''
# B) entra in volo da destra e si posa sui libri
B = f'''
.bird {{ transform-origin: {FEET}; animation: fly 2.4s .05s both; }}
.wing {{ transform-origin: {SHOULDER}; animation: beat 2.4s .05s linear both; }}
.head {{ transform-origin: {HEADP}; animation: look 2.4s .05s ease-in-out both; }}
@keyframes fly {{
  0% {{ transform: translate(260px, -70px) rotate(-12deg) scale(.92); animation-timing-function: cubic-bezier(.2,.4,.4,1); }}
  62% {{ transform: translate(8px, -10px) rotate(-6deg) scale(1); animation-timing-function: ease-in; }}
  74% {{ transform: translate(0, 0) scale(1.03, .95); animation-timing-function: ease-out; }}
  84% {{ transform: translate(0, -2px) scale(.99, 1.02); }}
  92%, 100% {{ transform: none; }} }}
@keyframes beat {{
  0% {{ transform: rotate(-55deg); }} 7% {{ transform: rotate(14deg); }} 14% {{ transform: rotate(-55deg); }} 21% {{ transform: rotate(14deg); }}
  28% {{ transform: rotate(-55deg); }} 35% {{ transform: rotate(14deg); }} 42% {{ transform: rotate(-50deg); }} 50% {{ transform: rotate(12deg); }}
  58% {{ transform: rotate(-40deg); }} 68% {{ transform: rotate(6deg); }} 78% {{ transform: rotate(-10deg); }} 88%, 100% {{ transform: none; }} }}
@keyframes look {{ 0%, 70% {{ transform: rotate(6deg); }} 85% {{ transform: rotate(-3deg); }} 100% {{ transform: none; }} }}
'''
open('/home/user/magpie/splash-logo.svg', 'w').write(svg(A))
open('/home/user/magpie/splash-logo-fly.svg', 'w').write(svg(B))
