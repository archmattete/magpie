'use strict';

/* ===================== 📷 Riconoscimento da foto (carta o copertina) =====================
   Fotocamera con una cornice (forma di carta o di libro) → si legge il testo con Tesseract
   (vendor/tesseract, caricato solo al primo uso, tutto sul telefono).
   - Carta: si leggono solo le fasce dove stanno il nome e la riga numero · set (dipende dal gioco).
   - Copertina: si tengono le scritte più grandi (titolo, autore) e si scartano le frasi.
   PhotoID.capture(mode) → { canvas, mode, framed } oppure null se annulli.
   PhotoID.readCard(canvas, game, framed) → { name, number, total, set, lang, code, raw }
   PhotoID.readCover(canvas) → { lines, dropped, query } */

const PhotoID = (() => {
  const T = 'vendor/tesseract/';
  const abs = p => new URL(p, location.href).href;
  // proporzioni della cornice (larghezza / altezza)
  const RATIO = { card: 63 / 88, check: 63 / 88, cover: 2 / 3, box: 1 };   // box: scatola di un gioco da tavolo (quasi quadrata)
  // fasce da leggere, in frazioni della carta: [x0, y0, x1, y1]
  const BANDS = {
    magic: { name: [0.05, 0.03, 0.80, 0.105], info: [0.0, 0.88, 0.62, 1.0] },
    pokemon: { name: [0.04, 0.02, 0.74, 0.105], info: [0.0, 0.86, 1.0, 1.0] },
    yugioh: { name: [0.05, 0.03, 0.84, 0.115], info: [0.40, 0.68, 0.99, 0.79] },
    onepiece: { name: [0.12, 0.81, 0.88, 0.905], info: [0.45, 0.88, 1.0, 1.0] },
  };

  // zone che si leggono davvero: più ampie delle fasce disegnate, perché la carta non riempie mai la cornice alla perfezione
  const READ = {
    magic: { name: [0.03, 0.02, 0.84, 0.115], info: [0.0, 0.89, 0.62, 1.0] },
    pokemon: { name: [0.02, 0.01, 0.76, 0.12], info: [0.0, 0.87, 1.0, 1.0] },
    yugioh: { name: [0.03, 0.02, 0.86, 0.125], info: [0.38, 0.68, 1.0, 0.79] },
    onepiece: { name: [0.08, 0.79, 0.92, 0.915], info: [0.44, 0.88, 1.0, 1.0] },
  };

  /* ---------- Tesseract, caricato quando serve ---------- */
  let libP = null, workerP = null;
  const loadLib = () => libP || (libP = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = T + 'tesseract.min.js';
    s.onload = () => res(window.Tesseract);
    s.onerror = () => { libP = null; rej(new Error('The text reader could not be loaded (offline?)')); };
    document.head.appendChild(s);
  }));
  // WebAssembly SIMD (quasi tutti i telefoni recenti): versione più veloce
  const simd = () => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch { return false; } };
  let onProgress = null, langs = 'eng';
  // carte: inglese; copertine: italiano + inglese (per gli accenti: Cecità, non Cecita)
  function worker(want = 'eng') {
    workerP = workerP || (async () => {
      const Tes = await loadLib();
      langs = want;
      return Tes.createWorker(want.split('+'), 1, {
        workerPath: abs(T + 'worker.min.js'),
        corePath: abs(T + (simd() ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js')),
        langPath: abs(T.replace(/\/$/, '')),
        gzip: true,
        logger: m => onProgress?.(m),
      });
    })().catch(e => { workerP = null; throw e; });
    return workerP.then(async w => { if (langs !== want) { langs = want; await w.reinitialize(want.split('+'), 1); } return w; });
  }
  // prima volta: la lettura del testo va scaricata (≈ 7 MB), poi resta nel telefono
  const firstTime = (l = 'eng') => !l.split('+').every(x => localStorage.getItem('ocrReady:' + x));

  async function ocr(canvas, psm, progress, lang = 'eng') {
    onProgress = progress || null;
    const w = await worker(lang);
    lang.split('+').forEach(x => localStorage.setItem('ocrReady:' + x, '1'));
    await w.setParameters({ tessedit_pageseg_mode: String(psm), preserve_interword_spaces: '1' });
    const { data } = await w.recognize(canvas, {}, { text: true, blocks: true });
    const lines = [];
    for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) {
      const text = (l.text || '').replace(/\s+/g, ' ').trim();
      if (text) lines.push({ text, conf: l.confidence, h: l.bbox.y1 - l.bbox.y0, y: l.bbox.y0, x: l.bbox.x0, words: l.words || [] });
    }
    return { text: data.text || '', lines };
  }

  /* ---------- Immagini ---------- */
  // ritaglio di una fascia, ingrandito e in grigi con contrasto (Tesseract legge meglio il testo grande)
  function band(src, [x0, y0, x1, y1], targetH = 64) {
    const sx = Math.round(src.width * x0), sy = Math.round(src.height * y0);
    const sw = Math.max(1, Math.round(src.width * (x1 - x0))), sh = Math.max(1, Math.round(src.height * (y1 - y0)));
    const k = Math.min(4, Math.max(1, targetH / sh * 1.6));
    const c = document.createElement('canvas');
    c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
    let lo = 255, hi = 0;
    for (let i = 0; i < d.length; i += 4) { const g = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114; d[i] = g; if (g < lo) lo = g; if (g > hi) hi = g; }
    const r = Math.max(1, hi - lo);
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += (d[i] - lo) * 255 / r;
    // testo chiaro su fondo scuro (Magic, Yu-Gi-Oh!): si invertono i colori, Tesseract legge meglio il nero sul bianco
    const inv = sum / (d.length / 4) < 120;
    for (let i = 0; i < d.length; i += 4) { let g = (d[i] - lo) * 255 / r; if (inv) g = 255 - g; d[i] = d[i + 1] = d[i + 2] = g; }
    x.putImageData(im, 0, 0);
    return c;
  }
  function scaled(src, maxSide) {
    const k = Math.min(1, maxSide / Math.max(src.width, src.height));
    if (k === 1) return src;
    const c = document.createElement('canvas');
    c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return c;
  }

  // i bordi veri della carta: su ogni lato, la riga dritta più esterna con un salto di luce netto.
  // reach = fin dove cercare dal bordo della foto (0.2 nella cornice, 0.45 per una foto della galleria)
  function fitCard(src, reach = 0.2) {
    const W = 260, H = Math.round(W * src.height / src.width);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data, g = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
    const T = 28;
    const colFrac = (px, y0, y1) => { let n = 0, t = 0; for (let y = Math.round(y0); y < y1; y++, t++) if (Math.abs(g[y * W + px + 1] - g[y * W + px - 1]) > T) n++; return t ? n / t : 0; };
    const rowFrac = (py, x0, x1) => { let n = 0, t = 0; for (let q = Math.round(x0); q < x1; q++, t++) if (Math.abs(g[(py + 1) * W + q] - g[(py - 1) * W + q]) > T) n++; return t ? n / t : 0; };
    const outer = (from, to, f) => { const st = from < to ? 1 : -1; for (let p = from; p !== to; p += st) if (f(p) > 0.55) return p; return null; };
    let l = null, r = null, t = null, b = null;
    let X0 = 0, X1 = W - 1, Y0 = 0, Y1 = H - 1;
    for (let it = 0; it < 2; it++) {   // lati sinistro/destro guardando la parte centrale, poi sopra/sotto tra i due lati; due giri
      const ys = [Y0 + (Y1 - Y0) * 0.25, Y0 + (Y1 - Y0) * 0.75];
      l = outer(1, Math.round(W * reach), p => colFrac(p, ...ys)); r = outer(W - 2, Math.round(W * (1 - reach)), p => colFrac(p, ...ys));
      X0 = l ?? 0; X1 = r ?? W - 1;
      const xs = [X0 + (X1 - X0) * 0.25, X0 + (X1 - X0) * 0.75];
      t = outer(1, Math.round(H * reach), p => rowFrac(p, ...xs)); b = outer(H - 2, Math.round(H * (1 - reach)), p => rowFrac(p, ...xs));
      Y0 = t ?? 0; Y1 = b ?? H - 1;
    }
    const k = src.width / W, ratio = 63 / 88;
    let x0 = X0 * k, x1 = X1 * k, y0 = Y0 * k, y1 = Y1 * k;
    // un lato non trovato: si stima dagli altri con le proporzioni della carta
    if (t == null && b != null) y0 = Math.max(0, y1 - (x1 - x0) / ratio); else if (b == null && t != null) y1 = Math.min(src.height, y0 + (x1 - x0) / ratio);
    const ar = (x1 - x0) / (y1 - y0);
    if (ar < ratio * 0.85 || ar > ratio * 1.15 || (x1 - x0) < src.width * (reach > 0.3 ? 0.15 : 0.6)) return src;
    const o = document.createElement('canvas');
    o.width = Math.round(x1 - x0); o.height = Math.round(y1 - y0);
    o.getContext('2d').drawImage(src, x0, y0, x1 - x0, y1 - y0, 0, 0, o.width, o.height);
    return o;
  }

  /* ---------- Testo → dati ---------- */
  // nome: solo lettere, senza i pezzi di simboli (costo di mana, PS…) alle estremità
  function cleanName(s, card = true) {
    let t = String(s || '').replace(/[|_~=+<>{}[\]\\/@#$%^*“”"»«©®]/g, ' ').replace(/[^\p{L}\p{N}' ,.:\-&!?]/gu, ' ').replace(/\s+/g, ' ').trim();
    const w = t.split(' ');
    const junk = x => (card && /^[A-Z]{2,4}\)?$/.test(x) && !/^(EX|GX|V|VMAX|VSTAR|LV|BREAK)$/.test(x)) || /\d/.test(x) && !/^\d+$/.test(x) || (x.length <= 2 && !/^(of|the|to|in|on|de|la|le|el|ex|gx|v|vmax|vstar|a|an)$/i.test(x) && !/^[A-Z][a-z]?$/.test(x)) || !/[\p{L}]/u.test(x);
    while (w.length && junk(w[0])) w.shift();
    while (w.length && (junk(w[w.length - 1]) || /^\d+$/.test(w[w.length - 1]) || /^(HP|PS|KP|PV)$/i.test(w[w.length - 1]))) w.pop();
    return w.join(' ').replace(/^[,.:\-\s]+|[,.:\-\s]+$/g, '');
  }
  const LANGS = ['EN', 'IT', 'DE', 'FR', 'ES', 'PT', 'JA', 'JP', 'KO', 'RU', 'ZHS', 'ZHT', 'CS', 'CT', 'PH'];
  function parseInfo(game, text) {
    const t = String(text || '').toUpperCase().replace(/[‘’`´]/g, "'").replace(/\s+/g, ' ');
    const out = {};
    if (game === 'magic') {
      // "M 0215 · TMT • EN" (dal 2023) oppure "215/264 M · TMT • EN"
      const sl = t.match(/\b([A-Z0-9]{3,5})\s*[^A-Z0-9\s]{0,2}\s*(EN|IT|DE|FR|ES|PT|JA|JP|KO|RU|ZHS|ZHT|CS|CT|PH)\b/);
      if (sl && !/^\d+$/.test(sl[1])) { out.set = sl[1]; out.lang = sl[2] === 'JP' ? 'JA' : sl[2]; }
      const n = t.match(/\b(\d{1,4})\s*\/\s*(\d{2,4})\b/) || t.match(/\b[CURMSLTP]\s*0*(\d{1,4}[A-Z]?)\b/) || t.match(/\b0*(\d{3,4})\b/);
      if (n) { out.number = String(Number(n[1].replace(/\D/g, '')) || n[1]); if (n[2] && /\//.test(n[0])) out.total = n[2]; }
    } else if (game === 'pokemon') {
      // tra le coppie "054/091" lette, quella più plausibile (numero ≤ totale, tre cifre)
      const all = [...t.matchAll(/\b([A-Z]{0,2}\d{1,3})\s*\/\s*([A-Z]{0,2}\d{2,3})\b/g)].map(m => {
        const a = Number(m[1].replace(/\D/g, '')), b = Number(m[2].replace(/\D/g, ''));
        return { m, s: (b >= 20 && b <= 300 ? 2 : 0) + (a <= b * 1.7 ? 2 : 0) + (/^\d{3}$/.test(m[1]) ? 1 : 0) + (/^\d{3}$/.test(m[2]) ? 1 : 0) + (/^[A-Z]/.test(m[1]) && /^[A-Z]/.test(m[2]) ? 3 : 0) };
      }).sort((x, y) => y.s - x.s);
      if (all[0] && all[0].s >= 4) { out.number = all[0].m[1]; out.total = all[0].m[2]; }
      const sl = t.match(/\b([A-Z]{2,4}\d?)\s+(EN|IT|DE|FR|ES|PT)\b/);
      if (sl) { out.set = sl[1]; out.lang = sl[2]; }
    } else if (game === 'yugioh') {
      const c = t.replace(/[O]/g, m => m).match(/\b([A-Z0-9]{2,5})\s*-\s*([A-Z]{0,2})\s*([0-9OIL]{3})\b/);
      if (c) { const num = c[3].replace(/O/g, '0').replace(/[IL]/g, '1'); out.code = `${c[1]}-${c[2]}${num}`; out.set = c[1]; out.lang = c[2] || ''; out.number = num; }
    } else if (game === 'onepiece') {
      const c = t.match(/\b((?:OP|ST|EB|PRB)\s*\d{1,2}|P)\s*-\s*([0-9OIL]{3})\b/);
      if (c) out.code = `${c[1].replace(/\s/g, '')}-${c[2].replace(/O/g, '0').replace(/[IL]/g, '1')}`;
    }
    return out;
  }

  // il nome è la scritta più grande della zona (e fatta di lettere: "HP 330" e il costo di mana non contano)
  function pickName(lines, game) {
    const ok = lines.map(l => ({ ...l, clean: cleanName(l.text) }))
      .filter(l => l.conf > 35 && l.clean.replace(/[^\p{L}]/gu, '').length >= 3 && l.clean.split(' ').length <= 6 && !/^(stage|basic|base|fase|evolves|evolve|from|evoluzione|trainer|item|supporter|pokémon tool|tera)\b/i.test(l.clean));
    if (!ok.length) return { name: '', conf: 0 };
    const maxH = Math.max(...ok.map(l => l.h));
    const big = ok.filter(l => l.h >= maxH * 0.72).sort((a, b) => game === 'onepiece' ? b.h - a.h : a.y - b.y);
    return { name: big[0].clean, conf: big[0].conf };
  }
  async function readCard(canvas, game, framed, progress) {
    const R = READ[game] || READ.magic;
    let name = '', nameConf = 0, info = {}, raw = [];
    const need = () => (game === 'yugioh' || game === 'onepiece' ? !info.code : !info.number || (game === 'magic' && !info.set));
    const merge = i2 => { for (const k of Object.keys(i2)) if (!info[k]) info[k] = i2[k]; if (i2.number && i2.total && !info.total) { info.number = i2.number; info.total = i2.total; } };
    // prima sulla carta ritagliata ai suoi bordi; se manca qualcosa, sulla cornice intera
    // dalla galleria: prima si cerca la carta nella foto
    if (!framed) { const f = fitCard(canvas, 0.45); if (f !== canvas) { canvas = f; framed = true; } }
    const fitted = fitCard(canvas);
    for (const cv of framed ? (fitted === canvas ? [canvas] : [fitted, canvas]) : []) {
      if (name.length >= 3 && !need()) break;
      const infoC = band(cv, R.info, 160);
      if (name.length < 3 || nameConf < 60) {
        const a = await ocr(band(cv, R.name, 110), 11, progress);
        raw.push(a.text);
        const n = pickName(a.lines, game);
        if (n.name.length >= 3 && n.conf > nameConf) ({ name, conf: nameConf } = n);
      }
      if (!need()) continue;
      const b = await ocr(infoC, 6, progress);
      raw.push(b.text);
      merge(parseInfo(game, b.text));
      if (need()) { const c = await ocr(infoC, 11, progress); raw.push(c.text); merge(parseInfo(game, c.text)); }   // a testo sparso
    }
    // foto dalla galleria, o le fasce non hanno dato niente: si legge tutta la carta
    if (!framed || (!info.number && !info.code && name.length < 3)) {
      const all = await ocr(scaled(canvas, 1600), 3, progress);
      raw.push(all.text);
      const good = all.lines.filter(l => cleanName(l.text).length >= 3 && l.conf > 45);
      if (name.length < 3) ({ name, conf: nameConf } = pickName(game === 'onepiece' ? good.filter(l => l.y > canvas.height * 0.6) : good.filter(l => l.y < canvas.height * 0.3), game));
      if (!info.number && !info.code) info = parseInfo(game, all.text);
    }
    return { name, nameConf, ...info, raw: raw.join('\n') };
  }

  async function readCover(canvas, progress) {
    const r = await ocr(scaled(canvas, 1400), 11, progress, 'ita+eng');
    const ok = r.lines.map(l => ({ ...l, clean: cleanName(l.text, false) }))
      .filter(l => l.conf > 50 && l.clean.replace(/[^\p{L}]/gu, '').length >= 3);
    if (!ok.length) return { lines: [], dropped: [], query: '' };
    const maxH = Math.max(...ok.map(l => l.h));
    const isPhrase = l => /[“”"«»]/.test(l.text) || l.clean.split(' ').length > 7 || /\b(bestseller|best-seller|million|copies|copie|winner|vincitore|premio|award|author of|autore di|now a|ora un|film|serie tv|new york times)\b/i.test(l.text);
    // titolo (la scritta più grande) + al massimo due altre scritte grandi (di solito l'autore), in ordine di lettura
    const big = ok.filter(l => l.h >= maxH * 0.25);
    const lines = big.filter(l => !isPhrase(l)).sort((a, b) => b.h - a.h).slice(0, 3).sort((a, b) => a.y - b.y || a.x - b.x);
    const dropped = big.filter(l => isPhrase(l)).slice(0, 2).map(l => l.clean);
    // per la ricerca: le stesse righe dalla più grande alla più piccola (titolo o autore per primi)
    const bySize = [...lines].sort((a, b) => b.h - a.h).map(l => l.clean);
    return { lines: lines.map(l => l.clean), bySize, dropped, query: lines.map(l => l.clean).join(' ').slice(0, 120) };
  }

  /* ---------- Fotocamera con cornice ---------- */
  function dialog() {
    let d = $('#dlg-ph');
    if (d) return d;
    document.body.insertAdjacentHTML('beforeend', `<dialog id="dlg-ph" class="bc-dlg ph-dlg">
      <div class="ph-top"><div class="seg" id="ph-mode"><button type="button" data-phm="card">🃏 Card</button><button type="button" data-phm="cover">📕 Cover</button></div></div>
      <div class="bc-wrap"><video id="ph-video" playsinline muted autoplay></video>
        <div class="ph-mask"><div class="ph-frame" id="ph-frame"><i class="ph-b n"><span>NAME</span></i><i class="ph-b i"><span>NUMBER · SET</span></i></div></div></div>
      <div class="bc-bar"><p id="ph-msg"></p>
        <div class="ph-acts"><label class="btn" id="ph-gal">🖼️ From gallery<input type="file" accept="image/*" hidden></label><button type="button" class="ph-shut" id="ph-shut" aria-label="Take the photo"></button><button type="button" class="btn" id="ph-cancel">Cancel</button></div></div>
    </dialog>`);
    return $('#dlg-ph');
  }
  // posizione delle fasce nella cornice, per gioco
  function drawFrame(mode, game, shape) {
    const f = $('#ph-frame');
    f.className = `ph-frame ${mode}`;
    const vw = Math.min(window.innerWidth, 560), vh = window.innerHeight - 190;
    const ratio = RATIO[mode === 'cover' && shape === 'box' ? 'box' : mode];
    let w = vw * (mode === 'card' || mode === 'check' ? 0.74 : ratio === 1 ? 0.86 : 0.78), h = w / ratio;
    if (h > vh * 0.86) { h = vh * 0.86; w = h * ratio; }
    f.style.width = `${w}px`; f.style.height = `${h}px`;
    const B = BANDS[game] || BANDS.magic;
    const put = (el, r) => Object.assign(el.style, { left: `${r[0] * 100}%`, top: `${r[1] * 100}%`, width: `${(r[2] - r[0]) * 100}%`, height: `${(r[3] - r[1]) * 100}%` });
    put(f.querySelector('.n'), B.name); put(f.querySelector('.i'), B.info);
    f.querySelector('.i span').textContent = game === 'yugioh' || game === 'onepiece' ? 'CARD CODE' : 'NUMBER · SET';
    $('#ph-msg').textContent = mode === 'card' ? 'Fit the card in the frame and tap the button, or pick a photo from the gallery' : (shape === 'box' ? 'Fit the box lid in the frame' : shape === 'case' ? 'Fit the front of the case in the frame' : 'Fit the front cover in the frame') + ' and tap the button, or pick a photo from the gallery';
    $('#ph-mode').hidden = mode === 'check';
    if (mode === 'check') $('#ph-msg').textContent = `${shape === 'back' ? 'Back' : 'Front'}: out of the sleeve, on a plain dark surface, no flash`;
    $('#ph-mode').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.phm === mode));
  }
  // la parte del video dentro la cornice (il video riempie lo schermo con object-fit: cover)
  // pad: margine in più intorno alla cornice (per vedere il fondo)
  function grabFrame(video, pad = 0) {
    const vw = video.videoWidth, vh = video.videoHeight;
    const vr = video.getBoundingClientRect(), fr = $('#ph-frame').getBoundingClientRect();
    const k = Math.max(vr.width / vw, vr.height / vh);
    const ox = (vr.width - vw * k) / 2, oy = (vr.height - vh * k) / 2;
    const sx = (fr.left - vr.left - ox) / k, sy = (fr.top - vr.top - oy) / k, sw = fr.width / k, sh = fr.height / k, px = sw * pad, py = sh * pad;
    const c = document.createElement('canvas');
    c.width = Math.round(sw + px * 2); c.height = Math.round(sh + py * 2);
    c.getContext('2d').drawImage(video, sx - px, sy - py, sw + px * 2, sh + py * 2, 0, 0, c.width, c.height);
    return c;
  }
  async function fileCanvas(file) {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return c;
  }

  function capture(mode, game, shape) {
    return new Promise(async resolve => {
      const d = dialog(), video = $('#ph-video');
      let stream = null, done = false;
      const finish = r => {
        if (done) return;
        done = true;
        stream?.getTracks().forEach(t => t.stop());
        video.srcObject = null;
        if (d.open) d.close();
        resolve(r);
      };
      drawFrame(mode, game, shape);
      $('#ph-mode').onclick = e => { const b = e.target.closest('[data-phm]'); if (b) { mode = b.dataset.phm; drawFrame(mode, game, shape); } };
      // controllo della condizione: il retro si può saltare
      const skip = mode === 'check' && shape === 'back';
      $('#ph-cancel').textContent = skip ? 'Skip' : 'Cancel';
      $('#ph-cancel').onclick = () => finish(skip ? { skip: true } : null);
      d.oncancel = e => { e.preventDefault(); finish(null); };
      const inp = $('#ph-gal input');
      inp.value = '';
      inp.onchange = async () => { const f = inp.files[0]; if (f) finish({ canvas: await fileCanvas(f), mode, framed: false }); };
      $('#ph-shut').onclick = () => {
        if (!video.videoWidth) return;
        navigator.vibrate?.(40);
        finish({ canvas: grabFrame(video, mode === 'check' ? 0.12 : 0), mode, framed: true });
      };
      d.showModal();
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      } catch (e) {
        $('#ph-msg').textContent = e.name === 'NotAllowedError' ? 'Camera not allowed: enable it in the browser settings, or pick a photo from the gallery' : 'No camera: pick a photo from the gallery';
        return;
      }
      if (done) { stream.getTracks().forEach(t => t.stop()); return; }
      video.srcObject = stream;
      await video.play().catch(() => {});
      const track = stream.getVideoTracks()[0];
      if (track?.getCapabilities?.().focusMode?.includes('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
      if (mode !== 'check') worker(mode === 'card' ? 'eng' : 'ita+eng').catch(() => {});   // intanto prepara la lettura del testo
    });
  }

  return { capture, readCard, readCover, cleanName, parseInfo, firstTime };
})();
