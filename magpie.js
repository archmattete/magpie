// 🐦 Gazza in idle: dopo 30 s senza toccare lo schermo esce una gazza low poly che saltella e fa qualcosa di carino;
// al primo tocco (o tasto, rotella, movimento del mouse) vola via subito. Non blocca mai i tocchi (pointer-events: none).
// Si spegne nel Menu → Notifications ("Idle magpie"), e non compare con "riduci animazioni" del sistema.
const Magpie = (() => {
  const IDLE_MS = 30000, K = 0.74;                      // px per unità del disegno
  const VB = { x: 14, y: 30 }, FOOT = { x: 100, y: 149 };
  const FX = (FOOT.x - VB.x) * K, FY = (FOOT.y - VB.y) * K;
  let svgText = null, el, sh, parts, raf = 0, timer = 0, on = false;
  let S, Q, act, cur, now, lastLand = -9, lastWag = -9, nextBlink = 0, blinkAt = -9, leaving = false;

  const enabled = () => localStorage.getItem('magpie:idle') !== '0' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const bump = (t, c, w) => { const u = clamp(1 - Math.abs(t - c) / w); return u * u * (3 - 2 * u); };
  const ease = u => u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
  const easeIn = u => u * u;
  const spring = (dt, amp, f = 3.2, d = 5) => dt < 0 || dt > 3 ? 0 : amp * Math.exp(-dt * d) * Math.cos(dt * f * 2 * Math.PI);
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------- dove può stare: il fondo dello schermo e, se si vede, il bordo alto della scheda del valore ----------
  function places() {
    const W = innerWidth, H = innerHeight, fab = document.querySelector('.fab');
    const vis = e => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 0 && getComputedStyle(e).visibility !== 'hidden' ? r : null; };
    const fr = vis(fab);
    const ground = { y: H - 58, a: 60, b: Math.min(W - 60, (fr ? fr.left : W) - 70) };
    const hero = document.getElementById('hero'), hr = vis(hero);
    const perch = hr && hr.top > 70 && hr.top < H * .6 && hr.width > 200 ? { y: hr.top + 2, a: hr.left + 70, b: hr.right - 50 } : null;
    return { W, H, fr, ground, perch };
  }

  // ---------- azioni: ognuna dura `d` secondi e disegna la posa al tempo locale u ----------
  const A = {
    appear: (x, y) => ({ d: .34, pose(t, p) { p.x = x; p.y = p.gy = y; p.scale = clamp(t / .3) * (1 + .14 * bump(t, .3, .16)); p.wing = -18 * bump(t, .1, .3); }, end() { S.x = x; S.y = y; } }),
    hop(x1, y1, h = 24, d = .38) { const x0 = S.x, y0 = S.y, c = .13; return { d: d + c, hop: 1, pose(t, p) {
        if (t < c) { p.crouch = t / c; return; }
        const u = (t - c) / d; p.x = x0 + (x1 - x0) * u; p.gy = y0 + (y1 - y0) * u; p.y = p.gy - h * 4 * u * (1 - u); p.air = 1; p.vy = 1 - 2 * u;
        p.wing = -26 * Math.sin(Math.PI * u); },
      end() { S.x = x1; S.y = y1; lastLand = now; } }; },
    fly(x1, y1, h = 70, d = 1, away = false) { const x0 = S.x, y0 = S.y; return { d, pose(t, p) {
        const u = t / d, e = away ? easeIn(u) : ease(u); p.x = x0 + (x1 - x0) * e; p.gy = y0 + (y1 - y0) * e; p.y = p.gy - h * 4 * u * (1 - u);
        p.air = 1; p.fly = 1; p.vy = 1 - 2 * u; p.tuck = clamp(t / .15) * (away ? 1 : clamp((d - t) / .15));
        const f = away ? 8 : 6.5; p.wing = -28 - 32 * Math.sin(now * 2 * Math.PI * f); p.wsy = 1 - .25 * Math.max(0, Math.sin(now * 2 * Math.PI * f + 1.2)); },
      end() { S.x = x1; S.y = y1; if (!away) lastLand = now; } }; },
    wait: (d) => ({ d, pose() {} }),
    turn() { return { d: .28, pose(t, p) { p.lift = 12 * bump(t, .14, .13); p.flip = bump(t, .14, .07); if (t > .14 && !this.done) { S.dir *= -1; this.done = 1; } }, end() { lastWag = now; } }; },
    peck: () => ({ d: .34, pose(t, p) { p.lean = -26 * bump(t, .17, .15); }, end() { lastWag = now; } }),
    wag: () => ({ d: .7, pose() {}, start() { lastWag = now; } }),
  };

  // ---------- regia: entrata, poi piccole cose a caso finché non tocchi ----------
  function intro() {
    const P = places(); Q = [];
    if (P.fr) { S = { x: P.fr.left + P.fr.width / 2 - 4, y: P.fr.top + P.fr.height / 2 + 6, dir: 1 }; Q.push(A.appear(S.x, S.y), () => A.hop(Math.max(P.ground.a, S.x - 80), P.ground.y, 54, .52)); }
    else { S = { x: P.W + 120, y: P.ground.y - 160, dir: 1 }; Q.push(() => A.fly(Math.max(P.ground.a, P.ground.b - 20), P.ground.y, 40, 1.1)); }
    Q.push(() => A.wait(.25), () => hopToward(-62), () => A.wait(.2), () => hopToward(-62), () => A.wait(.35), A.turn, () => A.wait(.6));
    if (P.perch) Q.push(() => A.fly(rnd(P.perch.a + 20, P.perch.b - 40), P.perch.y, 80, 1.05), () => A.wait(.4), A.peck, () => A.wait(.1), A.peck);
  }
  function surface() { const P = places(); return P.perch && Math.abs(S.y - P.perch.y) < 4 ? P.perch : P.ground; }
  function hopToward(dx) {
    const s = surface(); let x1 = clamp(S.x + dx, s.a, s.b);
    if (Math.abs(x1 - S.x) < 12) x1 = clamp(S.x - dx, s.a, s.b);
    return A.hop(x1, s.y);
  }
  function plan() {   // la prossima cosa da fare in idle
    const s = surface(), r = Math.random(), P = places();
    if (r < .22) return [A.peck, () => A.wait(.12), A.peck, () => A.wait(rnd(.4, 1))];
    if (r < .38) return [A.wag, () => A.wait(rnd(.6, 1.4))];
    if (r < .62) { const dx = (Math.random() < .5 ? -1 : 1) * rnd(40, 70), want = dx < 0 ? 1 : -1;
      return [...(want !== S.dir ? [A.turn, () => A.wait(.15)] : []), () => hopToward(dx), () => A.wait(.18), () => hopToward(dx), () => A.wait(rnd(.5, 1.2))]; }
    if (r < .7) { const other = s === P.ground ? P.perch : P.ground; if (other) return [() => A.fly(rnd(other.a + 20, other.b - 20), other.y, 80, 1.05), () => A.wait(.5)]; }
    return [() => A.wait(rnd(1, 2.2))];
  }

  // ---------- disegno ----------
  function frame(ts) {
    now = ts / 1000;
    if (!act || now - act.t0 >= act.d) {
      if (act && act.end) act.end();
      if (!Q.length) { if (leaving) return stop(); Q.push(...plan()); }
      let n = Q.shift(); if (typeof n === 'function' && !n.d) n = n(); act = n; act.t0 = now; if (act.start) act.start();
    }
    const t = now - act.t0, p = { x: S.x, y: S.y, gy: S.y, scale: 1, air: 0, fly: 0, vy: 0, lean: 0, wing: 0, wsy: 1, tuck: 0, crouch: 0, lift: 0, flip: 0 };
    act.pose(t, p); cur = p;
    const sl = now - lastLand, land = sl < .22 ? Math.sin(Math.PI * sl / .22) : 0;
    const sy = 1 - .15 * p.crouch - .12 * land + (p.air && !p.fly ? .07 * p.vy * p.vy : 0) + (p.air ? 0 : .012 * Math.sin(now * 5.2));
    const lean = p.lean + (p.fly ? -8 : 0) + (p.air && !p.fly ? -6 * p.vy : 0);
    const dir = S.dir * (1 - .35 * p.flip);
    el.style.transform = `translate(${p.x}px,${p.y - p.lift}px) scale(${dir * p.scale / Math.sqrt(sy)},${sy * p.scale}) rotate(${lean}deg) translate(${-FX}px,${-FY}px)`;
    const ta = (p.air ? -12 * p.vy - (p.fly ? 6 : 0) : 0) + spring(sl, 14) + spring(now - lastWag, -16, 2.6, 2.6) + 2.2 * Math.sin(now * 2.1);
    parts.tail.setAttribute('transform', `rotate(${ta} 134 108)`);
    parts.wing.setAttribute('transform', `rotate(${p.wing} 106 86) translate(106 86) scale(1 ${p.wsy}) translate(-106 -86)`);
    parts.legs.setAttribute('transform', `translate(0 ${-8 * p.tuck}) translate(100 126) scale(1 ${1 - .45 * p.tuck}) translate(-100 -126)`);
    if (now > nextBlink) { blinkAt = now; nextBlink = now + rnd(2.5, 5); }
    parts.eye.setAttribute('transform', `translate(0 53) scale(1 ${1 - .9 * bump(now - blinkAt, .06, .06)}) translate(0 -53)`);
    const hgt = Math.max(0, p.gy - p.y), so = p.scale * (1 - Math.min(.7, hgt / 160));
    sh.style.transform = `translate(${p.x - 4 * S.dir}px,${p.gy + 1}px) scale(${so * (1 - Math.min(.4, hgt / 300))},${so})`; sh.style.opacity = so;
    raf = requestAnimationFrame(frame);
  }

  // ---------- entrata / uscita ----------
  function canShow() {
    return enabled() && svgText && document.visibilityState === 'visible' && !document.querySelector('dialog[open]')
      && !document.getElementById('splash') && !document.body.classList.contains('selecting');
  }
  function show() {
    if (on) return; if (!canShow()) return arm(5000);
    on = true; leaving = false; act = null; lastLand = lastWag = -9;
    el = document.createElement('div'); el.className = 'mp-bird'; el.innerHTML = svgText; el.setAttribute('aria-hidden', 'true');
    sh = document.createElement('div'); sh.className = 'mp-shadow';
    document.body.append(sh, el);
    parts = { tail: el.querySelector('#tail'), wing: el.querySelector('#wing'), legs: el.querySelector('#legs'), eye: el.querySelector('#eye') };
    intro(); raf = requestAnimationFrame(frame);
  }
  function flee() {          // al primo tocco: vola via dal lato verso cui guarda, in un attimo
    if (!on || leaving) return; leaving = true;
    const P = places(), toLeft = S.dir > 0;
    if (cur) { S.x = cur.x; S.y = cur.y; }   // parte da dove si trova adesso, anche a metà salto
    Q = [A.fly(toLeft ? -160 : P.W + 160, Math.max(-120, S.y - 260), 30, .55, true)]; act = null; cur = null;
  }
  function stop() { cancelAnimationFrame(raf); el?.remove(); sh?.remove(); el = sh = null; on = false; leaving = false; arm(); }
  function arm(ms = IDLE_MS) { clearTimeout(timer); timer = setTimeout(show, ms); }
  function activity(e) {
    if (e.type === 'pointermove' && e.pointerType !== 'mouse') return;
    if (on) flee();
    if (!on || leaving) arm();
  }
  function init() {
    fetch('magpie-mascot.svg').then(r => r.text()).then(t => svgText = t).catch(() => {});
    for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll', 'touchstart'])
      addEventListener(ev, activity, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (on) stop(); clearTimeout(timer); } else arm(); });
    arm();
  }
  return { init, show, flee, setEnabled(v) { localStorage.setItem('magpie:idle', v ? '1' : '0'); if (!v && on) flee(); } };
})();
Magpie.init();
