from PIL import Image
import math, os
S=6                                   # pixel d'arte → 3 pixel del video (1,5 px CSS)
bg=Image.open('../../thief/fr/f0001.png').convert('RGB').crop((0,120,824,760))
GROUND=342-120                        # bordo superiore della scheda del valore
SPR={n:Image.open(f'px/{n}.png') for n in ['stand','blink','tail','crouch','hop','peck','up','mid','down']}
SPR={k:v.resize((v.width*S,v.height*S),Image.NEAREST) for k,v in SPR.items()}
FEET=round((149+60)*37/240)   # piedi del modello (y=149) nella griglia di 96 pixel
cache={}
def spr(key, fn):
    if key not in cache: cache[key]=pix.img(fn(),S)
    return cache[key]
def stand(blink=False, tail=0, crouch=0, peck=0, hop=False):
    return SPR['blink' if blink else 'tail' if tail else 'crouch' if crouch else 'peck' if peck else 'hop' if hop else 'stand']
fly=lambda f: SPR[{1:'up',.35:'mid',-.8:'down'}[f]]
FLAP=[1,.35,-.8,.35]
FPS=15; frames=[]
def snap(v): return int(round(v/S))*S
def lerp(a,b,u): return a+(b-a)*u
LX=430                                 # dove atterra (x del bordo sinistro dello sprite)
def at(t):
    # restituisce (sprite, x, y dello spigolo alto dello sprite, ombra 0..1)
    gy=GROUND-FEET*S
    if t<2.0:                          # arriva in volo, a ondate
        u=t/2.0; e=1-(1-u)**2
        x=lerp(860,LX,e); y=lerp(gy-170,gy,1-(1-u)**1.6)-18*math.sin(math.pi*2*u)*(1-u)
        n=int(t*FPS)
        glide = .35<u<.5
        f = .35 if glide else FLAP[n%4]
        if u>.85: f=FLAP[(n//1)%2]       # frenata: battiti brevi
        return fly(f), x, y, u
    if t<2.13: return stand(crouch=2), LX, gy, 1
    if t<3.0:
        return stand(blink=2.53<t<2.66), LX, gy, 1
    # due saltelli verso sinistra
    for i,t0 in enumerate((3.0,3.6)):
        if t0<=t<t0+.5:
            k=t-t0; x0=LX-i*42
            if k<.07: return stand(crouch=2), x0, gy, 1
            if k<.37:
                u=(k-.07)/.3; return stand(hop=True), x0-42*u, gy-30*4*u*(1-u), 1-.5*4*u*(1-u)
            return stand(crouch=1 if k<.44 else 0, tail=2 if k<.5 else 0), x0-42, gy, 1
    X=LX-84
    if t<4.1: return stand(), X, gy, 1
    if t<4.9:                          # scodinzola
        return stand(tail=2 if int((t-4.1)*FPS)%3==0 else 0, blink=4.6<t<4.7), X, gy, 1
    if t<5.35:                         # guarda giù e becca
        k=t-4.9; return stand(peck=4 if (.1<k<.22 or .3<k<.4) else 0), X, gy, 1
    if t<5.8: return stand(), X, gy, 1
    if t<5.93: return stand(crouch=2), X, gy, 1
    u=(t-5.93)/1.8; n=int(t*FPS)
    x=lerp(X,-200,u**1.4); y=lerp(gy,gy-300,u**1.1)-14*math.sin(math.pi*u)
    return fly(FLAP[n%4]), x, y, max(0,1-u*3)
T=7.8
for i in range(int(T*FPS)):
    t=i/FPS; s,x,y,sh=at(t); fr=bg.copy()
    if sh>0:   # ombra a pixel
        w=int(10*sh+4)*S; sx=snap(x+13*S-w/2); o=Image.new('RGBA',(w,S*2),(0,0,0,int(140*sh))); fr.paste(o,(sx,GROUND-S),o)
    fr.paste(s,(snap(x),snap(y)),s); frames.append(fr)
os.makedirs('anim',exist_ok=True)
for i,f in enumerate(frames): f.save(f'anim/a{i:04d}.png')
print(len(frames))
