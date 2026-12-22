# low poly → pixel art: blocchi 8x8, palette comune di 18 colori, colore = il più frequente nel blocco, contorno automatico
from PIL import Image
from collections import Counter
import sys
SS=8; NAMES=['stand','blink','tail','crouch','hop','peck','up','mid','down','walk1','walk2','front','fblink','ftiltL','ftiltR','ftiltR2']
big={n:Image.open(f'big_{n}.png').convert('RGBA') for n in NAMES}
# palette comune
w,h=big['stand'].size
strip=Image.new('RGB',(w*len(NAMES),h),(0,0,0))
masks=[]
for i,n in enumerate(NAMES):
    im=big[n]; bgc=Image.new('RGB',im.size,(0,0,0)); bgc.paste(im,(0,0),im); strip.paste(bgc,(i*w,0))
q=strip.quantize(colors=22,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE)
pal=q.getpalette()[:66]; PAL=[tuple(pal[i:i+3]) for i in range(0,66,3)]
OUT=(46,52,74); RIM=(96,108,140)
def pixelize(n):
    im=big[n]; W,H=im.size[0]//SS, im.size[1]//SS
    qi=q.crop((NAMES.index(n)*w,0,NAMES.index(n)*w+w,h)).load(); a=im.getchannel('A').load()
    grid=[[None]*W for _ in range(H)]; px=im.load(); best=(0,None); eyes=[]
    for by in range(H):
        for bx in range(W):
            c=Counter(); cov=0
            for y in range(by*SS,by*SS+SS):
                for x in range(bx*SS,bx*SS+SS):
                    if a[x,y]>128: cov+=1; c[qi[x,y]]+=1
            mk=Counter()
            for y in range(by*SS,by*SS+SS):
                for x in range(bx*SS,bx*SS+SS):
                    r,g,b,al=px[x,y]
                    if al>128 and r>200 and b>200 and g<80: mk['eye']+=1
                    if al>128 and g>200 and r<80 and b<80: mk['hi']+=1
                    if al>100 and r>200 and g>200 and b<80: mk['beak']+=1
                    if al>100 and g>200 and b>200 and r<80: mk['leg']+=1
            if mk['leg']>8: grid[by][bx]=(58,60,76); continue
            if mk['beak']>14: grid[by][bx]=(104,106,124); continue
            if mk['eye']+mk['hi']>3: eyes.append((mk['eye']+mk['hi'],(bx,by)))
            if mk['eye']+mk['hi']>best[0]: best=(mk['eye']+mk['hi'],(bx,by))
            mk.clear()
            if mk['hi']>14: grid[by][bx]=(250,250,252)
            elif mk['eye']+mk['hi']>20: grid[by][bx]=(6,6,10)
            elif cov>SS*SS*.42:
                col=PAL[c.most_common(1)[0][0]]
                if col[0]>200 and col[2]>200 and col[1]<80 or col[1]>200 and col[0]<80 or col[0]>200 and col[1]>200 and col[2]<80: col=(14,14,20)
                grid[by][bx]=col
    if n.startswith('f') and n!='fblink' and eyes:
        mx=sum(e[1][0] for e in eyes)/len(eyes)
        for side in (0,1):
            cand=[(c,xy) for c,xy in eyes if (xy[0]<mx)==(side==0)]
            if cand: c,(bx,by)=max(cand); grid[by][bx]=(236,238,244)
    elif best[1] and n not in ('blink','fblink'): grid[best[1][1]][best[1][0]]=(236,238,244)
    out=[r[:] for r in grid]
    for y in range(H):
        for x in range(W):
            if grid[y][x] is None and any(0<=y+dy<H and 0<=x+dx<W and grid[y+dy][x+dx] is not None for dx,dy in ((1,0),(-1,0),(0,1),(0,-1))): out[y][x]=OUT
    for y in range(1,H):
        for x in range(W):
            if grid[y][x] is not None and grid[y-1][x] is None:
                c=grid[y][x]; out[y][x]=tuple(min(255,int(v*1.25+14)) for v in c)
    img=Image.new('RGBA',(W,H),(0,0,0,0))
    for y in range(H):
        for x in range(W):
            if out[y][x]: img.putpixel((x,y),out[y][x]+(255,))
    return img
import os; os.makedirs('px',exist_ok=True)
for n in NAMES: pixelize(n).save(f'px/{n}.png')
# foglio di prova
S=14; ims=[Image.open(f'px/{n}.png') for n in NAMES]
bb=None
for im in ims:
    b=im.getbbox(); bb=b if not bb else (min(bb[0],b[0]),min(bb[1],b[1]),max(bb[2],b[2]),max(bb[3],b[3]))
ims=[im.crop(bb).resize(((bb[2]-bb[0])*S,(bb[3]-bb[1])*S),Image.NEAREST) for im in ims]
cols=3; cw=ims[0].width+30; ch=ims[0].height+30
sh=Image.new('RGB',(cw*cols+30,ch*3+30),(8,8,10))
for i,im in enumerate(ims): sh.paste(im,(30+(i%cols)*cw,30+(i//cols)*ch),im)
sh.save('px_sheet.png'); print(bb, ims[0].size)
