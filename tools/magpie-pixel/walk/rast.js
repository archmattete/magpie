// disegna la gazza low poly in varie pose a grande scala (poi diventa pixel art in python)
const {chromium}=require('playwright');const fs=require('fs');
const svg=fs.readFileSync('/home/user/collezioni/magpie-mascot.svg','utf8').replace('viewBox="14 30 206 172"','viewBox="0 -60 240 270"').replace(/#4a4a58|#24242c|#33333d/g,'#ffff00').replace('<g id="legB" stroke="#1f1f27">','<g id="legB" stroke="#00ffff">').replace('<g id="legA" stroke="#2e2e38">','<g id="legA" stroke="#00ffff">').replace('r="3.3" fill="#08080a"','r="4" fill="#ff00ff"').replace('cx="61.2" cy="51.9" r="1.2" fill="#fff"','cx="61.6" cy="51.6" r="1.7" fill="#00ff00"');
const POSES={
 stand:{},
 walk1:{legA:'rotate(20 96 126)',legB:'rotate(-16 106 128)',upper:'translate(0 -2)',head:'rotate(-4 80 68)'},
 walk2:{legA:'rotate(-16 96 126)',legB:'rotate(18 106 128)',upper:'translate(0 1)',head:'rotate(3 80 68)'},
 blink:{eye:'translate(0 53) scale(1 .1) translate(0 -53)'},
 tail:{tail:'rotate(-12 134 108)'},
 crouch:{upper:'translate(0 4)',legs:'translate(0 4) translate(100 126) scale(1 .75) translate(-100 -126)'},
 hop:{legs:'translate(0 -6) translate(100 126) scale(1 .6) translate(-100 -126)'},
 peck:{upper:'rotate(-48 100 126)',head:'rotate(-16 80 68)',tail:'rotate(-8 134 108)'},
 up:{open:1,wo:'translate(106 86) rotate(4) scale(1 1)',wf:'translate(114 80) rotate(10) scale(.9 .9)'},
 mid:{open:1,wo:'translate(106 86) rotate(4) scale(1 .3)',wf:'translate(114 80) rotate(10) scale(.9 .28)'},
 down:{open:1,wo:'translate(106 86) rotate(10) scale(1 -.75)',wf:'translate(114 80) rotate(16) scale(.9 -.65)'},
};
const Wpx=+(process.argv[2]||80), SS=8;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:Wpx*SS+40,height:Wpx*SS+40}});
await p.setContent(`<body style="margin:0;background:transparent"><div id="c" style="width:${Wpx*SS}px">${svg.replace('<svg ','<svg width="'+Wpx*SS+'" ')}</div></body>`);
for(const [n,q] of Object.entries(POSES)){
 await p.evaluate(q=>{const g=id=>document.getElementById(id);
  ['upper','head','tail','legs','eye','wingOpen','wingFar','legA','legB'].forEach(i=>g(i).removeAttribute('transform'));
  g('wing').style.display=q.open?'none':''; g('wingOpen').style.display=g('wingFar').style.display=q.open?'':'none';
  for(const k of ['upper','head','tail','legs','eye','legA','legB']) if(q[k]) g(k).setAttribute('transform',q[k]);
  if(q.open){g('wingOpen').setAttribute('transform',q.wo);g('wingFar').setAttribute('transform',q.wf);g('wingFar').style.filter='brightness(.5)';
   g('legs').setAttribute('transform','translate(0 -8) translate(100 126) scale(1 .55) translate(-100 -126)');}
 },q);
 const box=await p.$('#c svg'); await box.screenshot({path:`big_${n}.png`,omitBackground:true});
}
await b.close()})();
