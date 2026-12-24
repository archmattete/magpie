// prova: una piuma cade, tre tocchi la fanno scivolare via, il quarto la prende; poi si apre il nido con l'album
const {chromium}=require('playwright');const fs=require('fs');const s=require('../3d/srv.js')(+(process.env.PORT||8241),'/home/user/collezioni');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:412,height:915},deviceScaleFactor:2,serviceWorkers:'block'});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.route(/supabase|wsrv|scryfall|tcgdex/,r=>r.abort());
await p.addInitScript(()=>{localStorage.setItem('magpie:idle','0');localStorage.setItem('magpie:feathers',JSON.stringify({c:{0:3,1:1,4:2,6:1,9:1,12:2,15:1,16:1},last:{r:0,at:1},seen:2}));localStorage.setItem('magpie:nest',JSON.stringify({c:{coin:2,marble:1,green:1,key:1},n:5,last:{k:'key',at:Date.now()-9e7},seen:Date.now()}));});
await p.goto('http://localhost:'+(process.env.PORT||8241)+'/');await p.waitForTimeout(3500);
await p.evaluate(()=>{let VT=performance.now();const Q=[];window.__snd=[];performance.now=()=>VT;window.requestAnimationFrame=cb=>{Q.push(cb);return Q.length};window.cancelAnimationFrame=()=>{};window.playTreasure=(a,k)=>__snd.push(k);
 window.__step=(k=1)=>{for(let i=0;i<k;i++){VT+=1000/30;Q.splice(0).forEach(f=>f(VT));}};let a=9;Math.random=()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296;};});
const D=process.env.D||'catch';fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D);let i=0;const snd=[];
const run=async n=>{for(let k=0;k<n;k++){await p.screenshot({path:`${D}/${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:92});i++;await p.evaluate(()=>__step());for(const x of await p.evaluate(()=>__snd.splice(0)))snd.push([x,i/30]);}};
const dot=(x,y)=>p.evaluate(([x,y])=>{const d=document.createElement('div');d.style.cssText=`position:fixed;left:${x-22}px;top:${y-22}px;width:44px;height:44px;border-radius:50%;border:3px solid rgba(255,255,255,.85);background:rgba(255,255,255,.2);z-index:9999;pointer-events:none`;(document.querySelector('dialog[open]')||document.body).appendChild(d);let k=0;(function q(){d.style.opacity=1-k++/12;k<12?requestAnimationFrame(q):d.remove()})();},[x,y]);
await p.evaluate(ROW=>{Magpie.feather(ROW);__step(150);},+(process.env.ROW||17));await run(35);
for(let t=0;t<4;t++){const r=await p.evaluate(()=>{const b=document.querySelector('.mpx-feather').getBoundingClientRect();return[b.left+b.width/2,b.top+b.height/2]});await dot(...r);await p.mouse.click(...r);await run(t<3?42:112);}
console.log('salvata',await p.evaluate(()=>localStorage.getItem('magpie:feathers')));
const tap=async sel=>{const r=await p.locator(sel).boundingBox();const x=r.x+r.width/2,y=r.y+r.height/2;await dot(x,y);await p.mouse.click(x,y);};
await tap('#btn-menu');await run(16);const row=p.locator('[data-mgo="nest"]');if(!await row.isVisible())await p.evaluate(()=>Magpie.openNest());else{await row.scrollIntoViewIfNeeded();await run(8);await tap('[data-mgo="nest"]');}
await p.evaluate(()=>{const e=document.querySelector('.plume-head');let q=e.parentElement;while(q&&!(q.scrollHeight>q.clientHeight+4&&/auto|scroll/.test(getComputedStyle(q).overflowY)))q=q.parentElement;window.__q=q;window.__d=e.getBoundingClientRect().top-q.getBoundingClientRect().top-70;});
for(let k=1;k<=14;k++){await p.evaluate(u=>{__q.scrollTop=__d*(1-(1-u)**3)},k/14);await run(1);}
await run(100);await p.screenshot({path:D+'.png'});fs.writeFileSync(D+'.json',JSON.stringify(snd));console.log('fotogrammi',i,'suoni',snd,'errori',errs);await b.close();process.exit(0)})();
