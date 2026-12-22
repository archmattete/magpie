# turnaround della piuma: la piuma a pixel diventa un foglio curvo in 3D che ruota sull'asse verticale;
# ogni vista è ridisegnata a pixel (21×21, 15% più piccola) con la palette della gazza
import math
from PIL import Image, ImageDraw, ImageFont
src=Image.open('feather_magpie.png').convert('RGBA'); SW,SH=src.size
def hx(h): return tuple(int(h[i:i+2],16) for i in (1,3,5))
RAMP=[hx(c) for c in ['#56596d','#7275a6','#9092a9','#b4b7c6','#d0d3da','#e5e7ed','#ffffff']]
def idx(c): return min(range(len(RAMP)),key=lambda k:sum((RAMP[k][i]-c[i])**2 for i in range(3)))
N=16; OUT=21; S=8; sc=OUT/SW*S   # pixel sorgente -> pixel ad alta risoluzione
pts=[]
for j in range(SH):
    for i in range(SW):
        c=src.getpixel((i,j))
        if c[3]>128:
            x=i-SW/2+.5; y=j-SH/2+.5
            z=3.2*(1-(x/12.5)**2)+1.2*(y/12.5)   # foglio incurvato: piuma a coppa
            pts.append((x,y,z,idx(c[:3])))
frames=[]
for k in range(N):
    phi=2*math.pi*k/N; c,s=math.cos(phi),math.sin(phi)
    im=Image.new('RGBA',(OUT*S,OUT*S),(0,0,0,0)); d=ImageDraw.Draw(im)
    quads=[]
    for x,y,z,ci in pts:
        xs=[]; 
        for dx in(-.5,.5):
            X=(x+dx)*c+z*s; xs.append(X)
        zr=-x*s+z*c
        front=c>=0
        # retro un po' più scuro; luce che cala quando la piuma è di taglio
        t=ci if front else max(0,ci-2)
        t=max(0,min(len(RAMP)-1,round(t-(1-abs(c))*1.2)))
        quads.append((zr,min(xs),max(xs),y,RAMP[t]))
    quads.sort(key=lambda q:q[0])
    for zr,x0,x1,y,col in quads:
        w=max(x1-x0,.55)   # di taglio resta almeno una sottile linea
        cx=(x0+x1)/2
        d.rectangle([(OUT/2+(cx-w/2)*OUT/SW)*S,(OUT/2+(y-.5)*OUT/SW)*S,(OUT/2+(cx+w/2)*OUT/SW)*S-1,(OUT/2+(y+.5)*OUT/SW)*S-1],fill=col+(255,))
    # ridotta a pixel: colore più frequente in ogni blocco
    out=Image.new('RGBA',(OUT,OUT),(0,0,0,0)); px=im.load()
    for yy in range(OUT):
        for xx in range(OUT):
            cnt={}; tot=0
            for b in range(S):
                for a in range(S):
                    p=px[xx*S+a,yy*S+b]
                    if p[3]: cnt[p[:3]]=cnt.get(p[:3],0)+1; tot+=1
            if tot>=S*S*.4: out.putpixel((xx,yy),max(cnt,key=cnt.get)+(255,))
    frames.append(out)
sheet=Image.new('RGBA',(OUT*N,OUT),(0,0,0,0))
for k,f in enumerate(frames): sheet.paste(f,(k*OUT,0))
sheet.save('feather-turn.png')
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20)
Z=9; pv=Image.new('RGBA',(8*(OUT*Z+12)+12,2*(OUT*Z+40)+12),(18,18,22,255)); dr=ImageDraw.Draw(pv)
for k,f in enumerate(frames):
    x=12+(k%8)*(OUT*Z+12); y=12+(k//8)*(OUT*Z+40)
    b=Image.new('RGBA',(OUT*Z,OUT*Z),(11,11,14,255)); b.alpha_composite(f.resize((OUT*Z,OUT*Z),Image.NEAREST)); pv.alpha_composite(b,(x,y+28))
    dr.text((x,y),f'{round(360*k/N)}°',font=font,fill=(220,220,230))
pv.convert('RGB').save('turn-preview.png'); print(sheet.size)
