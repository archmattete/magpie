// registra una scena dell'app con un orologio virtuale: fotogrammi esatti a 30 fps + istanti dei suoni
const {chromium}=require('playwright');const fs=require('fs');const s=require('../3d/srv.js')(8149,'/home/user/collezioni');
const W=+(process.env.VW||412),H=+(process.env.VH||915),DSF=+(process.env.DSF||2),SCENE=process.env.SCENE||'gift',KIND=process.env.KIND,DUR=+(process.env.DUR||13.4);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:DSF});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.route(/supabase|wsrv|scryfall|tcgdex/,r=>r.abort());
await p.addInitScript(()=>localStorage.setItem('magpie:idle','0'));
await p.goto('http://localhost:8149/');await p.waitForTimeout(4000);
await p.evaluate(([kind])=>{let VT=performance.now();const Q=[];window.__snd=[];
  performance.now=()=>VT;window.requestAnimationFrame=cb=>{Q.push(cb);return Q.length};window.cancelAnimationFrame=()=>{};
  window.__step=ms=>{VT+=ms;Q.splice(0).forEach(f=>f(VT));};
  window.playTreasure=(a,k)=>window.__snd.push([k,VT]);
  if(kind){const r=Math.random;Math.random=()=>0;setTimeout(()=>Math.random=r,0);}   // scelta del dono: 0 = moneta
  window.__t0=VT;},[KIND]);
if(KIND){await p.evaluate(k=>{const r=Math.random;const K=['glass','green','cobalt','shard','marble','cap','coin','button','key','foil','pearl','ring'];const v=(K.indexOf(k)+.5)/K.length;let n=0;Math.random=()=>{n++;return n===1?v:r()};},KIND)}
await p.evaluate(sc=>Magpie.play(sc),SCENE);
fs.mkdirSync('f',{recursive:true});
const N=Math.round(DUR*30);
for(let i=0;i<N;i++){await p.screenshot({path:`f/${String(i).padStart(4,'0')}.png`});await p.evaluate(()=>__step(1000/30));}
const snd=await p.evaluate(()=>__snd.map(([k,t])=>[k,(t-__t0)/1000]));
fs.writeFileSync('snd.json',JSON.stringify(snd));console.log('sounds',snd,'errors',errs);
await b.close();s.close()})();
