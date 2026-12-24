// prova del mucchio di piume con orologio virtuale. MODE: video | normal | full
const {chromium}=require('playwright');const fs=require('fs');const MODE=process.argv[2],port=+process.argv[3];const s=require('../3d/srv.js')(port,'/home/user/collezioni');
(async()=>{const b=await chromium.launch();const wide=MODE==='full';const ctx=await b.newContext({viewport:wide?{width:1280,height:800}:{width:412,height:915},deviceScaleFactor:MODE==='video'?2:1,serviceWorkers:'block'});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.route(/supabase|wsrv|scryfall|tcgdex/,r=>r.abort());
await p.addInitScript(()=>{const si=window.setInterval,st=window.setTimeout;window.__iv=[];window.setInterval=(f,ms,...a)=>ms===1000&&/nextIdle/.test(f+'')?(__iv.push(f),0):si(f,ms,...a);window.setTimeout=(f,ms,...a)=>ms>=20000?0:st(f,ms,...a);});
await p.goto(`http://localhost:${port}/`);await p.waitForTimeout(3500);
await p.evaluate(()=>{let VT=performance.now(),n=0;const Q=[];performance.now=()=>VT;window.requestAnimationFrame=cb=>{Q.push(cb);return Q.length};window.cancelAnimationFrame=()=>{};
 window.__step=(k=1)=>{for(let i=0;i<k;i++){VT+=1000/30;Q.splice(0).forEach(f=>f(VT));if(++n%30===0)__iv.forEach(f=>f());}};let a=77;Math.random=()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296;};
 window.__n=()=>({rest:document.querySelectorAll('.mpx-feather.rest').length,fall:document.querySelectorAll('.mpx-feather:not(.rest)').length,burst:document.querySelectorAll('.mpx-burst').length});});
await p.mouse.click(300,500);
const D='pile_'+MODE;fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D);let i=0;const shot=()=>p.screenshot({path:`${D}/${String(i++).padStart(4,'0')}.jpg`,type:'jpeg',quality:92});
if(MODE==='video'){await p.evaluate(()=>__step(1800+150));for(let k=0;k<300;k++){await shot();await p.evaluate(()=>__step(30));}
 for(let k=0;k<20;k++){await shot();await p.evaluate(()=>__step());}console.log('prima',await p.evaluate(()=>__n()));
 await p.evaluate(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;left:184px;top:478px;width:44px;height:44px;border-radius:50%;border:3px solid rgba(255,255,255,.85);background:rgba(255,255,255,.2);z-index:9999;pointer-events:none';document.body.appendChild(d);let k=0;(function q(){d.style.opacity=1-k++/12;k<12?requestAnimationFrame(q):d.remove()})();});
 await p.mouse.click(206,500);console.log('dopo il tocco',await p.evaluate(()=>__n()));
 for(let k=0;k<60;k++){await shot();await p.evaluate(()=>__step());}console.log('fine',await p.evaluate(()=>__n()));}
if(MODE==='normal'){let maxFall=0,maxRest=0,done=0;for(let r=0;r<6;r++){await p.evaluate(()=>Magpie.feather());let saw=0;for(let k=0;k<90;k++){await p.evaluate(()=>{dispatchEvent(new Event('scroll'));__step(10)});const n=await p.evaluate(()=>__n());maxFall=Math.max(maxFall,n.fall);maxRest=Math.max(maxRest,n.rest);if(n.burst)saw=1;if(k===30)await shot();}done+=saw;}
 console.log('uso normale: max in caduta',maxFall,'posate',maxRest,'esplose',done,'/6');}
if(MODE==='full'){await p.evaluate(()=>__step(1800));for(let k=0;k<90;k++)await p.evaluate(()=>__step(450));await shot();const a=await p.evaluate(()=>__n());
 const top=await p.evaluate(()=>Math.min(...[...document.querySelectorAll('.rest')].map(e=>e.getBoundingClientRect().top)));await p.mouse.move(400,300);const c=await p.evaluate(()=>{const t=Date.now();__step();return{...__n(),ms:Date.now()-t}});for(let k=0;k<6;k++)await p.evaluate(()=>__step());await shot();await p.evaluate(()=>__step(60));
 console.log('22 min fermo',a,'cima del mucchio',Math.round(top),'/800; mouse mosso',c,'fine',await p.evaluate(()=>__n()));}
console.log(MODE,'errori',errs);await b.close();process.exit(0)})();
