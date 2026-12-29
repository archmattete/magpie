'use strict';

/* ===================== Controllo della condizione (stima, non una gradazione vera) =====================
   Due foto, fronte e retro. Tutto sul telefono: si trovano i bordi della carta, la si raddrizza e si misurano
   - centratura: quanto è largo il bordo sui quattro lati (fronte);
   - angoli e bordi: quanti punti sbiancati ci sono lungo il contorno (fronte e retro, vale il peggiore);
   - superficie: graffi e pieghe non si vedono bene in foto, li indica chi ha la carta in mano.
   Ne escono una condizione e un voto indicativo. Le foto non si salvano.
   Grade._test: funzioni di misura per le prove. */

const Grade = (() => {
  const MM = 12, W = 63 * MM, H = 88 * MM;            // carta raddrizzata: 12 punti per millimetro
  const MARKS = { clean: ['Nothing', 10], light: ['Light scratches', 8], small: ['Small crease', 5], deep: ['Deep scratches', 5], dent: ['Dent', 5], stain: ['Stain', 4], crease: ['Crease', 3], pen: ['Writing', 2] };
  // errori di stampa: si segnalano ma non abbassano il voto (con un miscut la centratura non conta)
  const ERRS = { miscut: 'Miscut', crimp: 'Crimped', ink: 'Ink error', foil: 'Foil error', text: 'Wrong text', other: 'Other' };
  // il retro ha una tolleranza più larga del fronte: 75/25 vale ancora 10
  const backCenter = w => (w == null ? null : step(w, [[75, 10], [90, 9], [95, 7]]));
  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
  const step = (v, t) => { const i = t.findIndex(x => v <= x[0]); return i < 0 ? 1 : t[i][1]; };

  /* ---------- Contorno della carta ---------- */
  function shrink(c, side) {
    const k = Math.min(1, side / Math.max(c.width, c.height)), o = document.createElement('canvas');
    o.width = Math.round(c.width * k); o.height = Math.round(c.height * k);
    o.getContext('2d', { willReadFrequently: true }).drawImage(c, 0, 0, o.width, o.height);
    return o;
  }
  function fitLine(P) {   // y = a + b·x, senza farsi ingannare dai punti sbagliati
    if (P.length < 12) return null;
    const S = [], n = P.length, h = n >> 1;
    for (let i = 0; i < n - h; i++) S.push((P[i + h][1] - P[i][1]) / (P[i + h][0] - P[i][0]));
    const b = med(S), a = med(P.map(p => p[1] - b * p[0]));
    return { a, b, off: med(P.map(p => Math.abs(p[1] - a - b * p[0]))) };
  }
  function findCorners(canvas) {
    const c = shrink(canvas, 900), w = c.width, h = c.height, D = c.getContext('2d').getImageData(0, 0, w, h).data;
    const ring = [[], [], []], m = Math.max(2, Math.round(Math.min(w, h) * 0.02));
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (x < m || y < m || x >= w - m || y >= h - m) for (let k = 0; k < 3; k++) ring[k].push(D[(y * w + x) * 4 + k]);
    const bg = ring.map(med), dist = new Uint8Array(w * h), hist = new Array(256).fill(0);
    for (let i = 0; i < w * h; i++) { const v = Math.min(255, Math.hypot(D[i * 4] - bg[0], D[i * 4 + 1] - bg[1], D[i * 4 + 2] - bg[2])) | 0; dist[i] = v; hist[v]++; }
    let sum = 0, sB = 0, wB = 0, best = -1, t = 40;   // soglia di Otsu tra fondo e carta
    hist.forEach((n, v) => { sum += n * v; });
    for (let v = 0; v < 256; v++) { wB += hist[v]; const wF = w * h - wB; if (!wB || !wF) continue; sB += v * hist[v]; const q = wB * wF * (sB / wB - (sum - sB) / wF) ** 2; if (q > best) { best = q; t = v; } }
    t = Math.max(24, Math.min(t * 0.7, 90));
    const seen = new Uint8Array(w * h), stack = new Int32Array(w * h); let big = null;
    for (let s = 0; s < w * h; s += 7) {
      if (seen[s] || dist[s] < t) continue;
      let n = 0, sp = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; const id = big && big.id === 1 ? 2 : 1;
      stack[sp++] = s; seen[s] = id; const L = [];
      while (sp) {
        const i = stack[--sp], x = i % w, y = (i / w) | 0; n++; L.push(i);
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && dist[j] >= t) { seen[j] = id; stack[sp++] = j; }
      }
      if (!big || n > big.n) big = { n, x0, x1, y0, y1, L, id: 1 };
    }
    if (!big || big.n < w * h * 0.15) return null;
    const M = new Uint8Array(w * h); for (const i of big.L) M[i] = 1;
    const { x0, x1, y0, y1 } = big, bw = x1 - x0, bh = y1 - y0, l = [], r = [], u = [], d = [];
    for (let y = Math.round(y0 + bh * 0.15); y < y0 + bh * 0.85; y += 2) {
      let a = x0; while (a < x1 && !M[y * w + a]) a++; let b = x1; while (b > x0 && !M[y * w + b]) b--;
      if (b > a) { l.push([y, a]); r.push([y, b + 1]); }
    }
    for (let x = Math.round(x0 + bw * 0.15); x < x0 + bw * 0.85; x += 2) {
      let a = y0; while (a < y1 && !M[a * w + x]) a++; let b = y1; while (b > y0 && !M[b * w + x]) b--;
      if (b > a) { u.push([x, a]); d.push([x, b + 1]); }
    }
    const [fl, fr, fu, fd] = [l, r, u, d].map(fitLine);
    if (!fl || !fr || !fu || !fd || Math.max(fl.off, fr.off, fu.off, fd.off) > 4) return null;
    const X = (v, o) => { const x = (v.a + v.b * o.a) / (1 - v.b * o.b); return [x, o.a + o.b * x]; };
    let P = [X(fl, fu), X(fr, fu), X(fr, fd), X(fl, fd)];
    const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    let ratio = (len(P[0], P[1]) + len(P[2], P[3])) / (len(P[1], P[2]) + len(P[3], P[0]));
    if (ratio > 1) { P = [P[3], P[0], P[1], P[2]]; ratio = 1 / ratio; }   // carta coricata
    if (ratio < 0.58 || ratio > 0.86) return null;
    if (P.some(([x, y]) => x < -w * 0.03 || y < -h * 0.03 || x > w * 1.03 || y > h * 1.03)) return null;
    return P.map(([x, y]) => [x / w, y / h]);
  }
  const fallback = pad => [[pad, pad], [1 - pad, pad], [1 - pad, 1 - pad], [pad, 1 - pad]];

  /* ---------- Raddrizza (bilineare) ---------- */
  function straighten(canvas, corners) {
    const src = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height), sw = src.width, sh = src.height, S = src.data;
    const h = Scan._test.homography([[0, 0], [W, 0], [W, H], [0, H]], corners.map(([x, y]) => [x * sw, y * sh]));
    const out = new Uint8ClampedArray(W * H * 3);
    for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 3) {
      const X = x + .5, Y = y + .5, q = h[6] * X + h[7] * Y + (h[8] ?? 1);
      const u = Math.max(0, Math.min(sw - 1.001, (h[0] * X + h[1] * Y + h[2]) / q - .5)), v = Math.max(0, Math.min(sh - 1.001, (h[3] * X + h[4] * Y + h[5]) / q - .5));
      const i = u | 0, j = v | 0, a = u - i, b = v - j, p = (j * sw + i) * 4, r = p + sw * 4;
      for (let k = 0; k < 3; k++) out[o + k] = (S[p + k] * (1 - a) + S[p + 4 + k] * a) * (1 - b) + (S[r + k] * (1 - a) + S[r + 4 + k] * a) * b;
    }
    return out;
  }

  // ingrandimenti dalla foto originale: un quadrato di 14 mm attorno a ogni punto (x, y da 0 a 1)
  function closeUps(canvas, corners, pts) {
    if (!pts.length) return [];
    const src = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height), sw = src.width, sh = src.height, S = src.data, N = 520, R = 7 * MM, pad = 1.5 * MM;
    const h = Scan._test.homography([[0, 0], [W, 0], [W, H], [0, H]], corners.map(([x, y]) => [x * sw, y * sh]));
    return pts.map(p => {
      const x0 = Math.max(-pad, Math.min(W + pad - 2 * R, p.x * W - R)), y0 = Math.max(-pad, Math.min(H + pad - 2 * R, p.y * H - R));
      const c = document.createElement('canvas'); c.width = c.height = N;
      const g = c.getContext('2d'), D = g.createImageData(N, N), O = D.data;
      for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) {
        const X = x0 + (x + .5) / N * 2 * R, Y = y0 + (y + .5) / N * 2 * R, q = h[6] * X + h[7] * Y + (h[8] ?? 1);
        const u = Math.max(0, Math.min(sw - 1.001, (h[0] * X + h[1] * Y + h[2]) / q - .5)), v = Math.max(0, Math.min(sh - 1.001, (h[3] * X + h[4] * Y + h[5]) / q - .5));
        const i = u | 0, j = v | 0, a = u - i, b = v - j, k0 = (j * sw + i) * 4, r = k0 + sw * 4;
        for (let k = 0; k < 3; k++) O[o + k] = (S[k0 + k] * (1 - a) + S[k0 + 4 + k] * a) * (1 - b) + (S[r + k] * (1 - a) + S[r + 4 + k] * a) * b;
        O[o + 3] = 255;
      }
      g.putImageData(D, 0, 0);
      return c.toDataURL('image/jpeg', .88);
    });
  }

  /* ---------- Misure ---------- */
  const at = (I, x, y) => { const o = (y * W + x) * 3; return [I[o], I[o + 1], I[o + 2]]; };
  const hsv = ([r, g, b]) => { const M = Math.max(r, g, b), m = Math.min(r, g, b); return [M ? (M - m) / M : 0, M / 255]; };
  const SIDES = { l: (s, d) => [d, s], r: (s, d) => [W - 1 - d, s], t: (s, d) => [s, d], b: (s, d) => [s, H - 1 - d] };
  const lenOf = k => (k === 'l' || k === 'r' ? H : W);

  // larghezza del bordo su un lato, in mm; null se il bordo non è di un colore uniforme (carte full art)
  function border(I, k) {
    const f = SIDES[k], L = lenOf(k), ref = [[], [], []], from = Math.round(L * 0.14), to = Math.round(L * 0.86);
    for (let s = from; s < to; s += 6) for (let d = Math.round(0.7 * MM); d < 1.3 * MM; d += 2) at(I, ...f(s, d)).forEach((v, i) => ref[i].push(v));
    const R = ref.map(med), W_ = [];
    for (let s = from; s < to; s += 4) {
      const loc = [0, 1, 2].map(i => med([0.8, 1, 1.2].map(d => at(I, ...f(s, Math.round(d * MM)))[i])));
      if (Math.hypot(...loc.map((v, i) => v - R[i])) > 60) continue;
      let run = 0;
      for (let d = Math.round(1.1 * MM); d < 9 * MM; d++) {
        const p = at(I, ...f(s, d));
        if (Math.hypot(p[0] - loc[0], p[1] - loc[1], p[2] - loc[2]) > 42) { if (++run === 4) { W_.push((d - 3) / MM); break; } } else run = 0;
      }
    }
    if (W_.length < (to - from) / 4 * 0.5) return null;
    const m = med(W_), good = W_.filter(v => Math.abs(v - m) < 0.45).length / W_.length;
    return good > 0.55 && m > 1.15 ? m : null;
  }
  function centering(I) {
    const [l, r, t, b] = ['l', 'r', 't', 'b'].map(k => border(I, k));
    const pct = (a, c) => (a && c ? Math.round(Math.max(a, c) / (a + c) * 100) : null), lr = pct(l, r), tb = pct(t, b);
    if (lr == null && tb == null) return null;
    const worst = Math.max(lr || 50, tb || 50);
    return { lr, tb, worst, mm: [l, r, t, b], score: step(worst, [[55, 10], [60, 9], [65, 8], [70, 7], [80, 6], [85, 5], [90, 4]]) };
  }
  // dentro la carta: angoli arrotondati (3 mm) e un filo di margine per non contare il fondo
  const RAD = 3.2 * MM, IN = 0.3 * MM;
  function inside(x, y) {
    if (x < IN || y < IN || x > W - 1 - IN || y > H - 1 - IN) return false;
    const cx = x < RAD ? RAD : x > W - RAD ? W - RAD : x, cy = y < RAD ? RAD : y > H - RAD ? H - RAD : y;
    return Math.hypot(x - cx, y - cy) <= RAD - IN;
  }
  // punti sbiancati: molto meno colorati del bordo lì vicino, oppure molto più chiari se il bordo è scuro
  function wear(I) {
    const zones = {}, pts = [];
    const refOf = (k, s) => {   // colore del bordo intorno a quel punto, un po' più all'interno
      const f = SIDES[k], L = lenOf(k), a = [[], [], []];
      for (let q = Math.max(3.5 * MM, s - 6 * MM); q < Math.min(L - 3.5 * MM, s + 6 * MM); q += 6) for (let d = 1.0 * MM; d < 1.8 * MM; d += 3) at(I, ...f(q | 0, d | 0)).forEach((v, i) => a[i].push(v));
      return a.map(med);
    };
    for (const k of ['l', 'r', 't', 'b']) {
      const f = SIDES[k], L = lenOf(k);
      for (let blk = 0; blk < L; blk += 3 * MM) {
        const R = refOf(k, blk + 1.5 * MM), [rs, rv] = hsv(R);
        if (rs < 0.25 && rv > 0.6) return null;            // bordo già bianco o argento: lo sbiancamento non si distingue
        for (let s = blk; s < Math.min(L, blk + 3 * MM); s += 2) for (let d = 0; d < 1.0 * MM; d += 2) {
          const [x, y] = f(s, d); if (!inside(x, y)) continue;
          const v = Math.min(x, W - 1 - x) < 4 * MM && Math.min(y, H - 1 - y) < 4 * MM, z = v ? (y < H / 2 ? 't' : 'b') + (x < W / 2 ? 'l' : 'r') : k;
          const [ps, pv] = hsv(at(I, x, y)), white = rs >= 0.25 ? ps < rs * 0.55 && pv > Math.max(0.5, rv * 0.8) : pv > rv + 0.28;
          const Z = zones[z] || (zones[z] = { n: 0, w: 0, x: 0, y: 0, top: { w: 0 } }); Z.n++; if (white) { Z.w++; Z.x += x; Z.y += y; if (Z.b?.blk !== blk) Z.b = { blk, w: 0, x: 0, y: 0 }; Z.b.w++; Z.b.x += x; Z.b.y += y; if (Z.b.w > Z.top.w) Z.top = Z.b; }
        }
      }
    }
    const pc = z => (zones[z]?.n ? zones[z].w / zones[z].n * 100 : 0);
    for (const [z, Z] of Object.entries(zones)) if (pc(z) > (z.length > 1 ? 6 : 4)) { const t = z.length > 1 ? Z : Z.top; pts.push({ z, x: t.x / t.w / W, y: t.y / t.w / H }); }   // su un lato: il tratto più rovinato
    return { ...marksOf(Object.fromEntries(Object.keys(zones).map(z => [z, pc(z)]))), pts };
  }
  // voti di angoli e bordi dalle percentuali di sbiancato; off: zone che chi guarda ha tolto
  function marksOf(P, off = []) {
    const pc = z => (off.includes(z) ? 0 : P[z] || 0);
    const mark = (keys, T) => { const S = keys.map(z => step(pc(z), T)), lo = Math.min(...S); return Math.round((lo + S.reduce((a, b) => a + b, 0) / S.length) / 2 * 2) / 2; };
    const TC = [[1.5, 10], [4, 9], [8, 8], [14, 7], [22, 6], [32, 5], [45, 4], [60, 3], [80, 2]], TE = [[0.8, 10], [2, 9], [4, 8], [8, 7], [13, 6], [20, 5], [32, 4], [48, 3], [70, 2]];
    const C = ['tl', 'tr', 'bl', 'br'], E = ['l', 'r', 't', 'b'];
    return { corners: mark(C, TC), edges: mark(E, TE), wc: C.filter(z => pc(z) > 6).length, we: E.filter(z => pc(z) > 4).length, pc: P };
  }
  // foto mossa o con un riflesso: meglio rifarla
  function quality(I, side) {
    let glare = 0, n = 0; const lap = [];
    for (let y = 2; y < H - 2; y += 3) for (let x = 2; x < W - 2; x += 3) {
      const g = (a, b) => { const p = at(I, a, b); return p[0] * .3 + p[1] * .59 + p[2] * .11; }, c = at(I, x, y); n++;
      if (Math.min(...c) > 247) glare++;
      lap.push(Math.abs(4 * g(x, y) - g(x - 2, y) - g(x + 2, y) - g(x, y - 2) - g(x, y + 2)));
    }
    lap.sort((a, b) => a - b);
    return { blur: lap[Math.floor(lap.length * 0.95)] < 14, glare: glare / n > 0.03, small: side < 480 };
  }
  // fondo chiaro: attorno agli angoli arrotondati sembra usura
  function lightGround(c, P) {
    const x = c.getContext('2d', { willReadFrequently: true }), mx = P.reduce((a, p) => a + p[0], 0) / 4, my = P.reduce((a, p) => a + p[1], 0) / 4;
    return med(P.map(([a, b]) => { const X = Math.max(0, Math.min(c.width - 1, (a + (a - mx) * 0.06) * c.width)), Y = Math.max(0, Math.min(c.height - 1, (b + (b - my) * 0.06) * c.height)), d = x.getImageData(X | 0, Y | 0, 1, 1).data; return d[0] * .3 + d[1] * .59 + d[2] * .11; })) > 165;
  }
  function measure(shot) {
    const c = shot.canvas, P = shot.corners, side = Math.hypot((P[1][0] - P[0][0]) * c.width, (P[1][1] - P[0][1]) * c.height), I = straighten(c, P);
    return { center: centering(I), wear: wear(I), q: { ...quality(I, side), light: lightGround(c, P) }, I };
  }

  /* ---------- Voto ---------- */
  function verdict(front, back, marks, errs = []) {
    const w = [front?.wear, back?.wear].filter(Boolean), min = k => (w.length ? Math.min(...w.map(x => x[k])) : null);
    const cen = [front?.center?.score, backCenter(back?.center?.worst)].filter(x => x != null);
    const sub = { Centering: cen.length && !errs.includes('miscut') ? Math.min(...cen) : null, Corners: min('corners'), Edges: min('edges'), Surface: marks.length ? Math.min(...marks.map(m => MARKS[m][1])) - (marks.filter(m => m !== 'clean').length > 2 ? 1 : 0) : null };
    const v = Object.values(sub).filter(x => x != null);
    if (!v.length) return { sub, g: null };
    // conta soprattutto il difetto peggiore; quello che non si è guardato (superficie, retro) non può dare il massimo
    const lo = Math.min(...v), g = Math.min(v.reduce((a, b) => a + b, 0) / v.length, lo + 1, sub.Surface == null ? 9 : 10, back ? 10 : 8.5);
    const from = Math.max(1, Math.floor(g - 0.5)), to = Math.min(10, Math.max(from + 1, Math.ceil(g)));
    return { sub, g, from, to, cond: g >= 7.5 ? 'Near mint' : g >= 6 ? 'Excellent' : g >= 4.5 ? 'Good' : g >= 2.5 ? 'Played' : 'Damaged' };
  }

  /* ---------- Schermate ---------- */
  let S = null;
  const dlg = () => {
    if (!$('#dlg-grade')) {
      document.body.insertAdjacentHTML('beforeend', '<dialog id="dlg-grade"><div class="dlg-head"><h2 id="gr-title"></h2><button type="button" class="icon-btn" id="gr-x" aria-label="Close">✕</button></div><div class="dlg-body" id="gr-body"></div></dialog>');
      const d = $('#dlg-grade'); $('#gr-x').onclick = () => (S?.zoom != null ? unzoom() : d.close());
      d.addEventListener('cancel', e => { if (S?.zoom != null) { e.preventDefault(); unzoom(); } });   // indietro: dall'ingrandimento al risultato
      d.addEventListener('click', onClick); d.addEventListener('close', () => { S = null; });
    }
    return $('#dlg-grade');
  };
  const LENS = '<svg class="gr-i" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="2.5" width="12" height="17" rx="1.8"/><circle cx="16" cy="16" r="4.2" class="f"/><path d="m19 19 3 3"/></svg>';
  function renderSheet(item) {   // riga nella scheda della carta
    const box = $('#item-check'); if (!box) return;
    const ok = item?.type === 'carte' && !item.wishlist && !gone(item) && (item.fields?.product || 'Single card') === 'Single card';
    box.hidden = !ok; if (!ok) return;
    const c = item.check;
    box.innerHTML = `<button type="button" class="gr-row">${LENS}<span><b>Check condition</b><small>${c ? `Estimate ${c.from}–${c.to} of 10 · ${esc(new Date(c.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}${c.errs?.length ? ` · ${c.errs.map(k => ERRS[k]).filter(Boolean).join(', ')}` : ''}` : 'Two photos, front and back'}</small></span><i>›</i></button>`;
    box.firstChild.onclick = () => start(item);
  }
  async function start(item) { S = { item, marks: [], errs: [], step: 'front' }; await shoot('front'); }
  async function shoot(side) {
    const s = S, r = await PhotoID.capture('check', '', side);
    if (S !== s) return;
    if (!r) { if (S.front || S.back) show(); else S = null; return; }
    if (!r.skip) {
      const corners = findCorners(r.canvas);
      S[side] = { canvas: r.canvas, corners: corners || fallback(r.framed ? 0.1 : 0.08), auto: !!corners };
      S.step = side; S.res = null;
    } else S.step = 'result';
    show();
  }
  function show() {
    const d = dlg(); if (!d.open) d.showModal();
    d.querySelector('.dlg-body').scrollTop = 0;
    if (S.step === 'result') renderResult(); else renderCorners(S.step);
  }
  function renderCorners(side) {
    const sh = S[side], q = measure(sh).q;
    $('#gr-title').textContent = side === 'front' ? 'Front' : 'Back';
    const warn = [q.blur && 'The photo looks blurry', q.glare && 'There is glare on the card', q.small && 'The card is small in the photo', q.light && 'The surface is light and can look like wear'].filter(Boolean);
    $('#gr-body').innerHTML = `<p class="hint">${sh.auto ? 'Check that the line follows the card. Drag a corner to fix it.' : 'Card outline not found: drag the four corners onto the card.'}</p>
      <div class="gr-stage"><canvas id="gr-cv"></canvas></div>
      ${warn.length ? `<p class="gr-warn">${warn.join(' · ')}: a new photo gives a better estimate.</p>` : ''}
      <div class="gr-acts"><button type="button" class="btn" data-gr="again">Retake</button><button type="button" class="btn primary" data-gr="next">${side === 'front' ? 'Next: back' : 'See result'}</button></div>`;
    const cv = $('#gr-cv'), base = shrink(sh.canvas, 1100); cv.width = base.width; cv.height = base.height;
    const draw = () => {
      const x = cv.getContext('2d'), P = sh.corners.map(([a, b]) => [a * cv.width, b * cv.height]), u = cv.width / 360;
      x.drawImage(base, 0, 0); x.lineWidth = 1.6 * u; x.strokeStyle = '#3ddc97'; x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); x.stroke();
      for (const p of P) { x.beginPath(); x.arc(...p, 9 * u, 0, 7); x.stroke(); }
    };
    draw();
    let k = -1;
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    cv.onpointerdown = e => { const p = pos(e), ds = sh.corners.map(c => Math.hypot((c[0] - p[0]) * cv.width, (c[1] - p[1]) * cv.height)); k = ds.indexOf(Math.min(...ds)); if (ds[k] > cv.width * 0.16) { k = -1; return; } cv.setPointerCapture(e.pointerId); e.preventDefault(); };
    cv.onpointermove = e => { if (k < 0) return; sh.corners[k] = pos(e).map(v => Math.max(0, Math.min(1, v))); draw(); };
    cv.onpointerup = cv.onpointercancel = () => { if (k >= 0) { k = -1; sh.auto = true; } };
  }
  function thumb(I, pts) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), D = x.createImageData(W, H);
    for (let i = 0, j = 0; i < I.length; i += 3, j += 4) { D.data[j] = I[i]; D.data[j + 1] = I[i + 1]; D.data[j + 2] = I[i + 2]; D.data[j + 3] = 255; }
    x.putImageData(D, 0, 0);
    x.strokeStyle = '#ffb547'; x.lineWidth = 9;
    for (const p of pts || []) { x.beginPath(); x.arc(p.x * W, p.y * H, 52, 0, 7); x.stroke(); }
    return c.toDataURL('image/jpeg', .8);
  }
  /* ---------- Ingrandimento dei punti segnati ---------- */
  const ZONE = { tl: 'top left corner', tr: 'top right corner', bl: 'bottom left corner', br: 'bottom right corner', l: 'left edge', r: 'right edge', t: 'top edge', b: 'bottom edge' };
  function build() {
    const s = { front: S.front && measure(S.front), back: S.back && measure(S.back) };
    S.spots = [];
    for (const k of ['front', 'back']) {
      const pts = s[k]?.wear?.pts || [], pics = pts.length ? closeUps(S[k].canvas, S[k].corners, pts) : [];
      pts.forEach((p, i) => S.spots.push({ side: k, p, pic: pics[i], off: false }));
    }
    const bad = q => s[q.side].wear.pc[q.p.z];
    S.spots.sort((a, b) => bad(b) - bad(a));   // prima i più rovinati
    S.res = { raw: s }; recount();
  }
  function recount() {   // dopo aver tolto o rimesso un punto
    const { raw } = S.res, adj = k => {
      const m = raw[k]; if (!m?.wear) return m;
      return { ...m, wear: { ...m.wear, ...marksOf(m.wear.pc, S.spots.filter(q => q.side === k && q.off).map(q => q.p.z)) } };
    };
    S.res.f = adj('front'); S.res.b = adj('back');
    S.res.imgs = ['front', 'back'].filter(k => raw[k]).map(k => [k, thumb(raw[k].I, S.spots.filter(q => q.side === k && !q.off).map(q => q.p))]);
  }
  function zoom(i) {
    if (S.zoom == null) S.top = $('#gr-body').scrollTop;
    const n = S.spots.length, q = S.spots[S.zoom = (i + n) % n], arrow = (d, t) => (n > 1 ? `<button type="button" class="gr-ar" data-grz="${S.zoom + d}" aria-label="${t}">${d < 0 ? '‹' : '›'}</button>` : '');
    $('#gr-title').textContent = `${q.side === 'front' ? 'Front' : 'Back'}, ${ZONE[q.p.z]}`;
    $('#gr-body').innerHTML = `<div class="gr-zoom${q.off ? ' off' : ''}"><img src="${q.pic}" alt="">${arrow(-1, 'Previous')}${arrow(1, 'Next')}</div>
      <p class="hint">${q.off ? 'Not counted in the grade.' : 'White paper showing is wear. A reflection, dust or the table is not.'}${n > 1 ? ` <span>${S.zoom + 1} of ${n}</span>` : ''}</p>
      <div class="gr-acts"><button type="button" class="btn" data-gr="off">${q.off ? 'Count it' : 'Not wear'}</button><button type="button" class="btn primary" data-gr="unzoom">Done</button></div>`;
    $('#gr-body').scrollTop = 0;
  }
  function unzoom() { S.zoom = null; renderResult(); $('#gr-body').scrollTop = S.top || 0; }
  function renderResult() {
    if (!S.res) build();
    const { f, b, imgs } = S.res, v = S.v = verdict(f, b, S.marks, S.errs);
    $('#gr-title').textContent = 'Condition check';
    const row = (k, n) => `<div class="gr-sub"><span>${k}</span><div class="gr-bar"><b style="width:${(n || 0) * 10}%;background:var(--${n >= 7.5 ? 'good' : n >= 4.5 ? 'accent' : 'danger'})"></b></div><b>${n == null ? '—' : n}</b></div>`;
    const wc = Math.max(f?.wear?.wc || 0, b?.wear?.wc || 0), we = Math.max(f?.wear?.we || 0, b?.wear?.we || 0), c = f?.center, bc = b?.center, ratio = c => [c.lr, c.tb].filter(x => x != null).map(x => `${x}/${100 - x}`).join(' and ');
    const facts = [S.errs.includes('miscut') ? 'Miscut: centering not counted' : c || bc ? `Centering ${[c && `front ${ratio(c)}`, bc && `back ${ratio(bc)}`].filter(Boolean).join(', ')}` : 'Centering not measurable on this card',
      f?.wear || b?.wear ? (wc || we ? `whitening on ${[wc && `${wc} corner${wc > 1 ? 's' : ''}`, we && `${we} edge${we > 1 ? 's' : ''}`].filter(Boolean).join(' and ')}` : 'no whitening found') : 'whitening not measurable: the border is too light'];
    $('#gr-body').innerHTML = `<div class="gr-box gr-top"><div class="gr-pics">${imgs.map(([k, s]) => `<img src="${s}" alt="" data-grp="${k}">`).join('')}</div><div><small>Estimated condition</small><strong>${v.cond || '—'}</strong>${v.g ? `<span>Grade <b>${v.from}–${v.to}</b> <small>of 10</small></span>` : ''}<small>An estimate, not a real grading</small></div></div>
      <div class="gr-box">${Object.entries(v.sub).map(([k, n]) => row(k, n)).join('')}<small>${facts.join(' · ')}${S.back ? '' : ' · no photo of the back'}</small>${S.spots.length ? `<div class="gr-spots">${S.spots.map((q, i) => `<button type="button" data-grz="${i}" class="${q.off ? 'off' : ''}" aria-label="${q.side} ${ZONE[q.p.z]}"><img src="${q.pic}" alt=""></button>`).join('')}</div>` : ''}</div>
      <div class="gr-box"><b class="gr-h">Surface: tap what you see</b><div class="gr-chips">${Object.entries(MARKS).map(([k, [t]]) => `<button type="button" data-grm="${k}" class="${S.marks.includes(k) ? 'on' : ''}">${t}</button>`).join('')}</div>${S.marks.length ? '' : '<small>Turn off the ceiling light, hold a lamp low at one side and tilt the card slowly: scratches light up. Without this the estimate can be too high.</small>'}</div>
      <div class="gr-box"><b class="gr-h">Print error?</b><div class="gr-chips">${Object.entries(ERRS).map(([k, t]) => `<button type="button" data-gre="${k}" class="${S.errs.includes(k) ? 'on' : ''}">${t}</button>`).join('')}</div><small>Noted on the card, it does not lower the grade.</small></div>
      <div class="gr-box" id="gr-price"></div>
      <div class="gr-acts"><button type="button" class="btn" data-gr="save" ${v.cond ? '' : 'disabled'}>Save condition</button><button type="button" class="btn primary" data-gr="value" id="gr-use" hidden></button></div>
      <button type="button" class="btn ghost" data-gr="redo">New photos</button>`;
    renderPrice();
  }
  const euro = n => new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(n);
  function renderPrice() {
    const s = S, box = $('#gr-price'), use = $('#gr-use'); if (!box || !s?.v) return;
    const now = Number(s.item.value) || 0, side = now ? `<div class="gr-now"><small>Value now</small><span>${euro(now)}</span></div>` : '';
    const say = t => { box.innerHTML = `<div class="gr-pr"><div><small>Similar copies on CardTrader</small><p>${t}</p></div>${side}</div>`; };
    s.use = null; use.hidden = true;
    if (!s.v.cond) { box.hidden = true; return; }
    if (!s.offers) {
      say('Looking for prices…');
      s.offers = CardTrader.offersByCondition(s.item).catch(e => ({ err: e }));
      s.offers.then(r => { s.offers = r; if (S === s) renderPrice(); });
      return;
    }
    if (s.offers.then) { say('Looking for prices…'); return; }
    const l = s.offers.err ? null : s.offers.by?.[s.v.cond] || [];
    if (!l) { say('Prices not available right now'); return; }
    if (!l.length) { say(`No ${s.v.cond.toLowerCase()} copies on sale right now`); return; }
    const m = l[Math.floor((l.length - 1) / 2)]; s.use = Math.round(m * 100) / 100;
    box.innerHTML = `<div class="gr-pr"><div><small>Similar copies on CardTrader</small><strong>${l[0] === m ? euro(m) : `${euro(l[0])} – ${euro(m)}`}</strong><small>${l.length} on sale · ${esc(s.v.cond)}${s.offers.anyLang ? ' · any language' : ''}</small></div>${side}</div>`;
    use.hidden = false; use.textContent = `Save and use ${euro(s.use)}`;
  }
  function onClick(e) {
    const m = e.target.closest('[data-grm]'), b = e.target.closest('[data-gr]');
    if (m) {
      const k = m.dataset.grm, has = S.marks.includes(k);
      S.marks = has ? S.marks.filter(x => x !== k) : k === 'clean' ? ['clean'] : [...S.marks.filter(x => x !== 'clean'), k];
      const y = $('#gr-body').scrollTop; renderResult(); $('#gr-body').scrollTop = y; return;
    }
    const z = e.target.closest('[data-grz]'), pic = e.target.closest('[data-grp]');
    if (z) { zoom(+z.dataset.grz); return; }
    if (pic) {   // tocco sulla carta: il punto segnato più vicino di quel lato
      const r = pic.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, d = q => Math.hypot((q.p.x - x) * W, (q.p.y - y) * H);
      const l = S.spots.map((q, i) => [q, i]).filter(([q]) => q.side === pic.dataset.grp).sort((a, b) => d(a[0]) - d(b[0]));
      if (l.length) zoom(l[0][1]); return;
    }
    const er = e.target.closest('[data-gre]');
    if (er) { const k = er.dataset.gre; S.errs = S.errs.includes(k) ? S.errs.filter(x => x !== k) : [...S.errs, k]; const y = $('#gr-body').scrollTop; renderResult(); $('#gr-body').scrollTop = y; return; }
    if (!b) return;
    const a = b.dataset.gr;
    if (a === 'unzoom') unzoom();
    else if (a === 'off') { const q = S.spots[S.zoom]; q.off = !q.off; recount(); zoom(S.zoom); }
    else if (a === 'again') shoot(S.step);
    else if (a === 'next') { if (S.step === 'front') { if (S.back) { S.step = 'back'; show(); } else shoot('back'); } else { S.res = null; S.step = 'result'; show(); } }
    else if (a === 'redo') { S = { item: S.item, marks: [], errs: [], offers: S.offers, step: 'front' }; shoot('front'); }
    else if (a === 'save' || a === 'value') {
      // passa dal salvataggio normale della scheda: con più copie chiede se vale per una o per tutte
      const f = $('#item-form'), v = S.v;
      pendingCheck = { id: S.item.id, scale: a === 'value' && S.use && Number(S.item.value) > 0 ? S.use / Number(S.item.value) : 0, at: Date.now(), from: v.from, to: v.to, sub: v.sub, marks: S.marks, ...(S.errs.length ? { errs: S.errs } : {}) };
      f.condition.value = v.cond;
      if (a === 'value' && S.use) f.value.value = S.use;
      $('#dlg-grade').close(); f.requestSubmit();
    }
  }
  let pendingCheck = null;
  // il controllo appena fatto, da salvare insieme alla carta { check, scale }
  const take = id => { const p = pendingCheck; pendingCheck = null; if (!p || p.id !== id) return null; const { id: _, scale, ...check } = p; return { check, scale }; };

  return { renderSheet, take, _test: { findCorners, straighten, measure, verdict, W, H } };
})();
