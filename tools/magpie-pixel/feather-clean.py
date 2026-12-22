# pulizia delle viste: via i pixel isolati, gli speroni sottili e il "rumore" di colore
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sh=Image.open('feather-turn.png').convert('RGBA'); OUT=21; N=sh.width//OUT
frames=[]
for k in range(N):
    a=np.array(sh.crop((k*OUT,0,(k+1)*OUT,OUT)))
    m=a[:,:,3]>0
    def nb(m,y,x): return sum(m[y+dy,x+dx] for dy in(-1,0,1) for dx in(-1,0,1) if (dy or dx) and 0<=y+dy<OUT and 0<=x+dx<OUT)
    # rachide: la colonna di pixel scuri in alto a destra va tenuta anche se sottile
    for _ in range(3):
        rm=[(y,x) for y in range(OUT) for x in range(OUT) if m[y,x] and nb(m,y,x)<=1 and not (y<8 and x>12)]
        for y,x in rm: m[y,x]=False
    # apertura morfologica (fuori dal rachide): via le appendici sottili, poi si ridà la forma solo dove c'era la piuma
    if k in (5,6,7,8): m[17:,:9]=False
    if k in (4,8): m[18:,:9]=False   # 112°: via il gambo che pende sotto la punta
    stem=np.zeros_like(m); stem[:8,13:]=True
    er=np.zeros_like(m)
    for y in range(OUT):
        for x in range(OUT):
            if m[y,x] and all(0<=y+dy<OUT and 0<=x+dx<OUT and m[y+dy,x+dx] for dy,dx in((0,1),(1,0),(1,1))): er[y,x]=True
    di=np.zeros_like(m)
    for y in range(OUT):
        for x in range(OUT):
            if er[y,x]:
                for dy,dx in((0,0),(0,1),(1,0),(1,1)): di[y+dy,x+dx]=True
    if k in (6,7,8): m=(di&m)|(stem&m)   # solo nelle viste del retro, dove la coppa fa le appendici
    # componenti piccole staccate
    seen=np.zeros_like(m); comps=[]
    for y in range(OUT):
        for x in range(OUT):
            if m[y,x] and not seen[y,x]:
                st=[(y,x)]; seen[y,x]=1; c=[]
                while st:
                    p=st.pop(); c.append(p)
                    for dy in(-1,0,1):
                        for dx in(-1,0,1):
                            q=(p[0]+dy,p[1]+dx)
                            if 0<=q[0]<OUT and 0<=q[1]<OUT and m[q] and not seen[q]: seen[q]=1; st.append(q)
                comps.append(c)
    big=max(comps,key=len)
    for c in comps:
        if c is not big and (len(c)<5 or k in (6,7,8)):
            for p in c: m[p]=False
    # colore: un pixel diverso da tutti i vicini prende il colore più frequente attorno
    b=a.copy()
    for y in range(OUT):
        for x in range(OUT):
            if not m[y,x]: continue
            cs=[tuple(a[y+dy,x+dx,:3]) for dy in(-1,0,1) for dx in(-1,0,1) if (dy or dx) and 0<=y+dy<OUT and 0<=x+dx<OUT and m[y+dy,x+dx]]
            if len(cs)>=5 and tuple(a[y,x,:3]) not in cs:
                b[y,x,:3]=max(set(cs),key=cs.count)
    b[:,:,3]=np.where(m,255,0)
    frames.append(Image.fromarray(b))
out=Image.new('RGBA',sh.size,(0,0,0,0))
for k,f in enumerate(frames): out.paste(f,(k*OUT,0))
out.save('feather-turn-clean.png')
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20)
Z=9; pv=Image.new('RGBA',(8*(OUT*Z+12)+12,2*(OUT*Z+40)+12),(18,18,22,255)); dr=ImageDraw.Draw(pv)
for k,f in enumerate(frames):
    x=12+(k%8)*(OUT*Z+12); y=12+(k//8)*(OUT*Z+40)
    bb=Image.new('RGBA',(OUT*Z,OUT*Z),(11,11,14,255)); bb.alpha_composite(f.resize((OUT*Z,OUT*Z),Image.NEAREST)); pv.alpha_composite(bb,(x,y+28))
    dr.text((x,y),f'{round(360*k/N)}°',font=font,fill=(220,220,230))
pv.convert('RGB').save('turn-preview-clean.png')
