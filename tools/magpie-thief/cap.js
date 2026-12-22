const {chromium}=require('playwright');const fs=require('fs');const s=require('../3d/srv.js')(8141,'/home/user/collezioni');
const fps=+(process.argv[2]||30), dsf=+(process.argv[3]||1), only=process.argv[4];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:412,height:915},deviceScaleFactor:dsf});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.route(/supabase|wsrv|scryfall|tcgdex/,r=>r.abort());
await p.addInitScript(()=>localStorage.setItem('magpie:idle','0'));
await p.goto('http://localhost:8141/');await p.waitForTimeout(3200);
await p.evaluate(b=>{document.querySelectorAll('.toast,#toast').forEach(t=>t.remove());window.__BIRD=b},fs.readFileSync('/home/user/collezioni/magpie-mascot.svg','utf8'));
await p.addScriptTag({content:fs.readFileSync('scene.js','utf8')});
const {T}=await p.evaluate(()=>window.SCENE);
const N=Math.round(T*fps); const keep=only?new Set(only.split(',').map(Number)):null;
for(let i=1;i<=N;i++){await p.evaluate(t=>window.renderAt(t),i/fps); if(!keep||keep.has(i)) await p.screenshot({path:`fr/f${String(i).padStart(4,'0')}.png`});}
await b.close();s.close()})();
