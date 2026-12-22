// 🐦 Gazza a pixel: dopo 30 s senza toccare lo schermo (o toccando il logo in alto a sinistra) parte una scenetta a caso:
// · "ladra di cifre": una cifra del valore della collezione luccica, la gazza si posa sulla scheda, salta sul numero,
//   stacca la cifra col becco e vola via; poi la cifra torna al suo posto;
// · "passeggiata": cammina sul fondo dello schermo, becchetta, si gira verso di te inclinando la testa,
//   poi passa dietro il + ed esce dal bordo destro (sugli schermi larghi copre la distanza a saltelli).
// Al primo tocco (o tasto, rotella, movimento del mouse) vola via subito. Non blocca mai i tocchi (pointer-events: none).
// Sprite in magpie-sprites.png (16 pose da 37×41 pixel, generate da tools/magpie-pixel/); si muove a 15 fotogrammi
// al secondo e a scatti di un pixel d'arte, come uno sprite. Si spegne nel Menu → Notifications ("Idle magpie")
// e non compare con "riduci animazioni" del sistema.
const Magpie = (() => {
  const IDLE_MS = 30000, FW = 37, FH = 41;
  const POSES = ['stand', 'blink', 'tail', 'crouch', 'hop', 'peck', 'up', 'mid', 'down', 'walk1', 'walk2', 'front', 'fblink', 'ftiltL', 'ftiltR', 'ftiltR2'];
  const AX = 15.33, AXF = 18.33, AY = 32;               // piedi dentro lo sprite (pixel d'arte): di profilo e di fronte
  const FLAP = ['up', 'mid', 'down', 'mid'], F = 1 / 15;
  let PX = 3, on = false, scene = null, raf = 0, timer = 0, t0 = 0, lastT = 0, lastPose = '', leaving = null, lastName = '';
  let wrap, el, sh, cur = { x: 0, y: 0, dir: -1, gy: 0 };
  const sparks = [];

  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const enabled = () => localStorage.getItem('magpie:idle') !== '0' && !reduced();
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = u => (u = clamp(u), u * u * (3 - 2 * u));
  const lerp = (a, b, u) => a + (b - a) * u;
  const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
  const snap = v => Math.round(v / PX) * PX;
  const sc = v => v * PX / 3;                            // misure pensate a 3 px per pixel d'arte
  const sound = kind => { try { if (typeof playTreasure === 'function') playTreasure(false, kind); } catch { } };

  // ---------- disegno ----------
  function mount(z) {
    wrap = document.createElement('div'); wrap.className = 'mpx-wrap'; wrap.style.zIndex = z; wrap.setAttribute('aria-hidden', 'true');
    el = document.createElement('div'); el.className = 'mpx-bird';
    el.style.width = FW * PX + 'px'; el.style.height = FH * PX + 'px'; el.style.backgroundSize = `${FW * POSES.length * PX}px ${FH * PX}px`;
    sh = document.createElement('div'); sh.className = 'mpx-sh'; sh.style.height = 2 * PX + 'px';
    wrap.append(sh, el); document.body.appendChild(wrap); lastPose = '';
  }
  // dir: -1 guarda a sinistra (com'è disegnata), 1 a destra (specchiata), 0 di fronte; k: scala (0 = nascosta)
  function draw(pose, x, y, dir, gy = null, k = 1) {
    if (!pose) { el.style.display = sh.style.display = 'none'; return; }
    el.style.display = sh.style.display = '';
    if (pose !== lastPose) { el.style.backgroundPosition = `${-POSES.indexOf(pose) * FW * PX}px 0`; lastPose = pose; }
    x = snap(x); y = snap(y); cur = { x, y, dir, gy: gy ?? y };
    const A = (dir === 0 ? AXF : AX) * PX;
    el.style.transform = `translate(${x}px,${y}px) scale(${(dir > 0 ? -1 : 1) * k},${k}) translate(${-A}px,${-AY * PX}px)`;
    const g = gy ?? y, so = clamp(1 - (g - y) / sc(90)) * (k ? 1 : 0), w = snap((dir === 0 ? 10 : 14) * PX * (.3 + .7 * so));
    sh.style.width = w + 'px'; sh.style.opacity = so;
    sh.style.transform = `translate(${snap(x - w / 2 + (dir === 0 ? 0 : 2 * PX * dir))}px,${g - PX}px)`;
  }
  function spark(x, y, life, vx = 0, vy = 0) {
    const d = document.createElement('div'); d.className = 'mpx-sp'; d.style.width = d.style.height = PX + 'px'; wrap.appendChild(d);
    sparks.push({ d, x, y, vx, vy, life, age: 0, c: ['#ffffff', '#ffe08a', '#9ad7ff', '#ff9adf'][Math.floor(rnd(0, 4))] });
  }
  function sparkTick(dt) {   // scintille a pixel: lampeggiano a scatti
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= .96; s.vy *= .96;
      if (s.age > s.life) { s.d.remove(); sparks.splice(i, 1); continue; }
      const big = s.age < s.life * .5 && Math.floor(s.age * 15) % 2 === 0;
      s.d.style.background = s.c; s.d.style.boxShadow = big ? `${PX}px 0 ${s.c},-${PX}px 0 ${s.c},0 ${PX}px ${s.c},0 -${PX}px ${s.c}` : 'none';
      s.d.style.transform = `translate(${snap(s.x)}px,${snap(s.y)}px)`; }
  }

  // ---------- scena 1: la ladra di cifre ----------
  function valueEl() {
    const v = document.querySelector('#hero .money'); if (!v || !/\d/.test(v.textContent) || v.children.length) return null;
    const r = v.getBoundingClientRect();
    return r.width > 0 && r.top > 70 && r.bottom < innerHeight - 60 ? v : null;
  }
  function steal() {
    const val = valueEl(), hero = document.getElementById('hero').getBoundingClientRect();
    const orig = val.textContent, chars = [...orig];
    const digits = chars.map((c, i) => /\d/.test(c) ? i : -1).filter(i => i >= 0);
    val.textContent = '';
    const spans = chars.map(c => { const s = document.createElement('span'); s.textContent = c; s.style.display = 'inline-block'; val.appendChild(s); return s; });
    const dig = spans[digits[Math.floor(rnd(0, digits.length))]]; dig.classList.add('mpx-shine');
    const D = dig.getBoundingClientRect(), V = val.getBoundingClientRect();
    const TOPTXT = snap(V.top + V.height * .22), EDGE = snap(hero.top + 1);   // il bordo alto delle cifre è la "piattaforma"
    const carry = dig.cloneNode(true); carry.className = 'mpx-carry mpx-shine';
    { const cs = getComputedStyle(val); for (const k of ['fontSize', 'fontWeight', 'fontFamily', 'lineHeight', 'letterSpacing', 'fontVariantNumeric']) carry.style[k] = cs[k]; }
    carry.style.width = D.width + 'px'; carry.style.height = D.height + 'px'; carry.style.display = 'none';
    wrap.appendChild(carry);
    const TIP = { stand: [-12.33, -13.33], peck: [-13.67, .67], crouch: [-12.33, -12.33] };   // punta del becco rispetto ai piedi
    const PERCH = { x: snap(D.left + D.width / 2 + 13.67 * PX), y: TOPTXT }, LAND = { x: PERCH.x + sc(134), y: EDGE }, H1 = { x: PERCH.x + sc(80), y: EDGE };
    const FROM = PERCH.x + sc(368) > innerWidth ? { x: PERCH.x + sc(368), y: 30 } : { x: PERCH.x + sc(420), y: -sc(130) };   // da destra, o dall'alto sugli schermi larghi
    const T = { inA: 1.0, land: 2.8, hop1: 3.7, hop2: 4.35, peck: 5.9, grab: 6.02, go: 7.2, back: 10.0, end: 11.2 };
    const glow = a => `drop-shadow(0 0 ${3 + 5 * a}px rgba(255,214,110,${.55 + .4 * a})) drop-shadow(0 0 ${10 + 8 * a}px rgba(154,215,255,${.25 + .3 * a}))`;
    const hop = (tb, t1, a, b, h, dur) => { const c = .07; if (tb < t1 || tb >= t1 + c + dur + .14) return null;
      if (tb < t1 + c) return { pose: 'crouch', x: a.x, y: a.y };
      if (tb < t1 + c + dur) { const u = (tb - t1 - c) / dur; return { pose: 'hop', x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - h * 4 * u * (1 - u), air: 1 }; }
      return { pose: 'crouch', x: b.x, y: b.y }; };
    function bird(tb) {
      if (tb < T.inA) return null;
      if (tb < T.land) {   // arriva in volo a ondate, frena con battiti rapidi
        const u = (tb - T.inA) / (T.land - T.inA), e = 1 - (1 - u) ** 2, n = Math.round(tb * 15);
        return { pose: u > .38 && u < .55 ? 'mid' : FLAP[n % 4], x: lerp(FROM.x, LAND.x, e), y: lerp(FROM.y, LAND.y, 1 - (1 - u) ** 1.7) - sc(16) * Math.sin(Math.PI * 2 * u) * (1 - u), air: 1 };
      }
      if (tb < T.land + .13) return { pose: 'crouch', ...LAND };
      const h = hop(tb, T.hop1, LAND, H1, sc(15), .3) || hop(tb, T.hop2, H1, PERCH, sc(26), .42); if (h) return h;
      if (tb < T.hop1) return { pose: tb > 3.25 && tb < 3.38 ? 'blink' : 'stand', ...LAND };
      if (tb < T.hop2) return { pose: 'stand', ...H1 };
      if (tb < T.peck) return { pose: (tb > 5.0 && tb < 5.2) || (tb > 5.33 && tb < 5.47) ? 'tail' : tb > 5.6 && tb < 5.73 ? 'blink' : 'stand', ...PERCH };
      if (tb < T.peck + .27) return { pose: 'peck', ...PERCH };
      if (tb < T.peck + .4) return { pose: 'crouch', ...PERCH };
      if (tb < T.go) return { pose: (tb > 6.6 && tb < 6.73) || (tb > 6.87 && tb < 7.0) ? 'tail' : tb > 6.4 && tb < 6.53 ? 'blink' : 'stand', ...PERCH };
      if (tb < T.go + .13) return { pose: 'crouch', ...PERCH };
      const u = (tb - T.go - .13) / 1.7, n = Math.round(tb * 15);
      if (u > 1) return null;
      return { pose: FLAP[n % 4], x: lerp(PERCH.x, -sc(140), u ** 1.3), y: lerp(PERCH.y, PERCH.y - sc(280), u ** 1.05) - sc(30) * Math.sin(Math.PI * Math.min(1, u * 1.4)), air: 1 };
    }
    let snd1 = false, snd2 = false, back = false;
    function restore() {   // la cifra torna: rimette il testo com'era (se nel frattempo l'app non l'ha già cambiato)
      carry.remove();
      if (val.isConnected && spans.every(s => s.parentNode === val)) val.textContent = orig;
    }
    function giveBack() { if (back) return; back = true; carry.style.display = 'none'; dig.style.visibility = ''; dig.style.transform = ''; dig.style.opacity = '';
      for (let i = 0; i < 10; i++) spark(snap(D.left + D.width / 2), snap(D.top + D.height / 2), rnd(.3, .6), rnd(-90, 90), rnd(-90, 60)); }
    return {
      z: 90,
      render(t, tb, dt) {
        const a = .5 + .5 * Math.sin(t * 5);
        dig.style.backgroundPosition = carry.style.backgroundPosition = `${100 - ((t * 55) % 160)}% 0`;
        dig.style.filter = glow(a * sm(t / .6)); carry.style.filter = glow(a);
        if (t < T.grab && Math.floor(t * 15) !== Math.floor((t - dt) * 15) && rnd() < .55) spark(snap(D.left + rnd(0, D.width)), snap(D.top + rnd(6, D.height - 4)), rnd(.2, .45));
        if (!snd1 && t > T.inA + .1) { snd1 = true; sound('soft'); }
        const b = bird(tb);
        if (b) {
          const ground = b.x > PERCH.x + sc(48) || tb < T.hop2 ? EDGE : TOPTXT;
          draw(b.pose, b.x, b.y, -1, b.air ? ground : null);
          if (t >= T.grab && !back) {   // la cifra nel becco
            if (!snd2) { snd2 = true; sound('star'); }
            const tip = TIP[b.pose] || TIP.stand, k = sm((t - T.grab) / .18);
            const cx = lerp(D.left, cur.x + tip[0] * PX - D.width / 2, k), cy = lerp(D.top, cur.y + tip[1] * PX - sc(8), k);
            carry.style.display = 'inline-block'; dig.style.visibility = 'hidden';
            carry.style.transform = `translate(${cx}px,${cy}px) rotate(${lerp(0, -14, k)}deg) scale(${lerp(1, .8, k)})`;
            if (b.air && Math.floor(t * 15) !== Math.floor((t - dt) * 15)) spark(snap(cx + D.width / 2 + rnd(-6, 6)), snap(cy + rnd(6, 24)), rnd(.4, .8), rnd(-10, 10), rnd(10, 30));
          }
        } else { draw(null); if (t >= T.grab) carry.style.display = 'none'; }
        if (t >= T.back) {   // la cifra ricade al suo posto
          if (!back) { giveBack(); back = true; }
          const k = clamp((t - T.back) / .35);
          dig.style.transform = `translateY(${-14 * (1 - sm(k))}px) scale(${.6 + .4 * sm(k) + .12 * Math.sin(Math.PI * k)})`; dig.style.opacity = sm(k * 2);
        }
        return t < T.end;
      },
      flee() { giveBack(); },
      cleanup: restore,
    };
  }

  // ---------- scena 2: la passeggiata sul fondo ----------
  function stroll() {
    const fab = document.querySelector('.fab'), fr = fab && fab.getBoundingClientRect().width > 0 ? fab.getBoundingClientRect() : null;
    const GY = snap(innerHeight - 18), wide = innerWidth > 700;
    const S = []; let t = 0, x = -sc(70);
    const add = (d, pose, dir, dx = 0, hy = 0) => { S.push({ t, d, pose, x, dir, dx, hy }); t += d; x += dx; };
    const walk = (steps, dir) => { for (let i = 0; i < steps; i++) { add(2 * F, i % 2 ? 'walk2' : 'walk1', dir, sc(9) * dir); add(F, 'stand', dir, sc(4) * dir); } };
    const hopRun = (to, dir) => { while ((to - x) * dir > sc(30)) { add(F, 'crouch', dir); add(3 * F, 'hop', dir, sc(45) * dir, sc(11)); } };   // le gazze corrono a saltelli
    walk(wide ? 5 : 8, 1);                                  // entra da sinistra, a passetti
    if (wide) { hopRun(innerWidth * .38, 1); add(.25, 'stand', 1); }
    add(.2, 'stand', 1); add(3 * F, 'peck', 1); add(2 * F, 'stand', 1); add(3 * F, 'peck', 1); add(.25, 'stand', 1);   // becchetta per terra
    walk(4, 1);
    add(.3, 'stand', 1); add(2 * F, 'blink', 1); add(.25, 'stand', 1);
    add(2 * F, 'crouch', 1); add(3 * F, 'hop', 1, 0, sc(8));                  // saltello e si gira verso di te
    add(.45, 'front', 0); add(2 * F, 'fblink', 0); add(.3, 'front', 0);
    add(.6, 'ftiltR', 0); add(.2, 'front', 0); add(.7, 'ftiltL', 0); add(.15, 'front', 0);   // inclina la testa di qua e di là
    add(.2, 'ftiltR2', 0); add(2 * F, 'front', 0); add(.25, 'ftiltR2', 0); add(.35, 'front', 0); add(2 * F, 'fblink', 0); add(.3, 'front', 0);
    add(3 * F, 'hop', 1, 0, sc(8)); add(2 * F, 'crouch', 1);                  // si rigira verso destra e prosegue
    add(.2, 'tail', 1); add(.15, 'stand', 1); add(.2, 'tail', 1);
    if (wide) { walk(3, 1); hopRun((fr ? fr.left : innerWidth) - sc(110), 1); add(.2, 'stand', 1); }
    walk(Math.ceil((innerWidth + sc(75) - x) / sc(13)), 1);                   // passa dietro il + ed esce dal bordo destro
    const END = t;
    return {
      z: fab ? Math.max(1, (+getComputedStyle(fab).zIndex || 6) - 1) : 5,      // sotto il +, così ci passa dietro
      render(tt, tb) {
        if (tb >= END) return false;
        let s = S[0]; for (const q of S) { if (q.t <= tb + 1e-6) s = q; else break; }
        const u = Math.min(1, (tb - s.t + F) / s.d);
        draw(s.pose, s.x + s.dx * u, GY - (s.hy ? s.hy * 4 * u * (1 - u) : 0), s.dir, GY);
        return true;
      },
    };
  }

  // ---------- fuga al primo tocco: decolla da dove si trova ----------
  function fleeTick(tb) {
    if (leaving.t < 0) { draw(null); return false; }
    const s = tb - leaving.t, dir = leaving.dir;
    if (s < F) { draw('crouch', leaving.x, leaving.y, dir, leaving.gy); return true; }
    const u = s - F, n = Math.round(tb * 15);
    draw(FLAP[n % 4], leaving.x + dir * sc(260) * u * (1 + u), leaving.y - sc(150) * u * (1 + .6 * u), dir === 0 ? 1 : dir, leaving.gy);
    return u < 2.2;
  }

  // ---------- ciclo ----------
  function tick(now) {
    const t = (now - t0) / 1000, dt = Math.max(0, t - lastT); lastT = t;
    const tb = Math.floor(t * 15 + 1e-6) / 15;
    const alive = leaving ? fleeTick(tb) : scene.render(t, tb, dt);
    sparkTick(dt);
    if (!alive && !sparks.length) return stop();
    if (!alive) draw(null);
    raf = requestAnimationFrame(tick);
  }
  function canShow() {
    return !reduced() && document.visibilityState === 'visible' && !document.querySelector('dialog[open]')
      && !document.getElementById('splash') && !document.body.classList.contains('selecting');
  }
  function play(name) {
    if (on || !canShow()) return false;
    const can = { steal: !!valueEl(), stroll: true };
    if (!name || !can[name]) { const opts = Object.keys(can).filter(k => can[k]), pool = opts.filter(k => k !== lastName);
      const from = pool.length ? pool : opts; name = from[Math.floor(rnd(0, from.length))]; }   // a caso, evitando di ripetere l'ultima
    PX = innerWidth > 900 ? 4 : 3;                     // un po' più grande sugli schermi larghi
    lastName = name; on = true; leaving = null; lastT = 0; clearTimeout(timer);
    const make = name === 'steal' ? steal : stroll;
    mount(90); scene = make(); wrap.style.zIndex = scene.z;
    t0 = performance.now(); raf = requestAnimationFrame(tick);
    return true;
  }
  function flee() {
    if (!on || leaving) return;
    scene.flee?.();
    const t = (performance.now() - t0) / 1000, tb = Math.floor(t * 15) / 15;
    const dir = cur.dir !== 0 ? cur.dir : (cur.x > innerWidth / 2 ? 1 : -1);
    leaving = { t: tb, x: cur.x, y: cur.y, gy: cur.gy, dir };
    if (el.style.display === 'none') leaving.t = -9;   // non si vede ancora: niente fuga da mostrare
  }
  function stop() {
    cancelAnimationFrame(raf); scene?.cleanup?.(); sparks.splice(0).forEach(s => s.d.remove());
    wrap?.remove(); wrap = el = sh = null; scene = null; on = false; leaving = null; arm();
  }
  function arm(ms = IDLE_MS) { clearTimeout(timer); if (enabled()) timer = setTimeout(() => { if (!play()) arm(5000); }, ms); }
  function activity(e) {
    if (e.type === 'pointermove' && e.pointerType !== 'mouse') return;
    if (e.target?.closest?.('header .logo')) return;   // il logo la chiama, non la fa scappare
    if (on) flee();
    if (!on) arm();
  }
  function init() {
    for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll', 'touchstart'])
      addEventListener(ev, activity, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (on) stop(); clearTimeout(timer); } else arm(); });
    document.querySelector('header .logo')?.addEventListener('click', () => { if (on) flee(); else play(); });
    arm();
  }
  return { init, play, flee, setEnabled(v) { localStorage.setItem('magpie:idle', v ? '1' : '0'); if (!v && on) flee(); arm(); } };
})();
Magpie.init();
