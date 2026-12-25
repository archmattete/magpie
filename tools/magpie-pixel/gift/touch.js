// tocchi veri (mouse/dito) su Maggie e altrove, in ogni scena: suoni dopo il tocco e se vola via
const {chromium}=require('playwright');const [,,scene,at,port]=process.argv;require('../3d/srv.js')(+port,'/home/user/collezioni');
(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:412,height:760},hasTouch:true,serviceWorkers:'block'});const E=[];const out=[];
for(const how of['lei','altrove']){const p=await c.newPage();p.on('pageerror',e=>E.push(e.message));await p.route(/supabase/,r=>r.abort());await p.addInitScript(()=>localStorage.setItem('magpie:idle','0'));await p.goto(`http://localhost:${port}/`);await p.waitForTimeout(2600);
const r=await p.evaluate(([scene,at])=>{let VT=performance.now(),a=9;const Q=[];performance.now=()=>VT;window.requestAnimationFrame=f=>{Q.push(f);return Q.length};window.cancelAnimationFrame=()=>{Q.length=0};window.__s=[];window.playTreasure=(_,k)=>__s.push(k);Math.random=()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296};window.__n=0;window.__step=()=>{VT+=1000/30;__n++;Q.splice(0).forEach(f=>f(VT))};
Magpie.play(scene);for(let i=0;i<at;i++)__step();__s.length=0;const e=document.querySelector('.mpx-bird').getBoundingClientRect();return[e.left+e.width/2,e.top+e.height*.6]},[scene,+at]);
await p.touchscreen.tap(...(how==='lei'?r:[200,r[1]>400?330:560]));
const f=await p.evaluate(()=>{let n=0;while(document.querySelector('.mpx-bird')&&n<400){__step();n++}return{suoni:__s.join(','),'via dopo s':+(n/30).toFixed(1)}});out.push(how+' '+JSON.stringify(f));await p.close();}
console.log(scene.padEnd(7),at,out.join('  '),E.join());process.exit(0)})().catch(e=>{console.log(scene,'FERMO',e.message.slice(0,200));process.exit(1)})
