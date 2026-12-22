// Prova "ladra di cifre": una cifra del valore luccica, la gazza a pixel (32 px) atterra sul bordo della scheda,
// salta sopra il numero come su una piattaforma, stacca la cifra col becco e vola via. renderAt(t) disegna l'istante t.
(() => {
const PX = 3, AX = 46, AY = 96;                      // 1 pixel d'arte = 3 px CSS; punto dei piedi dentro lo sprite
const TIP = { stand: [-37, -40], peck: [-41, 2], crouch: [-37, -37] };   // punta del becco rispetto ai piedi
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sm = u => (u = clamp(u), u * u * (3 - 2 * u));
const lerp = (a, b, u) => a + (b - a) * u;
const snap = v => Math.round(v / PX) * PX;
let seed = 7; const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
const st = document.createElement('style'); st.textContent = `
.px-bird{position:fixed;left:0;top:0;z-index:90;pointer-events:none;image-rendering:pixelated;width:${37*PX}px;height:${41*PX}px}
.px-sh{position:fixed;left:0;top:0;height:${PX*2}px;z-index:89;pointer-events:none;background:rgba(0,0,0,.45)}
.px-sp{position:fixed;left:0;top:0;width:${PX}px;height:${PX}px;z-index:93;pointer-events:none}
.px-shine{color:transparent!important;background:linear-gradient(100deg,#ffcf5a 0%,#fff6d0 30%,#ffffff 42%,#9ad7ff 50%,#ffffff 58%,#fff6d0 70%,#ffcf5a 100%);background-size:260% 100%;-webkit-background-clip:text;background-clip:text}
.px-carry{position:fixed;left:0;top:0;z-index:92;pointer-events:none;transform-origin:50% 20%}`;
document.head.appendChild(st);
// la cifra: il valore viene diviso in lettere, la prima cifra è il bottino
const val = [...document.querySelectorAll('#hero *')].find(e => /€/.test(e.textContent) && e.children.length === 0);
const chars = [...val.textContent]; val.textContent = '';
const spans = chars.map(c => { const s = document.createElement('span'); s.textContent = c; s.style.display = 'inline-block'; val.appendChild(s); return s; });
const dig = spans[1]; dig.classList.add('px-shine');
const D = dig.getBoundingClientRect(), V = val.getBoundingClientRect();
const TOPTXT = snap(V.top + V.height * .22);        // il bordo alto delle cifre: è la "piattaforma"
const EDGE = snap(document.getElementById('hero').getBoundingClientRect().top + 1);
const carry = dig.cloneNode(true); carry.className = 'px-carry px-shine'; { const cs = getComputedStyle(val); for (const k of ['fontSize', 'fontWeight', 'fontFamily', 'lineHeight', 'letterSpacing', 'fontVariantNumeric']) carry.style[k] = cs[k]; }
carry.style.width = D.width + 'px'; carry.style.height = D.height + 'px'; carry.style.textAlign = 'center';
carry.style.display = 'none'; document.body.appendChild(carry);
const glow = a => `drop-shadow(0 0 ${3 + 5 * a}px rgba(255,214,110,${.55 + .4 * a})) drop-shadow(0 0 ${10 + 8 * a}px rgba(154,215,255,${.25 + .3 * a}))`;
const el = document.createElement('img'); el.className = 'px-bird'; document.body.appendChild(el);
const sh = document.createElement('div'); sh.className = 'px-sh'; document.body.appendChild(sh);
const sparks = [];
function spark(x, y, life, vx = 0, vy = 0) { const d = document.createElement('div'); d.className = 'px-sp'; document.body.appendChild(d); sparks.push({ d, x, y, vx, vy, life, age: 0, c: ['#ffffff', '#ffe08a', '#9ad7ff', '#ff9adf'][Math.floor(rnd(0, 4))] }); }
const T = { inA: 1.0, land: 2.8, hop1: 3.7, hop2: 4.35, peck: 5.9, grab: 6.02, go: 7.2, back: 10.0, end: 11.2 };
const FLAP = ['up', 'mid', 'down', 'mid'];
const PERCH = { x: snap(D.left + D.width / 2 + 41), y: TOPTXT }, LAND = { x: PERCH.x + 134, y: EDGE }, H1 = { x: PERCH.x + 80, y: EDGE };
const FROM = PERCH.x + 368 > innerWidth ? { x: PERCH.x + 368, y: 30 } : { x: PERCH.x + 420, y: -130 };   // sul telefono da destra, sul PC dall'alto
function hop(tb, t0, a, b, h, dur) {           // saltello con gravità: carica, parabola, atterra accucciata
  const c = .07; if (tb < t0 || tb >= t0 + c + dur + .14) return null;
  if (tb < t0 + c) return { pose: 'crouch', x: a.x, y: a.y };
  if (tb < t0 + c + dur) { const u = (tb - t0 - c) / dur; return { pose: 'hop', x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - h * 4 * u * (1 - u), air: 1 }; }
  return { pose: 'crouch', x: b.x, y: b.y };
}
function bird(tb) {
  if (tb < T.inA) return null;
  if (tb < T.land) {                           // arriva in volo a ondate, frena con battiti rapidi
    const u = (tb - T.inA) / (T.land - T.inA), e = 1 - (1 - u) ** 2;
    const n = Math.round(tb * 15), glide = u > .38 && u < .55;
    return { pose: glide ? 'mid' : FLAP[n % 4], x: lerp(FROM.x, LAND.x, e), y: lerp(FROM.y, LAND.y, 1 - (1 - u) ** 1.7) - 16 * Math.sin(Math.PI * 2 * u) * (1 - u), air: 1 };
  }
  if (tb < T.land + .13) return { pose: 'crouch', ...LAND };
  const h = hop(tb, T.hop1, LAND, H1, 15, .3) || hop(tb, T.hop2, H1, PERCH, 26, .42);
  if (h) return h;
  if (tb < T.hop1) return { pose: tb > 3.25 && tb < 3.38 ? 'blink' : 'stand', ...LAND };
  if (tb < T.hop2) return { pose: 'stand', ...H1 };
  const P = { ...PERCH };
  if (tb < T.peck) return { pose: (tb > 5.0 && tb < 5.2) || (tb > 5.33 && tb < 5.47) ? 'tail' : tb > 5.6 && tb < 5.73 ? 'blink' : 'stand', ...P };
  if (tb < T.peck + .27) return { pose: 'peck', ...P };
  if (tb < T.peck + .4) return { pose: 'crouch', ...P };
  if (tb < T.go) return { pose: (tb > 6.6 && tb < 6.73) || (tb > 6.87 && tb < 7.0) ? 'tail' : tb > 6.4 && tb < 6.53 ? 'blink' : 'stand', ...P };
  if (tb < T.go + .13) return { pose: 'crouch', ...P };
  const u = (tb - T.go - .13) / 1.7, n = Math.round(tb * 15);
  return { pose: FLAP[n % 4], x: lerp(P.x, -140, u ** 1.3), y: lerp(P.y, P.y - 280, u ** 1.05) - 30 * Math.sin(Math.PI * Math.min(1, u * 1.4)), air: 1, gone: u > 1 };
}
let lastT = 0, lastPose = '';
window.renderAt = (t) => {
  const dt = Math.max(1 / 240, t - lastT); lastT = t;
  const tb = Math.floor(t * 15) / 15;          // la gazza si muove a 15 fotogrammi al secondo, come uno sprite
  // --- la cifra luccica ---
  const a = .5 + .5 * Math.sin(t * 5);
  dig.style.backgroundPosition = `${100 - ((t * 55) % 160)}% 0`; carry.style.backgroundPosition = dig.style.backgroundPosition;
  dig.style.filter = glow(a * sm(t / .6)); carry.style.filter = glow(a);
  if (t < T.grab && Math.floor(t * 15) !== Math.floor((t - dt) * 15) && rnd() < .55) spark(snap(D.left + rnd(0, D.width)), snap(D.top + rnd(6, D.height - 4)), rnd(.2, .45));
  // --- gazza ---
  const b = bird(tb);
  el.style.display = b && !b.gone ? '' : 'none'; sh.style.display = el.style.display;
  if (b && !b.gone) {
    if (b.pose !== lastPose) { el.src = window.__SPR[b.pose]; lastPose = b.pose; }
    const x = snap(b.x), y = snap(b.y);
    el.style.transform = `translate(${x - AX}px,${y - AY}px)`;
    const ground = x > 150 || tb < T.hop2 ? EDGE : TOPTXT, hgt = Math.max(0, ground - y), so = b.air ? Math.max(0, 1 - hgt / 90) : 1;
    sh.style.width = snap(36 * so + 6) + 'px'; sh.style.opacity = so;
    sh.style.transform = `translate(${snap(x - 18 * so - 3)}px,${ground - PX}px)`;
    // --- la cifra nel becco ---
    if (t >= T.grab) {
      const tip = TIP[b.pose] || TIP.stand, k = sm((t - T.grab) / .18);
      const cx = lerp(D.left, x + tip[0] - D.width / 2, k), cy = lerp(D.top, y + tip[1] - 8, k);
      carry.style.display = 'inline-block'; dig.style.visibility = 'hidden';
      carry.style.transform = `translate(${cx}px,${cy}px) rotate(${lerp(0, -14, k)}deg) scale(${lerp(1, .8, k)})`;
      if (b.air && Math.floor(t * 15) !== Math.floor((t - dt) * 15)) spark(snap(cx + D.width / 2 + rnd(-6, 6)), snap(cy + rnd(6, 24)), rnd(.4, .8), rnd(-10, 10), rnd(10, 30));
    }
  } else if (t >= T.grab) carry.style.display = 'none';
  // --- la cifra torna (in app: al primo tocco) ---
  if (t >= T.back) { const k = clamp((t - T.back) / .35); dig.style.visibility = ''; dig.style.transform = `translateY(${-14 * (1 - sm(k))}px) scale(${.6 + .4 * sm(k) + .12 * Math.sin(Math.PI * k)})`; dig.style.opacity = sm(k * 2);
    if (t - dt < T.back) for (let i = 0; i < 10; i++) spark(snap(D.left + D.width / 2), snap(D.top + D.height / 2), rnd(.3, .6), rnd(-90, 90), rnd(-90, 60)); }
  // --- scintille a pixel: lampeggiano a scatti ---
  for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= .96; s.vy *= .96;
    if (s.age > s.life) { s.d.remove(); sparks.splice(i, 1); continue; }
    const big = s.age < s.life * .5 && Math.floor(s.age * 15) % 2 === 0;
    s.d.style.background = s.c; s.d.style.boxShadow = big ? `${PX}px 0 ${s.c},-${PX}px 0 ${s.c},0 ${PX}px ${s.c},0 -${PX}px ${s.c}` : 'none';
    s.d.style.transform = `translate(${snap(s.x)}px,${snap(s.y)}px)`; }
};
window.SCENE = { T: T.end }; window.renderAt(0);
})();
