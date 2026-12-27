/* ===================== Scansione di una pagina del binder =====================
   Foto della pagina → 4 angoli → raddrizzamento → ogni tasca viene confrontata con le carte del set.
   Si confronta l'illustrazione (non il testo): funziona in ogni lingua. Tutto avviene sul telefono.
   Impronta = illustrazione ridotta a 32×24, di cui si guardano i contorni e non i colori: luce gialla,
   ombre e bustine opache spostano i colori ma non i contorni. La carta nella tasca può essere un po'
   spostata, quindi si provano più ritagli vicini e si tiene il migliore.
   Magic: più stampe con lo stesso disegno si distinguono dalla cornice e dal numero in basso (versions). */
const Scan = (() => {
  const FW = 32, FH = 24, DIM = FW * FH * 3, FD = FW * FH * 2;   // DIM = pixel salvati, FD = impronta (contorni)
  const INNER = { magic: [0.14, 0.15, 0.86, 0.50], pokemon: [0.14, 0.15, 0.86, 0.50] };   // parte interna dell'illustrazione
  const LAYOUTS = { '3x3': [3, 3], '4x3': [4, 3], '2x2': [2, 2] };
  const LANGS = [['EN', '🇬🇧'], ['IT', '🇮🇹'], ['JP', '🇯🇵'], ['DE', '🇩🇪'], ['FR', '🇫🇷'], ['ES', '🇪🇸'], ['PT', '🇵🇹'], ['KO', '🇰🇷'], ['ZH', '🇨🇳']];
  const FIN = { N: ['Normal', 'Normal'], F: ['✦ Foil', 'Foil / Holo'], R: ['✧ Reverse', 'Reverse holo'], B: ['✦+ Both', null] };   // B = una normale e una foil
  const allHolo = s => !!(s?.ja && typeof jpAllHolo === 'function' && jpAllHolo(s.id));   // set giapponesi solo olografici (M6a): una sola finitura
  const finKeys = () => allHolo(S.s) ? ['F'] : S.s.g === 'pokemon' ? ['N', 'F', 'R', 'B'] : ['N', 'F', 'B'];
  const finChips = (cur, attr) => finKeys().map(k => `<button class="fchip${cur === k ? ' on' : ''}" data-${attr}="${k}">${FIN[k][0]}</button>`).join('');
  const flag = l => (LANGS.find(x => x[0] === l) || [, '🌐'])[1];
  const refCache = new Map();     // "g:key" → { keys, R (Float32Array n×DIM), mu }
  let S = null;                   // stato della scansione in corso

  /* ---------- Immagini ---------- */
  async function loadBitmap(src, ms = 0, cache = 'default') {
    if (src instanceof Blob) return createImageBitmap(src, { imageOrientation: 'from-image' });
    const ac = ms ? new AbortController() : null, t = ac && setTimeout(() => ac.abort(), ms);   // un'immagine che non arriva non deve bloccare tutto
    try {
      const r = await fetch(src, { mode: 'cors', cache, signal: ac?.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await createImageBitmap(await r.blob());
    } finally { clearTimeout(t); }
  }
  function toCanvas(bmp, maxSide) {
    const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return c;
  }
  function rotate(c) {
    const o = document.createElement('canvas');
    o.width = c.height; o.height = c.width;
    const x = o.getContext('2d'); x.translate(o.width, 0); x.rotate(Math.PI / 2); x.drawImage(c, 0, 0);
    return o;
  }

  /* ---------- Raddrizzamento (omografia) ---------- */
  function homography(from, to) {          // matrice che porta i punti "from" sui punti "to"
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = from[i], [u, v] = to[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    for (let c = 0; c < 8; c++) {            // eliminazione di Gauss
      let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
      for (let r = 0; r < 8; r++) if (r !== c) {
        const f = A[r][c] / A[c][c];
        for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k];
        b[r] -= f * b[c];
      }
    }
    return b.map((v, i) => v / A[i][i]);
  }
  function warp(src, corners, W, H) {
    const sd = src.getContext('2d').getImageData(0, 0, src.width, src.height), s = sd.data, sw = src.width, sh = src.height;
    const h = homography([[0, 0], [W, 0], [W, H], [0, H]], corners);
    const out = new ImageData(W, H), o = out.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = h[6] * x + h[7] * y + 1;
      const u = (h[0] * x + h[1] * y + h[2]) / d, v = (h[3] * x + h[4] * y + h[5]) / d;
      const x0 = Math.floor(u), y0 = Math.floor(v), i = (y * W + x) * 4;
      if (x0 < 0 || y0 < 0 || x0 >= sw - 1 || y0 >= sh - 1) { o[i + 3] = 255; continue; }
      const fx = u - x0, fy = v - y0, a = (y0 * sw + x0) * 4, bb = a + sw * 4;
      for (let k = 0; k < 3; k++) {
        o[i + k] = (s[a + k] * (1 - fx) + s[a + 4 + k] * fx) * (1 - fy) + (s[bb + k] * (1 - fx) + s[bb + 4 + k] * fx) * fy;
      }
      o[i + 3] = 255;
    }
    return out;
  }

  /* ---------- Impronte ---------- */
  // Media dei pixel di un riquadro (coordinate 0–1) ridotto a FW×FH, in RGB
  function rawBox(img, W, H, x0, y0, x1, y1, ox = 0, oy = 0, FW = 32, FH = 24) {
    const out = new Float32Array(FW * FH * 3), d = img.data, stride = img.width;
    const bw = (x1 - x0) * W / FW, bh = (y1 - y0) * H / FH;
    const sx = Math.max(1, Math.round(bw / 3)), sy = Math.max(1, Math.round(bh / 3));   // 3×3 campioni per cella
    let n = 0;
    for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) {
      let r = 0, g = 0, b = 0, c = 0;
      const px = ox + x0 * W + i * bw, py = oy + y0 * H + j * bh;
      for (let yy = py + bh / 6; yy < py + bh; yy += bh / 3) for (let xx = px + bw / 6; xx < px + bw; xx += bw / 3) {
        const X = Math.min(img.width - 1, Math.max(0, xx | 0)), Y = Math.min(img.height - 1, Math.max(0, yy | 0));
        const p = (Y * stride + X) * 4; r += d[p]; g += d[p + 1]; b += d[p + 2]; c++;
      }
      out[n++] = r / c; out[n++] = g / c; out[n++] = b / c;
      void sx; void sy;
    }
    return out;
  }
  // Contorni: gradiente del grigio, diviso per la forza media dei contorni lì intorno
  function edges(v, w = FW, h = FH) {
    const n = w * h, g = new Float32Array(n), gx = new Float32Array(n), gy = new Float32Array(n), S = new Float32Array((w + 1) * (h + 1));
    for (let i = 0; i < n; i++) g[i] = (v[i * 3] + v[i * 3 + 1] + v[i * 3 + 2]) / 3;
    const at = (x, y) => g[(y < 0 ? 0 : y >= h ? h - 1 : y) * w + (x < 0 ? 0 : x >= w ? w - 1 : x)];
    for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) {
      const i = y * w + x, a = at(x - 1, y - 1), b = at(x, y - 1), c = at(x + 1, y - 1), d = at(x - 1, y), e = at(x + 1, y), f = at(x - 1, y + 1), k = at(x, y + 1), l = at(x + 1, y + 1);
      gx[i] = c + 2 * e + l - a - 2 * d - f; gy[i] = f + 2 * k + l - a - 2 * b - c;
      row += gx[i] * gx[i] + gy[i] * gy[i]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + row;
    }
    const o = new Float32Array(n * 2); let m = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - 4), x1 = Math.min(w, x + 5), y0 = Math.max(0, y - 4), y1 = Math.min(h, y + 5), i = y * w + x;
      const z = Math.sqrt((S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0))) + 8;
      o[i * 2] = gx[i] / z; o[i * 2 + 1] = gy[i] / z; m += o[i * 2] + o[i * 2 + 1];
    }
    m /= n * 2; let t = 0;
    for (let i = 0; i < n * 2; i++) { o[i] -= m; t += o[i] * o[i]; }
    t = Math.sqrt(t) || 1;
    for (let i = 0; i < n * 2; i++) o[i] /= t;
    return o;
  }
  const dot = (R, row, f) => { let t = 0; const b = row * FD; for (let i = 0; i < FD; i++) t += R[b + i] * f[i]; return t; };
  const dotv = (a, b) => { let t = 0; for (let i = 0; i < a.length; i++) t += a[i] * b[i]; return t; };

  // proxy pubblico che aggiunge il permesso CORS (solo per le immagini delle carte, quando il server originale non lo dà)
  const proxy = u => u && 'https://wsrv.nl/?url=' + encodeURIComponent(u);

  /* Impronte delle carte salvate sul telefono (IndexedDB a parte, non sincronizzato):
     la preparazione del set si fa una volta sola e, se si interrompe, riparte da dove era arrivata. */
  let fpDb = null;
  function fpStore(mode) {
    fpDb ||= new Promise((ok, ko) => {
      const q = indexedDB.open('magpie-scan', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('fp');
      q.onsuccess = () => ok(q.result); q.onerror = () => ko(q.error);
    }).catch(() => null);
    return fpDb.then(db => db && db.transaction('fp', mode).objectStore('fp'));
  }
  async function fpLoad(prefix) {
    const st = await fpStore('readonly').catch(() => null);
    if (!st) return new Map();
    return new Promise(ok => {
      const out = new Map(), q = st.openCursor(IDBKeyRange.bound(prefix, prefix + '\uffff'));
      q.onsuccess = () => { const c = q.result; if (!c) return ok(out); out.set(c.key.slice(prefix.length), c.value); c.continue(); };
      q.onerror = () => ok(out);
    });
  }
  const fpSave = (key, val) => fpStore('readwrite').then(st => st?.put(val, key)).catch(() => {});

  // Impronte di tutte le carte del set
  async function setRefs(s, onProgress) {
    const id = `${s.g}:${s.key}`;
    if (refCache.has(id)) return refCache.get(id);
    const box = INNER[s.g];
    const cards = s.cards.filter(c => c.img);
    const raws = new Array(cards.length);
    const saved = await fpLoad(id + ':');
    let done = 0, blocked = 0;
    cards.forEach((c, i) => { const v = saved.get(c.k); if (v && v.u === c.img && v.raw?.length === DIM) { raws[i] = Float32Array.from(v.raw); done++; } });
    onProgress?.(done, cards.length);
    const cv = document.createElement('canvas'); cv.width = 146; cv.height = 204;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    const queue = cards.map((c, i) => [c, i]).filter(([, i]) => !raws[i]);
    let got = 0, viaProxy = localStorage.getItem('scanProxy:' + id) === '1', stop = false;   // set già noto per passare dal proxy
    async function worker() {
      while (queue.length && !stop) {
        const [c, i] = queue.shift();
        const old = saved.get(c.k), failedBefore = old?.u === c.img && old.fail && Date.now() - old.fail < 7 * 864e5;
        // un'immagine che non era arrivata l'altra volta ha un solo tentativo breve, per non far aspettare
        const direct = failedBefore ? [[c.img, 6000]] : [[c.img, 10000], [c.img, 12000, 'reload']];   // 'reload': senza la copia già nel browser
        const proxied = [[proxy(c.img), 12000], ...(failedBefore ? [] : [[c.big && c.big !== c.img && proxy(c.big), 15000]])];
        let bmp = null, cors = false;
        for (const [src, ms, cache] of viaProxy ? proxied : direct) {
          if (!src) continue;
          try { bmp = await loadBitmap(src, ms, cache); break; }
          catch (e) { if (e?.name === 'TypeError') { cors = true; break; } await new Promise(r => setTimeout(r, 300)); }   // TypeError = il server non dà il permesso di leggere i pixel
        }
        if (!bmp && cors) {   // server senza permesso (es. le immagini TCGplayer dei set giapponesi): si passa dal proxy; se è il proxy a non rispondere, si riprova diretto
          const alt = viaProxy ? direct.slice(0, 1) : proxied;
          for (const [src, ms] of alt) { if (!src) continue; try { bmp = await loadBitmap(src, ms); if (!viaProxy) { viaProxy = true; localStorage.setItem('scanProxy:' + id, '1'); } break; } catch {} }
        }
        if (bmp) {
          got++;
          ctx.clearRect(0, 0, 146, 204); ctx.drawImage(bmp, 0, 0, 146, 204); bmp.close?.();
          raws[i] = rawBox(ctx.getImageData(0, 0, 146, 204), 146, 204, ...box);
          fpSave(`${id}:${c.k}`, { u: c.img, raw: Uint8Array.from(raws[i], v => Math.round(v)) });
        } else {
          if (cors) blocked++;
          fpSave(`${id}:${c.k}`, { u: c.img, fail: Date.now() });
          if (!got && blocked >= 8) stop = true;   // nessuna immagine leggibile: inutile continuare
        }
        onProgress?.(++done, cards.length);
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
    const ok = cards.map((c, i) => [c, raws[i]]).filter(x => x[1]);
    const R = new Float32Array(ok.length * FD);
    ok.forEach(([, r], n) => R.set(edges(r), n * FD));
    const out = { keys: ok.map(x => x[0].k), R, missing: cards.length - ok.length, blocked };
    if (!out.missing) refCache.set(id, out);   // se qualche immagine non è arrivata, si riprova alla prossima scansione
    return out;
  }

  // Impronta salvata da una tua foto precedente (Int8 in base64)
  function packFp(f) {
    const u = new Uint8Array(Int8Array.from(f, v => Math.max(-127, Math.min(127, Math.round(v * 1000)))).buffer);
    let s = ''; for (const b of u) s += String.fromCharCode(b);
    return btoa(s);
  }
  function unpackFp(b64) {   // le impronte salvate col vecchio metodo (a colori) hanno un'altra lunghezza: non si usano più
    try { const s = atob(b64); if (s.length !== FD) return null; const f = new Float32Array(FD); let n = 0; for (let i = 0; i < FD; i++) { const v = (s.charCodeAt(i) << 24) >> 24; f[i] = v; n += v * v; } n = Math.sqrt(n) || 1; for (let i = 0; i < FD; i++) f[i] /= n; return f; } catch { return null; }
  }

  /* ---------- Analisi di una tasca ---------- */
  function cellStats(img, W, H, ox, oy) {
    let sum = 0, sat = 0, white = 0, n = 0;
    const d = img.data;
    for (let y = oy + H * 0.2; y < oy + H * 0.8; y += 4) for (let x = ox + W * 0.2; x < ox + W * 0.8; x += 4) {
      const p = ((y | 0) * img.width + (x | 0)) * 4, r = d[p], g = d[p + 1], b = d[p + 2];
      sum += (r + g + b) / 3; sat += Math.max(r, g, b) - Math.min(r, g, b); if (r > 225 && g > 225 && b > 225) white++; n++;
    }
    return { light: sum / n, sat: sat / n, white: white / n };
  }
  // ritaglio di una tasca: m = margine attorno alla carta, dx/dy = spostamento (frazioni della tasca)
  const crop = (img, W, H, ox, oy, box, [m, dx, dy]) => { const f = t => m + t * (1 - 2 * m); return edges(rawBox(img, W, H, f(box[0]) + dx, f(box[1]) + dy, f(box[2]) + dx, f(box[3]) + dy, ox, oy)); };
  const COARSE = [], STEPS = [-0.12, -0.08, -0.04, 0, 0.04, 0.08, 0.12]; for (const m of [0.03, 0.07]) for (const dx of STEPS) for (const dy of STEPS) COARSE.push([m, dx, dy]);
  const cellFeats = (img, W, H, ox, oy, box) => COARSE.map(p => crop(img, W, H, ox, oy, box, p));
  function analyse(img, W, H, cols, rows, refs, s, expected, fps, owned) {
    const cw = W / cols, ch = H / rows, box = INNER[s.g];
    const byK = new Map(s.cards.map(c => [c.k, c]));
    // le stampe con lo stesso disegno si confrontano una volta sola (rep = la prima di loro)
    refs.rep ||= (() => { const by = new Map(); return refs.keys.map((k, i) => { const nm = byK.get(k)?.name, l = by.get(nm) || []; by.set(nm, l); const f = refs.R.subarray(i * FD, i * FD + FD), j = l.find(j => dot(refs.R, j, f) > 0.85); if (j == null) l.push(i); return j ?? i; }); })();
    const res = [];
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      const ox = q * cw, oy = r * ch, slot = r * cols + q;
      const exp = expected[slot] || null;
      const st = cellStats(img, cw, ch, ox, oy);
      if (st.light < 75 && st.sat < 30) { res.push({ slot, exp, status: 'empty', cands: [] }); continue; }
      const F = cellFeats(img, cw, ch, ox, oy, box);
      const n = refs.keys.length, sc = new Float32Array(n);
      const at = new Uint8Array(n);
      for (let i = 0; i < n; i++) { if (refs.rep[i] !== i) { sc[i] = -9; continue; } let best = -9; F.forEach((f, k) => { const v = dot(refs.R, i, f); if (v > best) { best = v; at[i] = k; } }); sc[i] = best; }
      // le carte più probabili si riprovano con ritagli più fini attorno al punto migliore
      const lead = [...sc.keys()].sort((a, b) => sc[b] - sc[a]).slice(0, 20), pos = new Map();
      if (exp && refs.keys.includes(exp.k)) lead.push(refs.rep[refs.keys.indexOf(exp.k)]);
      for (const k of new Set(lead.map(i => at[i]))) {
        const [, dx, dy] = COARSE[k];
        for (const m of [0, 0.03, 0.06, 0.09]) for (const a of [-0.02, 0, 0.02]) for (const b of [-0.02, 0, 0.02]) {
          const p = [m, dx + a, dy + b], f = crop(img, cw, ch, ox, oy, box, p);
          for (const i of lead) { const v = dot(refs.R, i, f); if (v > sc[i]) { sc[i] = v; pos.set(i, p); } }
        }
      }
      for (let i = 0; i < n; i++) { const j = refs.rep[i]; if (j !== i) { sc[i] = sc[j]; at[i] = at[j]; if (pos.has(j)) pos.set(i, pos.get(j)); } }
      const sc0 = sc.slice();   // punteggi senza le tue foto: per le versioni non conta quale hai già
      // le tue foto salvate contano come riferimento in più
      for (const [k, fp] of fps) { const i = refs.keys.indexOf(k); if (i < 0) continue; let best = -9; for (const f of F) { let t = 0; for (let j = 0; j < FD; j++) t += fp[j] * f[j]; if (t > best) best = t; } if (best > sc[i]) sc[i] = best; }
      const order = [...sc.keys()].sort((a, b) => sc[b] - sc[a]);
      const top = order[0], best = sc[top];
      const cands = [];
      for (const i of order) { const c = byK.get(refs.keys[i]); if (c) cands.push({ c, score: sc[i] }); if (cands.length >= 6) break; }
      const expScore = exp ? sc[refs.keys.indexOf(exp.k)] ?? -1 : -1;
      if (exp && !cands.some(x => x.c.k === exp.k)) cands.push({ c: exp, score: expScore });
      const second = cands.find(x => x.c.name !== cands[0].c.name);
      const same = cands.filter(x => x.c.name === cands[0].c.name && best - x.score < 0.01);
      const group = s.g === 'magic' ? refs.keys.map((k, i) => [byK.get(k), sc0[i]]).filter(([c]) => c?.name === cands[0].c.name) : [];
      const gmax = Math.max(...group.map(x => x[1])), twins = group.filter(x => gmax - x[1] < 0.15).map(x => x[0]);   // stesso disegno: si distinguono dopo, in versions()   // stessa illustrazione, più versioni
      const glare = st.white > 0.22;
      let pick = cands[0].c, status = 'ok', note = '';
      if (exp && expScore >= best - 0.03 && expScore > 0.45) pick = exp;                       // la carta attesa è al suo posto
      else if (best < 0.45 || (second && best - second.score < 0.06)) { status = 'check'; note = glare ? 'glare' : 'unsure'; if (exp && cands.slice(0, 6).some(x => x.c.k === exp.k)) pick = exp; }
      else if (same.length > 1) {
        const mine = same.find(x => owned(x.c));
        if (mine) pick = mine.c;
        else { pick = (same.find(x => x.c.main) || same[0]).c; if (s.g !== 'magic') { status = 'check'; note = `${same.length} versions`; } }
      }
      if (status === 'ok' && exp && pick.k !== exp.k && pick.name !== exp.name) note = 'moved';   // riconosciuta, ma non è nell'ordine del set
      const ci = res.length;
      res.push({ slot, exp, status, note, pick, cands, glare, ci, best, twins, pos: pos.get(top) || COARSE[at[top]] });
    }
    return res;
  }

  /* ---------- Stessa illustrazione, più stampe (solo Magic) ----------
     1) la cornice: normale o a bordo esteso (tutta la carta, contorni);
     2) il numero in basso a sinistra: distingue le stampe identiche (es. foil normale e surge foil).
     Se il numero non si legge vale la carta che hai già, poi quella normale; nella tasca resta scritto quante versioni ci sono. */
  const CARD = [0.03, 0.04, 0.97, 0.80], CW = 36, CH = 40, NW = 672, NH = 936, NX = 32, NY = 866, TW = 84, TH = 23;   // riga del numero: "R 0117"
  const refCard = new Map();
  function cardRef(c) {
    if (!refCard.has(c.k)) refCard.set(c.k, loadBitmap(String(c.big || c.img).replace('/normal/', '/large/'), 15000).then(b => {
      const cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true });
      cv.width = NW; cv.height = NH; x.drawImage(b, 0, 0, NW, NH);
      const n = x.getImageData(NX - 14, NY - 14, TW + 28, TH + 28), full = x.getImageData(0, 0, NW, NH); b.close?.();
      const big = new Float32Array(n.width * n.height); for (let i = 0; i < big.length; i++) big[i] = (n.data[i * 4] + n.data[i * 4 + 1] + n.data[i * 4 + 2]) / 3;
      flatten(big, n.width, n.height, 12);
      const num = new Float32Array(TW * TH); for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) num[y * TW + x] = big[(y + 14) * n.width + x + 14];
      return { frame: edges(rawBox(full, NW, NH, ...CARD, 0, 0, CW, CH), CW, CH), num };
    }).catch(() => { refCard.delete(c.k); return null; }));
    return refCard.get(c.k);
  }
  // photo: { data, width, height } in alta risoluzione; h: dalla pagina raddrizzata (W×H) alla foto
  async function versions(cells, img, W, H, cols, rows, photo, h, owned) {
    const cw = W / cols, ch = H / rows;
    await Promise.all(cells.map(async c => {
      if (c.status === 'empty' || !(c.twins?.length > 1) || (c.status === 'check' && c.pick.name !== c.twins[0].name)) return;
      let L = (await Promise.all(c.twins.slice(0, 8).map(async x => [x, await cardRef(x)]))).filter(x => x[1]);
      const ox = (c.slot % cols) * cw, oy = Math.floor(c.slot / cols) * ch;
      const plain = l => l.find(owned) || l.filter(x => x.main)[0] || l[0];
      c.vers = c.twins.length;
      if (L.length < c.twins.length) { if (c.pick.name === c.twins[0].name) c.pick = plain(c.twins); return; }
      // cornice
      const best = new Map(L.map(([x]) => [x.k, [-9]])), [m0, x0, y0] = c.pos;
      for (const m of [-0.02, 0, 0.02, 0.04]) for (const a of [-0.03, -0.015, 0, 0.015, 0.03]) for (const b of [-0.03, -0.015, 0, 0.015, 0.03]) {
        const p = [m0 + m, x0 + a, y0 + b], f = t => p[0] + t * (1 - 2 * p[0]);
        const e = edges(rawBox(img, cw, ch, f(CARD[0]) + p[1], f(CARD[1]) + p[2], f(CARD[2]) + p[1], f(CARD[3]) + p[2], ox, oy, CW, CH), CW, CH);
        for (const [x, ref] of L) { const v = dotv(e, ref.frame); if (v > best.get(x.k)[0]) best.set(x.k, [v, p]); }
      }
      const top = Math.max(...[...best.values()].map(v => v[0]));
      L = L.filter(([x]) => top - best.get(x.k)[0] < 0.04);
      c.sure = L.length === 1; c.pick = plain(L.map(x => x[0]));
      if (L.length > 1) {
        const p = [...best.values()].find(v => v[0] === top)[1], n = readNumber(L.map(x => x[1].num), photo, h, ox, oy, cw, ch, p);
        c.num = n; if (n.gap >= 0.015) { c.pick = L[n.i][0]; c.sure = n.gap >= 0.05; }
      }
      if (c.sure) c.status = c.status === 'check' && c.note !== 'glare' && c.note !== 'unsure' ? 'ok' : c.status;
    }));
  }
  // toglie le sfumature larghe (riflessi, ombre): a ogni punto la media lì intorno
  function flatten(v, w, h, k) {
    const I = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += v[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.max(0, x - k), b = Math.min(w, x + k + 1), c = Math.max(0, y - k), d = Math.min(h, y + k + 1); v[y * w + x] -= (I[d * (w + 1) + b] - I[c * (w + 1) + b] - I[d * (w + 1) + a] + I[c * (w + 1) + a]) / ((b - a) * (d - c)); }
  }
  function readNumber(T, photo, h, ox, oy, cw, ch, [m, dx, dy]) {
    const PAD = 30, SW = TW + PAD * 2, SH = TH + PAD * 2, res = T.map(() => -1);
    let diff = 0; for (let i = 0; i < TW * TH; i++) { let lo = 1e9, hi = -1e9; for (const t of T) { lo = Math.min(lo, t[i]); hi = Math.max(hi, t[i]); } if (hi - lo > 60) diff++; }
    if (diff < 12) return { i: 0, gap: 0 };   // numeri uguali (o assenti) in questo punto
    const S = new Float32Array(SW * SH);
    const tpl = T.map(t => { const o = Float32Array.from(t); let mu = 0; for (const v of o) mu += v; mu /= o.length; let n = 0; for (let i = 0; i < o.length; i++) { o[i] -= mu; n += o[i] * o[i]; } n = Math.sqrt(n) || 1; return o.map(v => v / n); });
    for (const sc of [0.94, 0.97, 1, 1.03, 1.06]) {
      for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
        const u = 0.5 + ((NX - PAD + x) / NW - 0.5) * sc, v = 0.5 + ((NY - PAD + y) / NH - 0.5) * sc;
        const X = ox + (dx + m + u * (1 - 2 * m)) * cw, Y = oy + (dy + m + v * (1 - 2 * m)) * ch, d = h[6] * X + h[7] * Y + 1;
        const px = (h[0] * X + h[1] * Y + h[2]) / d, py = (h[3] * X + h[4] * Y + h[5]) / d, ix = Math.floor(px), iy = Math.floor(py);
        if (ix < 0 || iy < 0 || ix >= photo.width - 1 || iy >= photo.height - 1) { S[y * SW + x] = 0; continue; }
        const q = (iy * photo.width + ix) * 4, r = q + photo.width * 4, fx = px - ix, fy = py - iy, D = photo.data, g = k => D[k] + D[k + 1] + D[k + 2];
        S[y * SW + x] = ((g(q) * (1 - fx) + g(q + 4) * fx) * (1 - fy) + (g(r) * (1 - fx) + g(r + 4) * fx) * fy) / 3;
      }
      flatten(S, SW, SH, 12);
      for (let sy = 0; sy <= PAD * 2; sy++) for (let sx = 0; sx <= PAD * 2; sx++) {
        let s1 = 0, s2 = 0; const t = new Float32Array(T.length), n = TW * TH;
        for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) { const v = S[(sy + y) * SW + sx + x], i = y * TW + x; s1 += v; s2 += v * v; for (let k = 0; k < T.length; k++) t[k] += v * tpl[k][i]; }
        const z = Math.sqrt(Math.max(1, s2 - s1 * s1 / n));
        for (let k = 0; k < T.length; k++) if (t[k] / z > res[k]) res[k] = t[k] / z;
      }
    }
    const o = [...res.keys()].sort((p, q) => res[q] - res[p]);
    return { i: o[0], gap: res[o[0]] < 0.45 ? 0 : res[o[0]] - res[o[1]], res };
  }

  /* ---------- Interfaccia ---------- */
  const el = () => $('#scan-body');
  function open(ctx) {
    const g = ctx.s.g;
    const last = JSON.parse(localStorage.getItem('scanPage:' + ctx.s.g + ':' + ctx.s.key) || '0');
    S = { ...ctx, step: 'setup', finish: allHolo(ctx.s) ? 'F' : 'N', page: Math.min(last + 1, ctx.pages(LAYOUTS[ctx.layout || '3x3'][0] * LAYOUTS[ctx.layout || '3x3'][1])) || 1, layout: ctx.layout || '3x3', lang: ctx.s.ja ? 'JP' : localStorage.getItem('scanLang:' + g) || 'EN', keepRef: true };
    $('#dlg-scan').showModal();
    render();
  }
  function render() {
    const b = el();
    $('#scan-title').textContent = S.step === 'setup' ? '📷 Scan a binder page' : S.step === 'corners' ? 'Page corners' : `Page ${S.page} · ${S.s.name}`;
    $('#scan-back').hidden = S.step === 'setup';
    if (S.step === 'setup') {
      const [c, r] = LAYOUTS[S.layout], per = c * r, pages = S.pages(per);
      const from = (S.page - 1) * per + 1, to = Math.min(S.page * per, S.order().length);
      b.innerHTML = `
        <div class="scan-set">${S.s.icon ? `<img src="${esc(S.s.icon)}" alt="" class="seticon${S.s.iconSvg ? ' svg' : ''}" onerror="this.remove()">` : ''}<div><b>${esc(S.s.name)}</b><div class="hint">Binder sorted by number · ${S.order().length} cards${S.variants ? ' incl. variants' : ''}</div></div></div>
        <h4 class="scan-h">Binder page</h4>
        <div class="scan-step"><button class="btn" data-pg="-1">−</button><b>${S.page}</b><button class="btn" data-pg="1">+</button><span class="hint">of ${pages} · cards ${from}–${to}</span></div>
        <h4 class="scan-h">Pockets</h4>
        <div class="fchips">${Object.keys(LAYOUTS).map(k => `<button class="fchip${S.layout === k ? ' on' : ''}" data-lay="${k}">${k.replace('x', '×')} · ${LAYOUTS[k][0] * LAYOUTS[k][1]}</button>`).join('')}</div>
        <h4 class="scan-h">Language of this page</h4>
        <div class="fchips">${LANGS.slice(0, 4).map(([l, f]) => `<button class="fchip${S.lang === l ? ' on' : ''}" data-lang="${l}">${f} ${l}</button>`).join('')}
          <select class="fchip" id="scan-lang-more"><option value="">🌐 Other…</option>${LANGS.slice(4).map(([l, f]) => `<option value="${l}"${S.lang === l ? ' selected' : ''}>${f} ${l}</option>`).join('')}</select></div>
        <h4 class="scan-h">Finish</h4>
        <div class="fchips">${finChips(S.finish, 'fin')}</div>
        <p class="hint">${allHolo(S.s) ? 'Every card of this set is holo.' : '"Both" = a normal and a foil copy in the same pocket. You can change it card by card.'}</p>
        <div class="scan-tip">💡 Shoot from straight above, in soft light, without flash. The whole page in the frame.</div>
        <div class="scan-actions"><label class="btn">🖼️ Gallery<input type="file" accept="image/*" id="scan-file" hidden></label><label class="btn primary">📷 Take photo<input type="file" accept="image/*" capture="environment" id="scan-cam" hidden></label></div>`;
      return;
    }
    if (S.step === 'busy') { b.innerHTML = `<div class="scan-busy"><div class="spin"></div><p>${esc(S.msg || 'Working…')}</p></div>`; return; }
    if (S.step === 'corners') {
      b.innerHTML = `<div class="scan-photo" id="scan-photo"></div>
        ${S.err ? `<div class="scan-tip scan-err">⚠️ ${esc(S.err)}</div>` : ''}
        <p class="hint">Drag the 4 dots onto the corners of the page: the dashed grid must fall on the pockets.</p>
        <div class="scan-actions"><button class="btn" id="scan-rot">⟲ Rotate</button><button class="btn primary" id="scan-go">Find cards →</button></div>`;
      drawCorners();
      return;
    }
    if (S.step === 'results') renderResults();
  }

  /* angoli trascinabili */
  function drawCorners() {
    const box = $('#scan-photo');
    const cv = S.photo;
    const wrap = document.createElement('div'); wrap.className = 'scan-stage';
    const img = document.createElement('canvas'); img.width = cv.width; img.height = cv.height; img.getContext('2d').drawImage(cv, 0, 0);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${cv.width} ${cv.height}`); svg.setAttribute('preserveAspectRatio', 'none');
    wrap.append(img, svg); box.append(wrap);
    const [cols, rows] = LAYOUTS[S.layout];
    const L = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const sw = Math.max(cv.width, cv.height) / 160;
    function paint() {
      const C = S.corners;
      let h = `<polygon points="${C.map(p => p.join(',')).join(' ')}" fill="rgba(58,156,200,.12)" stroke="#3a9cc8" stroke-width="${sw}"/>`;
      for (let i = 1; i < cols; i++) { const a = L(C[0], C[1], i / cols), b = L(C[3], C[2], i / cols); h += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#5fb872" stroke-width="${sw * .8}" stroke-dasharray="${sw * 3} ${sw * 2}"/>`; }
      for (let i = 1; i < rows; i++) { const a = L(C[0], C[3], i / rows), b = L(C[1], C[2], i / rows); h += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#5fb872" stroke-width="${sw * .8}" stroke-dasharray="${sw * 3} ${sw * 2}"/>`; }
      C.forEach((p, i) => { h += `<circle cx="${p[0]}" cy="${p[1]}" r="${sw * 6}" fill="rgba(58,156,200,.35)" stroke="#fff" stroke-width="${sw}" data-i="${i}"/><circle cx="${p[0]}" cy="${p[1]}" r="${sw * 1.4}" fill="#fff" pointer-events="none"/>`; });
      svg.innerHTML = h;
    }
    paint();
    let drag = -1;
    const pos = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]; };
    svg.addEventListener('pointerdown', e => {
      const p = pos(e);
      let best = -1, bd = Infinity;
      S.corners.forEach((c, i) => { const d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < bd) { bd = d; best = i; } });
      if (bd < Math.max(cv.width, cv.height) * 0.12) { drag = best; svg.setPointerCapture(e.pointerId); e.preventDefault(); }
    });
    svg.addEventListener('pointermove', e => {
      if (drag < 0) return;
      const p = pos(e);
      S.corners[drag] = [Math.max(0, Math.min(cv.width, p[0])), Math.max(0, Math.min(cv.height, p[1]))];
      paint();
    });
    const end = () => { drag = -1; };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  }
  const defaultCorners = c => { const mx = c.width * 0.06, my = c.height * 0.06; return [[mx, my], [c.width - mx, my], [c.width - mx, c.height - my], [mx, c.height - my]]; };

  async function onPhoto(file) {
    if (!file) return;
    S.step = 'busy'; S.msg = 'Opening the photo…'; render();
    try {
      const bmp = await loadBitmap(file);
      S.photo = toCanvas(bmp, 1600);
      S.hi = toCanvas(bmp, 3400);   // per leggere i numeri piccoli
      S.corners = defaultCorners(S.photo);
      S.err = null;
      S.step = 'corners';
    } catch { toast('Could not open this photo'); S.step = 'setup'; }
    render();
  }

  async function findCards() {
    const [cols, rows] = LAYOUTS[S.layout];
    const W = cols * 63 * 5, H = rows * 88 * 5;
    S.step = 'busy'; S.msg = 'Straightening the page…'; render();
    await new Promise(r => setTimeout(r, 30));
    const img = warp(S.photo, S.corners, W, H);
    S.msg = 'Preparing the set (first time only)…'; render();
    let refs;
    try {
      refs = await setRefs(S.s, (d, n) => { const p = el().querySelector('.scan-busy p'); if (p) p.textContent = `Preparing the set (first time only)… ${d}/${n}`; });
    } catch { S.err = 'Could not download the set images: check the connection and try again.'; S.step = 'corners'; render(); return; }
    if (!refs.keys.length) { S.err = refs.blocked ? 'The card pictures of this set cannot be read by the scanner right now. Try again later, or add the cards by hand.' : 'Could not download the set images: check the connection and try again.'; S.step = 'corners'; render(); return; }
    S.err = null;
    S.missing = refs.missing;
    S.msg = 'Looking for the cards…'; render();
    await new Promise(r => setTimeout(r, 30));
    const per = cols * rows, order = S.order();
    const start = (S.page - 1) * per, at = off => Array.from({ length: per }, (_, i) => order[start + off + i] || null);
    const fps = S.fingerprints();
    S.shift = 0;
    S.cells = analyse(img, W, H, cols, rows, refs, S.s, at(0), fps, S.owned);
    // pagina sfalsata (es. una carta in più all'inizio): se più carte sicure indicano lo stesso scarto, si usa quello
    const idx = new Map(order.map((c, i) => [c.k, i])), votes = new Map();
    for (const c of S.cells) if (c.note === 'moved' && idx.has(c.pick.k)) { const o = idx.get(c.pick.k) - start - c.slot; votes.set(o, (votes.get(o) || 0) + 1); }
    const [off, nv] = [...votes].sort((a, b) => b[1] - a[1])[0] || [0, 0];
    if (off && nv >= 3 && nv >= S.cells.filter(c => c.status !== 'empty').length / 3) {
      S.shift = off;
      S.cells = analyse(img, W, H, cols, rows, refs, S.s, at(off), fps, S.owned);
    }
    // se la pagina segue l'ordine del set, una carta diversa da quella attesa va controllata
    const inOrder = S.cells.filter(c => c.status === 'ok' && c.exp && c.pick.k === c.exp.k).length;
    if (inOrder >= S.cells.filter(c => c.status !== 'empty').length / 2)
      for (const c of S.cells) if (c.note === 'moved' && c.exp) { c.status = 'check'; c.note = 'not the expected card'; }
    if (S.s.g === 'magic' && S.cells.some(c => c.twins?.length > 1)) {
      S.msg = 'Checking the versions…'; render();
      await new Promise(r => setTimeout(r, 30));
      const k = S.hi.width / S.photo.width;
      await versions(S.cells, img, W, H, cols, rows, S.hi.getContext('2d').getImageData(0, 0, S.hi.width, S.hi.height), homography([[0, 0], [W, 0], [W, H], [0, H]], S.corners.map(p => [p[0] * k, p[1] * k])), S.owned);
      for (const c of S.cells) if (c.status !== 'empty' && c.exp && c.pick?.k === c.exp.k && c.note === 'moved') c.note = '';
    }
    // ritagli per l'anteprima e per il riferimento
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').putImageData(img, 0, 0);
    const cw = W / cols, ch = H / rows;
    for (const c of S.cells) {
      const t = document.createElement('canvas'); t.width = 189; t.height = 264;
      const r = Math.floor(c.slot / cols), q = c.slot % cols;
      t.getContext('2d').drawImage(cv, q * cw, r * ch, cw, ch, 0, 0, 189, 264);
      c.thumb = t.toDataURL('image/jpeg', 0.8);
      c.lang = S.lang; c.fin = S.s.g === 'magic' && c.pick?.fins?.length === 1 ? c.pick.fins[0] : S.finish;   // stampe solo foil (es. surge foil)
      if (c.status !== 'empty') {
        const F = cellFeats(img, cw, ch, q * cw, r * ch, INNER[S.s.g]);
        const pk = refs.keys.indexOf(c.pick.k);
        let bi = 0, bv = -9;
        F.forEach((f, i) => { const v = pk >= 0 ? dot(refs.R, pk, f) : 0; if (v > bv) { bv = v; bi = i; } });
        c.fp = F[bi];
      }
    }
    S.step = 'results'; render();
  }

  function renderResults() {
    const b = el();
    const [cols] = LAYOUTS[S.layout];
    const n = k => S.cells.filter(c => c.status === k).length;
    const isNew = c => c.status !== 'empty' && c.status !== 'skip' && c.pick && !S.owned(c.pick);
    const label = c => c.status === 'empty' ? '⬚ empty' : c.status === 'skip' ? '— skipped' : c.status === 'check' ? `⚠️ ${c.note || 'check'}` : isNew(c) ? `➕ new${c.note === 'moved' ? ' ↔' : ''}` : `✅ #${esc(c.pick.cn)}${c.note === 'moved' ? ' ↔' : ''}`;
    const cls = c => c.status === 'check' ? 'w' : c.status === 'empty' || c.status === 'skip' ? 'e' : isNew(c) ? 'n' : '';
    const nNew = S.cells.filter(c => c.status === 'ok' && isNew(c)).length;
    b.innerHTML = `${S.missing ? `<div class="scan-tip">⚠️ ${S.missing} card picture${S.missing > 1 ? 's' : ''} of this set could not be downloaded: ${S.missing > 1 ? 'those cards' : 'that card'} cannot be recognised this time.</div>` : ''}${S.shift ? `<div class="scan-tip">↔ This page is ${Math.abs(S.shift)} pocket${Math.abs(S.shift) > 1 ? 's' : ''} ${S.shift > 0 ? 'ahead of' : 'behind'} the set order: cards were checked with that offset.</div>` : ''}
      <div class="scan-sum"><span class="g">✅ ${S.cells.filter(c => c.status === 'ok' && !isNew(c)).length} in place</span>${n('check') ? `<span class="w">⚠️ ${n('check')} to check</span>` : ''}${nNew ? `<span class="n">➕ ${nNew} new</span>` : ''}${n('empty') ? `<span>⬚ ${n('empty')} empty</span>` : ''}${S.cells.some(c => c.note === 'moved') ? `<span>↔ ${S.cells.filter(c => c.note === 'moved').length} out of set order</span>` : ''}</div>
      <div class="scan-grid" style="grid-template-columns:repeat(${cols},1fr)">${S.cells.map((c, i) => `
        <button class="scan-t ${cls(c)}" data-cell="${i}" data-score="${c.best?.toFixed(3) ?? ''}">
          <span class="tc"><img src="${c.thumb}" alt=""><span class="st">${label(c)}</span>${c.status !== 'empty' ? `<span class="fl">${c.fin !== 'N' ? `<i>${FIN[c.fin][0].split(' ')[0]}</i>` : ''}${flag(c.lang)}</span>` : ''}</span>
          <span class="nm">${c.status === 'empty' ? (c.exp ? `<small>expected ${esc(c.exp.name)}</small>` : '') : c.pick ? `${esc(c.pick.name)}${c.vers > 1 ? `<small class="${c.sure ? '' : 'vq'}">#${esc(c.pick.cn)} · ${c.vers} versions${c.sure ? '' : '?'}</small>` : ''}` : ''}</span>
        </button>`).join('')}</div>
      <p class="hint">✅ the right card is in its pocket · ⚠️ tap to choose · ➕ not in your collection yet: it will be added · ↔ recognised, but not where the set order expects it. Tap any pocket to change card or language.</p>
      <div class="scan-actions"><button class="btn" id="scan-retake">↻ Retake</button><button class="btn primary" id="scan-save"${n('check') ? ' data-left="1"' : ''}>Save page</button></div>`;
  }

  const candBtn = (c, x) => `<button class="cand${c.pick && x.k === c.pick.k && c.status !== 'empty' ? ' on' : ''}" data-pick="${esc(x.k)}"><img src="${esc(x.img)}" alt="" loading="lazy"><span><b>#${esc(x.cn)}</b> ${esc(x.name)}${x.main ? '' : ' · variant'}${S.owned(x) ? ' · owned' : ''}</span></button>`;
  function candList(c, q) {
    q = norm(q || '').trim();
    if (q) {
      const hits = S.s.cards.filter(x => String(x.cn).toLowerCase() === q || norm(x.name).includes(q));
      return hits.length ? hits.slice(0, 24).map(x => candBtn(c, x)).join('') : '<p class="hint">No card of this set matches.</p>';
    }
    const list = c.cands.map(x => x.c);
    if (c.pick && !list.some(x => x.k === c.pick.k)) list.unshift(c.pick);
    if (c.exp) { const i = list.findIndex(x => x.k === c.exp.k); if (i >= 0) list.splice(i, 1); list.splice(c.pick?.k === c.exp.k ? 0 : 1, 0, c.exp); }   // la carta attesa tra le prime
    return list.slice(0, 6).map(x => candBtn(c, x)).join('');
  }
  function openCell(i) {
    const c = S.cells[i];
    S.cur = i;
    $('#scan-sheet').innerHTML = `
      <div class="grab"></div>
      <b>Pocket ${c.slot + 1}${c.exp ? ` · expected #${esc(c.exp.cn)} ${esc(c.exp.name)}` : ''}</b>
      <div class="hint">${c.status === 'check' ? (c.note === 'glare' ? 'A reflection covers the picture: which card is it?' : /versions/.test(c.note) ? 'Same picture, more versions: the photo cannot tell them apart.' : 'Not sure: which card is it?') : 'Change the card, language or finish.'}</div>
      <div class="scan-mine"><div class="cand mine"><img src="${c.thumb}" alt=""><span>Your photo</span></div>
        <div class="scan-q"><input type="search" id="scan-q" placeholder="🔍 Not here? Search name or number" autocomplete="off"><small class="hint">Searches the whole set, variants included.</small></div></div>
      <div class="scan-cands" id="scan-cands">${candList(c)}</div>
      <div class="scan-row"><span>Language</span><span class="fchips">${LANGS.slice(0, 4).map(([l, f]) => `<button class="fchip${c.lang === l ? ' on' : ''}" data-clang="${l}">${f} ${l}</button>`).join('')}</span></div>
      <div class="scan-row"><span>Finish</span><span class="fchips">${finChips(c.fin, 'cfin')}</span></div>
      <label class="scan-row"><span>Keep my photo as reference<br><small class="hint">next scans compare with your real card</small></span><input type="checkbox" id="scan-keep" ${S.keepRef ? 'checked' : ''}></label>
      <div class="scan-actions"><button class="btn" data-empty>⬚ Empty pocket</button><button class="btn" data-skip>Skip</button><button class="btn primary" data-ok>Confirm</button></div>`;
    $('#scan-sheet-wrap').hidden = false;
  }
  const closeCell = () => { $('#scan-sheet-wrap').hidden = true; renderResults(); };

  async function save() {
    const todo = S.cells.filter(c => c.status === 'ok' || c.status === 'check');
    const unsure = S.cells.filter(c => c.status === 'check').length;
    if (unsure && !confirm(`${unsure} pocket${unsure > 1 ? 's are' : ' is'} still marked ⚠️. Save them with the suggested card?`)) return;
    const r = await S.save(todo.flatMap(c => {
      const e = { card: c.pick, lang: c.lang, fp: S.keepRef && c.fp && c.status === 'ok' ? packFp(c.fp) : null };
      return c.fin === 'B' ? [{ ...e, finish: 'Normal' }, { ...e, finish: 'Foil / Holo' }] : [{ ...e, finish: FIN[c.fin][1] }];
    }));
    localStorage.setItem('scanPage:' + S.s.g + ':' + S.s.key, JSON.stringify(S.page));
    toast(`Page ${S.page} saved: ${r.added} added${r.converted ? `, ${r.converted} moved from wishlist` : ''}, ${r.kept} already in your collection`, 5000);
    const per = LAYOUTS[S.layout][0] * LAYOUTS[S.layout][1];
    if (S.page < S.pages(per) && confirm(`Scan page ${S.page + 1} now?`)) { S.page++; S.step = 'setup'; render(); }
    else $('#dlg-scan').close();
  }

  function bind() {
    const d = $('#dlg-scan');
    d.addEventListener('click', e => {
      const t = e.target;
      if (t.closest('[data-pg]')) { const per = LAYOUTS[S.layout][0] * LAYOUTS[S.layout][1]; S.page = Math.max(1, Math.min(S.pages(per), S.page + Number(t.closest('[data-pg]').dataset.pg))); render(); return; }
      if (t.closest('[data-lay]')) { S.layout = t.closest('[data-lay]').dataset.lay; const per = LAYOUTS[S.layout][0] * LAYOUTS[S.layout][1]; S.page = Math.min(S.page, S.pages(per)); render(); return; }
      if (t.closest('[data-fin]')) { S.finish = t.closest('[data-fin]').dataset.fin; render(); return; }
      if (t.closest('[data-lang]')) { S.lang = t.closest('[data-lang]').dataset.lang; if (!S.s.ja) localStorage.setItem('scanLang:' + S.s.g, S.lang); render(); return; }
      if (t.id === 'scan-rot') { S.photo = rotate(S.photo); S.hi = rotate(S.hi); S.corners = defaultCorners(S.photo); render(); return; }
      if (t.id === 'scan-go') { findCards(); return; }
      if (t.id === 'scan-retake') { S.step = 'setup'; render(); return; }
      if (t.id === 'scan-save') { save(); return; }
      if (t.closest('[data-cell]')) { openCell(Number(t.closest('[data-cell]').dataset.cell)); return; }
      const c = S.cells?.[S.cur];
      if (t.closest('[data-cfin]')) { c.fin = t.closest('[data-cfin]').dataset.cfin; $('#scan-sheet').querySelectorAll('[data-cfin]').forEach(b => b.classList.toggle('on', b.dataset.cfin === c.fin)); return; }
      if (t.closest('[data-pick]')) { const k = t.closest('[data-pick]').dataset.pick; c.pick = S.s.cards.find(x => x.k === k); if (c.status === 'empty') c.status = 'check'; $('#scan-sheet').querySelectorAll('[data-pick]').forEach(b => b.classList.toggle('on', b.dataset.pick === k)); return; }
      if (t.closest('[data-clang]')) { c.lang = t.closest('[data-clang]').dataset.clang; $('#scan-sheet').querySelectorAll('[data-clang]').forEach(b => b.classList.toggle('on', b.dataset.clang === c.lang)); return; }
      if (t.closest('[data-ok]')) { if (c.status !== 'empty' || c.pick) { c.status = 'ok'; c.sure = true; } closeCell(); return; }
      if (t.closest('[data-skip]')) { c.status = 'skip'; closeCell(); return; }
      if (t.closest('[data-empty]')) { c.status = 'empty'; closeCell(); return; }
      if (t.id === 'scan-sheet-wrap') { closeCell(); return; }
      if (t.id === 'scan-back') { $('#scan-sheet-wrap').hidden = true; S.step = S.step === 'results' ? 'corners' : 'setup'; render(); }
    });
    d.addEventListener('input', e => { if (e.target.id === 'scan-q') $('#scan-cands').innerHTML = candList(S.cells[S.cur], e.target.value); });
    d.addEventListener('change', e => {
      if (e.target.id === 'scan-file' || e.target.id === 'scan-cam') { onPhoto(e.target.files[0]); e.target.value = ''; }
      if (e.target.id === 'scan-lang-more' && e.target.value) { S.lang = e.target.value; if (!S.s.ja) localStorage.setItem('scanLang:' + S.s.g, S.lang); render(); }
      if (e.target.id === 'scan-keep') S.keepRef = e.target.checked;
    });
    d.addEventListener('cancel', e => { if (!$('#scan-sheet-wrap').hidden) { e.preventDefault(); closeCell(); } });
  }

  return { open, bind, unpackFp, _test: { warp, analyse, setRefs, homography, versions, toCanvas } };
})();
