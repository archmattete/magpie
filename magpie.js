// 🐦 Gazza in idle: dopo 30 s senza toccare lo schermo esce una gazza low poly e passeggia per la schermata;
// al primo tocco (o tasto, rotella, movimento del mouse) vola via. Non blocca mai i tocchi (pointer-events: none).
// Movimento lento e continuo: ogni parte (inclinazione, coda, ali, schiacciamento) segue il suo obiettivo
// tramite una molla smorzata, così tra un'azione e l'altra non ci sono scatti.
// Si spegne nel Menu → Notifications ("Idle magpie") e non compare con "riduci animazioni" del sistema.
const Magpie = (() => {
  const IDLE_MS = 30000, K = 0.74;                      // px per unità del disegno
  const VB = { x: 14, y: 30 }, FOOT = { x: 100, y: 149 };
  const FX = (FOOT.x - VB.x) * K, FY = (FOOT.y - VB.y) * K;
  const WALK = 46;                                      // px al secondo, passo tranquillo
  let svgText = null, el, sh, parts, raf = 0, timer = 0, on = false, leaving = false;
  let S, Q, act, cur, now, last, nextBlink = 0, blinkAt = -9;

  const enabled = () => localStorage.getItem('magpie:idle') !== '0' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = u => (u = clamp(u), u * u * (3 - 2 * u));
  const inOut = u => (u = clamp(u), u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
  const bell = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)) ** 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const flapWave = (ph) => Math.sin(ph + .45 * Math.sin(ph));   // abbassata più veloce della risalita

  // molle smorzate per i canali "morbidi"
  const springs = {};
  function follow(name, target, dt, k = 90, z = .85) {
    const s = springs[name] || (springs[name] = { x: target, v: 0 });
    const c = 2 * z * Math.sqrt(k);
    s.v += ((target - s.x) * k - s.v * c) * dt; s.x += s.v * dt; return s.x;
  }

  // ---------- dove può stare ----------
  function places() {
    const W = innerWidth, H = innerHeight;
    const vis = e => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 0 && getComputedStyle(e).visibility !== 'hidden' ? r : null; };
    const fr = vis(document.querySelector('.fab'));
    const ground = { y: H - 58, a: 70, b: Math.min(W - 110, (fr ? fr.left : W) - 110) };
    const hr = vis(document.getElementById('hero'));
    const perch = hr && hr.top > 70 && hr.top < H * .6 && hr.width > 200 ? { y: hr.top + 2, a: hr.left + 80, b: hr.right - 60 } : null;
    return { W, H, fr, ground, perch };
  }

  // ---------- azioni: posa obiettivo al tempo locale t ----------
  const A = {
    // arriva planando da fuori schermo, con pochi battiti lenti e una frenata prima di posarsi
    glideIn(x1, y1, fromRight = true) { const x0 = fromRight ? innerWidth + 140 : -140, y0 = y1 - 260, d = 2.2; return { d, pose(t, p) {
        const u = t / d, e = 1 - (1 - u) ** 2.4;            // rallenta arrivando
        p.x = x0 + (x1 - x0) * e; p.y = y0 + (y1 - y0) * (1 - (1 - u) ** 1.6) - 30 * Math.sin(Math.PI * u) * (1 - u); p.gy = y1;
        p.air = 1 - sm((u - .9) / .1); p.tuck = 1 - sm((u - .7) / .2);
        const flap = u < .55 ? 1 : 1 - sm((u - .55) / .15);
        p.wing = -30 - 26 * flapWave(now * 2 * Math.PI * 3.4) * flap - 28 * bell(u, .7, 1.02);   // planata, poi frenata con le ali alte
        p.lean = -10 * (1 - u) + 12 * bell(u, .72, 1.05); p.dir = fromRight ? 1 : -1; },
      end() { S.x = x1; S.y = y1; S.dir = fromRight ? 1 : -1; } }; },
    // cammina a passi: le zampe si alternano, il corpo ondeggia appena a ogni passo
    walk(x1) { const x0 = S.x, d = Math.max(.6, Math.abs(x1 - x0) / WALK), steps = Math.max(2, Math.round(d * 2.6)); return { d, pose(t, p) {
        const u = t / d, ph = u * steps * Math.PI, e = inOut(u) * .25 + u * .75;   // parte e si ferma con dolcezza
        p.x = x0 + (x1 - x0) * e; p.bob = -1.8 * Math.abs(Math.sin(ph)); p.lean = -5;
        const ramp = sm(t / .25) * sm((d - t) / .25);
        p.legA = 20 * Math.sin(ph) * ramp; p.legB = -20 * Math.sin(ph) * ramp; p.tailBob = 3 * Math.sin(2 * ph + 1) * ramp; },
      end() { S.x = x1; } }; },
    // si gira lentamente: la sagoma si stringe e si riapre dall'altra parte
    turn() { return { d: .55, pose(t, p) { const u = t / .55;
        p.flip = Math.cos(Math.PI * inOut(u)); p.lean = -4 * bell(u, 0, 1); p.bob = -2 * bell(u, .2, .8); },
      end() { S.dir *= -1; } }; },
    peck(n = 2) { const d = .62 * n; return { d, pose(t, p) { const k = (t % .62) / .62; p.lean = -24 * Math.sin(Math.PI * k) ** 2; p.tailBob = 9 * Math.sin(Math.PI * k) ** 2; } }; },
    wag() { return { d: 1.3, pose(t, p) { p.tailBob = 11 * Math.sin(t * 2 * Math.PI * 1.6) * bell(t, 0, 1.3); } }; },
    rest(d) { return { d, pose() {} }; },
    // vola da una superficie all'altra: si accuccia, si alza con battiti lenti, plana e frena
    hopFly(x1, y1) { const x0 = S.x, y0 = S.y, d = 1.7, up = Math.min(y0, y1) - 70; return { d, pose(t, p) {
        const c = .25; if (t < c) { p.crouch = sm(t / c); p.lean = -6 * sm(t / c); return; }
        const u = (t - c) / (d - c), e = inOut(u);
        p.x = x0 + (x1 - x0) * e; const a = (1 - e) * (1 - e), b = 2 * (1 - e) * e, cc = e * e; p.y = a * y0 + b * up + cc * y1; p.gy = y0 + (y1 - y0) * e;
        p.air = 1 - sm((u - .92) / .08); p.tuck = sm(u / .15) * (1 - sm((u - .78) / .17));
        const flap = 1 - sm((u - .6) / .15);
        p.wing = -30 - 28 * flapWave(now * 2 * Math.PI * 3.8) * flap - 26 * bell(u, .68, 1.02);
        p.lean = -6 + 14 * bell(u, .7, 1.05); },
      end() { S.x = x1; S.y = y1; } }; },
    // via! parte subito, si alza con battiti più rapidi e accelera fuori schermo
    flee(x1, y1) { const x0 = S.x, y0 = S.y, d = .9; return { d, pose(t, p) {
        const u = t / d, e = u * u * (1.6 - .6 * u); p.x = x0 + (x1 - x0) * e; p.y = y0 + (y1 - y0) * e; p.gy = y0;
        p.air = sm(u / .1); p.tuck = sm(u / .2); p.wing = -32 - 30 * flapWave(now * 2 * Math.PI * 5); p.lean = -14 * sm(u / .3); } }; },
  };
  const surfaceOf = (P) => P.perch && Math.abs(S.y - P.perch.y) < 4 ? P.perch : P.ground;

  // ---------- regia ----------
  function intro() {
    const P = places(); Q = [];
    S = { x: 0, y: P.ground.y, dir: 1 };
    Q.push(() => A.glideIn(P.ground.b - 10, P.ground.y, true), () => A.rest(.5), () => A.wag(), () => A.walk(P.ground.b - 110), () => A.rest(.7), () => A.peck(1), () => A.rest(.5));
    if (P.perch) Q.push(() => A.hopFly(P.perch.a + 40, P.perch.y), () => A.rest(.6), () => A.walk(P.perch.a + 100), () => A.rest(.4), () => A.peck(2));
  }
  function plan() {
    const P = places(), s = surfaceOf(P), r = Math.random();
    if (r < .2) return [() => A.peck(Math.random() < .5 ? 1 : 2), () => A.rest(rnd(.6, 1.2))];
    if (r < .35) return [() => A.wag(), () => A.rest(rnd(.8, 1.6))];
    if (r < .7) {   // passeggiata verso un punto a caso della superficie, girandosi se serve
      let x1 = rnd(s.a, s.b); if (Math.abs(x1 - S.x) < 40) x1 = clamp(S.x + (S.x > (s.a + s.b) / 2 ? -90 : 90), s.a, s.b);
      const want = x1 < S.x ? 1 : -1;
      return [...(want !== S.dir ? [() => A.turn(), () => A.rest(.2)] : []), () => A.walk(x1), () => A.rest(rnd(.6, 1.4))];
    }
    if (r < .8) { const o = s === P.ground ? P.perch : P.ground; if (o) { const x1 = rnd(o.a + 20, o.b - 20), want = x1 < S.x ? 1 : -1;
      return [...(want !== S.dir ? [() => A.turn()] : []), () => A.hopFly(x1, o.y), () => A.rest(.8)]; } }
    return [() => A.rest(rnd(1.5, 3))];
  }

  // ---------- disegno ----------
  function frame(ts) {
    now = ts / 1000; const dt = Math.min(.05, last ? now - last : 1 / 60); last = now;
    if (!act || now - act.t0 >= act.d) {
      if (act && act.end) act.end();
      if (!Q.length) { if (leaving) return stop(); Q.push(...plan()); }
      act = Q.shift()(); act.t0 = now;
    }
    const t = now - act.t0;
    const p = { x: S.x, y: S.y, gy: S.y, dir: S.dir, flip: 1, air: 0, lean: 0, wing: 0, tuck: 0, crouch: 0, bob: 0, legA: 0, legB: 0, tailBob: 0 };
    act.pose(t, p); cur = p;
    // canali morbidi
    const breath = Math.sin(now * 2.4) * .012;
    const sy = follow('sy', 1 - .14 * p.crouch + breath, dt, 120, .7);
    const lean = follow('lean', p.lean, dt, 60, .8);
    const tail = follow('tail', (p.air ? -8 : 0) + p.tailBob + 2 * Math.sin(now * 1.3), dt, 55, .45);   // poco smorzata: la coda "segue" e oscilla
    const wingBase = follow('wing', p.air ? 0 : p.wing, dt, 140, .8);
    const wing = p.air ? p.wing : wingBase;
    const tuck = follow('tuck', p.tuck, dt, 80, .9), bob = follow('bob', p.bob, dt, 220, .9);
    const legA = follow('legA', p.legA, dt, 260, .9), legB = follow('legB', p.legB, dt, 260, .9);
    const flip = p.flip;   // già calcolata con easing dall'azione
    el.style.transform = `translate(${p.x}px,${p.y + bob}px) scale(${p.dir * flip / Math.sqrt(sy)},${sy}) rotate(${lean}deg) translate(${-FX}px,${-FY}px)`;
    parts.tail.setAttribute('transform', `rotate(${tail} 134 108)`);
    parts.wing.setAttribute('transform', `rotate(${wing} 106 86)`);
    parts.legA.setAttribute('transform', `rotate(${legA} 96 126)`); parts.legB.setAttribute('transform', `rotate(${legB} 106 128)`);
    parts.legs.setAttribute('transform', `translate(0 ${-8 * tuck}) translate(100 126) scale(1 ${1 - .45 * tuck}) translate(-100 -126)`);
    if (now > nextBlink) { blinkAt = now; nextBlink = now + rnd(2.5, 5.5); }
    parts.eye.setAttribute('transform', `translate(0 53) scale(1 ${1 - .9 * bell(now - blinkAt, 0, .16)}) translate(0 -53)`);
    const hgt = Math.max(0, p.gy - p.y), so = 1 - Math.min(.75, hgt / 170);
    sh.style.transform = `translate(${p.x - 4 * p.dir}px,${p.gy + 1}px) scale(${so * (1 - Math.min(.4, hgt / 300))},${so})`; sh.style.opacity = so;
    raf = requestAnimationFrame(frame);
  }

  // ---------- entrata / uscita ----------
  function canShow() {
    return enabled() && svgText && document.visibilityState === 'visible' && !document.querySelector('dialog[open]')
      && !document.getElementById('splash') && !document.body.classList.contains('selecting');
  }
  function show() {
    if (on) return; if (!canShow()) return arm(5000);
    on = true; leaving = false; act = null; last = 0; for (const k in springs) delete springs[k];
    el = document.createElement('div'); el.className = 'mp-bird'; el.innerHTML = svgText; el.setAttribute('aria-hidden', 'true');
    sh = document.createElement('div'); sh.className = 'mp-shadow';
    document.body.append(sh, el);
    const q = id => el.querySelector('#' + id);
    parts = { tail: q('tail'), wing: q('wing'), legs: q('legs'), legA: q('legA'), legB: q('legB'), eye: q('eye') };
    intro(); raf = requestAnimationFrame(frame);
  }
  function flee() {          // al primo tocco: parte subito dal punto in cui si trova, anche a metà di un passo o di un volo
    if (!on || leaving) return; leaving = true;
    if (cur) { S.x = cur.x; S.y = cur.y; S.dir = cur.dir * Math.sign(cur.flip || 1); }
    const toLeft = S.dir > 0;
    Q = [() => A.flee(toLeft ? -170 : innerWidth + 170, Math.max(-140, S.y - 300))]; act = null;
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
