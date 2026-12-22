// Prova "sgambetta sul fondo": la gazza a pixel (32 px) entra camminando, becchetta, si gira verso di te,
// inclina la testa di lato come fanno gli uccelli, poi si rigira e se ne va. renderAt(t) disegna l'istante t.
(() => {
const PX = 3, AX = 46, AXF = 55, AY = 96;          // 1 pixel d'arte = 3 px CSS (dimensione originale)       // piedi dentro lo sprite: profilo (rivolto a sinistra) e di fronte
const snap = v => Math.round(v / PX) * PX;
const st = document.createElement('style'); st.textContent = `
.px-bird{position:fixed;left:0;top:0;z-index:90;pointer-events:none;image-rendering:pixelated;width:${37*PX}px;height:${41*PX}px;transform-origin:0 0}
.px-sh{position:fixed;left:0;top:0;height:${PX*2}px;z-index:89;pointer-events:none;background:rgba(0,0,0,.5)}`;
document.head.appendChild(st);
const wrap = document.createElement('div'); document.body.appendChild(wrap);
const el = document.createElement('img'); el.className = 'px-bird'; wrap.appendChild(el);
const sh = document.createElement('div'); sh.className = 'px-sh'; wrap.appendChild(sh);
el.style.position = sh.style.position = 'absolute';
const fab = [...document.querySelectorAll('button,a,div')].find(e => e.textContent.trim() === '+' && getComputedStyle(e).position === 'fixed');
const FAB = fab.getBoundingClientRect();
const GY = snap(innerHeight - 18);                // la cima della testa (30 pixel sopra i piedi) e la punta della coda (9 sotto) restano dentro l'altezza del +
wrap.style.cssText = `position:fixed;inset:0;z-index:${(+getComputedStyle(fab).zIndex || 6) - 1};pointer-events:none`;                 // il bordo inferiore dello schermo
// copione a fotogrammi (15 al secondo): [inizio, posa, x, verso (1 = guarda a destra, -1 = a sinistra, 0 = di fronte), salto]
const S = []; let t = 0, x = -70;
let y = 0;
const add = (d, pose, dir, dx = 0, hy = 0, dy = 0, sc = 0) => { S.push({ t, d, pose, x, y, dir, dx, hy, dy, sc }); t += d; x += dx; y += dy; };
const F = 1 / 15, hopRun = (to, dir) => { while ((to - x) * dir > 30) { add(F, 'crouch', dir); add(3 * F, 'hop', dir, 45 * dir, 11); } };   // saltelli a piedi uniti: le gazze corrono così
const walk = (steps, dir) => { for (let i = 0; i < steps; i++) { add(2 * F, i % 2 ? 'walk2' : 'walk1', dir, 9 * dir); add(F, 'stand', dir, 4 * dir); } };
walk(innerWidth > 700 ? 5 : 8, 1);                  // entra da sinistra, passetti decisi
if (innerWidth > 700) { hopRun(innerWidth * .38, 1); add(.25, 'stand', 1); }   // schermo largo: copre la distanza a saltelli
add(.2, 'stand', 1); add(3 * F, 'peck', 1); add(2 * F, 'stand', 1); add(3 * F, 'peck', 1); add(.25, 'stand', 1);   // becchetta per terra
walk(4, 1);
add(.3, 'stand', 1); add(2 * F, 'blink', 1); add(.25, 'stand', 1);
add(2 * F, 'crouch', 1); add(3 * F, 'hop', 1, 0, 8);                       // saltello e si gira verso di te
add(.45, 'front', 0); add(2 * F, 'fblink', 0); add(.3, 'front', 0);
add(.6, 'ftiltR', 0); add(.2, 'front', 0); add(.7, 'ftiltL', 0); add(.15, 'front', 0);   // inclina la testa di qua e di là
add(.2, 'ftiltR2', 0); add(2 * F, 'front', 0); add(.25, 'ftiltR2', 0); add(.35, 'front', 0); add(2 * F, 'fblink', 0); add(.3, 'front', 0);
add(3 * F, 'hop', 1, 0, 8); add(2 * F, 'crouch', 1);                      // si rigira verso destra e prosegue
add(.2, 'tail', 1); add(.15, 'stand', 1); add(.2, 'tail', 1);
if (innerWidth > 700) { walk(3, 1); hopRun(FAB.left - 110, 1); add(.2, 'stand', 1); }
walk(Math.ceil((innerWidth + 75 - x) / 13), 1);   // passa dietro il + ed esce dal bordo destro   // si ferma quando è tutta dentro il riquadro del +                              // continua a camminare e passa dietro il +
const IN = 1e9; t += .4;
const END = t + .3;
let lastPose = '';
window.renderAt = (tt) => {
  const tb = Math.floor(tt * 15 + 1e-6) / 15;
  const g = tt - IN;
  if (g > 0 && g < .9) { const sq = Math.exp(-g * 6) * Math.sin(g * 26);
    fab.style.transform = `scale(${1 + .18 * sq},${1 - .14 * sq}) rotate(${-14 * Math.exp(-g * 5) * Math.sin(g * 18)}deg)`;
    fab.style.boxShadow = `0 0 ${24 * Math.exp(-g * 3)}px ${6 * Math.exp(-g * 3)}px rgba(154,215,255,${.8 * Math.exp(-g * 3)})`;
  } else { fab.style.transform = ''; fab.style.boxShadow = ''; }
  const s = [...S].reverse().find(s => s.t <= tb + 1e-6);
  if (!s || tb >= IN) { el.style.display = sh.style.display = 'none'; return; }
  el.style.display = sh.style.display = '';
  if (s.pose !== lastPose) { el.src = window.__SPR[s.pose]; lastPose = s.pose; }
  const u = Math.min(1, (tb - s.t + F) / s.d);
  const bx = snap(s.x + s.dx * u), by = snap(GY + s.y + s.dy * u - (s.hy ? s.hy * 4 * u * (1 - u) : 0));
  const k = s.sc ? [1, 1, 1, 1, .66, .33, 0][Math.min(6, Math.floor(u * 7))] : 1;    // si rimpicciolisce a scatti, da sprite
  el.style.visibility = k ? '' : 'hidden';
  const A = s.dir === 0 ? AXF : AX;
  el.style.transform = `translate(${bx}px,${by}px) scale(${(s.dir > 0 ? -1 : 1) * k},${k}) translate(${-A}px,${-AY}px)`;   // rivolta a destra: sprite specchiato
  const w = s.dir === 0 ? 30 : 42; sh.style.width = w + 'px'; sh.style.opacity = s.sc ? Math.max(0, 1 - u * 2) : 1;
  sh.style.transform = `translate(${snap(bx - w / 2 + (s.dir === 0 ? 0 : 6 * s.dir))}px,${GY - PX}px)`;
};
window.SCENE = { T: END }; window.renderAt(0);
})();
