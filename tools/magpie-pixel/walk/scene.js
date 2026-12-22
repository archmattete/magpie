// Prova "sgambetta sul fondo": la gazza a pixel (32 px) entra camminando, becchetta, si gira verso di te,
// inclina la testa di lato come fanno gli uccelli, poi si rigira e se ne va. renderAt(t) disegna l'istante t.
(() => {
const PX = 3, AX = 46, AXF = 55, AY = 96;       // piedi dentro lo sprite: profilo (rivolto a sinistra) e di fronte
const snap = v => Math.round(v / PX) * PX;
const st = document.createElement('style'); st.textContent = `
.px-bird{position:fixed;left:0;top:0;z-index:90;pointer-events:none;image-rendering:pixelated;width:${37*PX}px;height:${41*PX}px;transform-origin:0 0}
.px-sh{position:fixed;left:0;top:0;height:${PX*2}px;z-index:89;pointer-events:none;background:rgba(0,0,0,.5)}`;
document.head.appendChild(st);
const el = document.createElement('img'); el.className = 'px-bird'; document.body.appendChild(el);
const sh = document.createElement('div'); sh.className = 'px-sh'; document.body.appendChild(sh);
const GY = snap(innerHeight - 18);                 // il bordo inferiore dello schermo
// copione a fotogrammi (15 al secondo): [inizio, posa, x, verso (1 = guarda a destra, -1 = a sinistra, 0 = di fronte), salto]
const S = []; let t = 0, x = -70;
const add = (d, pose, dir, dx = 0, hy = 0) => { S.push({ t, d, pose, x, dir, dx, hy }); t += d; x += dx; };
const F = 1 / 15, walk = (steps, dir) => { for (let i = 0; i < steps; i++) { add(2 * F, i % 2 ? 'walk2' : 'walk1', dir, 9 * dir); add(F, 'stand', dir, 4 * dir); } };
walk(8, 1);                                         // entra da sinistra, passetti decisi
add(.2, 'stand', 1); add(3 * F, 'peck', 1); add(2 * F, 'stand', 1); add(3 * F, 'peck', 1); add(.25, 'stand', 1);   // becchetta per terra
walk(4, 1);
add(.3, 'stand', 1); add(2 * F, 'blink', 1); add(.25, 'stand', 1);
add(2 * F, 'crouch', 1); add(3 * F, 'hop', 1, 0, 8);                       // saltello e si gira verso di te
add(.45, 'front', 0); add(2 * F, 'fblink', 0); add(.3, 'front', 0);
add(.6, 'ftiltR', 0); add(.2, 'front', 0); add(.7, 'ftiltL', 0); add(.15, 'front', 0);   // inclina la testa di qua e di là
add(.2, 'ftiltR2', 0); add(2 * F, 'front', 0); add(.25, 'ftiltR2', 0); add(.35, 'front', 0); add(2 * F, 'fblink', 0); add(.3, 'front', 0);
add(3 * F, 'hop', -1, 0, 8); add(2 * F, 'crouch', -1);                    // si rigira e se ne va dall'altra parte
add(.2, 'tail', -1); add(.15, 'stand', -1); add(.2, 'tail', -1);
walk(13, -1);
const END = t + .3;
window.SOUND = S.find(s => s.pose === 'front').t;
let lastPose = '';
window.renderAt = (tt) => {
  const tb = Math.floor(tt * 15 + 1e-6) / 15;
  const s = [...S].reverse().find(s => s.t <= tb + 1e-6);
  if (!s || tb >= END - .3) { el.style.display = sh.style.display = 'none'; return; }
  el.style.display = sh.style.display = '';
  if (s.pose !== lastPose) { el.src = window.__SPR[s.pose]; lastPose = s.pose; }
  const u = Math.min(1, (tb - s.t) / s.d);
  const bx = snap(s.x + s.dx * u), by = snap(GY - (s.hy ? s.hy * 4 * (u + F / s.d / 2) * (1 - u - F / s.d / 2) * 2 : 0));
  if (s.dir === 0) el.style.transform = `translate(${bx - AXF}px,${by - AY}px)`;
  else if (s.dir < 0) el.style.transform = `translate(${bx - AX}px,${by - AY}px)`;
  else el.style.transform = `translate(${bx + AX}px,${by - AY}px) scale(-1,1)`;    // rivolta a destra: sprite specchiato
  const w = s.dir === 0 ? 30 : 42; sh.style.width = w + 'px';
  sh.style.transform = `translate(${snap(bx - w / 2 + (s.dir === 0 ? 0 : 6 * s.dir))}px,${GY - PX}px)`;
};
window.SCENE = { T: END }; window.renderAt(0);
})();
