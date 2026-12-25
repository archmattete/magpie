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
  const POSES = ['stand', 'blink', 'tail', 'crouch', 'hop', 'peck', 'up', 'mid', 'down', 'walk1', 'walk2', 'front', 'fblink', 'ftiltL', 'ftiltR', 'ftiltR2', 'sleep', 'bk146', 'bk157', 'bk169', 'bkflapA', 'bkflapB', 'fq3L', 'fq3R', 'fproL', 'fproR', 'fpurr', 'fpurrL', 'fpurrR', 'fproLu', 'fproLd', 'fproRu', 'fproRd', 'fup', 'fdown', 'fsing', 'ffA', 'ffB', 'ffAs', 'ffBs', 'ftiltLs', 'ftiltRs', 'fproLs', 'fproRs', 'fproLus', 'fproRus'];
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
            if (!snd2) { snd2 = true; sound('oops'); }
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
    // scoperta! sobbalza col becco aperto, un "!" sopra la testa e un "uìp" (sounds/magpie-oops.mp3), poi si rigira di scatto
    const oops = () => { S.push({ t, d: 0, pose: 'fsing', x, dir: 0, dx: 0, hy: 0, bang: true });
      add(4 * F, 'fsing', 0, 0, sc(10)); add(.32, 'front', 0); add(2 * F, 'hop', 1, 0, sc(8)); };
    // fuga: tre balzi verso destra; l'ultimo scavalca il + ed esce proprio dal bordo dello schermo
    const dash = () => { const L2 = (fr ? fr.left : innerWidth - sc(70)) - sc(40), n = L2 - x > sc(60) ? 2 : L2 - x > sc(16) ? 1 : 0, d = (L2 - x) / (n || 1);   // due balzi fino al + (uno o nessuno se è già vicina), l'ultimo lo scavalca
      for (let i = 0; i < n; i++) { add((i ? 1 : 2) * F, 'crouch', 1); add(6 * F, 'hop', 1, d, Math.min(d * .3, sc(45))); }
      add(F, 'crouch', 1); add(7 * F, 'hop', 1, innerWidth + sc(80) - x, sc(95)); };
    sneak(innerWidth * .5 - sc(96));                         // entra piano piano da sinistra, come per non farsi vedere (si ferma un po' prima di metà schermo)
    add(.35, 'stand', 1); add(2 * F, 'blink', 1); add(.3, 'stand', 1);
    add(2 * F, 'crouch', 1); add(3 * F, 'hop', 1, 0, sc(8));                  // saltello e si gira verso di te
    add(.45, 'front', 0); add(2 * F, 'fblink', 0); add(.3, 'front', 0);
    add(.6, 'ftiltR', 0); add(.2, 'front', 0); add(.7, 'ftiltL', 0); add(.15, 'front', 0);   // inclina la testa di qua e di là: scoperta!
    add(.2, 'ftiltR2', 0); add(2 * F, 'front', 0); add(.25, 'ftiltR2', 0); add(.3, 'front', 0);
    const CAUGHT = t; oops(); dash();
    let END = t, now = 0, bang = null, rung = false, fled = false;
    return {
      z: 90,                                                                    // sopra il +: con l'ultimo balzo lo scavalca
      render(tt, tb) {
        now = tb; if (tb >= END) return false;
        let s = S[0]; for (const q of S) { if (q.t <= tb + 1e-6) s = q; else break; }
        const u = Math.min(1, (tb - s.t + F) / s.d);
        draw(s.pose, s.x + s.dx * u, GY - (s.hy ? s.hy * 4 * u * (1 - u) : 0), s.dir, GY);
        const b = S.find(q => q.bang);
        if (b && tb >= b.t - 1e-6 && !rung) { rung = true; sound('oops');
          const c = bang = document.createElement('canvas'); c.width = 2; c.height = 7; c.className = 'mpx-z'; const g = c.getContext('2d'); g.fillStyle = '#ffe08a'; g.fillRect(0, 0, 2, 4); g.fillRect(0, 5, 2, 2);
          c.style.width = 2 * PX + 'px'; c.style.height = 7 * PX + 'px'; c.style.transform = `translate(${snap(b.x - PX)}px,${GY - sc(90)}px)`; wrap.appendChild(c); }
        if (bang && tb > b.t + .62) { bang.remove(); bang = null; }
        return true;
      },
      dodge() {   // se la tocchi non vola via: "!" e scappa a balzi (se è già stata scoperta, sta già scappando)
        if (fled || now >= CAUGHT) return true;
        if (cur.x < sc(14)) return false;                                       // appena entrata: esce volando come nelle altre scene
        fled = true; S.length = 0; t = now; x = cur.x; oops(); dash(); END = t; return true;
      },
      cleanup() { bang?.remove(); },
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
  // guardando il logo, compare un "!" (con il suono "oops"), si gira e vola via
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
          sound('oops');   // "!" accanto alla testa
          const c = bang = document.createElement('canvas'); c.width = 2; c.height = 7; c.className = 'mpx-z';
          const g = c.getContext('2d'); g.fillStyle = '#ffe08a'; g.fillRect(0, 0, 2, 4); g.fillRect(0, 5, 2, 2);
          c.style.width = 2 * PX + 'px'; c.style.height = 7 * PX + 'px'; c.style.transform = `translate(${snap(P2.x - sc(22))}px,${snap(Math.max(sc(4), GY - sc(66)))}px)`; wrap.appendChild(c);
        }
        if (bang && tb >= T.up + .2) bang.style.display = 'none';
        return tb < T.gone;
      },
      flee() { bang?.remove(); },                                                // il "!" non resta sospeso mentre scappa
      cleanup() { bang?.remove(); },
    };
  }

  // ---------- "Ciao Maggie!": la chiami col microfono e arriva ----------
  // entra in volo, grande il doppio, si posa sulla riga Collection/Wishlist, davanti alla scheda del valore (se non si vede: in basso al centro), con un battito d'ali
  // comincia a cantare: dondola la testa e ogni tanto la gira di lato, col becco aperto esattamente sulle note, che le volano attorno; poi chiude gli occhi contenta,
  // sbatte le ali e vola via. Tutto segue l'audio: per ogni canto, note e pose arrivano da tools/magpie-pixel/hello-song.py ([inizio, fine, posa]; fly: quando decolla)
  const SONGS = { hello1: { fly: 3.54, n: [[0,0.07,"w"],[0.11,0.28,"w"],[0.34,0.64,"u"],[0.7,0.83,"L"],[0.88,1.01,"R"],[1.06,1.19,"L"],[1.24,1.37,"R"],[1.42,1.62,"r"],[1.67,2.06,"v"],[2.12,2.22,"L"],[2.26,2.36,"R"],[2.4,2.68,"l"],[2.74,3.16,"c"],[3.22,3.33,"w"],[3.37,3.5,"w"]] }, hello2: { fly: 3.7, n: [[0,0.19,"w"],[0.22,0.41,"w"],[0.46,0.68,"v"],[0.7,0.84,"L"],[0.89,1.02,"R"],[1.07,1.21,"L"],[1.25,1.39,"R"],[1.49,1.69,"f"],[1.74,1.93,"l"],[1.97,2.16,"r"],[2.2,2.38,"u"],[2.4,2.51,"R"],[2.55,2.67,"L"],[2.71,2.82,"R"],[2.9,3.32,"c"],[3.38,3.49,"w"],[3.53,3.66,"w"]] }, hello3: { fly: 3.7, n: [[0.0,0.04,"w"],[0.06,0.1,"w"],[0.12,0.16,"w"],[0.19,0.22,"w"],[0.25,0.29,"w"],[0.31,0.35,"f"],[0.38,0.41,"f"],[0.44,0.47,"f"],[0.5,0.54,"f"],[0.6,0.74,"L"],[0.8,0.94,"R"],[1.0,1.14,"L"],[1.2,1.34,"R"],[1.42,1.78,"l"],[1.82,2.12,"v"],[2.17,2.21,"f"],[2.23,2.27,"f"],[2.29,2.33,"f"],[2.36,2.39,"f"],[2.42,2.46,"f"],[2.5,2.64,"L"],[2.7,2.84,"R"],[2.9,3.32,"c"],[3.38,3.49,"w"],[3.53,3.66,"w"]] } };
  const HEAD = { f: ['front', 'fsing'], L: ['ftiltL', 'ftiltLs'], R: ['ftiltR', 'ftiltRs'], l: ['fproL', 'fproLs'], r: ['fproR', 'fproRs'], u: ['fproLu', 'fproLus'], v: ['fproRu', 'fproRus'] };   // becco chiuso, aperto
  let song = null;
  function hello() {
    const keys = Object.keys(SONGS).filter(k => k !== song), name = song = keys[Math.floor(rnd(0, keys.length))], { n: NOTES, fly: FLY } = SONGS[name];   // a caso, mai lo stesso due volte di fila
    try { if (typeof SOUNDS !== 'undefined' && !SOUNDS[name]) { SOUNDS[name] = new Audio(`sounds/magpie-${name}.mp3`); SOUNDS[name].preload = 'auto'; } } catch { }   // pronto prima che si posi
    const row = document.getElementById('wishseg'), rr = row?.getBoundingClientRect(), perch = rr && rr.width > 0 && rr.top > 34 * PX && rr.bottom < innerHeight;   // serve spazio per lei sotto la barra in alto
    const X = snap(perch ? rr.left + rr.width / 2 : innerWidth / 2), GY = snap(perch ? rr.top + PX : innerHeight - 9 * PX), FROM = { x: innerWidth + sc(50), y: perch ? GY + sc(60) : GY - sc(190) };
    const T0 = .9, BYE = NOTES.find(q => q[2] === 'c')[1] + .02, GLYPH = ['..##.', '..#.#', '..#..', '###..', '###..'], out = [];
    let clock = -1, started = 0, last = -1, made = 0, look = 'f';
    const off = () => perch && row.isConnected ? row.getBoundingClientRect().top - rr.top : 0;   // se scorri la pagina, resta sulla riga
    function songTime(tt, dt) {   // l'orologio è l'audio stesso; se è spento o non parte, si va avanti da soli
      if (clock < 0) { sound(name); clock = 0; started = tt; return 0; }
      const a = typeof SOUNDS !== 'undefined' && localStorage.getItem('sound:add') !== '0' ? SOUNDS[name] : null, on = a && !a.paused && !a.ended;
      if (on && a.currentTime === 0 && tt - started < .5) return clock;                       // sta per partire: lo aspetta
      clock += dt; if (on && a.currentTime > 0) { const e = a.currentTime - clock; clock += Math.abs(e) > .06 ? e : e * .3; }   // piccoli scarti: si riallinea senza scatti
      return clock;
    }
    function noteAt(p) {
      const c = document.createElement('canvas'); c.width = 5; c.height = 5; c.className = 'mpx-z'; const g = c.getContext('2d'); g.fillStyle = ['#ffe08a', '#9ad7ff', '#ff9adf', '#ffffff'][made % 4];
      GLYPH.forEach((r, y) => [...r].forEach((q, x) => q === '#' && g.fillRect(x, y, 1, 1))); c.style.width = c.style.height = 5 * PX * .75 + 'px'; wrap.appendChild(c);
      const side = 'lu'.includes(p) ? -1 : 'rv'.includes(p) ? 1 : made % 2 ? -1 : 1; made++;   // escono dal lato verso cui canta
      out.push({ c, x: X + side * sc(17), y: GY + off() - sc(44), vx: side * rnd(25, 70), vy: -rnd(70, 120), age: 0 });
    }
    function bird(tb, s) {
      if (tb < T0) { const u = tb / T0, n = Math.round(tb * 15); return { pose: FLAP[n % 4], x: lerp(FROM.x, X, 1 - (1 - u) ** 2), y: lerp(FROM.y, GY, 1 - (1 - u) ** 1.7), dir: -1 }; }
      if (s >= FLY) { const u = s - FLY, n = Math.round(tb * 15); if (u > 1) return null; return { pose: FLAP[n % 4], x: lerp(X, innerWidth + sc(60), u ** 1.3), y: GY - sc(150) * u ** 1.2, dir: 1, gy: GY }; }
      const q = NOTES.find(([a, b]) => s >= a && s < b), i = NOTES.findLastIndex(([a]) => s >= a), open = !!q; if (i >= 0) look = NOTES[i][2];
      const w = look === 'w' ? s - (s < 1 ? 0 : BYE) : -1, wing = w < 0 ? null : w < .07 ? 'ffA' : w < .2 ? 'ffB' : w < .32 ? 'ffA' : null;   // un battito solo
      if (wing) return { pose: wing + (open ? 's' : ''), x: X, y: GY - (wing === 'ffB' ? sc(6) : sc(3)), dir: 0, gy: GY };
      if (look === 'c') { const u = s - NOTES[i][0]; return { pose: u < .16 ? 'fpurrL' : u < .3 ? 'fpurr' : 'fpurrR', x: X, y: GY, dir: 0 }; }
      return { pose: (HEAD[look] || HEAD.f)[open ? 1 : 0], x: X, y: GY, dir: 0 };
    }
    return {
      z: 90, stay: true,
      render(tt, tb, dt) {
        const s = tt >= T0 ? songTime(tt, dt) : -1, b = bird(tb, s), o = off(); if (b) draw(b.pose, b.x, b.y + o, b.dir, (b.gy ?? GY) + o); else draw(null);
        const i = s < 0 ? -1 : NOTES.findLastIndex(([a]) => s >= a);
        if (i > last && s < FLY) { const [a, , p] = NOTES[i]; if (p !== 'c' && !(last >= 0 && a - NOTES[last][0] < .08 && i % 2)) noteAt(p); last = i; }
        this.after(tt, dt); return s < FLY + 1;
      },
      after(tt, dt) { for (let i = out.length - 1; i >= 0; i--) { const q = out[i]; q.age += dt; q.x += (q.vx + Math.sin(q.age * 7) * 30) * dt; q.y += q.vy * dt; if (q.age > 1.3) { q.c.remove(); out.splice(i, 1); continue; }
        q.c.style.opacity = q.age > .95 && Math.floor(q.age * 15) % 2 ? 0 : 1; q.c.style.transform = `translate(${snap(q.x - sc(6))}px,${snap(q.y)}px)`; } return out.length > 0; },
      cleanup() { out.forEach(q => q.c.remove()); },
    };
  }
  function call() {   // dal microfono (explore.js); se non può farsi vedere (animazioni ridotte, finestra aperta) risponde solo a voce
    if (on) stop();
    if (!play('hello')) sound('hello1');
  }

  // ---------- scena 6: il bagnetto ----------
  // si posa in un punto a caso dello schermo e lì nasce una pozzanghera, fatta solo di cerchi irregolari che si allargano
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
    // cerchi sull'acqua come in uno stagno: nascono quasi tondi e, allargandosi, prendono la forma storta della pozzanghera (la stessa per tutti, con piccole differenze),
    // ondeggiano, rallentano, e il bordo si spezza in archi finché svanisce. Più ampi e chiari verso di te, più schiacciati e scuri dietro
    // la linea alterna a caso tratti pieni, tratti a pixel e interruzioni; col tempo i pieni diminuiscono e i vuoti crescono
    const RW = 140, RH = 56, CY = 24, LIFE = 1.9, P = [rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28)], SLOTS = 96;
    const strokes = () => { const L = []; while (L.length < SLOTS) { const v = rnd(), kind = v < .42 ? 0 : v < .8 ? 1 : 2, n = Math.round(kind === 2 ? rnd(2, 5) : rnd(5, 15)), o = rnd(.45, 1); for (let i = 0; i < n; i++) L.push([kind, o]); } return L; };   // 0 pieno, 1 a pixel, 2 vuoto; o: quando svanisce
    const ring = (x, y = 0, k = 1) => { const c = document.createElement('canvas'); c.className = 'mpx-z'; c.width = RW; c.height = RH; c.style.width = RW * PX + 'px'; c.style.height = RH * PX + 'px'; wrap.prepend(c);
      rings.push({ c, x, y, k, age: 0, f: rnd(0, 6.28), e: rnd(.9, 1.1), dx: rnd(-2, 2), step: -1, L: strokes() }); };
    const shape = (t, q) => q.k < 1 ? .4 * Math.sin(2 * t + q.f) + .4 * Math.sin(3 * t + P[1] - q.age * 2)   // quelli delle gocce, piccoli e tondeggianti
        : .5 * Math.sin(2 * t + P[0]) + .5 * Math.sin(3 * t + P[1] + q.age) + .28 * Math.sin(5 * t + P[2] - q.age * 1.7) + .14 * Math.sin(8 * t + q.f + q.age * 2) + .15 * Math.sin(t + q.f);   // i grandi, calmi, appena increspati
    function ringTick(dt) {
      for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i], life = LIFE * (q.k < 1 ? .6 : 1); q.age += dt;
        if (q.age > life) { q.c.remove(); rings.splice(i, 1); continue; }
        const n = Math.floor(q.age * 15); if (n === q.step) continue; q.step = n;   // a scatti, come il resto della scena
        const u = q.age / life, R = (4 + 34 * (1 - (1 - u) ** 1.6)) * q.e * q.k, wob = .05 + .15 * u, g = q.c.getContext('2d'); g.clearRect(0, 0, RW, RH);
        for (let k = 0; k < SLOTS * 4; k++) { const t = k / (SLOTS * 4) * 6.283, sn = Math.sin(t), [kind, o] = q.L[k >> 2];
          if (kind === 2 && u > .12 || u > o || kind === 1 && u > .12 && (k >> 2) % 2) continue;
          const rr = R * (1 + wob * shape(t, q)), x = RW / 2 + q.dx * u + rr * Math.cos(t), y = CY + rr * sn * (sn > 0 ? .35 : .23);
          g.fillStyle = sn > .45 ? '#b9e4ff' : sn > -.35 ? '#86c9f5' : '#4f97cf'; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
        q.c.style.opacity = Math.ceil((1 - u) * 5) / 5 * .9;
        q.c.style.transform = `translate(${snap(q.x - RW * PX / 2)}px,${snap(GY - PX - CY * PX + q.y)}px)`; }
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
        if (s > 0 && ['peck', 'down'].includes(pose)) once('d' + n, () => { drops(SPOT.x, GY - sc(4), 5); const m = rnd() < .5 ? -1 : 1; ring(SPOT.x + m * sc(rnd(34, 84)), sc(rnd(-8, 16)), rnd(.2, .36)); });   // una goccia ricade lì vicino e fa il suo cerchietto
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
        if (tb >= T.land && tb < T.out && tt - lastRing > .45) { lastRing = tt; ring(SPOT.x + rnd(-sc(4), sc(4))); }   // la pozzanghera: cerchi continui
        const b = bird(tb);
        if (b) draw(b.pose, b.x, b.y, b.dir, b.wet ? GY : GY, b.k || 1); else draw(null);
        // mezza immersa: nasconde la parte della gazza sotto il bordo del pulsante
        if (b && b.wet && b.y > CLIP) { const top = b.y - AY * PX * (b.k || 1); el.style.clipPath = `inset(0 0 ${Math.max(0, FH * PX - (CLIP - top))}px 0)`; sh.style.visibility = 'hidden'; }
        else unclip();
        ringTick(dt || 0);
        return tb < T.gone || rings.length > 0;
      },
      flee() { if (Math.abs(cur.x - SPOT.x) < sc(6) && cur.y > GY - sc(8)) { drops(SPOT.x, GY - sc(4), 6); ring(SPOT.x); } },   // se la tocchi nell'acqua: un ultimo schizzo mentre si alza
      after(t, dt) { ringTick(dt || 0); return rings.length > 0; },                 // e i cerchi continuano ad allargarsi finché l'acqua si calma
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
    let dropped = false, gx = 0, dx0 = 0, dy0 = 0, nudged = false, s1 = false, s2 = false, goneAt = T.gone, puffed = false, purr = 0, lag = 0, calm = null, petAt = -1e9;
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
        const tip = cur.dir === 0 ? [0, -12] : TIP[b.pose] || TIP.stand, bx = cur.x + (cur.dir > 0 ? -1 : 1) * tip[0] * PX, by = cur.y + tip[1] * PX;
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
      z: 90, tame: true,
      render(tt, tb, dt) {
        if (purr > 0) {   // le coccole: la scena si ferma, chiude gli occhi e dondola la testa come nel nido, poi riprende da dov'era
          purr -= dt; lag += dt; const b = { ...calm, pose: ['fpurrL', 'fpurr', 'fpurrR', 'fpurr'][clamp(Math.floor((PURR - purr) / (PURR / 4)), 0, 3)], dir: 0 };
          draw(b.pose, b.x, b.y, 0); giftTick(tt - lag, 0, b); return true; }
        const t = tt - lag, b = calm = bird(lag ? Math.floor(t * 15 + 1e-6) / 15 : tb);
        if (b) draw(b.pose, b.x, b.y, b.dir, b.air ? GY : null); else draw(null);
        return giftTick(t, dt, b) || !!b;
      },
      pet() { if (purr > 0 || performance.now() - petAt < PURR * 1000) return; petAt = performance.now(); sound('pet'); if (!leaving && calm && !calm.air) purr = PURR; },   // in volo: solo il suono, contenta, e prosegue
      flee(t) { t -= lag; if (!dropped) goneAt = -1; else goneAt = Math.min(goneAt, t + 1.2); },   // ancora nel becco: se lo porta via
      after(t, dt) { return giftTick(t - lag, dt, null); },
    };
  }

  // ---------- il nido: la collezione dei regali della gazza (Menu → Play → Magpie's nest) ----------
  // Tra telefono e PC (sync.js) e nel backup: ogni dispositivo conta i suoi ritrovamenti in d = { dispositivo: { cosa: quanti } }.
  // I numeri possono solo crescere, quindi unire due copie vuol dire tenere il più alto per ogni dispositivo; il totale c è la somma:
  // niente si perde e niente si conta due volte, in qualunque ordine arrivino.
  const DEV = (() => { let d = localStorage.getItem('magpie:device'); if (!d) { d = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem('magpie:device', d); } return d; })();
  function byDevice(S) { if (!S.d) S.d = Object.keys(S.c).length ? { [DEV]: { ...S.c } } : {}; return S.d; }   // i ritrovamenti di prima della sincronizzazione
  function count(S, k) { const mine = byDevice(S)[DEV] ||= {}; mine[k] = (mine[k] || 0) + 1; S.c[k] = (S.c[k] || 0) + 1; }
  const STORES = () => [['nest', NEST_KEY, nest, 'k', k => k in GIFTS], ['feathers', PLUME_KEY, plumes, 'r', k => /^1?\d$/.test(k)]];
  function share() { return Object.fromEntries(STORES().map(([id, , get]) => { const S = get(); return [id, { d: byDevice(S), last: S.last }]; })); }
  function absorb(from) {   // unisce una copia arrivata dal cloud o da un backup; dice se è cambiato qualcosa
    let changed = false;
    for (const [id, key, get, f, valid] of STORES()) {
      const R = from?.[id]; if (!R || typeof R.d !== 'object') continue;
      const S = get(), D = byDevice(S); let more = false;
      for (const [dev, L] of Object.entries(R.d || {})) for (const [k, v] of Object.entries(L || {})) if (valid(k) && Number.isInteger(v) && v > (D[dev]?.[k] || 0)) { (D[dev] ||= {})[k] = v; more = true; }
      if (!more) continue;
      changed = true; S.c = {}; for (const L of Object.values(D)) for (const [k, v] of Object.entries(L)) S.c[k] = (S.c[k] || 0) + v;
      if (id === 'nest') S.n = Object.values(S.c).reduce((a, b) => a + b, 0);
      if (R.last && valid(String(R.last[f])) && R.last.at > (S.last?.at || 0)) S.last = { [f]: R.last[f], at: R.last.at };
      localStorage.setItem(key, JSON.stringify(S));
    }
    if (changed && document.getElementById('nest')?.offsetParent) renderNest();   // il nido è aperto: si aggiorna
    return changed;
  }
  const NEST_KEY = 'magpie:nest';
  const NAMES = { glass: 'Clear sea glass', green: 'Green sea glass', cobalt: 'Cobalt sea glass', shard: 'Glass shard', marble: 'Marble', cap: 'Crown cap',
    coin: 'Coin', button: 'Button', key: 'Little key', foil: 'Foil ball', pearl: 'Pearl', ring: 'Ring' };
  const nest = () => { try { return Object.assign({ c: {}, n: 0, last: null, seen: 0 }, JSON.parse(localStorage.getItem(NEST_KEY) || '{}')); } catch { return { c: {}, n: 0, last: null, seen: 0 }; } };
  function nestAdd(k) { const N = nest(); count(N, k); N.n++; N.last = { k, at: Date.now() }; localStorage.setItem(NEST_KEY, JSON.stringify(N)); syncSoon(); }
  function nestSummary() { const N = nest(), got = Object.keys(GIFTS).filter(k => N.c[k]).length, tot = Object.keys(GIFTS).length;
    return N.n ? `${got} of ${tot} treasures · ${N.n} ${N.n === 1 ? 'gift' : 'gifts'} so far${plumeSum()}` : 'No gifts yet · leave MAGPIE idle or tap the logo' + plumeSum(); }
  const plumeSum = () => { const n = Object.keys(plumes().c).length; return n ? ` · ${n} ${n === 1 ? 'feather' : 'feathers'}` : ''; };
  // l'album delle piume: 5 forme × 4 colori; le verdi e la penna viola sono più rare. Chiave: la riga in magpie-feathers.png
  const PLUME_KEY = 'magpie:feathers', PSHAPE = ['curl', 'swirl', 'crescent', 'tuft', 'quill'], PCOLOR = ['White', 'Wing blue', 'Violet', 'Green'];
  const SHAPE_P = [.225, .225, .225, .225, .1], COLOR_P = [.4, .3, .2, .1], RARE = r => SHAPE_P[Math.floor(r / 4)] * COLOR_P[r % 4] < .025;
  const plumeName = r => `${PCOLOR[r % 4]} ${PSHAPE[Math.floor(r / 4)]}`;
  const plumes = () => { try { return Object.assign({ c: {}, last: null, seen: 0 }, JSON.parse(localStorage.getItem(PLUME_KEY) || '{}')); } catch { return { c: {}, last: null, seen: 0 }; } };
  function plumeAdd(r) { const A = plumes(); if (!A.c[r]) A.last = { r, at: Date.now() }; count(A, r); localStorage.setItem(PLUME_KEY, JSON.stringify(A)); syncSoon(); return A; }
  function album() {
    const A = plumes(), got = Object.keys(A.c).length, tot = PSHAPE.length * PCOLOR.length, fresh = A.last && A.last.at > A.seen ? A.last.r : -1;
    A.seen = Date.now(); localStorage.setItem(PLUME_KEY, JSON.stringify(A));
    return `<div class="plume-head"><b>🪶 Feather album</b><small>${got} of ${tot}</small></div>
      <p class="hint">Now and then a feather drifts down. Tap it: it slips away three times, then it's yours.</p>
      <div class="plume-page">${Array.from({ length: tot }, (_, r) => `<div class="nest-cell plume${A.c[r] ? '' : ' off'}${r === fresh ? ' new' : ''}${RARE(r) ? ' rare' : ''}"><div class="slot"><canvas data-f="${r}"></canvas></div>
        <span>${A.c[r] ? plumeName(r) : '???'}</span>${A.c[r] > 1 ? `<em>×${A.c[r]}</em>` : ''}</div>`).join('')}</div>`;
  }
  function paintPlumes(box) {
    const im = new Image(); im.onload = () => box.querySelectorAll('canvas[data-f]').forEach(c => { c.width = c.height = 34; c.style.width = c.style.height = '68px'; c.getContext('2d').drawImage(im, 0, c.dataset.f * 34, 34, 34, 0, 0, 34, 34); });
    im.src = 'magpie-feathers.png';
    const c = box.querySelector('.plume.new canvas'); if (!c) return;   // la nuova arriva dondolando e si posa al suo posto
    c.parentElement.classList.add('drop');   // il nastro arriva solo quando si è posata
    let t = -.5, last = performance.now();
    (function step(now) { t += Math.min(.05, (now - last) / 1000); last = now; const u = clamp(t / 1.3), e = 1 - sm(u);
      c.style.transform = `translate(${Math.round(Math.sin(u * 9) * 14 * e / 2) * 2}px,${Math.round(-70 * e / 2) * 2}px) rotate(${Math.round(Math.sin(u * 9 + 1) * 24 * e / 3) * 3}deg)`; c.style.opacity = t < 0 ? 0 : 1;
      if (u < 1 && c.isConnected) requestAnimationFrame(step); else { c.style.transform = ''; c.parentElement.classList.remove('drop'); } })(last);
  }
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
      ${got === keys.length ? '<p class="nest-done">✨ Nest complete! Maggie keeps bringing gifts.</p>' : ''}${album()}`;
    box.querySelectorAll('canvas[data-k]').forEach(c => paint(c, c.dataset.k, 5)); paintPlumes(box);
    N.seen = Date.now(); localStorage.setItem(NEST_KEY, JSON.stringify(N));
    nestLive(box);
  }
  // 🎵 i dodici tesori sono i dodici semitoni: toccandoli in ordine suonano la scala cromatica, da Mi a Re♯.
  // Il timbro è quello del suono treasure (nota pura + ottava e dodicesima leggere, stessa dissolvenza), creato al momento:
  // le note si possono sovrapporre e non servono file. Segue l'interruttore dei suoni dell'app.
  let actx = null;
  function note(i) {
    if (localStorage.getItem('sound:add') === '0') return;
    try {
      actx ||= new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
      const t = actx.currentTime + .005, f = 659.26 * 2 ** (i / 12);
      for (const [m, v] of [[1, .3], [2, .075], [3, .024]]) {
        const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f * m;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.setTargetAtTime(0, t + .006, .42);
        o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 2.2);
      }
    } catch { }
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
    let step = 0;
    box.onclick = e => {   // un tesoro trovato suona la sua nota, con un saltello e una stellina
      const c = e.target.closest('.nest-cell:not(.off)')?.querySelector('canvas[data-k]'); if (!c) return;
      const keys = Object.keys(GIFTS), i = keys.indexOf(c.dataset.k); note(i); twinkle(c);
      step = i === step ? step + 1 : i === 0 ? 1 : 0;   // un tesoro fuori ordine: si ricomincia dal primo
      if (step === keys.length) {   // tutti in ordine: Maggie chiude la scala col treasure (che riparte dal Mi), compiaciuta, e il nido luccica
        step = 0;
        setTimeout(() => { if (!nb.isConnected || !nb.offsetParent) return; sound('treasure'); purr = PURR; hold = 0; cells().filter(x => x.dataset.k).forEach((x, n) => setTimeout(() => twinkle(x), n * 60)); }, 420);
      }
      if (!reduced()) c.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-10px)' }, { transform: 'translateY(-5px)' }, { transform: 'translateY(0)' }], { duration: 220, easing: 'steps(4)' });
    };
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
      if (!leaving.bang) { sound('oops'); const c = leaving.bang = document.createElement('canvas'); c.width = 2; c.height = 7; c.className = 'mpx-z';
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
    const can = { steal: !!valueEl(), stroll: true, gift: true, nap: !!napSpot() && (name === 'nap' || Math.random() < .5), mirror: !!logoEl(), bath: !!bathSpot(), hello: name === 'hello' };   // il pisolino è più raro
    if (!name || !can[name]) { const opts = Object.keys(can).filter(k => can[k]), pool = opts.filter(k => k !== lastName);
      const from = pool.length ? pool : opts; name = from[Math.floor(rnd(0, from.length))]; }   // a caso, evitando di ripetere l'ultima
    PX = (innerWidth > 900 ? 4 : 3) * (name === 'hello' ? 2 : 1);                     // un po' più grande sugli schermi larghi
    lastName = name; on = true; leaving = null; chirped = false; lastT = 0; clearTimeout(timer);
    const make = { steal, stroll, gift, nap, mirror, bath, hello }[name];
    mount(90); scene = make(); wrap.style.zIndex = scene.z;
    t0 = performance.now(); raf = requestAnimationFrame(tick);
    return true;
  }
  // hai toccato proprio lei? (il riquadro della gazza, un po' abbondante; il dono accanto non conta)
  function touched(e) {
    if (!on || e.type !== 'pointerdown' || el.style.display === 'none' || e.target?.closest?.('.mpx-gift')) return false;
    const r = el.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top + 8 * PX && e.clientY <= r.bottom;
  }
  let chirped = false;
  const chirp = () => { if (!chirped) { chirped = true; sound('oops'); } };   // il suo verso di sorpresa, una volta per fuga
  function flee(hit) {   // hit: toccata proprio lei, "uìp"; altrimenti se ne va in silenzio
    if (hit && scene?.pet) return scene.pet();                                 // il regalo: ti porta un dono, se la tocchi è contenta
    if (!on || scene.stay) return;                                             // chiamata da te (Ciao Maggie): canta fino alla fine
    if (leaving) { if (hit && !leaving.jolt) chirp(); return; }                // col mouse scappa appena lo muovi: se la prendi al volo, "uìp" lo stesso
    if (scene.dodge?.()) return;                                               // la passeggiata ha già il suo "uìp"
    const t = (performance.now() - t0) / 1000, tb = Math.floor(t * 15) / 15;
    scene.flee?.(t);
    const dir = cur.dir !== 0 ? cur.dir : (cur.x > innerWidth / 2 ? 1 : -1);
    leaving = { t: tb, x: cur.x, y: cur.y, gy: cur.gy, dir, jolt: !!scene.jolt && lastPose === 'sleep' };
    if (hit && !leaving.jolt) chirp();                                         // svegliata di soprassalto ha già il suo
    if (el.style.display === 'none') leaving.t = -9;   // non si vede ancora: niente fuga da mostrare
  }
  function stop() {
    cancelAnimationFrame(raf); scene?.cleanup?.(); sparks.splice(0).forEach(s => s.d.remove());
    wrap?.remove(); wrap = el = sh = null; scene = null; on = false; leaving = null; arm();
  }
  function arm(ms = IDLE_MS) { clearTimeout(timer); if (enabled()) timer = setTimeout(() => { if (!play()) arm(5000); }, ms); }
  let onHer = false, cover = false;                                            // l'ultimo tocco è caduto su Maggie; se è posata (non mentre passa in volo) non deve premere quello che le sta sotto
  function shield(e) { if (cover && e.detail) { cover = false; e.preventDefault(); e.stopPropagation(); } }
  function activity(e) {
    if (e.type === 'pointermove' && e.pointerType !== 'mouse') return;
    if (e.type === 'touchstart' && onHer) return;                              // lo stesso dito del pointerdown su di lei
    if (e.type === 'pointerdown') { onHer = touched(e); cover = onHer && !leaving && !['up', 'mid', 'down', 'hop'].includes(lastPose); }
    if (e.type === 'pointerdown' && onHer) return flee(true);
    if (on && scene.tame && e.type === 'pointermove') return;                  // il mouse che si avvicina non la spaventa: così puoi accarezzarla anche dal PC
    if (e.target?.closest?.('header .logo')) return;   // il logo la chiama, non la fa scappare
    if (on) flee();
    if (!on) arm();
  }
  // ---------- le piume: ogni tanto, anche mentre usi l'app, scende una piuma lenta che ondeggia; sul fondo esplode in pixel ----------
  // Se la tocchi scivola via; al quarto tocco la prendi e finisce nell'album delle piume, nel nido di Maggie.
  // magpie-feathers.png: 20 piume (righe: 5 forme × 4 colori) in 16 viste 34×34 mentre ruotano su se stesse (tools/magpie-pixel/feather-sheet.py)
  const FN = 16, FS = 34, SHAPES = 5, COLORS = 4, STRAIGHT = 4;
  let featherOn = false, featherPx = null;
  const r3 = a => Math.round(a / 3) * 3;
  function featherPixels(cb) {   // i pixel di ogni vista (posizione e colore), per farla esplodere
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
  function place(p, z = 1) {
    p.f.style.backgroundPosition = `${-p.fr * p.size}px ${-p.row * p.size}px`;
    p.f.style.transform = `translate(${Math.round(p.x - p.size / 2)}px,${Math.round(p.y - p.size / 2)}px) rotate(${p.ang}deg) scale(${z})`;
  }
  const pick = w => { let r = Math.random(); return Math.max(0, w.findIndex(p => (r -= p) < 0)); };
  function feather(which) {
    if (reduced() || featherOn) return false;
    featherOn = true;
    const K = innerWidth > 900 ? 3 : 2, size = FS * K, row = which ?? pick(SHAPE_P) * COLORS + pick(COLOR_P), shape = Math.floor(row / COLORS);
    const base = shape === STRAIGHT ? 52 : 0;            // la piuma dritta scende quasi sdraiata, con lo stelo un po' più basso
    const f = document.createElement('div'); f.className = 'mpx-feather'; f.setAttribute('aria-hidden', 'true');
    f.style.width = f.style.height = size + 'px'; f.style.backgroundSize = `${FN * size}px ${SHAPES * COLORS * size}px`;
    f.style.transform = `translate(-999px,-999px)`; document.body.appendChild(f);
    featherPixels(() => {});
    // moto morbido e calmo: la deriva di lato è la somma di onde lente con periodi diversi (mai uguale, mai ritmata);
    // la piuma ruota su se stessa con una velocità che cambia piano: a volte quasi ferma, a volte una girata lenta
    const H = innerHeight, W = innerWidth, mid = W / 2, A = Math.min(W * .34, 260);
    const wv = [[rnd(.10, .14), .55], [rnd(.19, .26), .3], [rnd(.33, .45), .15]].map(([fq, a]) => [2 * Math.PI * fq, a, rnd(0, 6.28)]);
    const sp = [[rnd(.05, .08), rnd(0, 6.28)], [rnd(.11, .16), rnd(0, 6.28)]];
    const v0 = (H + size) / rnd(20, 24), x0 = mid + rnd(-.15, .15) * W, edge = 21 * K * .6;
    const X = t => x0 + A * wv.reduce((s, [w, a, p]) => s + a * Math.sin(w * t + p), 0) - A * wv.reduce((s, [w, a, p]) => s + a * Math.sin(p), 0) * Math.exp(-t / 3);
    const p = { f, row, K, size, shape, x: X(0), y: -size / 2, ang: base, fr: 0 };
    let t = 0, last = performance.now(), phi = rnd(0, 1), ang = 0, px = p.x;
    // se provi a toccarla scivola via; al quarto tentativo la prendi (nuova: va nell'album; doppione: esplode)
    let ox = 0, ovx = 0, ovy = 0, extraSpin = 0, tries = 0, gone = false;
    const end = () => { gone = true; f.remove(); burst(p); };
    f.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      if (gone) return;
      if (++tries >= 4) { if (plumes().c[p.row]) { plumeAdd(p.row); end(); } else { gone = true; caught(p); } return; }   // ce l'hai già: esplode e conta come doppione
      const away = p.x >= e.clientX ? 1 : -1, room = away > 0 ? W - edge - p.x : p.x - edge;
      ovx = away * Math.min(room * 2.2, rnd(240, 320) * (K / 2)) + rnd(-20, 20);   // uno sbuffo d'aria la spinge via
      ovy = -rnd(70, 110);                                                         // e la solleva un poco
      extraSpin = away * rnd(1.2, 1.8);                                            // girandosi su se stessa
    });
    f.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); });
    function tick(now) {
      if (gone) return;
      if (!document.body.contains(f)) { featherOn = false; return; }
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
      if (p.y + size > H && p.y + foot(p) >= H) { end(); return; }   // tocca il fondo: esplode in pixel
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    return true;
  }
  function burst(p) {
    featherPixels(all => {
      const R = 220, K = p.K, c = document.createElement('canvas'); c.className = 'mpx-burst'; c.width = c.height = 2 * R; c.setAttribute('aria-hidden', 'true');
      c.style.transform = `translate(${Math.round(p.x - R)}px,${Math.round(p.y - R)}px)`; document.body.appendChild(c);
      const g = c.getContext('2d'), a = p.ang * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
      const P = all[p.row * FN + p.fr].map(([i, j, col]) => { const x = (i * ca - j * sa) * K, y = (i * sa + j * ca) * K, d = Math.hypot(x, y) + 1;
        return { x, y, vx: x / d * rnd(30, 150) + rnd(-25, 25), vy: y / d * rnd(20, 90) - rnd(70, 190), col, life: rnd(.45, 1.05) }; });
      let t = 0, last = performance.now();
      (function step(now) {
        const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; g.clearRect(0, 0, 2 * R, 2 * R);
        let alive = 0;
        for (const q of P) { if (t > q.life) continue; alive++; q.vy += 480 * dt; q.vx *= .985; q.x += q.vx * dt; q.y += q.vy * dt;
          g.globalAlpha = Math.ceil((1 - t / q.life) * 4) / 4; g.fillStyle = q.col;
          g.fillRect(Math.round((R + q.x) / K) * K, Math.round((R + q.y) / K) * K, K, K); }
        if (alive) requestAnimationFrame(step); else { c.remove(); featherOn = false; }
      })(last);
    });
  }
  // una piuma nuova! si raddrizza, cresce facendo un giro su se stessa tra le stelline, dice chi è, e vola nel logo (cioè nel nido)
  function caught(p) {
    const n = Object.keys(plumeAdd(p.row).c).length, W = innerWidth;
    sound('star');
    p.f.classList.add('got');
    const tag = document.createElement('div'); tag.className = 'mpx-got'; tag.setAttribute('role', 'status');
    tag.innerHTML = `<b>New feather!</b><span>${plumeName(p.row)}${RARE(p.row) ? ' ✦' : ''}</span><small>${n} of ${SHAPES * COLORS}</small>`;
    document.body.appendChild(tag);
    const x0 = p.x, y0 = p.y, a0 = p.ang, half = p.size * 1.25, th = tag.offsetHeight, tw = tag.offsetWidth;
    const x1 = Math.max(Math.max(half, tw / 2 + 8), Math.min(W - Math.max(half, tw / 2 + 8), x0)), y1 = Math.max(150 + half, Math.min(innerHeight - half - th - 24, y0 - 30));
    const lg = document.querySelector('header .logo')?.getBoundingClientRect(), x2 = lg ? lg.left + 20 : 30, y2 = lg ? lg.top + lg.height / 2 : 30;
    tag.style.left = Math.round(x1 - tw / 2) + 'px'; tag.style.top = Math.round(y1 + half * .8) + 'px';
    const stars = [], z = p.K + 1, cols = ['#ffffff', '#ffe08a', '#9ad7ff', '#ff9adf'];
    const star = (x, y, vx, vy, life) => { const d = document.createElement('div'); d.className = 'mpx-star'; d.style.width = d.style.height = z + 'px'; document.body.appendChild(d); stars.push({ d, x, y, vx, vy, life, age: 0, c: cols[Math.floor(rnd(0, 4))] }); };
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + rnd(-.2, .2); star(x0, y0, Math.cos(a) * rnd(90, 170), Math.sin(a) * rnd(90, 170), rnd(.5, .9)); }
    const f0 = p.fr, T1 = .8, T2 = 2.1, T3 = 2.65; let t = 0, last = performance.now(), next = 1, landed = false;
    (function step(now) {
      const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
      if (t < T3) {
        const u = sm(t / T1), v = clamp((t - T2) / (T3 - T2)), w = v * v;
        p.x = lerp(lerp(x0, x1, u), x2, w); p.y = lerp(lerp(y0, y1, u) + (t > T1 ? Math.sin((t - T1) * 4) * 4 : 0), y2, w);
        p.ang = r3(lerp(a0, 0, u)); p.fr = t < T1 ? (f0 + Math.round(((16 - f0) % 16 + 16) * u)) % 16 : 0;   // un giro e resta di faccia
        place(p, v ? lerp(2.5, .5, w) : [1, 1.5, 2, 2.5][Math.min(3, Math.floor(u * 4))]);                    // cresce a scatti, come uno sprite
        tag.classList.toggle('on', t > .35 && t < T2);
        if (t > next && t < T2) { next = t + rnd(.15, .35); star(p.x + rnd(-half, half) * .7, p.y + rnd(-half, half) * .8, 0, 0, rnd(.35, .6)); }
      } else if (!landed) { landed = true; p.f.remove(); tag.remove(); for (let i = 0; i < 7; i++) star(x2, y2, rnd(-70, 90), rnd(-40, 90), rnd(.35, .7)); }
      for (let i = stars.length - 1; i >= 0; i--) { const q = stars[i]; q.age += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= .95; q.vy *= .95;
        if (q.age > q.life) { q.d.remove(); stars.splice(i, 1); continue; }
        const big = q.age < q.life * .5 && Math.floor(q.age * 15) % 2 === 0;
        q.d.style.background = q.c; q.d.style.boxShadow = big ? `${z}px 0 ${q.c},-${z}px 0 ${q.c},0 ${z}px ${q.c},0 -${z}px ${q.c}` : 'none';
        q.d.style.transform = `translate(${Math.round(q.x)}px,${Math.round(q.y)}px)`; }
      if (!landed || stars.length) requestAnimationFrame(step); else featherOn = false;
    })(last);
  }
  function featherTimer() {   // la prima piuma dopo un minuto e mezzo; poi a intervalli a caso, di solito tra 2 e 6 minuti, a volte molto di più
    const next = () => Math.random() < .7 ? rnd(120, 360) : rnd(360, 900);
    const fire = () => {
      if (enabled() && document.visibilityState === 'visible' && !on && !document.querySelector('dialog[open]') && feather()) setTimeout(fire, next() * 1000);
      else setTimeout(fire, 20000);                  // non è il momento giusto (app nascosta, gazza in scena…): riprova fra poco
    };
    setTimeout(fire, 90000);
  }

  function init() {
    for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll', 'touchstart'])
      addEventListener(ev, activity, { capture: true, passive: true });
    addEventListener('click', shield, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (on) stop(); clearTimeout(timer); } else arm(); });
    document.querySelector('header .logo')?.addEventListener('click', () => { if (on) flee(); else play(); });
    arm(); featherTimer();
  }
  return { init, play, call, flee, feather, menuPage, openNest, share, absorb, setEnabled(v) { localStorage.setItem('magpie:idle', v ? '1' : '0'); if (!v && on) flee(); arm(); } };
})();
Magpie.init();
