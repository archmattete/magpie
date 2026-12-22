import json
from PIL import Image, ImageDraw, ImageFont, ImageFilter
def C(h,a=1): return (int(h[1:3],16),int(h[3:5],16),int(h[5:7],16),int(a*255))
O = {
 'Sea glass · clear': ({'a':C('#d8f2fa',.9),'b':C('#c4e6f2',.32),'W':C('#ffffff',.95),'c':C('#8ec3d6',.6)},
   ['..aaaa..','.aWbbba.','abWbbbba','abbbbbca','.abbbca.','..aaa...']),
 'Sea glass · green': ({'a':C('#3f9a62',.9),'b':C('#6cc98d',.45),'W':C('#eaffef',.95),'c':C('#2c7148',.7)},
   ['..aaaa..','.aWbbba.','abWbbbba','abbbbbca','.abbbca.','..aaa...']),
 'Sea glass · cobalt': ({'a':C('#2f5fc4',.9),'b':C('#5b8cf0',.45),'W':C('#e6efff',.95),'c':C('#1f3f8a',.7)},
   ['..aaaa..','.aWbbba.','abWbbbba','abbbbbca','.abbbca.','..aaa...']),
 'Glass shard': ({'a':C('#d8f2fa',.9),'b':C('#c4e6f2',.3),'W':C('#ffffff',.95),'c':C('#8ec3d6',.6)},
   ['...a...','..aWa..','..abWa.','.abbba.','.abbbca','abbbca.','aaaaa..']),
 'Marble': ({'a':C('#cfe6f0',.9),'b':C('#bfe0ee',.35),'W':C('#ffffff',.95),'s':C('#3a8ee6',.95),'o':C('#ff8a3a',.95)},
   ['.aaaa.','aWbbsa','absosa','absoba','asobba','.aaaa.']),
 'Crown cap (small)': ({'K':C('#2a070b'),'L':C('#ff6b5e'),'R':C('#e2262f'),'D':C('#a3141e'),'W':C('#ffffff')},
   ['.K.K.K.','KKLLRKK','.KWRRDK','KKRRRDK','.KRRDDK','KKDDDKK','.K.K.K.']),
 'Coin': ({'K':C('#7a4a10'),'Y':C('#ffcf5a'),'O':C('#d9902a'),'W':C('#fff6d0')},
   ['.KKK.','KWYYK','KYYOK','KYOOK','.KKK.']),
 'Button': ({'K':C('#3a1f4a'),'P':C('#c77dff'),'H':C('#2a1236'),'L':C('#e6c2ff')},
   ['.KKK.','KLPPK','KHPHK','KPPPK','.KKK.']),
 'Little key': ({'K':C('#6a4410'),'Y':C('#f2c04a'),'W':C('#fff2c0')},
   ['.KKK.....','KYWYKKKKK','KY.YYYYYK','KYYYKKYYK','.KKK..KK.']),
 'Foil ball': ({'K':C('#3c414c'),'S':C('#b8bec8'),'L':C('#e8ecf2'),'D':C('#6d7380'),'W':C('#ffffff')},
   ['.KKK.','KWLSK','KLDSK','KSLDK','.KKK.']),
 'Pearl': ({'a':C('#8a8090'),'b':C('#f3ecf2'),'W':C('#ffffff'),'c':C('#cbbfd0')},
   ['.aaa.','aWbba','abbca','abcca','.aaa.']),
 'Ring': ({'B':C('#5ab8ff'),'L':C('#e6f6ff'),'Y':C('#ffcf5a'),'O':C('#c9832a')},
   ['..L..','.BLB.','Y.B.Y','Y...O','.OOO.']),
}
fab=json.load(open('fab.json')); bg=Image.open('bg.png').convert('RGBA'); D=2; PX=3
def sprite(pal,m,k):
    w,h=len(m[0]),len(m); im=Image.new('RGBA',(w,h),(0,0,0,0))
    for y,r in enumerate(m):
        for x,ch in enumerate(r):
            if ch in pal: im.putpixel((x,y),pal[ch])
    return im.resize((w*k,h*k),Image.NEAREST)
def glow(im):
    a=im.split()[3].filter(ImageFilter.GaussianBlur(5)); g=Image.new('RGBA',im.size,(255,214,110,0)); g.putalpha(a.point(lambda v:int(v*.55)))
    return g
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',26)
CW,CH=430,330; cols=4; names=list(O)
sheet=Image.new('RGBA',(CW*cols,CH*((len(names)+cols-1)//cols)),(18,18,22,255)); dr=ImageDraw.Draw(sheet)
for i,n in enumerate(names):
    pal,m=O[n]; ox,oy=(i%cols)*CW,(i//cols)*CH
    dr.text((ox+16,oy+12),f'{i+1}. {n}',font=font,fill=(235,235,240))
    k=min(14,110//len(m[0])); big=sprite(pal,m,k); bx,by=ox+16,oy+70+(230-len(m)*k)//2
    chk=Image.new('RGBA',big.size,(40,44,52,255))   # sfondo a scacchi per vedere la trasparenza
    cd=ImageDraw.Draw(chk)
    for yy in range(0,big.size[1],k):
        for xx in range(0,big.size[0],k):
            if (xx//k+yy//k)%2: cd.rectangle([xx,yy,xx+k-1,yy+k-1],fill=(70,76,88,255))
    chk.alpha_composite(big); sheet.alpha_composite(chk,(bx,by))
    # in scena: alla base del +, a grandezza reale (screenshot a 2x)
    crop=bg.crop((int((fab['l']-60)*D),int((fab['t']-30)*D),int((fab['r']+6)*D),int((fab['b']+12)*D))).copy()
    sp=sprite(pal,m,PX*D); w,h=sp.size
    px=int((fab['l']-60)*D); py=int((fab['t']-30)*D)
    x=int((fab['l']-3)*D)-w-px; y=int(fab['b']*D)-h-py
    sh=Image.new('RGBA',(w-PX*D*2,PX*D),(0,0,0,110)); crop.alpha_composite(sh,(x+PX*D,y+h-PX*D//2))
    gl=Image.new('RGBA',crop.size,(0,0,0,0)); gl.alpha_composite(sp,(x,y)); crop.alpha_composite(glow(gl)); crop.alpha_composite(sp,(x,y))
    crop=crop.resize((crop.width*230//crop.height if False else crop.width, crop.height))
    sc=230/crop.height; crop=crop.resize((int(crop.width*sc),230),Image.LANCZOS)
    sheet.alpha_composite(crop,(ox+CW-crop.width-14,oy+70))
    dr.rectangle([ox,oy,ox+CW-1,oy+CH-1],outline=(50,50,60))
sheet.convert('RGB').save('abaco.png')
print(sheet.size)
