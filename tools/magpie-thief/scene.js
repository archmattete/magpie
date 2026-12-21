// Prova "ladra di luccichii": scena fissa, disegnata fotogramma per fotogramma con renderAt(t) (t crescente, passo costante)
(() => {
const K = 0.42, VB = { x: 14, y: 30 }, FOOT = { x: 100, y: 149 };
const FX = (FOOT.x - VB.x) * K, FY = (FOOT.y - VB.y) * K, W = innerWidth, H = innerHeight;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sm = u => (u = clamp(u), u * u * (3 - 2 * u));
const inOut = u => (u = clamp(u), u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const bell = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)) ** 2;
const flapWave = ph => Math.sin(ph + .45 * Math.sin(ph));
let seed = 3; const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
const springs = {};
function follow(n, target, dt, k = 90, z = .85) { const s = springs[n] || (springs[n] = { x: target, v: 0 }); s.v += ((target - s.x) * k - s.v * 2 * z * Math.sqrt(k)) * dt; s.x += s.v * dt; return s.x; }
const kick = (n, v) => { if (springs[n]) springs[n].v += v; };

// --- elementi ---
const st = document.createElement('style'); st.textContent = `
.th-bird{position:fixed;left:0;top:0;width:${206*K}px;z-index:90;pointer-events:none;transform-origin:0 0;filter:drop-shadow(0 4px 8px rgba(0,0,0,.55))}
.th-bird svg{width:100%;height:auto;display:block;overflow:visible}
.th-sh{position:fixed;left:0;top:0;width:50px;height:8px;margin:-4px 0 0 -25px;border-radius:50%;z-index:89;pointer-events:none;background:radial-gradient(closest-side,rgba(0,0,0,.6),transparent)}
.th-gem{position:fixed;left:0;top:0;width:16px;height:20px;margin:-10px 0 0 -8px;z-index:92;pointer-events:none;filter:drop-shadow(0 0 6px rgba(154,215,255,.9)) drop-shadow(0 0 14px rgba(255,154,223,.5))}
.th-sp{position:fixed;left:0;top:0;z-index:93;pointer-events:none;background:radial-gradient(circle,#fff 0 18%,transparent 19%),conic-gradient(#9ad7ff,#b5ffa8,#ffb547,#ff9adf,#9ad7ff);
  clip-path:polygon(50% 0,60% 40%,100% 50%,60% 60%,50% 100%,40% 60%,0 50%,40% 40%)}
.th-glint{position:fixed;z-index:88;pointer-events:none;mix-blend-mode:screen;border-radius:12px;overflow:hidden}
.th-glint i{position:absolute;top:-20%;bottom:-20%;width:40%;background:linear-gradient(100deg,transparent,rgba(154,215,255,.0) 20%,rgba(255,255,255,.75) 48%,rgba(255,154,223,.5) 56%,transparent 80%)}
.th-halo{position:fixed;z-index:87;pointer-events:none;border-radius:50%;background:radial-gradient(closest-side,rgba(255,255,255,.35),rgba(154,215,255,.18) 45%,transparent)}`;
document.head.appendChild(st);
const mk = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; document.body.appendChild(d); return d; };
const valEl = [...document.querySelectorAll('#hero *')].find(e => /€/.test(e.textContent) && e.children.length === 0);
const V = valEl.getBoundingClientRect(), hero = document.getElementById('hero').getBoundingClientRect();
const halo = mk('th-halo'); halo.style.cssText += `left:${V.left - 30}px;top:${V.top - 24}px;width:${V.width + 60}px;height:${V.height + 48}px;opacity:0`;
const glint = mk('th-glint', '<i></i>'); glint.style.cssText += `left:${V.left - 4}px;top:${V.top}px;width:${V.width + 8}px;height:${V.height}px`;
const sh = mk('th-sh'), el = mk('th-bird', window.__BIRD.replace('<g id="head">', '<g id="head"><circle id="tip" cx="22" cy="64" r=".5" fill="none"/>'));
const gemSvg = `<svg viewBox="0 0 16 20" width="16" height="20"><polygon points="8,0 16,7 8,20 0,7" fill="#2a7fa6"/><polygon points="8,0 16,7 8,9" fill="#9ad7ff"/><polygon points="8,0 0,7 8,9" fill="#ffffff"/>
 <polygon points="0,7 8,9 8,20" fill="#69427e"/><polygon points="16,7 8,9 8,20" fill="#ff9adf"/><polygon points="3,7 8,9 13,7 8,4" fill="#b5ffa8" opacity=".7"/></svg>`;
const gem = mk('th-gem', gemSvg);
const q = id => el.querySelector('#' + id);
const parts = { upper: q('upper'), head: q('head'), tail: q('tail'), wing: q('wing'), wingOpen: q('wingOpen'), wingFar: q('wingFar'), legs: q('legs'), legA: q('legA'), legB: q('legB'), eye: q('eye'), tip: q('tip') };
const sparks = [];
function spark(x, y, s, vx, vy, life) { const d = mk('th-sp'); sparks.push({ d, x, y, s, vx, vy, life, age: 0, spin: rnd(-3, 3) }); }

// --- percorso della gazza ---
const top = hero.top + 1, gemRest = { x: V.right - 6, y: top };
const L1 = { x: V.right + 92, y: top }, H1 = V.right + 64, H2 = gemRest.x + 36;
let gemS = { x: V.left + V.width * .8, y: V.top + V.height * .4, vx: 26, vy: -260, on: 0, held: 0 };
const T = { pop: .9, glideA: 1.7, glideB: 4.0, hop1: 4.9, hop2: 5.6, peck: 6.4, grab: 6.72, proud: 7.3, go: 8.2, end: 11.5 };
let curDt = 1 / 60, lastT = 0;
const G = 1900;   // gravità (px/s²) per i saltelli: salita veloce, sospensione, caduta
// saltello a piedi uniti con gravità vera: caricamento, stacco, volo parabolico
function hop(t, t0, xa, xb, h) {
  const c = .16, v0 = Math.sqrt(2 * G * h), d = 2 * v0 / G;
  if (t < t0 || t > t0 + c + d) return null;
  if (t < t0 + c) { const u = (t - t0) / c; return { x: xa, y: top, crouch: .9 * sm(u), lean: -9 * sm(u), head: 5 * sm(u) }; }
  const s = t - t0 - c, u = s / d;
  return { x: xa + (xb - xa) * (u * .85 + .15 * sm(u)), y: top - (v0 * s - G * s * s / 2), air: 1, lean: -12 + 22 * u, legA: -16 + 34 * u, legB: -12 + 30 * u, tuck: .5 * Math.sin(Math.PI * u), spread: .35 * bell(u, 0, .7), flap: 1, head: -6 * (1 - u) };
}
function birdPose(t) {
  const p = { x: L1.x, y: top, gy: top, air: 0, lean: 0, spread: 0, flap: 0, flare: 0, tuck: 0, crouch: 0, head: 0, tailUp: 0, tailBob: 0, legA: 0, legB: 0, vis: 1 };
  if (t < T.glideA) { p.vis = 0; return p; }
  if (t < T.glideB) {   // arriva da destra a ondate: raffiche di battiti (sale) e planate ad ali aperte (scende), poi frena con le ali alte
    const u = (t - T.glideA) / (T.glideB - T.glideA), e = 1 - (1 - u) ** 1.8;
    const x0 = W + 70, y0 = top - 200; p.x = x0 + (L1.x - x0) * e;
    const flapOn = u < .2 || (u > .36 && u < .52) || u > .74 ? 1 : 0;
    p.flap = follow('flapOn', flapOn, curDt, 60, 1);
    p.y = y0 + (top - y0) * sm(u * 1.04) - 14 * Math.sin(Math.PI * 2.6 * u) * (1 - u) ** 1.5;
    p.air = 1 - sm((u - .93) / .07); p.tuck = 1 - sm((u - .68) / .22); p.spread = 1 - sm((u - .93) / .07);
    p.flare = bell(u, .7, 1.04); p.lean = 4 * (1 - u) + 22 * p.flare; p.legA = p.legB = -28 * p.flare;   // zampe in avanti per l'atterraggio
    p.tailUp = 22 * p.flare; return p;
  }
  // a terra: dopo l'atterraggio un piccolo assestamento delle ali e della coda
  const since = t - T.glideB;
  p.spread = .22 * bell(since, .3, .62); p.flap = 0; p.tailUp = 26 * bell(since, 0, .7);
  let x = L1.x; if (t > T.hop1) x = H1; if (t > T.hop2) x = H2;
  p.x = x;
  const h = hop(t, T.hop1, L1.x, H1, 18) || hop(t, T.hop2, H1, H2, 15);
  if (h) Object.assign(p, h);
  for (const t0 of [T.hop1, T.hop2]) p.tailUp += 24 * bell(t, t0 + .38, t0 + .95);   // coda su all'atterraggio, per l'equilibrio
  // curiosità: testa inclinata verso la gemma, poi un'occhiata di nuovo
  p.head += 16 * bell(t, 4.2, 4.85) - 9 * bell(t, 6.0, 6.4) + 8 * bell(t, 5.3, 5.62);
  // beccata: la testa si tira un attimo indietro, poi parte prima del corpo, il corpo la segue
  const pk = t - T.peck;
  if (pk > -.2 && pk < .9) {
    const back = bell(pk, -.2, .06), down = pk < 0 ? 0 : pk < .24 ? sm(pk / .24) : pk < .36 ? 1 : 1 - sm((pk - .36) / .5);
    p.lean += 4 * back - 52 * down; p.head += 10 * back - 16 * down; p.crouch = .3 * down; p.tailUp += 18 * down;
  }
  // fiera: scrolla la testa all'indietro col bottino, coda che pompa su e giù
  if (t > T.proud - .3 && t < T.go) { p.head += 20 * bell(t, T.proud - .3, T.proud + .35) - 4 * bell(t, T.proud + .35, T.proud + .7);
    p.tailBob = -10 * Math.max(0, Math.sin((t - T.proud) * 2 * Math.PI * 1.6)) * bell(t, T.proud, T.go); p.lean += 5 * bell(t, T.proud + .1, T.proud + .9); }
  // via: si accuccia, scatta in alto con un grande battito, poi vola via a ondate
  if (t >= T.go) { const c = .3, k = t - T.go;
    if (k < c) { p.crouch = sm(k / c); p.lean = -14 * sm(k / c); p.tailUp = 14 * sm(k / c); p.spread = sm((k - c * .5) / (c * .5)); p.flap = 1; }
    else { const s = k - c, u = s / 2.6, e = u * u * (1.7 - .7 * u); const xb = -90, yb = top - 250, cx = (H2 + xb) / 2 + 70, cy = top - 170;
      const a = (1 - e) ** 2, b = 2 * (1 - e) * e, cc = e * e;
      const lift = 34 * (1 - Math.exp(-s * 9)) * Math.exp(-s * 1.2);   // spinta iniziale verso l'alto
      p.x = a * H2 + b * cx + cc * xb; p.y = a * top + b * cy + cc * yb - lift; p.gy = top;
      p.air = 1; p.spread = 1; p.flap = s < 1.1 || s > 1.55 ? 1 : .15; p.tuck = sm(s / .15); p.lean = 10 - 16 * Math.exp(-s * 5); p.legA = p.legB = 30 * sm(s / .2); }
  }
  return p;
}

let flapPh = 0, grabbed = false, pv = null, wasAir = 0;
window.renderAt = (t) => {
  const dt = curDt = Math.max(1 / 240, t - lastT); lastT = t;
  // --- gemma: esce dal valore, rimbalza sul bordo della scheda, poi la prende la gazza ---
  if (t >= T.pop && !gemS.held) {
    gemS.on = 1; gemS.vy += 900 * dt; gemS.x += gemS.vx * dt; gemS.y += gemS.vy * dt;
    if (gemS.y > gemRest.y - 9 && gemS.vy > 0 && gemS.x > hero.left) { gemS.y = gemRest.y - 9; gemS.vy *= -.42; gemS.vx *= .7; if (Math.abs(gemS.vy) < 30) gemS.vy = 0;
      for (let i = 0; i < 3 && Math.abs(gemS.vy) > 40; i++) spark(gemS.x, gemS.y + 6, rnd(4, 7), rnd(-30, 30), rnd(-60, -20), .5); }
    if (t > T.pop && t < T.pop + .05) for (let i = 0; i < 7; i++) spark(gemS.x, gemS.y, rnd(4, 9), rnd(-70, 70), rnd(-120, -20), rnd(.5, .9));
  }
  // --- gazza ---
  const p = birdPose(t);
  // battito: discesa veloce e potente, risalita più lenta; il corpo sale a ogni colpo d'ala
  flapPh += dt * 2 * Math.PI * 3.1 * (.3 + .7 * p.flap);
  const beat = flapWave(flapPh);
  const bob = p.air * p.flap * 3.2 * Math.cos(flapPh + .6);
  const py = p.y + bob;
  // inerzia: velocità e accelerazione del corpo spingono testa e coda in ritardo (sovrapposizione)
  const v = pv ? { x: (p.x - pv.x) / dt, y: (py - pv.y) / dt } : { x: 0, y: 0 };
  const dv = pv && p.vis ? { x: clamp(v.x - pv.vx, -260, 260), y: clamp(v.y - pv.vy, -320, 320) } : { x: 0, y: 0 };
  if (wasAir > .5 && p.air < .5 && pv) kick('sy', -Math.min(2.4, Math.max(.6, pv.vy * .007)));   // schiacciata all'atterraggio
  wasAir = p.air; pv = { x: p.x, y: py, vx: v.x, vy: v.y };
  kick('hx', -dv.x / K * .1); kick('hy', -dv.y / K * .1); kick('tail', dv.y * .5 - dv.x * .12); kick('lean', -dv.x * .08);
  const stretch = p.air * clamp(Math.abs(v.y) / 2400, 0, .14);
  const sy = follow('sy', 1 - .15 * p.crouch + stretch + Math.sin(t * 2.2) * .012, dt, 110, .38);
  const lean = follow('lean', p.lean, dt, 55, .5);
  const head = follow('head', p.head, dt, 90, .45);
  const hx = follow('hx', 0, dt, 100, .42), hy = follow('hy', 0, dt, 100, .42);
  const tail = follow('tail', (p.air ? -4 : 0) - p.tailUp + p.tailBob - .35 * (lean - p.lean) + 2.5 * Math.sin(t * 1.3), dt, 32, .28);
  const spread = follow('spread', p.spread, dt, 70, .8), flare = follow('flare', p.flare, dt, 70, .85), tuck = follow('tuck', p.tuck, dt, 60, .8);
  const legA = follow('legA', p.legA, dt, 140, .55), legB = follow('legB', p.legB, dt, 120, .55);
  const wave = p.flap * beat + (1 - p.flap) * .3;
  const fs = (1 - spread) * .12 + spread * (.15 + .85 * (wave * (1 - flare) + flare));
  const open = spread > .04;
  parts.wing.style.display = open ? 'none' : ''; parts.wingOpen.style.display = parts.wingFar.style.display = open ? '' : 'none';
  if (open) {   // in risalita la mano si piega all'indietro, in discesa si distende
    const sweep = p.flap * 9 * (1 - beat) * .5, rot = 4 + sweep - 12 * flare, sc = .8 + .2 * spread;
    parts.wingOpen.setAttribute('transform', `translate(106 86) rotate(${rot}) scale(${sc} ${fs})`);
    const bf = flapWave(flapPh - .35), fsf = (1 - spread) * .12 + spread * (.15 + .85 * ((bf * p.flap + (1 - p.flap) * .3) * (1 - flare) + flare));
    parts.wingFar.setAttribute('transform', `translate(114 80) rotate(${rot + 7}) scale(${sc * .9} ${fsf * .9})`); }
  el.style.opacity = p.vis;
  el.style.transform = `translate(${p.x}px,${py}px) scale(${1 / Math.sqrt(sy)},${sy}) translate(${-FX}px,${-FY}px)`;
  parts.upper.setAttribute('transform', `rotate(${lean} 100 126)`);
  const pecking = t > T.peck - .2 && t < T.peck + .9 ? 1 - bell(t, T.peck - .2, T.peck + .9) : 1;
  parts.head.setAttribute('transform', `translate(${hx} ${hy}) rotate(${head - .55 * lean * (p.air ? .3 : 1) * pecking} 80 68)`);   // testa stabilizzata, ma libera durante la beccata
  parts.tail.setAttribute('transform', `rotate(${tail} 134 108)`);
  parts.legA.setAttribute('transform', `rotate(${legA} 96 126)`); parts.legB.setAttribute('transform', `rotate(${legB} 106 128)`);
  parts.legs.setAttribute('transform', `translate(0 ${-8 * tuck}) translate(100 126) scale(1 ${1 - .45 * tuck}) translate(-100 -126)`);
  const blink = bell(t, 4.5, 4.62) + bell(t, 7.6, 7.72);
  parts.eye.setAttribute('transform', `translate(0 53) scale(1 ${1 - .9 * blink}) translate(0 -53)`);
  const hgt = Math.max(0, (p.gy ?? top) - py), so = p.vis * (1 - Math.min(.8, hgt / 120));
  sh.style.transform = `translate(${p.x - 3}px,${top + 1}px) scale(${so * (1.1 - .1 * sy)},${so})`; sh.style.opacity = so;
  // --- presa della gemma: segue la punta del becco ---
  if (t >= T.grab) { gemS.held = 1; const r = parts.tip.getBoundingClientRect(); gemS.x = r.left - 2; gemS.y = r.top + 2;
    if (!grabbed) { grabbed = true; for (let i = 0; i < 10; i++) spark(gemS.x, gemS.y, rnd(4, 9), rnd(-80, 80), rnd(-90, 30), rnd(.4, .8)); }
    if (t > T.go + .3 && t < T.end - 1.6 && rnd() < .7) spark(gemS.x + rnd(-3, 3), gemS.y + rnd(-3, 3), rnd(3, 8), rnd(-14, 14), rnd(4, 26), rnd(.7, 1.5)); }
  const gs = gemS.held ? .8 : 1;
  gem.style.opacity = gemS.on ? 1 : 0;
  gem.style.transform = `translate(${gemS.x}px,${gemS.y}px) scale(${gs * sm((t - T.pop) / .15)}) rotate(${gemS.held ? -30 : Math.sin(t * 3) * 6}deg)`;
  // --- luccichio del valore ---
  const g = 1.4 * sm((t - .1) / .4) * (1 - sm((t - 1.3) / .6)) + .5 * bell(t, T.grab - .1, T.grab + 1.2);
  halo.style.opacity = g; glint.firstChild.style.left = `${-45 + 150 * clamp((t - .15) / .9)}%`; glint.style.opacity = t < 1.3 ? 1 : 0;
  // --- scintille ---
  for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.age += dt; s.vy += 20 * dt; s.vx *= .985; s.x += s.vx * dt; s.y += s.vy * dt;
    const a = 1 - s.age / s.life; if (a <= 0) { s.d.remove(); sparks.splice(i, 1); continue; }
    s.d.style.width = s.d.style.height = s.s + 'px'; s.d.style.opacity = Math.min(1, a * 1.6);
    s.d.style.transform = `translate(${s.x - s.s / 2}px,${s.y - s.s / 2}px) rotate(${s.age * s.spin * 60}deg) scale(${.4 + .6 * Math.sin(Math.PI * Math.min(1, s.age / s.life * 1.1))})`; }
};
window.SCENE = { T: T.end, grab: T.grab }; window.renderAt(0);
})();
