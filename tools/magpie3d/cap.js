const {chromium}=require('playwright');const s=require('./srv.js')(8131,'/home/user/collezioni');
const dsf=+(process.argv[2]||2), only=process.argv[3];
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:412,height:915},deviceScaleFactor:dsf});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.route(/supabase|wsrv|scryfall|tcgdex/,r=>r.abort());
await p.goto('http://localhost:8131/');await p.waitForTimeout(2800);
await p.evaluate(()=>{document.querySelectorAll('.toast,#toast').forEach(t=>t.remove());document.getAnimations().forEach(a=>a.finish?.())});
await p.addScriptTag({type:'module',url:'/scene.js'});await p.waitForFunction(()=>window.sceneReady,null,{timeout:20000});
const T=await p.evaluate(()=>window.SCENE_T);
const ts= only? only.split(',').map(Number) : [...Array(Math.round(T*30)).keys()].map(i=>i/30);
for(let i=0;i<ts.length;i++){await p.evaluate(t=>window.renderAt(t),ts[i]);await p.screenshot({path:`${only?'k':'fr/f'}${String(i).padStart(3,'0')}.png`});}
await b.close();s.close()})();
