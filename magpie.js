// 🐦 Gazza a pixel: dopo 30 s senza toccare lo schermo (o toccando il logo in alto a sinistra) parte una scenetta a caso:
// · "ladra di cifre": una cifra del valore della collezione luccica, la gazza si posa sulla scheda, salta sul numero,
//   stacca la cifra col becco e vola via; poi la cifra torna al suo posto;
// · "passeggiata": entra furtiva sul fondo dello schermo, a passi lenti, si gira verso di te inclinando la testa,
//   poi scappa a saltelli rapidi dietro il + ed esce dal bordo destro;
// · "regalo": arriva con un oggetto luccicante nel becco (uno a caso tra dodici piccoli tesori), lo posa sopra il +, ti guarda e se ne va;
// · "specchio": si posa davanti al logo, si gira di schiena a tre quarti e lo guarda muovendo la testa; poi sbatte le ali, un "!" e vola via;
// · "bagnetto": si posa in un punto a caso e lì nasce una pozzanghera di cerchi concentrici; sguazza tra gli spruzzi, esce e si scrolla le piume;
// · "pisolino" (più rara): si posa sul pulsante Collection, si accuccia e si addormenta con piccole "z"; se la tocchi si sveglia di soprassalto.
// Al primo tocco (o tasto, rotella, movimento del mouse) vola via subito. Non blocca mai i tocchi (pointer-events: none).
// Sprite in magpie-sprites.png (16 pose da 37×41 pixel, generate da tools/magpie-pixel/); si muove a 15 fotogrammi
// al secondo e a scatti di un pixel d'arte, come uno sprite. Si spegne nel Menu → Notifications ("Idle magpie")
// e non compare con "riduci animazioni" del sistema.
const Magpie = (() => {
  const IDLE_MS = 30000, FW = 37, FH = 41;
  const POSES = ['stand', 'blink', 'tail', 'crouch', 'hop', 'peck', 'up', 'mid', 'down', 'walk1', 'walk2', 'front', 'fblink', 'ftiltL', 'ftiltR', 'ftiltR2', 'sleep', 'bk146', 'bk157', 'bk169', 'bkflapA', 'bkflapB', 'fq3L', 'fq3R', 'fproL', 'fproR', 'fpurr', 'fpurrL', 'fpurrR', 'fproLu', 'fproLd', 'fproRu', 'fproRd', 'fup', 'fdown'];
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
    el.style.display = sh.style.display = 'none';   // nascosta finché la scena non la disegna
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
  function spark(x, y, life, vx = 0, vy = 0, c = null, grav = 0) {   // c: colore (a caso se manca); grav: gravità, per le gocce
    const d = document.createElement('div'); d.className = 'mpx-sp'; d.style.width = d.style.height = PX + 'px'; wrap.appendChild(d);
    sparks.push({ d, x, y, vx, vy, life, grav, age: 0, c: c || ['#ffffff', '#ffe08a', '#9ad7ff', '#ff9adf'][Math.floor(rnd(0, 4))] });
  }
  function sparkTick(dt) {   // scintille a pixel: lampeggiano a scatti
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= .96; s.vy = s.vy * .96 + (s.grav || 0) * dt;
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
    const S = []; let t = 0, x = -sc(40);
    const add = (d, pose, dir, dx = 0, hy = 0) => { S.push({ t, d, pose, x, dir, dx, hy }); t += d; x += dx; };
    // passo furtivo: passi lunghi e lenti, senza fermarsi: alza la zampa, la allunga, la posa piano
    const sneak = (to) => { let i = 0; while (x < to) { const w = i++ % 2 ? 'walk2' : 'walk1';
      add(.18, w, 1, sc(8)); add(.14, w, 1, sc(3)); add(.18, 'stand', 1, sc(5)); } };
    // fuga: tre balzi verso destra; l'ultimo scavalca il + ed esce proprio dal bordo dello schermo
    const dash = () => { const L2 = (fr ? fr.left : innerWidth - sc(70)) - sc(40), d = (L2 - x) / 2;   // due balzi fino al +, il terzo lo scavalca
      add(2 * F, 'crouch', 1); add(6 * F, 'hop', 1, d, Math.min(d * .3, sc(45)));
      add(F, 'crouch', 1); add(6 * F, 'hop', 1, d, Math.min(d * .3, sc(45)));
      add(F, 'crouch', 1); add(7 * F, 'hop', 1, innerWidth + sc(80) - x, sc(95)); };
    sneak(innerWidth * .5 - sc(96));                         // entra piano piano da sinistra, come per non farsi vedere (si ferma un po' prima di metà schermo)
    add(.35, 'stand', 1); add(2 * F, 'blink', 1); add(.3, 'stand', 1);
    add(2 * F, 'crouch', 1); add(3 * F, 'hop', 1, 0, sc(8));                  // saltello e si gira verso di te
    add(.45, 'front', 0); add(2 * F, 'fblink', 0); add(.3, 'front', 0);
    add(.6, 'ftiltR', 0); add(.2, 'front', 0); add(.7, 'ftiltL', 0); add(.15, 'front', 0);   // inclina la testa di qua e di là: scoperta!
    add(.2, 'ftiltR2', 0); add(2 * F, 'front', 0); add(.25, 'ftiltR2', 0); add(.3, 'front', 0);
    add(2 * F, 'hop', 1, 0, sc(8));                                           // si rigira di scatto
    dash();
    const END = t;
    return {
      z: 90,                                                                    // sopra il +: con l'ultimo balzo lo scavalca
      render(tt, tb) {
        if (tb >= END) return false;
        let s = S[0]; for (const q of S) { if (q.t <= tb + 1e-6) s = q; else break; }
        const u = Math.min(1, (tb - s.t + F) / s.d);
        draw(s.pose, s.x + s.dx * u, GY - (s.hy ? s.hy * 4 * u * (1 - u) : 0), s.dir, GY);
        return true;
      },
    };
  }

  // ---------- scena 4: il pisolino ----------
  // si posa sul pulsante Collection, si guarda intorno, si gira un paio di volte per sistemarsi, si accuccia
  // e si addormenta: respira piano e salgono piccole "z" a pixel. Dopo un po' si sveglia, si stiracchia e vola via.
  // Se la tocchi mentre dorme si sveglia di soprassalto (un balzo e un "!") e scappa.
  function napSpot() {
    const b = document.querySelector('#wishseg > :first-child'); if (!b) return null;
    const r = b.getBoundingClientRect(); return r.width && r.top > 80 && r.bottom < innerHeight - 80 ? r : null;
  }
  const ZMAP = [['zzzz', '..z.', '.z..', 'zzzz'], ['zzzzz', '...z.', '..z..', '.z...', 'zzzzz']];
  function nap() {
    const r = napSpot(), GY = snap(r.top + 1), SPOT = { x: snap(r.left + r.width * .55), y: GY };
    const FROM = { x: -sc(60), y: Math.max(-sc(30), GY - sc(330)) };
    const T = { land: 2.2, turn1: 3.7, turn2: 4.25, doze: 4.9, sleep: 7.0, wake: 17.0, up: 19.6, gone: 21.4 };
    const zs = []; let nextZ = T.sleep + .4, zi = 0;
    const hop = (tb, t1, a, hgt, dur, d0, d1) => { if (tb < t1 || tb >= t1 + dur) return null; const u = (tb - t1) / dur;
      return { pose: u < .2 || u > .8 ? 'crouch' : 'hop', x: a.x, y: a.y - hgt * 4 * u * (1 - u), dir: u < .5 ? d0 : d1 }; };
    function bird(tb) {
      if (tb < .3) return null;
      if (tb < T.land) {   // arriva planando da sinistra
        const u = (tb - .3) / (T.land - .3), n = Math.round(tb * 15);
        return { pose: u > .45 && u < .7 ? 'mid' : FLAP[n % 4], x: lerp(FROM.x, SPOT.x, 1 - (1 - u) ** 2), y: lerp(FROM.y, GY, 1 - (1 - u) ** 1.6) - sc(16) * Math.sin(Math.PI * 2 * u) * (1 - u), dir: 1 };
      }
      if (tb < T.land + .13) return { pose: 'crouch', ...SPOT, dir: 1 };
      const h = hop(tb, T.turn1, SPOT, sc(6), .3, 1, -1) || hop(tb, T.turn2, SPOT, sc(5), .3, -1, 1); if (h) return h;   // si gira un paio di volte, come per sistemarsi
      if (tb < T.turn1) { const s = tb - T.land; return { pose: s > .5 && s < .63 ? 'blink' : s > .9 && s < 1.05 ? 'tail' : 'stand', ...SPOT, dir: s > 1.15 && s < 1.4 ? -1 : 1 }; }
      if (tb < T.doze) return { pose: 'stand', ...SPOT, dir: tb < T.turn2 ? -1 : 1 };
      if (tb < T.sleep) {   // si accuccia e le si chiudono gli occhi, piano piano
        const s = tb - T.doze;
        const pose = s < .5 ? 'crouch' : s < .8 ? 'sleep' : s < 1.2 ? 'crouch' : s < 1.75 ? 'sleep' : s < 1.9 ? 'crouch' : 'sleep';
        return { pose, ...SPOT, dir: 1 };
      }
      if (tb < T.wake) { const s = tb - T.sleep; return { pose: 'sleep', x: SPOT.x, y: GY - (s % 2.4 > 1.5 ? PX : 0), dir: 1, gy: GY }; }   // respira
      if (tb < T.up) {   // si sveglia, si stiracchia e ti guarda
        const s = tb - T.wake;
        const pose = s < .3 ? 'crouch' : s < .45 ? 'sleep' : s < .7 ? 'crouch' : s < .85 ? 'blink' : s < 1.2 ? 'stand' : s < 1.45 ? 'tail' : s < 1.6 ? 'stand' : s < 1.75 ? 'tail' : s < 1.95 ? 'stand' : 'front';
        return { pose, ...SPOT, dir: pose === 'front' ? 0 : 1 };
      }
      if (tb < T.up + .13) return { pose: 'crouch', ...SPOT, dir: 1 };
      const u = (tb - T.up - .13) / 1.6, n = Math.round(tb * 15); if (u > 1) return null;   // vola via in alto a destra
      return { pose: FLAP[n % 4], x: lerp(SPOT.x, SPOT.x + sc(400), u ** 1.2), y: GY - sc(330) * u - sc(18) * Math.sin(Math.PI * u), dir: 1 };
    }
    function zTick(t, dt, sleeping) {   // le "z": nascono sopra la testa, salgono ondeggiando e svaniscono a scatti
      if (sleeping && t >= nextZ) {
        const m = ZMAP[zi++ % 2], c = document.createElement('canvas'); c.width = m[0].length; c.height = m.length; c.className = 'mpx-z';
        const g = c.getContext('2d'); g.fillStyle = '#d9defa'; m.forEach((row, j) => [...row].forEach((ch, i) => ch === 'z' && g.fillRect(i, j, 1, 1)));
        c.style.width = m[0].length * PX + 'px'; c.style.height = m.length * PX + 'px'; wrap.appendChild(c);
        zs.push({ c, x: SPOT.x + sc(6), y: GY - sc(78), age: 0, ph: rnd(0, 6) }); nextZ = t + rnd(1.3, 1.9);
      }
      for (let i = zs.length - 1; i >= 0; i--) { const z = zs[i]; z.age += dt;
        if (z.age > 2.6) { z.c.remove(); zs.splice(i, 1); continue; }
        z.c.style.opacity = Math.ceil((1 - z.age / 2.6) * 4) / 4;
        z.c.style.transform = `translate(${snap(z.x + sc(14) * z.age + sc(6) * Math.sin(z.age * 2.4 + z.ph))}px,${snap(z.y - sc(26) * z.age)}px)`; }
    }
    const clear = () => zs.splice(0).forEach(z => z.c.remove());
    return {
      z: 90, jolt: true,
      render(tt, tb, dt) {
        const b = bird(tb);
        if (b) draw(b.pose, b.x, b.y, b.dir, b.gy ?? b.y); else draw(null);
        zTick(tt, dt || 0, tb >= T.sleep && tb < T.wake);
        return tb < T.gone || zs.length > 0;
      },
      after(t, dt) { zTick(t, dt, false); return zs.length > 0; },
      cleanup: clear,
    };
  }

  // ---------- scena 5: lo specchio ----------
  // la gazza è uno dei pochi animali che si riconosce allo specchio: si posa proprio davanti al logo (che è una gazza), si gira
  // di schiena a tre quarti e lo guarda; muove la testa di qua e di là, poi sbatte le ali
  // guardando il logo, compare un "!" (con il suono "star"), si gira e vola via
  function logoEl() {
    const l = document.querySelector('header .logo'); if (!l) return null;
    const r = l.getBoundingClientRect(); return r.width && r.top >= 0 && r.top < 80 ? l : null;
  }
  function mirror() {
    const lr = logoEl().getBoundingClientRect();
    const GY = snap(lr.bottom + sc(20));
    const P2 = { x: snap(lr.right + sc(6)), y: GY }, P1 = { x: snap(lr.right + sc(104)), y: GY };
    const FROM = { x: innerWidth + sc(60), y: GY - sc(60) };
    const T = { land: 2.0, step: 2.9, look: 3.9, jump: 9.0, up: 9.67, gone: 11.4 };   // jump: sbatte le ali (due battiti), up: si gira e vola via
    let bang = null;
    const hop = (tb, t1, a, b, hgt, dur, dir) => { const c = .07; if (tb < t1 || tb >= t1 + c + dur + .13) return null;
      if (tb < t1 + c) return { pose: 'crouch', ...a, dir };
      if (tb < t1 + c + dur) { const u = (tb - t1 - c) / dur; return { pose: 'hop', x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - hgt * 4 * u * (1 - u), dir }; }
      return { pose: 'crouch', ...b, dir }; };
    // lo guarda di schiena, a tre quarti (157°); muove la testa di qua (146°, più di profilo) e di là (169°, quasi di nuca) e torna a fissarlo
    const LOOK = [[1.0, 'bk157'], [.12, 'bk146'], [.5, 'bk146'], [.12, 'bk157'], [.12, 'bk169'], [.6, 'bk169'], [.12, 'bk157'], [.9, 'bk157'], [.12, 'bk146'], [.4, 'bk146'], [.12, 'bk157'], [1.0, 'bk157']];
    function bird(tb) {
      if (tb < .3) return null;
      if (tb < T.land) {   // arriva planando da destra
        const u = (tb - .3) / (T.land - .3), n = Math.round(tb * 15);
        return { pose: u > .45 && u < .7 ? 'mid' : FLAP[n % 4], x: lerp(FROM.x, P1.x, 1 - (1 - u) ** 2), y: lerp(FROM.y, GY, 1 - (1 - u) ** 1.4) - sc(12) * Math.sin(Math.PI * 2 * u) * (1 - u), dir: -1 };
      }
      if (tb < T.land + .13) return { pose: 'crouch', ...P1, dir: -1 };
      if (tb < T.step) return { pose: tb > 2.4 && tb < 2.53 ? 'blink' : 'stand', ...P1, dir: -1 };   // si accorge del logo
      if (tb < T.look) {   // passi verso il logo
        const u = (tb - T.step) / (T.look - T.step), w = Math.floor(u * 5);
        return { pose: w % 2 ? 'walk2' : 'walk1', x: lerp(P1.x, P2.x, sm(u)), y: GY, dir: -1 };
      }
      if (tb < T.jump) { let s = tb - T.look, pose = 'bk157'; for (const [d, p] of LOOK) { if (s < d) { pose = p; break; } s -= d; } return { pose, ...P2, dir: -1 }; }
      const WINGS = ['bkflapA', 'bkflapB', 'bkflapA', 'bk157'];
      if (tb < T.up) {   // sbatte le ali sul posto, guardando il logo (si solleva appena a ogni battito)
        const n = Math.floor((tb - T.jump) * 12), pose = WINGS[n % 4];
        return { pose, x: P2.x, y: GY - (pose === 'bkflapB' ? sc(3) : 0), dir: -1 };
      }
      if (tb < T.up + .13) return { pose: 'crouch', ...P2, dir: 1 };                                   // si gira…
      const u = (tb - T.up - .13) / 1.5, n = Math.round(tb * 15); if (u > 1) return null;              // …e vola via a destra
      return { pose: FLAP[n % 4], x: lerp(P2.x, P2.x + sc(420), u ** 1.2), y: GY + sc(30) * Math.sin(Math.PI * u) - sc(40) * u, dir: 1 };
    }
    return {
      z: 90,
      render(tt, tb) {
        const b = bird(tb);
        if (b) draw(b.pose, b.x, b.y, b.dir, b.gy ?? GY, b.k || 1); else draw(null);
        if (tb >= T.jump + .15 && !bang) {
          sound('star');   // "!" accanto alla testa
          const c = bang = document.createElement('canvas'); c.width = 2; c.height = 7; c.className = 'mpx-z';
          const g = c.getContext('2d'); g.fillStyle = '#ffe08a'; g.fillRect(0, 0, 2, 4); g.fillRect(0, 5, 2, 2);
          c.style.width = 2 * PX + 'px'; c.style.height = 7 * PX + 'px'; c.style.transform = `translate(${snap(P2.x - sc(22))}px,${snap(Math.max(sc(4), GY - sc(66)))}px)`; wrap.appendChild(c);
        }
        if (bang && tb >= T.up + .2) bang.style.display = 'none';
        return tb < T.gone;
      },
      cleanup() { bang?.remove(); },
    };
  }

  // ---------- scena 6: il bagnetto ----------
  // si posa in un punto a caso dello schermo e lì nasce una pozzanghera, fatta solo di cerchi concentrici che si allargano
  // propagandosi; ci sguazza tra gli spruzzi, poi salta fuori, si gira verso di te, si scrolla tutte le piume e vola via
  function bathSpot() { return innerWidth > 280 && innerHeight > 400; }
  function bath() {
    const GY = snap(innerHeight * rnd(.38, .78)), water = ['#9ad7ff', '#e8f6ff', '#5aa7e0'];
    const SPOT = { x: snap(innerWidth * rnd(.25, .7)), y: GY }, WY = GY, CLIP = 1e9;
    const side = SPOT.x > innerWidth * .55 ? -1 : 1, B = { x: snap(SPOT.x + side * sc(58)), y: GY }, A = SPOT, left = Math.random() < .5;   // esce verso il lato con più spazio
    const FROM = { x: left ? -sc(60) : innerWidth + sc(60), y: GY - sc(260) };
    const T = { land: 2.0, inP: 2.0, bath: 2.5, out: 6.0, front: 6.5, shake: 6.8, calm: 8.0, up: 8.8, gone: 10.5 };
    const drops = (x, y, n, sx = 1, up = 1) => { for (let i = 0; i < n; i++) spark(x + rnd(-sc(10), sc(10)), y, rnd(.35, .7), rnd(-90, 90) * sx, -rnd(60, 170) * up, water[Math.floor(rnd(0, water.length))], 520); };
    const rings = [];
    const ring = x => { const c = document.createElement('canvas'); c.className = 'mpx-z'; wrap.prepend(c); rings.push({ c, x, age: 0 }); };
    function ringTick(dt) {   // cerchi sull'acqua: ellissi a pixel che si allargano e svaniscono, dentro il pulsante
      for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i]; q.age += dt;
        if (q.age > 1.4) { q.c.remove(); rings.splice(i, 1); continue; }
        const w = Math.round(8 + q.age * 64), h = Math.max(3, Math.round(w / 4)); q.c.width = w; q.c.height = h;   // si allarga propagandosi
        const g = q.c.getContext('2d'); g.fillStyle = 'rgba(154,215,255,.9)';
        for (let a = 0; a < 64; a++) { const t = a / 64 * 2 * Math.PI; g.fillRect(Math.round((w - 1) / 2 + (w - 1) / 2 * Math.cos(t)), Math.round((h - 1) / 2 + (h - 1) / 2 * Math.sin(t)), 1, 1); }
        q.c.style.width = w * PX + 'px'; q.c.style.height = h * PX + 'px'; q.c.style.opacity = Math.ceil((1 - q.age / 1.4) * 4) / 4;
        q.c.style.transform = `translate(${snap(q.x - w * PX / 2)}px,${snap(GY - PX - h * PX / 2)}px)`; }
    }
    let done = {}, lastRing = 0; const once = (k, f) => { if (!done[k]) { done[k] = 1; f(); } };
    const hop = (tb, t1, a, b, hgt, dur, dir) => { const c = .07; if (tb < t1 || tb >= t1 + c + dur + .13) return null;
      if (tb < t1 + c) return { pose: 'crouch', ...a, dir, wet: a.y === WY };
      if (tb < t1 + c + dur) { const u = (tb - t1 - c) / dur; return { pose: 'hop', x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - hgt * 4 * u * (1 - u), dir, wet: true }; }
      return { pose: 'crouch', ...b, dir, wet: b.y === WY }; };
    function bird(tb) {
      if (tb < .3) return null;
      if (tb < T.land) {   // arriva planando da sinistra
        const u = (tb - .3) / (T.land - .3), n = Math.round(tb * 15);
        return { pose: u > .45 && u < .7 ? 'mid' : FLAP[n % 4], x: lerp(FROM.x, A.x, 1 - (1 - u) ** 2), y: lerp(FROM.y, GY, 1 - (1 - u) ** 1.5) - sc(14) * Math.sin(Math.PI * 2 * u) * (1 - u), dir: left ? 1 : -1 };
      }
      const h = hop(tb, T.out, SPOT, B, sc(22), .32, side); if (h) return h;
      if (tb < T.bath) return { pose: 'crouch', ...SPOT, dir: left ? 1 : -1 };                        // si posa: nasce la pozzanghera
      if (tb < T.out) {   // sguazza: si immerge, sbatte le ali, si gira; spruzzi e cerchi a ogni tuffo
        const s = tb - T.bath, n = Math.floor(s * 7.5);
        const seq = ['crouch', 'peck', 'crouch', 'up', 'mid', 'down', 'crouch', 'tail'], pose = s < 0 ? 'crouch' : seq[n % seq.length];
        if (s > 0 && ['peck', 'down'].includes(pose)) once('d' + n, () => drops(SPOT.x, GY - sc(4), 5));
        return { pose, x: SPOT.x, y: WY + (pose === 'crouch' ? PX : 0), dir: Math.floor(s / 1.2) % 2 ? -1 : 1, wet: true };
      }
      if (tb < T.front) return { pose: tb - T.out < .6 && Math.floor(tb * 15) % 3 === 0 ? 'tail' : 'stand', ...B, dir: side };
      if (tb < T.shake) return { pose: 'front', ...B, dir: 0 };
      if (tb < T.calm) {   // si scrolla tutta: gonfia le piume e scuote la testa di qua e di là
        const s = tb - T.shake, n = Math.floor(s * 15), wob = Math.floor(n / 2) % 2;
        if (n % 3 === 0) once('s' + n, () => { drops(B.x - sc(14), GY - sc(40), 3, 1.6, .6); drops(B.x + sc(14), GY - sc(40), 3, 1.6, .6); });
        return { pose: wob ? 'ftiltL' : 'ftiltR', x: B.x + (wob ? -PX : PX), y: GY, dir: 0, k: s < 1.0 ? 13 / 12 : 1 };
      }
      if (tb < T.up) { const s = tb - T.calm; return { pose: s > .25 && s < .4 ? 'fblink' : 'front', ...B, dir: 0 }; }   // tutta asciutta
      if (tb < T.up + .13) return { pose: 'crouch', ...B, dir: 1 };
      const u = (tb - T.up - .13) / 1.5, n = Math.round(tb * 15); if (u > 1) return null;   // vola via a destra
      return { pose: FLAP[n % 4], x: lerp(B.x, B.x + sc(400), u ** 1.2), y: GY - sc(300) * u - sc(18) * Math.sin(Math.PI * u), dir: 1 };
    }
    const unclip = () => { if (el) el.style.clipPath = ''; if (sh) sh.style.visibility = ''; };
    return {
      z: 90,
      render(tt, tb, dt) {
        if (tb >= T.land) once('splash', () => { drops(SPOT.x, GY - sc(4), 10); ring(SPOT.x); });
        if (tb >= T.land && tb < T.out && tt - lastRing > .45) { lastRing = tt; ring(SPOT.x + rnd(-sc(4), sc(4))); }   // la pozzanghera: cerchi concentrici continui
        const b = bird(tb);
        if (b) draw(b.pose, b.x, b.y, b.dir, b.wet ? GY : GY, b.k || 1); else draw(null);
        // mezza immersa: nasconde la parte della gazza sotto il bordo del pulsante
        if (b && b.wet && b.y > CLIP) { const top = b.y - AY * PX * (b.k || 1); el.style.clipPath = `inset(0 0 ${Math.max(0, FH * PX - (CLIP - top))}px 0)`; sh.style.visibility = 'hidden'; }
        else unclip();
        ringTick(dt || 0);
        return tb < T.gone || rings.length > 0;
      },
      cleanup() { unclip(); rings.splice(0).forEach(q => q.c.remove()); },
    };
  }

  // ---------- scena 3: il regalo ----------
  // le gazze (come i corvi) a volte portano piccoli "doni": arriva in volo con un oggetto luccicante nel becco,
  // lo posa sopra il tasto +, lo sistema col becco, ti guarda e se ne va; il dono brilla ancora un po', poi svanisce in scintille
  const GIFTS = {   // piccoli tesori: vetri di mare, scheggia, biglia, tappo, moneta, bottone, chiavetta, stagnola, perla, anellino
    glass: { pal: { a: 'rgba(232,251,255,0.95)', b: 'rgba(216,244,255,0.4)', W: '#ffffff', c: 'rgba(168,216,234,0.75)' }, map: ['..aaaa..', '.aWbbba.', 'abWbbbba', 'abbbbbca', '.abbbca.', '..aaa...'] },
    green: { pal: { a: 'rgba(63,154,98,0.9)', b: 'rgba(108,201,141,0.45)', W: 'rgba(234,255,239,0.95)', c: 'rgba(44,113,72,0.7)' }, map: ['..aaaa..', '.aWbbba.', 'abWbbbba', 'abbbbbca', '.abbbca.', '..aaa...'] },
    cobalt: { pal: { a: 'rgba(47,95,196,0.9)', b: 'rgba(91,140,240,0.45)', W: 'rgba(230,239,255,0.95)', c: 'rgba(31,63,138,0.7)' }, map: ['..aaaa..', '.aWbbba.', 'abWbbbba', 'abbbbbca', '.abbbca.', '..aaa...'] },
    shard: { pal: { a: 'rgba(232,251,255,0.95)', b: 'rgba(216,244,255,0.38)', W: '#ffffff', c: 'rgba(168,216,234,0.75)' }, map: ['...a...', '..aWa..', '..abWa.', '.abbba.', '.abbbca', 'abbbca.', 'aaaaa..'] },
    marble: { pal: { a: 'rgba(207,230,240,0.9)', b: 'rgba(191,224,238,0.35)', W: 'rgba(255,255,255,0.95)', s: 'rgba(58,142,230,0.95)', o: 'rgba(255,138,58,0.95)' }, map: ['.aaaa.', 'aWbbsa', 'absosa', 'absoba', 'asobba', '.aaaa.'] },
    cap: { pal: { K: '#2a070b', L: '#ff6b5e', R: '#e2262f', D: '#a3141e', W: '#ffffff' }, map: ['.K.K.K.', 'KKLLRKK', '.KWRRDK', 'KKRRRDK', '.KRRDDK', 'KKDDDKK', '.K.K.K.'] },
    coin: { pal: { K: '#7a4a10', Y: '#ffcf5a', O: '#d9902a', W: '#fff6d0' }, map: ['.KKK.', 'KWYYK', 'KYYOK', 'KYOOK', '.KKK.'] },
    button: { pal: { K: '#3a1f4a', P: '#c77dff', H: '#2a1236', L: '#e6c2ff' }, map: ['.KKK.', 'KLPPK', 'KHPHK', 'KPPPK', '.KKK.'] },
    key: { pal: { K: '#6a4410', Y: '#f2c04a', W: '#fff2c0' }, map: ['.KKK.....', 'KYWYKKKKK', 'KY.YYYYYK', 'KYYYKKYYK', '.KKK..KK.'] },
    foil: { pal: { K: '#3c414c', S: '#b8bec8', L: '#e8ecf2', D: '#6d7380', W: '#ffffff' }, map: ['.KKK.', 'KWLSK', 'KLDSK', 'KSLDK', '.KKK.'] },
    pearl: { pal: { a: '#8a8090', b: '#f3ecf2', W: '#ffffff', c: '#cbbfd0' }, map: ['.aaa.', 'aWbba', 'abbca', 'abcca', '.aaa.'] },
    ring: { pal: { B: '#5ab8ff', L: '#e6f6ff', Y: '#ffcf5a', O: '#c9832a' }, map: ['..L..', '.BLB.', 'Y.B.Y', 'Y...O', '.OOO.'] },
  };
  function giftSprite(kind) {
    const g = GIFTS[kind], h = g.map.length, w = g.map[0].length, c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    g.map.forEach((row, j) => [...row].forEach((ch, i) => { if (g.pal[ch]) { x.fillStyle = g.pal[ch]; x.fillRect(i, j, 1, 1); } }));
    c.className = 'mpx-gift'; c.style.width = w * PX + 'px'; c.style.height = h * PX + 'px';
    return { c, w: w * PX, h: h * PX };
  }
  function gift() {
    const fab = document.querySelector('.fab'), fr = fab && fab.getBoundingClientRect().width > 0 ? fab.getBoundingClientRect() : null;
    const GY = snap(innerHeight - 18);
    const kind = Object.keys(GIFTS)[Math.floor(rnd(0, Object.keys(GIFTS).length))], G = giftSprite(kind); wrap.appendChild(G.c);
    G.c.addEventListener('click', () => openNest());   // toccando il dono posato si apre il nido
    const gsh = document.createElement('div'); gsh.className = 'mpx-sh'; gsh.style.height = PX + 'px'; gsh.style.width = G.w - 2 * PX + 'px'; gsh.style.display = 'none'; wrap.appendChild(gsh);
    // atterra a terra a sinistra del +, salta sopra il tasto e ci posa il dono (senza il +: lo posa a terra)
    const SPOT = fr ? { x: snap(fr.left + sc(12)), y: snap(fr.top) } : { x: snap(innerWidth - sc(156)), y: GY };
    const H0 = { x: SPOT.x - sc(fr ? 74 : 24), y: GY };
    const GB = fr ? snap(fr.top + PX) : GY;                                              // dove poggia il dono
    const FROM = { x: Math.max(-sc(50), H0.x - sc(520)), y: Math.max(sc(60), GY - sc(430)) };   // entra dal bordo sinistro, in alto
    const TIP = { stand: [-12.33, -13.33], peck: [-13.67, .67], crouch: [-12.33, -12.33], blink: [-12.33, -13.33], tail: [-12.33, -13.33], hop: [-12.33, -13.33] };
    const T = { inA: .5, land: 2.6, hop: 3.45, drop: 4.2, nudge: 5.35, back: 6.0, turn: 6.6, look: 7.0, away: 9.6, gone: 11.6, end: 12.6 };
    let dropped = false, gx = 0, dx0 = 0, dy0 = 0, nudged = false, s1 = false, s2 = false, goneAt = T.gone, puffed = false;
    const hop = (tb, t1, a, b, hgt, dur, dir) => { const c = .07; if (tb < t1 || tb >= t1 + c + dur + .14) return null;
      if (tb < t1 + c) return { pose: 'crouch', x: a.x, y: a.y, dir };
      if (tb < t1 + c + dur) { const u = (tb - t1 - c) / dur; return { pose: 'hop', x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - hgt * 4 * u * (1 - u), dir, air: 1 }; }
      return { pose: 'crouch', x: b.x, y: b.y, dir }; };
    const BACK = { x: SPOT.x - sc(fr ? 58 : 15), y: GY };
    function bird(tb) {
      if (tb < T.inA) return null;
      if (tb < T.land) {   // arriva planando dall'alto a sinistra, con battiti lenti e una frenata
        const u = (tb - T.inA) / (T.land - T.inA), e = 1 - (1 - u) ** 2, n = Math.round(tb * 15);
        return { pose: u > .35 && u < .6 ? 'mid' : FLAP[n % 4], x: lerp(FROM.x, H0.x, e), y: lerp(FROM.y, GY, 1 - (1 - u) ** 1.6) - sc(18) * Math.sin(Math.PI * 2 * u) * (1 - u), dir: 1, air: 1 };
      }
      if (tb < T.land + .13) return { pose: 'crouch', ...H0, dir: 1 };
      const h = hop(tb, T.hop, H0, SPOT, sc(fr ? 20 : 12), .38, 1) || hop(tb, T.back, SPOT, BACK, sc(10), .3, 1) || hop(tb, T.turn, BACK, BACK, sc(8), .2, 1); if (h) return h;
      if (tb < T.hop) return { pose: tb > 3.0 && tb < 3.13 ? 'blink' : 'stand', ...H0, dir: 1 };
      if (tb < T.drop) return { pose: tb > 3.95 && tb < 4.08 ? 'tail' : 'stand', ...SPOT, dir: 1 };
      if (tb < T.drop + .33) return { pose: 'peck', ...SPOT, dir: 1 };                      // posa il dono
      if (tb < T.nudge) return { pose: tb > 4.75 && tb < 4.88 ? 'blink' : tb > 5.05 && tb < 5.18 ? 'tail' : 'stand', ...SPOT, dir: 1 };
      if (tb < T.nudge + .2) return { pose: 'peck', ...SPOT, dir: 1 };                      // lo sistema col becco
      if (tb < T.back) return { pose: 'stand', ...SPOT, dir: 1 };
      if (tb < T.turn) return { pose: 'stand', ...BACK, dir: 1 };
      if (tb < T.away) {   // ti guarda, inclina la testa come per dire "è per te"
        const s = tb - T.look;
        const pose = s < .35 ? 'front' : s < .95 ? 'ftiltR' : s < 1.1 ? 'front' : s < 1.6 ? 'ftiltL' : s < 1.73 ? 'fblink' : s < 2.0 ? 'front' : s < 2.2 ? 'ftiltR2' : 'front';
        return { pose, ...BACK, dir: 0 };
      }
      if (tb < T.away + .13) return { pose: 'crouch', ...BACK, dir: -1 };
      const u = (tb - T.away - .13) / 1.6, n = Math.round(tb * 15); if (u > 1) return null;   // vola via in alto a sinistra
      return { pose: FLAP[n % 4], x: lerp(BACK.x, BACK.x - sc(380), u ** 1.25), y: GY - sc(420) * u ** 1.1 - sc(20) * Math.sin(Math.PI * u), dir: -1, air: 1 };
    }
    const glow = a => `drop-shadow(0 0 ${2 + 4 * a}px rgba(255,214,110,${.45 + .4 * a})) drop-shadow(0 0 ${8 + 8 * a}px rgba(154,215,255,${.2 + .3 * a}))`;
    function giftTick(t, dt, b) {   // il dono: nel becco, poi a terra; luccica e alla fine svanisce in scintille
      const step = Math.floor(t * 15) !== Math.floor((t - dt) * 15);
      if (t >= goneAt) {
        if (!puffed) { puffed = true; for (let i = 0; i < 14; i++) spark(gx + G.w / 2, GB - G.h / 2, rnd(.35, .8), rnd(-80, 80), rnd(-110, 20)); }
        G.c.style.display = gsh.style.display = 'none'; return t < goneAt + .9;
      }
      if (!dropped) {
        if (!b) { G.c.style.display = 'none'; return true; }
        const tip = TIP[b.pose] || TIP.stand, bx = cur.x + (cur.dir > 0 ? -1 : 1) * tip[0] * PX, by = cur.y + tip[1] * PX;
        G.c.style.display = ''; G.c.style.transform = `translate(${snap(bx - G.w / 2)}px,${snap(by - PX)}px)`;
        G.c.style.filter = glow(.3);
        if (b.pose === 'peck' && t >= T.drop + .1) { dropped = true; dx0 = bx - G.w / 2; dy0 = by - PX + G.h; gx = snap(fr ? fr.left + fr.width / 2 - G.w / 2 : dx0); if (!s2) { s2 = true; sound('treasure'); } nestAdd(kind); G.c.classList.add('tap'); }
        return true;
      }
      const sinceDrop = t - T.drop - .1, k = clamp(sinceDrop / .22);                 // cade dal becco al centro del tasto e rimbalza
      const bounce = sinceDrop < .22 ? 0 : sinceDrop < .5 ? Math.abs(Math.sin(Math.PI * (sinceDrop - .22) / .28)) * sc(5) * (1 - (sinceDrop - .22) / .28) : 0;
      const fx = sinceDrop < .22 ? snap(lerp(dx0, gx, k)) : gx, fy = sinceDrop < .22 ? lerp(dy0, GB, k * k) - sc(8) * Math.sin(Math.PI * k) : GB;
      if (!nudged && t >= T.nudge + .07) { nudged = true; gx += PX; for (let i = 0; i < 4; i++) spark(gx + G.w / 2, GB - G.h / 2, rnd(.2, .4), rnd(-50, 50), rnd(-60, -10)); }
      const wob = nudged && t < T.nudge + .4 ? (Math.floor(t * 15) % 2 ? 6 : -6) : 0;
      G.c.style.display = gsh.style.display = '';
      G.c.style.transform = `translate(${fx}px,${snap(fy - G.h - bounce)}px) rotate(${wob}deg)`;
      gsh.style.transform = `translate(${gx + PX}px,${GB - PX}px)`;
      const a = .5 + .5 * Math.sin(t * 5); G.c.style.filter = glow(a);
      if (step && rnd() < .35) spark(snap(gx + rnd(0, G.w)), snap(GB - rnd(0, G.h + sc(6))), rnd(.2, .45));
      return true;
    }
    return {
      z: 90,
      render(t, tb, dt) {
        const b = bird(tb);
        if (b) draw(b.pose, b.x, b.y, b.dir, b.air ? GY : null); else draw(null);
        return giftTick(t, dt, b) || !!b;
      },
      flee(t) { if (!dropped) goneAt = -1; else goneAt = Math.min(goneAt, t + 1.2); },   // ancora nel becco: se lo porta via
      after(t, dt) { return giftTick(t, dt, null); },
    };
  }

  // ---------- il nido: la collezione dei regali della gazza (Menu → Play → Magpie's nest) ----------
  const NEST_KEY = 'magpie:nest';
  const NAMES = { glass: 'Clear sea glass', green: 'Green sea glass', cobalt: 'Cobalt sea glass', shard: 'Glass shard', marble: 'Marble', cap: 'Crown cap',
    coin: 'Coin', button: 'Button', key: 'Little key', foil: 'Foil ball', pearl: 'Pearl', ring: 'Ring' };
  const nest = () => { try { return Object.assign({ c: {}, n: 0, last: null, seen: 0 }, JSON.parse(localStorage.getItem(NEST_KEY) || '{}')); } catch { return { c: {}, n: 0, last: null, seen: 0 }; } };
  function nestAdd(k) { const N = nest(); N.c[k] = (N.c[k] || 0) + 1; N.n++; N.last = { k, at: Date.now() }; localStorage.setItem(NEST_KEY, JSON.stringify(N)); }
  function nestSummary() { const N = nest(), got = Object.keys(GIFTS).filter(k => N.c[k]).length, tot = Object.keys(GIFTS).length;
    return N.n ? `${got} of ${tot} treasures · ${N.n} ${N.n === 1 ? 'gift' : 'gifts'} so far` : 'No gifts yet · leave MAGPIE idle or tap the logo'; }
  function paint(c, k, z) { const g = GIFTS[k], h = g.map.length, w = g.map[0].length; c.width = w; c.height = h; const x = c.getContext('2d');
    g.map.forEach((row, j) => [...row].forEach((ch, i) => { if (g.pal[ch]) { x.fillStyle = g.pal[ch]; x.fillRect(i, j, 1, 1); } })); c.style.width = w * z + 'px'; c.style.height = h * z + 'px'; }
  function when(t) { const d = new Date(t), today = new Date(); const days = Math.round((new Date(today.toDateString()) - new Date(d.toDateString())) / 864e5);
    return days === 0 ? 'today' : days === 1 ? 'yesterday' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
  function renderNest() {
    const box = document.getElementById('nest'); if (!box) return;
    const N = nest(), keys = Object.keys(GIFTS), got = keys.filter(k => N.c[k]).length;
    const fresh = N.last && N.last.at > (N.seen || 0) ? N.last.k : null;
    box.innerHTML = `<div class="nest-head"><canvas class="nest-bird" width="${FW}" height="${FH}"></canvas><div class="nest-sum"><b>${got} of ${keys.length} treasures</b>
      <small>${N.n ? `${N.n} ${N.n === 1 ? 'gift' : 'gifts'} so far · last: ${NAMES[N.last.k].toLowerCase()}, ${when(N.last.at)}` : 'No gifts yet'}</small>
      <div class="nest-bar"><i style="width:${Math.round(got / keys.length * 100)}%"></i></div></div></div>
      <div class="nest-grid">${keys.map(k => `<div class="nest-cell${N.c[k] ? '' : ' off'}${k === fresh ? ' new' : ''}"><div class="slot"><canvas data-k="${k}"></canvas></div>
        <span>${N.c[k] ? NAMES[k] : '???'}</span>${N.c[k] > 1 ? `<em>×${N.c[k]}</em>` : ''}</div>`).join('')}</div>
      ${got === keys.length ? '<p class="nest-done">✨ Nest complete! Maggie keeps bringing gifts.</p>' : ''}`;
    box.querySelectorAll('canvas[data-k]').forEach(c => paint(c, c.dataset.k, 5));
    N.seen = Date.now(); localStorage.setItem(NEST_KEY, JSON.stringify(N));
    nestLive(box);
  }
  // nel nido Maggie è viva: il corpo resta fermo e si muove solo la testa (sbatte le palpebre, la inclina, si guarda intorno),
  // e la gira verso il punto in cui tocchi lo schermo, in tutte le direzioni: di profilo (anche col becco in su o in giù), in alto o in basso; se tocchi lei,
  // chiude gli occhi e dondola la testa, compiaciuta; i tesori raccolti ogni tanto luccicano, come la cifra della ladra
  const NB = { x: 8, y: 12, w: 22, h: 28 }, NZ = 4;                         // il ritaglio della posa di fronte, ingrandito 4 volte
  let nestRaf = 0, nestTap = null;
  const PURR = .9;                                                           // le coccole durano quanto il chime (sounds/magpie-pet.mp3)
  function nestLive(box) {
    cancelAnimationFrame(nestRaf);
    const nb = box.querySelector('.nest-bird'); nb.width = NB.w; nb.height = NB.h; nb.style.width = NB.w * NZ + 'px'; nb.style.height = NB.h * NZ + 'px';
    const g = nb.getContext('2d'), im = new Image(); let pose = '', hold = 0, cur = 'front', tw = 1, shown = 'front', turnT = 0, purr = 0;
    const show = p => { if (p === pose || !im.complete) return; pose = p; g.clearRect(0, 0, NB.w, NB.h); g.drawImage(im, POSES.indexOf(p) * FW + NB.x, NB.y, NB.w, NB.h, 0, 0, NB.w, NB.h); };
    im.onload = () => show('front'); im.src = 'magpie-sprites.png';
    if (nestTap) removeEventListener('pointerdown', nestTap, true);
    nestTap = e => {   // gira la testa verso il dito
      if (!nb.isConnected) return; const r = nb.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2);
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { if (purr <= 0) sound('pet'); purr = PURR; hold = 0; return; }   // toccata lei: compiaciuta, con un piccolo chime
      // guarda verso il dito in tutte le direzioni: otto settori di 45° attorno alla testa (destra, su a destra, su, su a sinistra…)
      const dy = e.clientY - (r.top + r.height * .17), sec = Math.round(Math.atan2(-dy, dx) / (Math.PI / 4));
      cur = { 0: 'fproR', 1: 'fproRu', 2: 'fup', 3: 'fproLu', 4: 'fproL', '-4': 'fproL', '-3': 'fproLd', '-2': 'fdown', '-1': 'fproRd' }[sec]; hold = 1.6;
    };
    addEventListener('pointerdown', nestTap, true);
    const cells = () => [...box.querySelectorAll('.nest-cell:not(.off) canvas')];
    const tws = [], z = 5;   // lato di un pixel della stellina
    const twinkle = c => { const st = document.createElement('i'); st.className = 'nest-tw'; st.style.width = st.style.height = z + 'px';
      const r = c.getBoundingClientRect(), pr = c.parentElement.getBoundingClientRect();
      st.style.left = Math.round((r.left - pr.left + rnd(.1, .9) * r.width) / z) * z + 'px'; st.style.top = Math.round((r.top - pr.top + rnd(.1, .8) * r.height) / z) * z + 'px';
      c.parentElement.appendChild(st); tws.push({ st, age: 0, life: rnd(.45, .8), c: ['#ffffff', '#ffe08a', '#9ad7ff', '#ff9adf'][Math.floor(rnd(0, 4))] }); };
    function twTick(dt) { for (let i = tws.length - 1; i >= 0; i--) { const q = tws[i]; q.age += dt;
      if (q.age > q.life) { q.st.remove(); tws.splice(i, 1); continue; }
      const big = q.age < q.life * .5 && Math.floor(q.age * 15) % 2 === 0;
      q.st.style.background = q.c; q.st.style.boxShadow = big ? `${z}px 0 ${q.c},-${z}px 0 ${q.c},0 ${z}px ${q.c},0 -${z}px ${q.c}` : 'none'; } }
    let last = performance.now(), next = 1.2;
    (function loop(now) {
      if (!nb.isConnected || !nb.offsetParent) { removeEventListener('pointerdown', nestTap, true); nestTap = null; return; }   // pagina chiusa
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      if (hold > 0) hold -= dt;
      else if ((next -= dt) <= 0) {   // da sola: quasi sempre ti guarda, ogni tanto sbatte le palpebre o inclina la testa
        const r = Math.random(); cur = r < .3 ? 'fblink' : r < .42 ? 'ftiltL' : r < .54 ? 'ftiltR' : r < .62 ? 'ftiltR2' : r < .74 ? 'fq3L' : r < .86 ? 'fq3R' : r < .93 ? 'fproL' : 'fproR';
        hold = cur === 'fblink' ? .14 : rnd(.6, 1.3); next = rnd(1.2, 3.2) + hold;
      }
      if (purr > 0) {   // occhi chiusi, dondola la testa di qua e di là, poi torna a guardarti
        purr -= dt; shown = 'front'; show(purr > 0 ? ['fpurrL', 'fpurr', 'fpurrR', 'fpurr'][Math.min(3, Math.floor((PURR - purr) / (PURR / 4)))] : 'front');   // un solo dondolio, lungo quanto il chime
        twTick(dt); nestRaf = requestAnimationFrame(loop); return;
      }
      const want = hold > 0 ? cur : 'front';
      if (want !== shown) {   // da profilo a fronte (o viceversa) passa un attimo per il tre quarti
        const side = (want + shown).match(/pro(L|R)/), mid = side ? 'fq3' + side[1] : null;
        if (mid && want !== mid && shown !== mid && !/q3/.test(shown) && !/q3/.test(want)) { shown = mid; turnT = .08; }
        else if ((turnT -= dt) <= 0) shown = want;
      }
      show(shown);
      // luccichio calmo: ogni tanto, su un tesoro a caso, spuntano poche scintille a pixel a forma di stellina,
      // le stesse della cifra che Maggie ruba (lampeggiano a scatti, grandi e piccole, e si spengono)
      if ((tw -= dt) <= 0) { const cs = cells(); tw = rnd(1.4, 3.6);
        if (cs.length) { const c = cs[Math.floor(rnd(0, cs.length))], n = Math.random() < .6 ? 1 : 2;
          for (let i = 0; i < n; i++) setTimeout(() => twinkle(c), i * rnd(150, 400)); } }
      twTick(dt);
      nestRaf = requestAnimationFrame(loop);
    })(last);
  }
  function menuPage(page) {   // chiamata dal menu quando cambia pagina
    const sm = document.getElementById('ms-nest'); if (sm) sm.textContent = nestSummary();
    if (page === 'nest') renderNest();
  }
  function openNest() {
    const d = document.getElementById('dlg-menu'); if (!d) return;
    if (!d.open) document.getElementById('btn-menu')?.click();
    if (typeof menuGo === 'function') menuGo('nest');
  }

  // ---------- fuga al primo tocco: decolla da dove si trova ----------
  function fleeTick(tb) {
    if (leaving.t < 0) { draw(null); return false; }
    let s = tb - leaving.t; const dir = leaving.dir;
    if (leaving.jolt) {   // svegliata di soprassalto: un balzo sul posto con un "!" sopra la testa e poi scappa
      if (!leaving.bang) { const c = leaving.bang = document.createElement('canvas'); c.width = 2; c.height = 7; c.className = 'mpx-z';
        const g = c.getContext('2d'); g.fillStyle = '#ffe08a'; g.fillRect(0, 0, 2, 4); g.fillRect(0, 5, 2, 2);
        c.style.width = 2 * PX + 'px'; c.style.height = 7 * PX + 'px'; c.style.transform = `translate(${snap(leaving.x + sc(4))}px,${snap(leaving.y - sc(84))}px)`; wrap.appendChild(c); }
      if (s > .7) leaving.bang.remove();
      if (s < .4) { const u = s / .4; draw(u < .15 ? 'crouch' : 'up', leaving.x, leaving.y - sc(16) * Math.sin(Math.PI * Math.min(1, u * 1.3)), 1, leaving.gy); return true; }
      s -= .4;
    }
    if (s < F) { draw('crouch', leaving.x, leaving.y, dir, leaving.gy); return true; }
    const u = s - F, n = Math.round(tb * 15);
    draw(FLAP[n % 4], leaving.x + dir * sc(260) * u * (1 + u), leaving.y - sc(150) * u * (1 + .6 * u), dir === 0 ? 1 : dir, leaving.gy);
    return u < 2.2;
  }

  // ---------- ciclo ----------
  function tick(now) {
    const t = (now - t0) / 1000, dt = Math.max(0, t - lastT); lastT = t;
    const tb = Math.floor(t * 15 + 1e-6) / 15;
    const alive = leaving ? (s => fleeTick(tb) || s)(scene.after ? scene.after(t, dt) : false) : scene.render(t, tb, dt);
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
    const can = { steal: !!valueEl(), stroll: true, gift: true, nap: !!napSpot() && (name === 'nap' || Math.random() < .5), mirror: !!logoEl(), bath: !!bathSpot() };   // il pisolino è più raro
    if (!name || !can[name]) { const opts = Object.keys(can).filter(k => can[k]), pool = opts.filter(k => k !== lastName);
      const from = pool.length ? pool : opts; name = from[Math.floor(rnd(0, from.length))]; }   // a caso, evitando di ripetere l'ultima
    PX = innerWidth > 900 ? 4 : 3;                     // un po' più grande sugli schermi larghi
    lastName = name; on = true; leaving = null; lastT = 0; clearTimeout(timer);
    const make = { steal, stroll, gift, nap, mirror, bath }[name];
    mount(90); scene = make(); wrap.style.zIndex = scene.z;
    t0 = performance.now(); raf = requestAnimationFrame(tick);
    return true;
  }
  function flee() {
    if (!on || leaving) return;
    const t = (performance.now() - t0) / 1000, tb = Math.floor(t * 15) / 15;
    scene.flee?.(t);
    const dir = cur.dir !== 0 ? cur.dir : (cur.x > innerWidth / 2 ? 1 : -1);
    leaving = { t: tb, x: cur.x, y: cur.y, gy: cur.gy, dir, jolt: !!scene.jolt && lastPose === 'sleep' };
    if (el.style.display === 'none') leaving.t = -9;   // non si vede ancora: niente fuga da mostrare
  }
  function stop() {
    cancelAnimationFrame(raf); scene?.cleanup?.(); sparks.splice(0).forEach(s => s.d.remove());
    wrap?.remove(); wrap = el = sh = null; scene = null; on = false; leaving = null; arm();
  }
  function arm(ms = IDLE_MS) { clearTimeout(timer); if (enabled()) timer = setTimeout(() => { if (!play()) arm(5000); }, ms); }
  function activity(e) {
    if (e.type === 'pointermove' && e.pointerType !== 'mouse') return;
    lastTouch = performance.now(); popPile();
    if (e.target?.closest?.('header .logo')) return;   // il logo la chiama, non la fa scappare
    if (on) flee();
    if (!on) arm();
  }
  // ---------- le piume: ogni tanto, anche mentre usi l'app, scende una piuma lenta che ondeggia; sul fondo esplode in pixel ----------
  // Se però lo schermo non viene toccato da più di un minuto, ne scendono di più e si ammassano sul fondo: al primo tocco esplodono tutte insieme.
  // magpie-feathers.png: 20 piume (righe: 5 forme × 4 colori) in 16 viste 34×34 mentre ruotano su se stesse (tools/magpie-pixel/feather-sheet.py)
  const FN = 16, FS = 34, SHAPES = 5, COLORS = 4, STRAIGHT = 4;
  const PILE_MS = 60000, PILE_MAX = 90, BIN = 4;
  let flying = 0, featherPx = null, lastTouch = performance.now(), nextIdle = 0;
  const pile = []; let heap = [];                        // le piume posate e l'altezza del mucchio, a colonne di BIN px
  const PILE_ON = true;                                  // il mucchio è in prova: spento finché non viene approvato
  const still = () => PILE_ON && enabled() && performance.now() - lastTouch > PILE_MS;
  const r3 = a => Math.round(a / 3) * 3;
  function featherPixels(cb) {   // i pixel di ogni vista (posizione e colore), per farla esplodere e per posarla
    if (featherPx) return cb(featherPx);
    const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, all = [];
      for (let r = 0; r < SHAPES * COLORS; r++) for (let n = 0; n < FN; n++) { const L = []; all.push(L);
        for (let j = 0; j < FS; j++) for (let i = 0; i < FS; i++) { const k = ((r * FS + j) * c.width + n * FS + i) * 4; if (d[k + 3] > 128) L.push([i - FS / 2, j - FS / 2, `rgb(${d[k]},${d[k + 1]},${d[k + 2]})`]); } }
      featherPx = all; cb(all); };
    im.src = 'magpie-feathers.png';
  }
  function foot(p) {   // quanto scende sotto il suo centro, com'è girata adesso
    const L = featherPx?.[p.row * FN + p.fr]; if (!L) return FS * p.K * .35;
    const a = p.ang * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a); let m = 0;
    for (const [i, j] of L) m = Math.max(m, i * sa + j * ca);
    return (m + 1) * p.K;
  }
  function place(p) {
    p.f.style.backgroundPosition = `${-p.fr * p.size}px ${-p.row * p.size}px`;
    p.f.style.transform = `translate(${Math.round(p.x - p.size / 2)}px,${Math.round(p.y - p.size / 2)}px) rotate(${p.ang}deg)`;
  }
  const heapAt = x => heap[Math.max(0, Math.min(heap.length - 1, Math.floor(x / BIN)))] || 0;
  function feather() {
    if (reduced() || flying >= (still() ? 3 : 1)) return false;
    flying++;
    const K = innerWidth > 900 ? 3 : 2, size = FS * K, shape = Math.floor(rnd(0, SHAPES)), row = shape * COLORS + Math.floor(rnd(0, COLORS));
    const base = shape === STRAIGHT ? 52 : 0;            // la piuma dritta scende quasi sdraiata, con lo stelo un po' più basso
    const f = document.createElement('div'); f.className = 'mpx-feather'; f.setAttribute('aria-hidden', 'true');
    f.style.width = f.style.height = size + 'px'; f.style.backgroundSize = `${FN * size}px ${SHAPES * COLORS * size}px`;
    f.style.transform = `translate(-999px,-999px)`; document.body.appendChild(f);
    featherPixels(() => {});
    // moto morbido e calmo: la deriva di lato è la somma di onde lente con periodi diversi (mai uguale, mai ritmata);
    // la piuma ruota su se stessa con una velocità che cambia piano: a volte quasi ferma, a volte una girata lenta
    const H = innerHeight, W = innerWidth, mid = W / 2, A = Math.min(W * .34, 260), wide = still() ? .32 : .15;
    const wv = [[rnd(.10, .14), .55], [rnd(.19, .26), .3], [rnd(.33, .45), .15]].map(([fq, a]) => [2 * Math.PI * fq, a, rnd(0, 6.28)]);
    const sp = [[rnd(.05, .08), rnd(0, 6.28)], [rnd(.11, .16), rnd(0, 6.28)]];
    const v0 = (H + size) / rnd(20, 24), x0 = mid + rnd(-wide, wide) * W, edge = 21 * K * .6;
    const X = t => x0 + A * wv.reduce((s, [w, a, p]) => s + a * Math.sin(w * t + p), 0) - A * wv.reduce((s, [w, a, p]) => s + a * Math.sin(p), 0) * Math.exp(-t / 3);
    const p = { f, row, K, size, shape, x: X(0), y: -size / 2, ang: base, fr: 0 };
    let t = 0, last = performance.now(), phi = rnd(0, 1), ang = 0, px = p.x;
    // se provi a toccarla scivola via; al quarto tentativo la prendi ed esplode
    let ox = 0, ovx = 0, ovy = 0, extraSpin = 0, tries = 0, gone = false;
    const end = () => { gone = true; f.remove(); burst([p], () => flying--); };
    f.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      if (gone) return;
      if (++tries >= 4) { end(); return; }
      const away = p.x >= e.clientX ? 1 : -1, room = away > 0 ? W - edge - p.x : p.x - edge;
      ovx = away * Math.min(room * 2.2, rnd(240, 320) * (K / 2)) + rnd(-20, 20);   // uno sbuffo d'aria la spinge via
      ovy = -rnd(70, 110);                                                         // e la solleva un poco
      extraSpin = away * rnd(1.2, 1.8);                                            // girandosi su se stessa
    });
    f.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); });
    function tick(now) {
      if (gone) return;
      if (!document.body.contains(f)) { flying--; return; }
      const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
      const damp = Math.exp(-2.4 * dt); ox += ovx * dt; ovx *= damp; ovy *= damp; extraSpin *= Math.exp(-1.6 * dt);
      let x = X(t) + ox;
      if (x < edge || x > W - edge) { const c = Math.max(edge, Math.min(W - edge, x)); ox += c - x; x = c; ovx = -ovx * .3; }
      const vx = (x - px) / Math.max(dt, 1e-3); px = p.x = x;
      const spin = .16 * (Math.sin(sp[0][0] * 6.28 * t + sp[0][1]) + .6 * Math.sin(sp[1][0] * 6.28 * t + sp[1][1])) + extraSpin;   // giri al secondo, lenti e variabili
      phi = (phi + spin * dt + 1) % 1;
      p.y += (v0 * (.8 + .35 * Math.min(1, Math.abs(vx) / 60)) + ovy) * dt;  // scivolando di lato scende un filo più svelta
      ang += (Math.max(-20, Math.min(20, vx * .35)) - ang) * Math.min(1, dt * 1.5);   // si inclina dolcemente nel verso in cui va
      p.fr = Math.floor(phi * FN) % FN; p.ang = base + r3(ang);
      place(p);
      const rest = still(), floor = H - (rest ? heapAt(x) : 0);
      if (p.y + size > floor && p.y + foot(p) >= floor) {   // tocca il fondo: esplode in pixel, oppure si posa sul mucchio
        if (rest && pile.length < PILE_MAX) { gone = true; flying--; settle(p); } else end();
        return;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    return true;
  }
  function settle(p) {   // scivola nel punto più basso lì vicino e si adagia seguendo la pendenza del mucchio
    const n = Math.ceil(innerWidth / BIN); if (heap.length !== n) heap = Array(n).fill(0);
    let x = p.x; for (const d of [-36, -24, -12, 12, 24, 36]) { const q = p.x + d; if (q > 21 * p.K * .5 && q < innerWidth - 21 * p.K * .5 && heapAt(q) < heapAt(x) - 1) x = q; }
    const slope = Math.atan2(heapAt(x - 24) - heapAt(x + 24), 48) * 180 / Math.PI;
    const flat = p.shape === STRAIGHT ? 72 : 0, to = { x, ang: r3(flat + Math.max(-24, Math.min(24, slope)) + rnd(-12, 12)) };
    const near = [0, 1, 7, 8, 9, 15].map(v => { const d = ((v - p.fr + 24) % 16) - 8; return d; }).sort((a, b) => Math.abs(a) - Math.abs(b))[0];   // verso una vista larga, non di taglio
    const from = { x: p.x, y: p.y, ang: p.ang, fr: p.fr };
    p.fr = (from.fr + near + 16) % 16; p.ang = to.ang; to.y = innerHeight - heapAt(x) + rnd(0, 3) * p.K - foot(p);
    const half = (p.shape === STRAIGHT ? 14 : 10) * p.K;  // il mucchio cresce, più basso ai lati, senza pareti ripide
    for (let i = 0; i < n; i++) { const u = ((i + .5) * BIN - x) / half; if (Math.abs(u) < 1) heap[i] += 5 * p.K * Math.sqrt(1 - u * u); }
    for (let k = 0; k < 3; k++) for (let i = 1; i < n; i++) for (const [a, b] of [[i - 1, i], [n - i, n - i - 1]]) {
      const over = heap[a] - heap[b], max = BIN * .5; if (Math.abs(over) > max) { const m = (Math.abs(over) - max) / 2 * Math.sign(over); heap[a] -= m; heap[b] += m; } }
    p.f.classList.add('rest'); pile.push(p);
    let t = 0, last = performance.now();
    (function step(now) {
      if (p.dead) return;
      t = Math.min(1, t + Math.min(.05, (now - last) / 1000) / .7); last = now; const u = sm(t);
      p.x = lerp(from.x, to.x, u); p.y = lerp(from.y, to.y, u); p.ang = r3(lerp(from.ang, to.ang, u)); p.fr = (from.fr + Math.round(near * u) + 16) % 16;
      place(p); if (t < 1) requestAnimationFrame(step);
    })(last);
  }
  function popPile() {   // sei tornato: le piume ammassate esplodono tutte insieme
    if (!pile.length) return;
    const L = pile.splice(0); heap = []; L.forEach(p => { p.dead = true; p.f.remove(); }); burst(L);
  }
  function burst(list, done) {
    featherPixels(all => {
      const c = document.createElement('canvas'), W = c.width = innerWidth, H = c.height = innerHeight; c.className = 'mpx-burst'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
      const g = c.getContext('2d'), P = [], many = list.length > 1;
      const keep = Math.min(1, 6000 / list.reduce((s, p) => s + all[p.row * FN + p.fr].length, 0));   // con tante piume bastano una parte dei pixel
      for (const p of list) { const a = p.ang * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), K = p.K;
        for (const [i, j, col] of all[p.row * FN + p.fr]) { if (keep < 1 && Math.random() > keep) continue;
          const x = (i * ca - j * sa) * K, y = (i * sa + j * ca) * K, d = Math.hypot(x, y) + 1;
          P.push({ x: p.x + x, y: p.y + y, K, vx: x / d * rnd(30, 150) + rnd(-25, 25), vy: y / d * rnd(20, 90) - rnd(70, many ? 330 : 190), col, life: rnd(.45, many ? 1.3 : 1.05) }); } }
      let t = 0, last = performance.now();
      (function step(now) {
        const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; g.clearRect(0, 0, W, H);
        let alive = 0;
        for (const p of P) { if (t > p.life) continue; alive++; p.vy += 480 * dt; p.vx *= .985; p.x += p.vx * dt; p.y += p.vy * dt;
          g.globalAlpha = Math.ceil((1 - t / p.life) * 4) / 4; g.fillStyle = p.col;
          g.fillRect(Math.round(p.x / p.K) * p.K, Math.round(p.y / p.K) * p.K, p.K, p.K); }
        if (alive) requestAnimationFrame(step); else { c.remove(); done?.(); }
      })(last);
    });
  }
  function featherTimer() {   // la prima piuma dopo un minuto e mezzo; poi a intervalli a caso, di solito tra 2 e 6 minuti, a volte molto di più
    const next = () => Math.random() < .7 ? rnd(120, 360) : rnd(360, 900);
    const free = () => document.visibilityState === 'visible' && !document.querySelector('dialog[open]');
    const fire = () => {
      if (enabled() && free() && !on && feather()) setTimeout(fire, next() * 1000);
      else setTimeout(fire, 20000);                  // non è il momento giusto (app nascosta, gazza in scena…): riprova fra poco
    };
    setTimeout(fire, 90000);
    setInterval(() => {                              // schermo fermo da più di un minuto: una piuma ogni 6-12 secondi, per il mucchio
      const now = performance.now();
      if (now >= nextIdle && still() && free() && pile.length + flying < PILE_MAX && feather()) nextIdle = now + rnd(6000, 12000);
    }, 1000);
    addEventListener('resize', popPile);
  }

  function init() {
    for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll', 'touchstart'])
      addEventListener(ev, activity, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (on) stop(); clearTimeout(timer); } else arm(); });
    document.querySelector('header .logo')?.addEventListener('click', () => { if (on) flee(); else play(); });
    arm(); featherTimer();
  }
  return { init, play, flee, feather, menuPage, openNest, setEnabled(v) { localStorage.setItem('magpie:idle', v ? '1' : '0'); if (!v) { popPile(); if (on) flee(); } arm(); } };
})();
Magpie.init();
