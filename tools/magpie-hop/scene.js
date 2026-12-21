(() => {
const W = innerWidth, H = innerHeight, K = 0.74;          // px per unità SVG
const VB = { x: 14, y: 30 }, FOOT = { x: 100, y: 149 };   // piedi nel disegno
const fx = (FOOT.x - VB.x) * K, fy = (FOOT.y - VB.y) * K;
const st = document.createElement('style'); st.textContent = `
.mp{position:fixed;left:0;top:0;width:${206*K}px;z-index:50;pointer-events:none;transform-origin:0 0;filter:drop-shadow(0 4px 10px rgba(0,0,0,.55)) drop-shadow(0 0 14px rgba(42,127,166,.16))}
.mp svg{width:100%;height:auto;display:block;overflow:visible}
.mp-sh{position:fixed;left:0;top:0;width:90px;height:16px;margin:-8px 0 0 -45px;border-radius:50%;z-index:49;pointer-events:none;background:radial-gradient(closest-side,rgba(0,0,0,.6),transparent)}`;
document.head.appendChild(st);
const sh = document.createElement('div'); sh.className = 'mp-sh'; document.body.appendChild(sh);
const el = document.createElement('div'); el.className = 'mp'; el.innerHTML = window.__BIRD; document.body.appendChild(el);
const $ = s => el.querySelector(s), wing = $('#wing'), tail = $('#tail'), eye = $('#eye'), legs = $('#legs');
const fab = document.querySelector('.fab').getBoundingClientRect();
const card = [...document.querySelectorAll('div,section')].filter(e => /COLLECTION VALUE/i.test(e.innerText)).map(e => e.getBoundingClientRect()).filter(r => r.height > 80 && r.height < 200)[0];
const F = { x: fab.x + fab.width / 2 - 4, y: fab.y + fab.height / 2 + 6 }, G = H - 58, C = card.top + 2;
// salti [t0, t1, x0, y0, x1, y1, altezza, volo]
const J = [
  [0.30, 0.86, F.x, F.y, F.x - 78, G, 54, 0],
  [1.10, 1.48, F.x - 78, G, F.x - 140, G, 24, 0],
  [1.70, 2.08, F.x - 140, G, F.x - 202, G, 24, 0],
  [2.30, 2.68, F.x - 202, G, F.x - 262, G, 24, 0],
  [3.95, 5.00, F.x - 262, G, card.left + 120, C, 80, 1],
  [6.05, 6.45, card.left + 120, C, card.left + 190, C, 22, 0],
  [6.75, 7.70, card.left + 190, C, F.x, F.y, 46, 1],
];
const T = 8.1;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sm = (t, a, b) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u); };
const ease = u => u < .5 ? 4*u*u*u : 1 - (-2*u + 2) ** 3 / 2;
const bump = (t, c, w) => { const u = clamp(1 - Math.abs(t - c) / w); return u * u * (3 - 2 * u); };
const spring = (dt, amp, f = 3.2, d = 5) => dt < 0 ? 0 : amp * Math.exp(-dt * d) * Math.cos(dt * f * 2 * Math.PI);
window.renderAt = (t) => {
  t = ((t % T) + T) % T;
  let x = J[0][2], y = J[0][3], gy = y, air = 0, fly = 0, vy = 0, sinceLand = 9, toTake = 9, seg = -1;
  for (let i = 0; i < J.length; i++) {
    const [t0, t1, x0, y0, x1, y1, h, f] = J[i];
    if (t >= t1) { x = x1; y = gy = y1; sinceLand = t - t1; continue; }
    if (t >= t0) { const u = (t - t0) / (t1 - t0), e = f ? ease(u) : u;
      x = x0 + (x1 - x0) * e; gy = y0 + (y1 - y0) * e; y = gy - h * 4 * u * (1 - u); vy = (1 - 2 * u); air = 1; fly = f; seg = i; sinceLand = 9; }
    else toTake = t0 - t;
    break;
  }
  if (t < J[0][0]) { x = F.x; y = gy = F.y; }
  // direzione: guarda a sinistra (1) o a destra (-1); si gira con un mezzo saltello a 3.0 s
  const dir = (t < 3.08 ? 1 : -1) * (1 - .35 * bump(t, 3.08, .07)); // si gira di scatto al culmine di un mini salto
  const turnHop = 12 * bump(t, 3.08, .13);
  // schiacciamento e allungamento
  const pre = toTake < .13 ? 1 - toTake / .13 : 0;
  const land = sinceLand < .22 ? Math.sin(Math.PI * sinceLand / .22) : 0;
  let sy = 1 - .15 * pre - .12 * land + (air && !fly ? .07 * vy * vy : 0) + .012 * Math.sin(t * 5.2) * (air ? 0 : 1);
  let sx = 1 / Math.sqrt(sy);
  const appear = sm(t, 0, .32) * (1 - sm(t, 7.5, 7.75));
  const pop = 1 + .14 * bump(t, .3, .16);
  // becchettate sulla scheda: il corpo si inclina in avanti dai piedi
  const peck = bump(t, 5.45, .13) + bump(t, 5.78, .13);
  const lean = -26 * peck + (fly ? -8 : 0) + (air && !fly ? -6 * vy : 0);
  el.style.transform = `translate(${x}px,${y - turnHop}px) scale(${dir * sx * appear * pop},${sy * appear * pop}) rotate(${lean}deg) translate(${-fx}px,${-fy}px)`;
  // coda: si alza salendo, rimbalza all'atterraggio, scodinzola dopo essersi girata e dopo le becchettate
  let ta = (air ? -12 * vy - (fly ? 6 : 0) : 0) + spring(sinceLand, 14) + spring(t - 3.2, -16, 2.6, 2.6) + spring(t - 5.95, -14, 3, 4) + 2.2 * Math.sin(t * 2.1);
  tail.setAttribute('transform', `rotate(${ta} 134 108)`);
  // ala: battito in volo, mezzo battito nei saltelli
  let wa = 0;
  if (fly) { const s = Math.sin(t * 2 * Math.PI * 6.5); wa = -28 - 32 * s; }
  else if (air) wa = -26 * Math.sin(Math.PI * clamp((t - J[seg][0]) / (J[seg][1] - J[seg][0])));
  wa += -18 * bump(t, .08, .3);
  const wsy = fly ? 1 - .25 * Math.max(0, Math.sin(t * 2 * Math.PI * 6.5 + 1.2)) : 1;
  wing.setAttribute('transform', `rotate(${wa} 106 86) translate(106 86) scale(1 ${wsy}) translate(-106 -86)`);
  // zampe raccolte in volo
  const tuck = fly ? sm(t, J[seg][0], J[seg][0] + .15) * (1 - sm(t, J[seg][1] - .15, J[seg][1])) : 0;
  legs.setAttribute('transform', `translate(0 ${-8 * tuck}) translate(100 126) scale(1 ${1 - .45 * tuck}) translate(-100 -126)`);
  const blink = bump(t, 1.62, .06) + bump(t, 3.5, .06) + bump(t, 6.6, .06);
  eye.setAttribute('transform', `translate(0 53) scale(1 ${1 - .9 * clamp(blink)}) translate(0 -53)`);
  // ombra sul piano sotto la gazza
  const hgt = Math.max(0, gy - y), so = appear * (1 - Math.min(.7, hgt / 160));
  sh.style.transform = `translate(${x - 4 * dir}px,${gy + 1}px) scale(${so * (1 - Math.min(.4, hgt / 300))},${so})`; sh.style.opacity = so;
};
window.SCENE_T = T; window.renderAt(1); window.sceneReady = true;
})();
