// registra la caduta di una piuma con il vero codice dell'app, sostituendo solo il foglio delle viste (stesso percorso per tutte)
const {chromium}=require('playwright');const fs=require('fs');
const [n,port,FS]=[process.argv[2],+process.argv[3],+process.argv[4]];const s=require('../3d/srv.js')(port,'/home/user/collezioni');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:412,height:915},deviceScaleFactor:2,serviceWorkers:'block'});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));let hit=0;
await p.route(/supabase|wsrv|scryfall|tcgdex/,r=>r.abort());
await p.route(/magpie-feather\.png/,r=>{hit++;r.fulfill({path:`../feather/blue/${n}.png`,contentType:'image/png'});});
await p.route(/\/magpie\.js/,r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync('/home/user/collezioni/magpie.js','utf8').replace('FN = 16, FS = 21;',`FN = 16, FS = ${FS};`).replaceAll('Math.round(ang / 3) * 3','(Math.round(ang / 3) * 3 + '+(process.env.OFF||0)+')')}));
await p.addInitScript(()=>localStorage.setItem('magpie:idle','0'));
await p.goto(`http://localhost:${port}/`);await p.waitForTimeout(4000);
await p.evaluate(()=>{let VT=performance.now();const Q=[];performance.now=()=>VT;window.requestAnimationFrame=cb=>{Q.push(cb);return Q.length};window.cancelAnimationFrame=()=>{};
  window.__step=ms=>{VT+=ms;Q.splice(0).forEach(f=>f(VT));};let a=20261224;Math.random=()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296;};});
await p.evaluate(()=>Magpie.feather());const D=`fall${n}`;fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D);
let i=0,end=0;for(;i<900;i++){await p.screenshot({path:`${D}/${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:92});await p.evaluate(()=>__step(1000/30));
 if(!await p.evaluate(()=>!!document.querySelector('.mpx-feather,.mpx-burst'))&&++end>12)break;}
console.log(n,'frames',i,'sheet',hit,'errors',errs);await b.close();process.exit(0)})();
