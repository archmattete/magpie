import numpy as np
from PIL import Image
hx=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)])
R=np.array([hx(c) for c in ['#56596d','#7275a6','#9092a9','#b4b7c6','#d0d3da','#e5e7ed','#ffffff']])
P=np.array([hx(c) for c in ['#26556f','#2b7998','#3d7898','#43a5cc','#62a4b6','#88dbf1','#d8f4ff']])
def frames(p): im=Image.open(p).convert('RGBA'); return [np.array(im.crop((k*21,0,k*21+21,21))) for k in range(16)]
def clean(a):
    m=a[:,:,3]>128
    # tiene solo il pezzo più grande, poi toglie speroni e pixel di colore isolato
    seen=np.zeros_like(m); best=None
    for y,x in zip(*np.where(m)):
        if seen[y,x]: continue
        st=[(y,x)]; g=[(y,x)]; seen[y,x]=True
        while st:
            b,c=st.pop()
            for i in(-1,0,1):
                for j in(-1,0,1):
                    q=(b+i,c+j)
                    if 0<=q[0]<21 and 0<=q[1]<21 and m[q] and not seen[q]: seen[q]=True; st.append(q); g.append(q)
        if best is None or len(g)>len(best): best=g
    o=np.zeros_like(a)
    for q in best: o[q]=a[q]
    src=o.copy(); lev=lambda c:int(np.argmin(((R-c)**2).sum(1)))
    for y,x in best:
        n=[lev(src[y+i,x+j,:3]) for i in(-1,0,1) for j in(-1,0,1) if (i or j) and 0<=y+i<21 and 0<=x+j<21 and src[y+i,x+j,3]>128]
        if len(n)>=4 and lev(src[y,x,:3]) not in n: o[y,x,:3]=R[int(np.median(n))]
    return o
def col(a):
    o=a.copy()
    for y,x in zip(*np.where(a[:,:,3]>0)): o[y,x,:3]=P[int(np.argmin(((R-a[y,x,:3].astype(int))**2).sum(1)))]
    return o
now=frames('/home/user/collezioni/magpie-feather.png')
def cut(fs,spec):   # via gli speroni che pendono sotto la punta
    for k,(y,x) in spec.items(): fs[k]=fs[k].copy(); fs[k][y:,x:]=0
    return fs
S={'1':now,'2':[f[:,::-1] for f in now],'3':[clean(f) for f in cut(frames('feather-v2.png'),{5:(18,0),6:(18,8)})],'4':[clean(f) for f in cut(frames('feather-v3.png'),{4:(15,0),5:(15,0),6:(15,0),7:(15,0)})]}
for k,v in S.items(): Image.fromarray(np.concatenate([col(f) for f in v],1)).save(f'blue/{k}.png')
Z=5; o=Image.new('RGBA',(8*34*Z,5*2*34*Z),(18,18,24,255))
for i in range(5):
    im=Image.open(f'blue/{i+1}.png'); s=im.height
    for k in range(16): f=im.crop((k*s,0,k*s+s,s)).resize((s*Z,s*Z),Image.NEAREST); o.alpha_composite(f,((k%8)*34*Z,(i*2+k//8)*34*Z))
o.convert('RGB').save('blue/check.png')
