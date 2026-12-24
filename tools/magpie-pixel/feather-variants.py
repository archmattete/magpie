# varianti della piuma in angolature diverse: lo stesso turnaround di feather-turn.py, ma con la piuma ruotata nel piano (ROT),
# inclinata verso la camera (PITCH) o specchiata (MIR). Uso: python3 feather-variants.py ROT PITCH MIR nome
# (quinto argomento 'straight': la stessa piuma ma dritta)
# turnaround 3D della piuma: ruota attorno al proprio rachide (l'asse lungo), come fa una piuma vera.
# Le barbe sono incurvate a coppa ai due lati del rachide: di taglio si vede il loro arco, non una linea piatta.
# Proiezione prospettica, z-buffer e luce in base alla normale, poi riduzione a pixel 21×21 con la palette gazza.
import math, sys, numpy as np
ROT, PITCH, MIR, NAME = float(sys.argv[1]), float(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
STRAIGHT = len(sys.argv) > 5 and sys.argv[5] == 'straight'   # piuma dritta: il rachide diventa una linea, senza la curva
cr, sr = math.cos(math.radians(ROT)), math.sin(math.radians(ROT)); cp, spp = math.cos(math.radians(PITCH)), math.sin(math.radians(PITCH)); SC = .84
from PIL import Image, ImageDraw, ImageFont
import os
src=Image.open(os.environ.get('SRC', 'feather_magpie.png')).convert('RGBA'); SW,SH=src.size   # SRC: un altro disegno di partenza
def hx(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)])
RAMP=[hx(c) for c in ['#56596d','#7275a6','#9092a9','#b4b7c6','#d0d3da','#e5e7ed','#ffffff']]
def idx(c): return int(np.argmin([((r-np.array(c[:3]))**2).sum() for r in RAMP]))
P=[(i-SW/2+.5,j-SH/2+.5,idx(src.getpixel((i,j)))) for j in range(SH) for i in range(SW) if src.getpixel((i,j))[3]>128]
xy=np.array([(p[0],p[1]) for p in P]); c0=xy.mean(0); C=np.cov((xy-c0).T); w,v=np.linalg.eigh(C)
u=v[:,1]; n=np.array([-u[1],u[0]])           # u: asse lungo, n: di traverso
A=(xy-c0)@u; B=(xy-c0)@n
# rachide: centro delle barbe per ogni fetta lungo l'asse, levigato
bins=np.round(A).astype(int); sh={}
for a in np.unique(bins):
    m=bins==a; sh[a]=(B[m].min()+B[m].max())/2
ks=sorted(sh); arr=np.array([sh[k] for k in ks]); sm=np.convolve(np.pad(arr,3,mode='edge'),np.ones(7)/7,'valid'); shaft=dict(zip(ks,sm))
half={}
for a in np.unique(bins):
    m=bins==a; half[a]=max(1.0,(B[m].max()-B[m].min())/2)
CUP=.55   # profondità della coppa ai bordi, rispetto alla mezza larghezza
N=16; OUT=21; HR=8; R=OUT*HR; scale=OUT/SW*HR*1.0; D=60.0  # distanza della camera (prospettiva)
L=np.array([-.35,-.55,.76]); L/=np.linalg.norm(L)
frames=[]
for k in range(N):
    th=2*math.pi*k/N; ct,st=math.cos(th),math.sin(th)
    zb=np.full((R,R),-1e9); col=np.zeros((R,R),int)-1
    for (x,y,ci),a,b in zip(P,A,B):
        ab=int(round(a)); s0=shaft.get(ab,0); hw=half.get(ab,1)
        for sa in np.linspace(-.375,.375,4):
            for sb in np.linspace(-.375,.375,4):
                aa=a+sa; bb=b+sb; r=bb-s0                      # distanza dal rachide
                z=CUP*hw*(r/hw)**2                               # barbe a coppa
                dz=2*CUP*r/hw                                    # pendenza della coppa
                # rotazione attorno all'asse u (il rachide resta al suo posto)
                r2=r*ct-z*st; z2=r*st+z*ct
                bb2=(0 if STRAIGHT else s0)+r2
                aa2=aa*cp; zz=z2+aa*spp                           # inclinata verso la camera
                p2=c0+aa2*u+bb2*n
                f=D/(D-zz)                                       # prospettiva
                X0=(p2[0]-c0[0])*f*SC; Y0=(p2[1]-c0[1])*f*SC
                if MIR: X0=-X0
                X=X0*cr-Y0*sr; Y=X0*sr+Y0*cr                     # ruotata nel piano
                px=int((OUT/2+X*OUT/SW)*HR); py=int((OUT/2+Y*OUT/SW)*HR)
                for qx in range(px,px+2):
                    for qy in range(py,py+2):
                        if 0<=qx<R and 0<=qy<R and zz>zb[qy,qx]:
                            # normale: (-dz,0,1) nel sistema (r,z), ruotata
                            nr,nz=-dz,1.0; nr2=nr*ct-nz*st; nz2=nr*st+nz*ct
                            N3=nr2*n[0],nr2*n[1],nz2; nl=math.sqrt(sum(t*t for t in N3))
                            lam=abs(sum(N3[i]*L[i] for i in range(3))/nl)
                            back=nz2<0
                            t=ci+round((lam-.75)*3)-(1 if back else 0)
                            zb[qy,qx]=zz; col[qy,qx]=max(0,min(6,t))
    out=Image.new('RGBA',(OUT,OUT),(0,0,0,0))
    for yy in range(OUT):
        for xx in range(OUT):
            blk=col[yy*HR:(yy+1)*HR,xx*HR:(xx+1)*HR].ravel(); blk=blk[blk>=0]
            if len(blk)>=HR*HR*.35:
                t=int(np.bincount(blk).argmax()); out.putpixel((xx,yy),tuple(int(c) for c in RAMP[t])+(255,))
    frames.append(out)
sheet=Image.new('RGBA',(OUT*N,OUT),(0,0,0,0))
for k,f in enumerate(frames): sheet.paste(f,(k*OUT,0))
# pulizia leggera: via i pixel isolati
import numpy as _np
a=_np.array(sheet); m=a[:,:,3]>0
for _ in range(2):
    for y in range(OUT):
        for x in range(OUT*N):
            if m[y,x] and sum(m[y+dy,x+dx] for dy in(-1,0,1) for dx in(-1,0,1) if (dy or dx) and 0<=y+dy<OUT and 0<=x+dx<OUT*N and (x+dx)//OUT==x//OUT)<=1: m[y,x]=False
a[~m]=0; sheet=Image.fromarray(a)
sheet.save(f'feather-{NAME}.png'); frames=[sheet.crop((k*OUT,0,(k+1)*OUT,OUT)) for k in range(N)]
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20)
Z=9; pv=Image.new('RGBA',(8*(OUT*Z+12)+12,2*(OUT*Z+40)+12),(18,18,22,255)); dr=ImageDraw.Draw(pv)
for k,f in enumerate(frames):
    x=12+(k%8)*(OUT*Z+12); y=12+(k//8)*(OUT*Z+40)
    b=Image.new('RGBA',(OUT*Z,OUT*Z),(11,11,14,255)); b.alpha_composite(f.resize((OUT*Z,OUT*Z),Image.NEAREST)); pv.alpha_composite(b,(x,y+28))
    dr.text((x,y),f'{round(360*k/N)}°',font=font,fill=(220,220,230))
pv.convert('RGB').save(f'preview-{NAME}.png'); print('ok', u)
