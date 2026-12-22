const {chromium}=require('playwright');const fs=require('fs');
const svg=fs.readFileSync('front.svg','utf8');
const P={front:{},fblink:{blink:1},ftiltL:{rot:-24},ftiltR:{rot:22},ftiltR2:{rot:34,dx:2}};
const Wpx=37,SS=8;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:Wpx*SS+40,height:Math.round(Wpx*SS*1.2+40)}});
await p.setContent(`<body style="margin:0;background:transparent"><div id="c" style="width:${Wpx*SS}px">${svg.replace('<svg ','<svg width="'+Wpx*SS+'" ')}</div></body>`);
for(const [n,q] of Object.entries(P)){
 await p.evaluate(q=>{const h=document.getElementById('fhead');h.setAttribute('transform',`translate(${q.dx||0} 0) rotate(${q.rot||0} 120 80)`);
  h.querySelectorAll('circle').forEach(c=>c.style.display=q.blink?'none':'');},q);
 await (await p.$('#c svg')).screenshot({path:`big_${n}.png`,omitBackground:true});}
await b.close()})();
