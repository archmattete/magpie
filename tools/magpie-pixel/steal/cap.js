const {chromium}=require('playwright');const fs=require('fs');const s=require('../3d/srv.js')(8143,'/home/user/collezioni');
const fps=+(process.argv[2]||60), dsf=+(process.argv[3]||2), only=process.argv[4];
const SPR={};for(const n of ['stand','blink','tail','crouch','hop','peck','up','mid','down'])SPR[n]='data:image/png;base64,'+fs.readFileSync(`../pix/r32/px/${n}.png`).toString('base64');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:+(process.env.VW||412),height:+(process.env.VH||915)},deviceScaleFactor:dsf});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.route(/supabase|wsrv|scryfall|tcgdex/,r=>r.abort());
await p.addInitScript(()=>localStorage.setItem('magpie:idle','0'));
await p.goto('http://localhost:8143/');await p.waitForTimeout(3200);
await p.evaluate(s=>{document.querySelectorAll('.toast,#toast').forEach(t=>t.remove());window.__SPR=s},SPR);
await p.addScriptTag({content:fs.readFileSync('scene.js','utf8')});
await p.waitForTimeout(300);
const {T}=await p.evaluate(()=>window.SCENE);
const N=Math.round(T*fps); const keep=only?new Set(only.split(',').map(Number)):null;
fs.mkdirSync('fr',{recursive:true});
for(let i=1;i<=N;i++){await p.evaluate(t=>window.renderAt(t),i/fps); if(!keep||keep.has(i)) await p.screenshot({path:`fr/f${String(i).padStart(4,'0')}.png`,clip:process.env.VW?undefined:{x:0,y:0,width:412,height:420}});}
await b.close();s.close()})();
