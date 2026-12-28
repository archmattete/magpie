'use strict';

/* ===================== Storico dei valori e grafici =====================
   Ogni giorno l'app salva una "fotografia" dei valori: { day: 'yyyy-mm-dd', v: { id: [valore per copia, copie] } }.
   Le curve (totale, per collezione, per gioco, per singola carta) si ricavano da queste fotografie.
   Usa le funzioni e lo stato di app.js (items, money, inPortfolio, colorKey…). */

let history = [];            // fotografie giornaliere, in ordine di data
let snapTimer = null;

const RANGES = { '1W': 7, '1M': 30, '3M': 90, '1Y': 365, 'All': Infinity };
let rangeKey = localStorage.getItem('range') || '1M';

// Colori delle collezioni nei grafici (controllati per il daltonismo, in quest'ordine)
const CATS = [
  { k: 'carte', color: '#338ced' },
  { k: 'musica', color: '#e76624' },
  { k: 'libri', color: '#00a888' },
  { k: 'fumetti', color: '#d28e05' },
  { k: 'manga', color: '#e24d8b' },
  { k: 'giochi', color: '#0aac23' },
  { k: 'film', color: '#9887ef' },
];
const GAME_COLORS = { magic: '#ff8a3d', pokemon: '#ffcb05', yugioh: '#b06cff', onepiece: '#ff4d5e', digimon: '#3d9bff', hp: '#e3b04b', carte: '#8b92a6' };

const dayNum = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5;
const shortDay = d => `${d.slice(5, 7)}/${d.slice(8, 10)}`;
const longDay = d => d.replace(/-/g, '/');
const counted = i => !gone(i) && !i.wishlist && i.value != null && i.value !== '' && !isNaN(Number(i.value));

/* ---------- Fotografie giornaliere ---------- */

async function loadHistory() {
  history = (await DB.allHistory()).sort((a, b) => a.day.localeCompare(b.day));
}

// Quando sono stati aggiornati i prezzi che si vedono qui (anche se arrivati da un altro dispositivo):
// con la sincronizzazione valgono ovunque quelli più recenti (sync.js)
const valuesAt = () => Number(localStorage.getItem('valuesAt')) || Number(localStorage.getItem('pricesAt')) || 0;
// Giorni passati cambiati qui, da mandare agli altri dispositivi
function histDirty(days) {
  let l = []; try { l = JSON.parse(localStorage.getItem('sync:histDirty') || '[]'); } catch { }
  localStorage.setItem('sync:histDirty', JSON.stringify([...new Set([...l, ...days])]));
}
// Una carta presente prima e dopo ma non in un giorno in mezzo: quel giorno prende il valore del giorno prima,
// altrimenti la curva mostra un crollo finto
async function fillHoles() {
  const first = new Map(), last = new Map(), ch = new Set();
  history.forEach((e, k) => { for (const id in e.v) { if (!first.has(id)) first.set(id, k); last.set(id, k); } });
  for (const [id, a] of first) for (let k = a + 1; k < last.get(id); k++) if (!history[k].v[id]) { history[k].v[id] = [...history[k - 1].v[id]]; ch.add(history[k]); }
  if (!ch.size) return 0;
  await DB.putDays([...ch]); histDirty([...ch].map(e => e.day)); render();
  return ch.size;
}

function snapshotNow() {
  const v = {};
  for (const i of items) if (counted(i)) v[i.id] = [Math.round(Number(i.value) * 100) / 100, Number(i.quantity) || 1];
  const e = { day: today(), v, p: valuesAt() || undefined, t: Date.now() };   // t: ora della fotografia
  if (history.length && history[history.length - 1].day === e.day) history[history.length - 1] = e;
  else history.push(e);
  return e;
}
// Salva la fotografia di oggi poco dopo ogni modifica
function scheduleSnapshot() {
  if (!items.length) return;
  const e = snapshotNow();          // subito in memoria, così curve e totali coincidono
  clearTimeout(snapTimer);
  snapTimer = setTimeout(() => DB.putDay(e).catch(() => {}), 800);
}

function inRange(key = rangeKey) {
  const n = RANGES[key];
  if (!isFinite(n)) return history;
  const from = dayNum(today()) - n;
  // tiene anche l'ultima fotografia prima dell'intervallo, così la curva parte dal bordo
  const idx = history.findIndex(e => dayNum(e.day) >= from);
  if (idx < 0) return history.slice(-1);
  return history.slice(Math.max(0, idx - 1));
}

// Totale di ogni giorno per gli oggetti che soddisfano `pred` (con i dati attuali dell'oggetto)
function seriesFor(days, pred) {
  const byId = new Map(items.map(i => [i.id, i]));
  return days.map(e => {
    let s = 0;
    for (const id in e.v) { const it = byId.get(id); if (it && pred(it)) s += e.v[id][0] * e.v[id][1]; }
    return Math.round(s * 100) / 100;
  });
}

// invert: per la wishlist un prezzo che sale è una cattiva notizia (rosso), che scende una buona (verde)
function deltaHTML(a, b, label, invert = false) {
  if (a == null || b == null || !isFinite(a) || !isFinite(b)) return '';
  const d = b - a, pct = a ? Math.abs(d / a * 100).toFixed(1) : null;
  const cls = d > 0.004 ? 'pos' : d < -0.004 ? 'neg' : 'flat';
  const color = invert && cls !== 'flat' ? (cls === 'pos' ? 'neg' : 'pos') : cls;
  const arrow = cls === 'pos' ? '▲' : cls === 'neg' ? '▼' : '•';
  return `<span class="delta ${color}"><span class="money">${arrow} ${moneyText(Math.abs(d))}${pct != null ? ` (${d >= 0 ? '+' : '−'}${pct}%)` : ''}</span> <span class="dl">· ${esc(label)}</span></span>`;
}
const rangeLabel = (days, key = rangeKey) => {
  if (days.length && isFinite(RANGES[key]) && dayNum(days[0].day) >= dayNum(today()) - RANGES[key]) return `since ${longDay(days[0].day)}`;
  return { '1W': 'last 7 days', '1M': 'last 30 days', '3M': 'last 3 months', '1Y': 'last year', 'All': days.length ? `since ${longDay(days[0].day)}` : '' }[key];
};

/* ---------- Disegno ---------- */

const SVGNS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs, parent) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

function niceTicks(lo, hi, n = 3) {
  if (hi - lo < 1e-9) { const p = Math.max(1, Math.abs(hi) * 0.1); lo -= p; hi += p; }
  const raw = (hi - lo) / n, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw);
  const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step;
  const t = [];
  for (let v = a; v <= b + step / 2; v += step) t.push(Math.round(v * 100) / 100);
  return t;
}
// etichette dell'asse: tanti decimali quanti ne servono perché due righe non mostrino lo stesso numero
function axisLabels(ticks) {
  const all = d => ticks.map(v => `€${d ? v.toFixed(d) : Math.round(v)}`), k = d => ticks.map(v => (v ? `€${+(v / 1000).toFixed(d)}k` : '€0'));
  const ok = l => new Set(l).size === l.length, exact = d => ticks.every(v => Math.abs(v - +v.toFixed(d)) < 1e-6);
  if (Math.max(...ticks.map(Math.abs)) >= 1000) return [k(1), k(2)].find((l, j) => ok(l) && ticks.every(v => Math.abs(v / 1000 - +(v / 1000).toFixed(j + 1)) < 1e-6)) || all(exact(0) ? 0 : 2);
  return all(exact(0) ? 0 : 2);
}

/* Grafico a linee con mirino al tocco.
   opts: { days, series: [{ vals, color, width, area, label, name }], height, zero, endLabels } */
function drawChart(host, opts) {
  host.innerHTML = '';
  const { days, series } = opts;
  const W = Math.max(240, host.clientWidth || 320), H = opts.height || 200;
  const endLabels = opts.endLabels && series.some(s => s.label);
  const L = 48, R = endLabels ? 66 : 10, T = 10, B = 22;
  const svg = svgEl('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'chart' }, host);
  const all = series.flatMap(s => s.vals).filter(v => v != null);
  let lo = Math.min(...all), hi = Math.max(...all);
  if (opts.zero) lo = Math.min(0, lo);
  const ticks = niceTicks(lo, hi), labels = axisLabels(ticks);
  lo = ticks[0]; hi = ticks[ticks.length - 1];
  const xs = days.map(e => dayNum(e.day)), x0 = xs[0], x1 = xs[xs.length - 1];
  const x = k => (x1 === x0 ? (L + W - R) / 2 : L + (xs[k] - x0) / (x1 - x0) * (W - L - R));
  const y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);

  for (const [n, t] of ticks.entries()) {
    svgEl('line', { x1: L, x2: W - R, y1: y(t), y2: y(t), class: 'grid' }, svg);
    svgEl('text', { x: L - 6, y: y(t) + 4, 'text-anchor': 'end', class: 'tick' }, svg).textContent = labels[n];
  }
  const xl = days.length > 2 ? [0, Math.floor((days.length - 1) / 2), days.length - 1] : days.map((_, k) => k);
  [...new Set(xl)].forEach((k, j, arr) => {
    const anchor = arr.length === 1 ? 'middle' : j === 0 ? 'start' : j === arr.length - 1 ? 'end' : 'middle';
    svgEl('text', { x: x(k), y: H - 5, 'text-anchor': anchor, class: 'tick' }, svg).textContent = shortDay(days[k].day);
  });

  const path = vals => vals.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join('');
  series.forEach((s, j) => {
    if (s.area && days.length > 1) {
      const id = 'ga' + Math.random().toString(36).slice(2, 8);
      const gr = svgEl('linearGradient', { id, x1: 0, x2: 0, y1: 0, y2: 1 }, svgEl('defs', {}, svg));
      svgEl('stop', { offset: 0, 'stop-color': s.color, 'stop-opacity': 0.35 }, gr);
      svgEl('stop', { offset: 1, 'stop-color': s.color, 'stop-opacity': 0 }, gr);
      svgEl('path', { d: `${path(s.vals)}L${x(days.length - 1)},${y(lo)}L${x(0)},${y(lo)}Z`, fill: `url(#${id})` }, svg);
    }
    if (days.length > 1) svgEl('path', { d: path(s.vals), fill: 'none', stroke: s.color, 'stroke-width': s.width || 1.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...(s.dash ? { 'stroke-dasharray': s.dash } : {}) }, svg);
    else svgEl('circle', { cx: x(0), cy: y(s.vals[0]), r: 4, fill: s.color }, svg);
  });

  // Nomi alla fine delle linee: solo dove c'è spazio (le altre si leggono nell'elenco sotto)
  if (endLabels) {
    const taken = [];
    (opts.labelOrder || series).forEach(s => {
      if (!s.label) return;
      const v = s.vals[s.vals.length - 1], yy = y(v);
      if (taken.some(t => Math.abs(t - yy) < 13) || yy > H - B - 2 && taken.length) return;
      taken.push(yy);
      svgEl('circle', { cx: x(days.length - 1), cy: yy, r: 3.5, fill: s.color, class: 'end-dot' }, svg);
      svgEl('text', { x: W - R + 8, y: yy + 4, class: 'end-label' + (s.strong ? ' strong' : '') }, svg).textContent = s.label;
    });
  }

  // Mirino: trascina il dito sul grafico per leggere data e valori
  const cross = svgEl('line', { y1: T, y2: H - B, class: 'cross', visibility: 'hidden' }, svg);
  const dots = series.map(s => svgEl('circle', { r: 4.5, fill: s.color, class: 'cross-dot', visibility: 'hidden' }, svg));
  const tip = document.createElement('div');
  tip.className = 'chart-tip';
  tip.hidden = true;
  host.appendChild(tip);
  const hit = svgEl('rect', { x: L, y: 0, width: W - L - R, height: H, fill: 'transparent' }, svg);
  const show = ev => {
    const r = svg.getBoundingClientRect();
    const px = (ev.clientX - r.left) * (W / r.width);
    let k = 0, best = Infinity;
    days.forEach((_, i) => { const d = Math.abs(x(i) - px); if (d < best) { best = d; k = i; } });
    cross.setAttribute('x1', x(k)); cross.setAttribute('x2', x(k)); cross.setAttribute('visibility', 'visible');
    series.forEach((s, j) => { dots[j].setAttribute('cx', x(k)); dots[j].setAttribute('cy', y(s.vals[k])); dots[j].setAttribute('visibility', 'visible'); });
    const rows = series.filter(s => s.name).map(s => `<div><i style="background:${s.color}"></i>${esc(s.name)} <b class="money">${moneyText(s.vals[k])}</b></div>`).join('');
    tip.innerHTML = `<div class="tip-day">${longDay(days[k].day)}${days[k].est ? ' · estimated' : ''}</div>${rows}`;
    tip.hidden = false;
    const tw = tip.offsetWidth, left = Math.min(Math.max(x(k) - tw / 2, 0), W - tw);
    tip.style.left = `${left}px`;
  };
  const hide = () => { cross.setAttribute('visibility', 'hidden'); dots.forEach(d => d.setAttribute('visibility', 'hidden')); tip.hidden = true; };
  hit.addEventListener('pointerdown', show);
  hit.addEventListener('pointermove', show);
  hit.addEventListener('pointerleave', hide);
  hit.addEventListener('pointercancel', hide);
}

function sparkSVG(vals, color, w = 46, h = 20) {
  if (vals.length < 2) return `<svg class="spark" width="${w}" height="${h}"></svg>`;
  const a = Math.min(...vals), b = Math.max(...vals);
  const d = vals.map((v, k) => `${k ? 'L' : 'M'}${(k * w / (vals.length - 1)).toFixed(1)},${(h - 2 - (b > a ? (v - a) / (b - a) : 0.5) * (h - 4)).toFixed(1)}`).join('');
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="${d}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
}

const rangeChips = () => `<div class="ranges">${Object.keys(RANGES).map(k => `<button type="button" class="rng${k === rangeKey ? ' on' : ''}" data-range="${k}">${k}</button>`).join('')}</div>`;
function bindRanges(root, redraw) {
  root.querySelectorAll('[data-range]').forEach(b => b.addEventListener('click', () => {
    rangeKey = b.dataset.range;
    localStorage.setItem('range', rangeKey);
    redraw();
  }));
}

/* ---------- Home: curva in trasparenza dietro il valore ---------- */

function heroTrend(list) {
  const ids = new Set(list.map(i => i.id));
  const days = inRange('1M');
  if (days.length < 2) return { svg: '', delta: '' };
  const vals = seriesFor(days, i => ids.has(i.id));
  const W = 360, H = 120, a = Math.min(...vals), b = Math.max(...vals);
  const xs = days.map(e => dayNum(e.day)), x0 = xs[0], x1 = xs[xs.length - 1];
  const pts = vals.map((v, k) => [((xs[k] - x0) / (x1 - x0 || 1)) * W, H - 8 - (b > a ? (v - a) / (b - a) : 0.5) * (H * 0.75)]);
  const d = pts.map((p, k) => `${k ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
  const svg = `<svg class="hero-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    <path d="${d}L${W},${H}L0,${H}Z" class="area"/><path d="${d}" class="line" vector-effect="non-scaling-stroke"/></svg>`;
  return { svg, delta: deltaHTML(vals[0], vals[vals.length - 1], rangeLabel(days, '1M')) };
}

// Wishlist: quanto costerebbero oggi le carte dell'elenco, giorno per giorno nell'ultimo mese (registro prezzi wishlist)
function wishHeroTrend(list) {
  const td = today(), from = dayAdd(td, -30), days = [];
  for (let d = from; d <= td; d = dayAdd(d, 1)) days.push(d);
  const per = list.map(i => ({ q: Number(i.quantity) || 1, s: Wish.series(i), now: Number(i.value) || 0 }));
  if (!per.some(p => p.s.length > 1 && p.s[0].day < td)) return { svg: '', delta: '' };
  const vals = days.map(d => per.reduce((tot, p) => {
    let v = null;
    for (const e of p.s) { if (e.day <= d) v = e.v; else break; }
    return tot + (v ?? p.s[0]?.v ?? p.now) * p.q;   // prima del primo prezzo noto: il primo prezzo
  }, 0));
  const W = 360, H = 120, a = Math.min(...vals), b = Math.max(...vals);
  const pts = vals.map((v, k) => [k / (vals.length - 1) * W, H - 8 - (b > a ? (v - a) / (b - a) : 0.5) * (H * 0.75)]);
  const d = pts.map((p, k) => `${k ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
  const svg = `<svg class="hero-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    <path d="${d}L${W},${H}L0,${H}Z" class="area"/><path d="${d}" class="line" vector-effect="non-scaling-stroke"/></svg>`;
  return { svg, delta: deltaHTML(vals[0], vals[vals.length - 1], 'last month', true) };
}

/* ---------- Scheda "Collection value" ---------- */

let valView = 'all';     // 'all' = collezioni, 'carte' = giochi di carte
let valSolo = null;      // gruppo mostrato da solo nel grafico

function valueGroups(scope) {
  if (valView === 'carte') {
    const keys = [...new Set(scope.filter(i => i.type === 'carte').map(colorKey))]
      .sort((a, b) => gameRank(scope.find(i => colorKey(i) === a)) - gameRank(scope.find(i => colorKey(i) === b)));
    return keys.map(k => {
      const any = scope.find(i => colorKey(i) === k);
      const icon = typeof GAME_ICONS !== 'undefined' && GAME_ICONS[k] ? GAME_ICONS[k] : ico('carte');
      return { k, icon, name: (k === 'carte' ? 'Other cards' : gameName(any)), short: gameName(any), color: GAME_COLORS[k] || GAME_COLORS.carte, pred: i => i.type === 'carte' && colorKey(i) === k };
    });
  }
  return CATS.filter(c => scope.some(i => i.type === c.k)).map(c => ({
    k: c.k, icon: TYPES[c.k].icon, name: c.k === 'carte' ? 'Trading cards' : TYPES[c.k].label,
    short: c.k === 'carte' ? 'Cards' : TYPES[c.k].label.replace(' & music', ''), color: c.color, pred: i => i.type === c.k, drill: c.k === 'carte',
  }));
}

function openValue() {
  valView = 'all'; valSolo = null;
  snapshotNow();
  $('#dlg-value').showModal();
  renderValue();
}

function renderValue() {
  const body = $('#val-body');
  const scope = items.filter(inPortfolio).filter(counted);
  const inScope = new Set(scope.map(i => i.id));
  const groups = valueGroups(scope);
  if (valSolo && !groups.some(g => g.k === valSolo)) valSolo = null;
  const days = inRange();
  const base = valView === 'carte' ? (i => inScope.has(i.id) && i.type === 'carte') : (i => inScope.has(i.id));
  const total = seriesFor(days, base);
  const gs = groups.map(g => ({ ...g, vals: seriesFor(days, i => base(i) && g.pred(i)) }));
  const solo = gs.find(g => g.k === valSolo);
  const shown = solo ? solo.vals : total;
  const where = currentPortfolio === 'tutti' ? 'All portfolios' : pfName(currentPortfolio);

  $('#val-title').textContent = valView === 'carte' ? 'Trading cards' : 'Collection value';
  $('#val-back').hidden = valView !== 'carte';
  body.innerHTML = `
    <div class="val-head" data-reveal>
      <div class="hint">${esc(solo ? solo.name : where)}</div>
      <div class="val-big money">${moneyText(shown[shown.length - 1] || 0)}</div>
      ${days.length > 1 ? deltaHTML(shown[0], shown[shown.length - 1], rangeLabel(days)) : ''}
    </div>
    ${rangeChips()}
    <div class="chart-box money" data-reveal id="val-chart"></div>
    ${days.length < 2 ? '<p class="hint">The history starts today: the app saves the value every day, so the curves fill in as days go by.</p>' : ''}
    <div class="val-list">${gs.map(g => {
      const a = g.vals[0], b = g.vals[g.vals.length - 1], d = a ? (b / a - 1) * 100 : 0;
      return `<div class="vrow${valSolo === g.k ? ' on' : ''}" data-k="${g.k}" role="button" tabindex="0">
        <span class="vn">${g.icon || ''} ${esc(g.name)}</span>
        ${g.drill ? `<button type="button" class="drill" data-drill="${g.k}" aria-label="Open trading cards">›</button>` : ''}
        ${sparkSVG(g.vals, g.color, 40)}
        <span class="vp money">${moneyText(b || 0)}</span>
        <span class="vd ${d > 0.05 ? 'pos' : d < -0.05 ? 'neg' : 'flat'}">${days.length > 1 ? `${d > 0.05 ? '▲' : d < -0.05 ? '▼' : '•'} ${Math.abs(d).toFixed(1)}%` : ''}</span>
      </div>`;
    }).join('')}</div>
    <p class="hint">${solo ? 'Tap the row again to see all collections.' : 'Thick line = total. Tap a row to see only that collection.'}</p>`;

  const totalS = { vals: total, color: '#eef0f6', width: 3, label: 'Total', name: 'Total', strong: true };
  const groupS = gs.map(g => ({ vals: g.vals, color: g.color, label: g.short, name: g.short }));
  const lastOf = s => s.vals[s.vals.length - 1] || 0;
  drawChart($('#val-chart'), solo
    ? { days, series: [{ vals: solo.vals, color: solo.color, width: 2.4, area: true, name: solo.short }], height: 220 }
    : gs.length === 1   // una sola collezione: coincide con il totale
      ? { days, series: [totalS], height: 220, endLabels: true }
      : { days, series: [...groupS, totalS], labelOrder: [totalS, ...[...groupS].sort((p, q) => lastOf(q) - lastOf(p))], height: 220, zero: true, endLabels: true });

  bindRanges(body, renderValue);
  body.querySelectorAll('.vrow').forEach(r => r.addEventListener('click', e => {
    if (e.target.closest('[data-drill]')) { valView = 'carte'; valSolo = null; renderValue(); return; }
    valSolo = valSolo === r.dataset.k ? null : r.dataset.k;
    renderValue();
  }));
}

/* ---------- Scheda della singola carta: andamento e prezzi di mercato ---------- */

// Minimo, massimo e obiettivo del periodo (carte in wishlist)
function wishStats(item, days, vals) {
  const per = { '1W': 'week', '1M': 'month', '3M': '3 months', '1Y': 'year', All: 'history' }[rangeKey] || 'period';
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const a = item.alert, now = Number(item.value);
  let tgt = '';
  if (a?.mode === 'below' && a.price != null) {
    const t = Number(a.price);
    tgt = `<div class="mk-row"><span>🔔 Your target<small>${now <= t ? 'reached' : `needs −${Math.round((1 - t / now) * 100)}%`}</small></span><b class="money good">${moneyText(t)}</b></div>`;
  } else if (a?.mode === 'drop') {
    const st = Wish.state(item);
    tgt = `<div class="mk-row"><span>🔔 Your alert<small>drops by ${a.pct || 20}% in 7 days</small></span><b class="${st?.hit ? 'good' : ''}">${esc(st?.label || '—')}</b></div>`;
  }
  return `<div class="mk-list">
    <div class="mk-row"><span>Lowest in ${per}<small>${longDay(days[vals.indexOf(lo)].day)}</small></span><b class="money good">${moneyText(lo)}</b></div>
    <div class="mk-row"><span>Highest in ${per}<small>${longDay(days[vals.indexOf(hi)].day)}</small></span><b class="money">${moneyText(hi)}</b></div>
    ${tgt}</div>`;
}

// Ricerca su eBay.it tra gli oggetti venduti: nome + numero (es. 20/132, MRD-138) oppure nome + set
function ebaySold(item) {
  const f = item.fields || {}, n = String(f.number || '').trim();
  const set = String(f.set || '').replace(/^[A-Za-z0-9.-]+:\s*/, '');
  const q = [String(item.title || '').replace(/\(.*?\)/g, ' '), /[\/-]/.test(n) ? n : set,
    /^(jp|ja|japanese)/i.test(f.language || '') ? 'japanese' : '', colorKey(item) === 'magic' && isFoilItem(item) ? 'foil' : ''].join(' ').replace(/\s+/g, ' ').trim();
  return `https://www.ebay.it/sch/i.html?_nkw=${encodeURIComponent(q)}&LH_Sold=1&LH_Complete=1`;
}
function renderItemMarket(item) {
  const box = $('#item-market');
  if (!item) { box.hidden = true; box.innerHTML = ''; return; }
  // Le carte in wishlist non sono nello storico della collezione: usano il registro dei prezzi della wishlist
  const wish = item.wishlist && !gone(item) && typeof Wish !== 'undefined';
  let days, vals;
  if (wish) {
    const n = RANGES[rangeKey], from = isFinite(n) ? dayAdd(today(), -n) : '';
    const all = Wish.series(item);
    const k = all.findIndex(e => e.day >= from);
    const s = k < 0 ? all.slice(-1) : all.slice(Math.max(0, k - 1));
    days = s.map(e => ({ day: e.day }));
    vals = s.map(e => e.v);
  } else {
    days = inRange().filter(e => e.v[item.id]);
    vals = days.map(e => e.v[item.id][0]);
  }
  const m = item.market;
  const isCard = item.type === 'carte';
  if (!vals.length && !m && !isCard) { box.hidden = true; return; }
  box.hidden = false;
  const cur = item.value != null && item.value !== '' ? Number(item.value) : null;
  const usd = v => `<span class="money">$${Number(v).toFixed(2)}</span>`;
  const rows = [];
  // tocca la fonte: si apre la pagina della carta sul sito (o la ricerca con il suo nome)
  const cmGame = { magic: 'Magic', pokemon: 'Pokemon', yugioh: 'YuGiOh', onepiece: 'OnePiece' }[isCard ? colorKey(item) : ''];
  const q = encodeURIComponent(String(item.title || '').trim());
  const cmUrl = (m?.cmUrl || '').replace(/([?&])(utm_[^&=]*|referrer)=[^&]*/g, '$1').replace(/[?&]+$/, '').replace(/&{2,}/g, '&').replace(/\?&/, '?') || (cmGame ? `https://www.cardmarket.com/en/${cmGame}/Products/Search?searchString=${q}` : '');
  const tpUrl = m?.tpId ? `https://www.tcgplayer.com/product/${m.tpId}` : `https://www.tcgplayer.com/search/all/product?q=${q}`;
  if (m?.cm?.trend != null) rows.push(['Cardmarket trend', 'Europe · price trend', money(m.cm.trend), cmUrl]);
  if (m?.cm?.avg30 != null) rows.push(['Cardmarket 30-day average', '', money(m.cm.avg30), cmUrl]);
  if (m?.cm?.avg7 != null) rows.push(['Cardmarket 7-day average', '', money(m.cm.avg7), cmUrl]);
  if (m?.cm?.low != null) rows.push(['Cardmarket lowest listing', '', money(m.cm.low), cmUrl]);
  if (m?.cm?.anyPrint != null) rows.push(['Cardmarket', 'cheapest print of this card', money(m.cm.anyPrint), cmUrl]);
  if (m?.us) rows.push([m.us.label, 'USA · in dollars', usd(m.us.price), tpUrl]);
  else if (m?.tpId) rows.push(['TCGplayer', 'open the card page', '', tpUrl]);
  if (isCard) {
    rows.push(...ctRows(item));
    rows.push(['eBay sold', 'recent sales on eBay.it', '', ebaySold(item)]);
  }
  const jp = /^(jp|ja|japanese)/i.test(item.fields?.language || '');
  const notes = [];
  if (m?.at) notes.push(`Market prices updated ${longDay(new Date(m.at).toISOString().slice(0, 10))}.`);
  if (m && jp && !m.jpPrint && item.pref?.lang !== 'ja') notes.push('Prices are for the English print of this card.');
  if (rows.some(r => r[3])) notes.push('Tap a price source to open the card on that site.');
  if (m?.cmOdd) notes.push(m.cmOdd === 'avg' ? 'Today\'s Cardmarket trend looks wrong for this card: the value follows the Cardmarket average.' : 'The Cardmarket price looks unreliable for this card: the value follows TCGplayer, converted to euro.');
  if (m?.auto != null) notes.push(item.valueManual ? `You set this value by hand: clear it to follow ${m.cmOdd ? 'the market' : m.autoUs ? 'TCGplayer' : 'Cardmarket'} again.` : m.cmOdd ? 'The value updates every day.' : m.autoUs ? 'The value follows the TCGplayer price every day, converted to euro.' : 'The value follows the Cardmarket trend every day.');
  if (isCard) ctMaybeLoad(item);
  if (isCard && !m) notes.push(item.imageUrl ? 'No market prices yet: use "Update prices" in the menu.' : 'Market prices need the card to be recognised (automatic image).');

  box.innerHTML = `
    <div class="mk-head" data-reveal>
      <div class="hint">${wish ? 'Market value · wishlist' : 'Value per copy'}</div>
      <div class="val-big money">${cur != null ? moneyText(cur) : '—'}</div>
      ${vals.length > 1 ? deltaHTML(vals[0], vals[vals.length - 1], rangeLabel(days), wish) : ''}
    </div>
    ${vals.length > 1 || !wish && vals.length ? `${rangeChips()}<div class="chart-box money" data-reveal id="item-chart"></div>` : ''}
    ${wish && vals.length > 1 ? wishStats(item, days, vals) : ''}
    ${wish && vals.length <= 1 ? '<div class="chart-empty">📈 The history starts today and grows every day</div>' : ''}
    ${!wish && vals.length === 1 ? '<p class="hint">The history starts today and grows every day.</p>' : ''}
    ${rows.length ? `<div class="mk-list">${rows.map(r => `<div class="mk-row"><span>${r[3] ? `<a class="mk-src" href="${esc(r[3])}" target="_blank" rel="noopener">${esc(r[0])} ↗</a>` : esc(r[0])}${r[1] ? `<small>${esc(r[1])}</small>` : ''}</span><b>${r[2]}</b></div>`).join('')}</div>` : ''}
    ${notes.length ? `<p class="hint">${notes.map(esc).join(' ')}</p>` : ''}`;
  if (vals.length > 1 || !wish && vals.length) {
    const tgt = wish && item.alert?.mode === 'below' && item.alert.price != null ? Number(item.alert.price) : null;
    const series = [{ vals, color: '#3a9cc8', width: 2.2, area: true, name: wish ? 'Price' : 'Value' }];
    if (tgt != null) series.push({ vals: vals.map(() => tgt), color: '#3ddc97', width: 1.6, name: 'Target', dash: '6 5' });
    // il dialogo deve essere visibile per misurare la larghezza
    requestAnimationFrame(() => drawChart($('#item-chart'), { days, series, height: 170 }));
    bindRanges(box, () => renderItemMarket(items.find(i => i.id === item.id) || item));
  }
}

/* ---------- Storico importato (prezzi passati da MTGJSON e TCGplayer) ----------
   Per ogni carta il file contiene i prezzi di mercato dei giorni passati: il valore di quel giorno è
   il valore attuale × (prezzo di allora / prezzo più recente). Gli oggetti senza storico restano costanti. */
async function applyHistorySeed(data) {
  if (!items.some(counted)) return 0;          // collezione ancora vuota: riprova alla prossima apertura
  const have = new Set(history.map(e => e.day)), td = today();
  const ratios = {};
  for (const [id, vals] of Object.entries(data.items || {})) {
    const idx = vals.map((x, j) => (x != null ? j : -1)).filter(j => j >= 0);
    if (!idx.length) continue;
    const last = vals[idx[idx.length - 1]];
    ratios[id] = vals.map((x, j) => {
      if (x != null) return x / last;
      const before = idx.filter(k => k < j);
      return (before.length ? vals[before[before.length - 1]] : vals[idx[0]]) / last;
    });
  }
  const add = [];
  data.days.forEach((d, j) => {
    if (have.has(d) || d >= td) return;
    const v = {};
    for (const it of items) if (counted(it)) {
      const r = ratios[it.id] ? ratios[it.id][j] : 1;
      v[it.id] = [Math.round(Number(it.value) * r * 100) / 100, Number(it.quantity) || 1];
    }
    add.push({ day: d, v, est: true });
  });
  if (add.length) { await DB.putDays(add); await loadHistory(); render(); }
  return add.length;
}

/* ---------- Aggiornamento giornaliero dei prezzi ---------- */

let priceJob = false;
const autoPricesOn = () => localStorage.getItem('autoPrices') !== '0';

function applyMarket(it, m) {
  const wasOdd = !!it.market?.cmOdd, old = it.market;
  it.market = m;
  if (autoPricesOn() && m.auto > 0 && !it.valueManual) {
    const v = Math.round(m.auto * 100) / 100, cur = Number(it.value) || 0;
    // Cardmarket inaffidabile (es. Smaug gleaming gold a €300 contro $24.500): il valore passa a TCGplayer
    // e lo storico già salvato si riporta in scala, così la curva non fa un salto finto
    // (e viceversa). Si toccano solo i giorni più vicini al prezzo sbagliato, così un secondo passaggio non cambia più niente
    if (!!m.cmOdd !== wasOdd && old && cur > 0 && Math.abs(Math.log(v / cur)) > 0.9) { it.value = v; rescaleHistory(it.id, v / cur, x => Math.abs(Math.log(x / cur)) < Math.abs(Math.log(x / v))); return true; }
    // Holo che seguivano il prezzo Cardmarket sbagliato: valore giusto, e lo storico si riporta in scala (nessun guadagno finto).
    // Solo i giorni ancora vicini al prezzo sbagliato: un altro dispositivo può averlo già fatto
    const off = x => Math.abs(Math.log(cur / x));
    if (m.wasHolo && old && !old.wasHolo && cur > 0 && off(m.wasHolo) < off(v)) { it.value = v; rescaleHistory(it.id, v / m.wasHolo, x => Math.abs(Math.log(x / m.wasHolo)) < Math.abs(Math.log(x / v))); return true; }
    // Un salto enorme di solito vuol dire che il mercato si riferisce a un'altra variante: meglio non toccare
    // (ma se ieri la carta seguiva già questo mercato, è il valore di adesso a essere vecchio)
    if (staleValue(it, v)) { healValue(it, v); return true; }
    if (cur > 0 && (v / cur > 4 || v / cur < 0.25)) return false;
    if (Number(it.value) !== v) { it.value = v; return true; }
  }
  return false;
}

const lastDays = id => { const td = today(), from = dayAdd(td, -7); return history.filter(e => e.day >= from && e.day < td && e.v[id]); };
// Rimette il valore giusto, anche nei giorni appena passati che avevano già preso quello vecchio
function healValue(it, v) {
  const old = Number(it.value), ch = lastDays(it.id).filter(e => Math.abs(e.v[it.id][0] - old) < 0.011);
  it.value = v;
  ch.forEach(e => { e.v[it.id] = [v, e.v[it.id][1]]; e.p = Date.now(); });
  if (ch.length) { DB.putDays(ch).catch(() => {}); histDirty(ch.map(e => e.day)); }
}
// Il valore salvato è molto più lontano dal mercato di quello di ieri: è un valore vecchio tornato con la sincronizzazione
function staleValue(it, v) {
  // il prezzo degli ultimi giorni (quello di mezzo: un giorno solo può essere già sbagliato)
  const l = lastDays(it.id).map(e => e.v[it.id][0]).sort((a, b) => a - b), y = l[(l.length - 1) >> 1], off = x => Math.abs(Math.log(x / v));
  return y > 0 && Number(it.value) > 0 && off(y) < 0.7 && off(Number(it.value)) > off(y) + 0.25;
}
// Un picco finto nelle ultime due settimane: uno o due giorni molto lontani da quelli prima e dopo, che invece si somigliano
// (un valore vecchio tornato con la sincronizzazione e poi corretto). Quei giorni prendono il valore del giorno prima.
function fixSpikes() {
  const from = dayAdd(today(), -14), ch = new Set(), far = (a, b) => Math.abs(Math.log(a / b));
  for (const it of items) {
    if (it.type !== 'carte' || it.valueManual) continue;
    const l = history.filter(e => e.day >= from && e.v[it.id]?.[0] > 0), v = k => l[k].v[it.id][0];
    for (let k = 1; k < l.length - 1; k++) for (const n of [1, 2]) {
      if (k + n >= l.length) break;
      const a = v(k - 1), b = v(k + n), days = l.slice(k, k + n);
      if (far(a, b) > 0.22 || !days.every(e => far(e.v[it.id][0], a) > 0.9 && far(e.v[it.id][0], b) > 0.9 && Math.abs(e.v[it.id][0] - a) >= 1)) continue;
      days.forEach(e => { e.v[it.id] = [a, e.v[it.id][1]]; e.p = Date.now(); ch.add(e); });
      break;
    }
  }
  if (ch.size) { DB.putDays([...ch]).catch(() => {}); histDirty([...ch].map(e => e.day)); render(); syncSoon(); }
  return ch.size;
}
// All'avvio: rimette a posto le carte rimaste con un valore vecchio
async function fixStaleValues() {
  if (!autoPricesOn()) return 0;
  const put = items.filter(i => i.type === 'carte' && !i.valueManual && !gone(i) && i.market?.auto > 0 && staleValue(i, i.market.auto));
  if (!put.length) return 0;
  put.forEach(i => healValue(i, Math.round(i.market.auto * 100) / 100));
  await DB.putMany(put); render();
  return put.length;
}

function rescaleHistory(id, k, only = () => true) {
  const ch = [];
  for (const e of history) if (e.v[id] && only(e.v[id][0])) { e.v[id] = [Math.round(e.v[id][0] * k * 100) / 100, e.v[id][1]]; e.p = Date.now(); ch.push(e); }
  if (ch.length) { DB.putDays(ch).catch(() => {}); histDirty(ch.map(e => e.day)); }
  if (typeof Wish !== 'undefined') Wish.rescale(id, k, only);   // carte in wishlist: il loro registro prezzi
}
// Una volta: le carte già passate a TCGplayer (prezzo Cardmarket inaffidabile) prima che lo storico
// venisse riportato in scala hanno ancora i giorni vecchi al prezzo Cardmarket
function fixOddHistory() {
  if (localStorage.getItem('fix:cmOdd-1')) return;
  for (const i of items) {
    const m = i.market, v = Number(i.value);
    if (!m?.cmOdd || !(m.cm?.trend > 0) || !(v > 0)) continue;
    rescaleHistory(i.id, v / m.cm.trend, x => x * 4 < v);
  }
  localStorage.setItem('fix:cmOdd-1', '1');
}

// Una volta: le holo Pokémon prezzate prima della correzione si riprezzano subito, senza aspettare l'aggiornamento del giorno
async function fixHoloPrices() {
  if (localStorage.getItem('fix:holo-1') || navigator.onLine === false) return;
  const at = Date.now();
  const list = items.filter(i => i.type === 'carte' && !gone(i) && i.market && !i.market.wasHolo && colorKey(i) === 'pokemon' && i.pref?.lang !== 'ja' && !/jp|ja/i.test(i.fields?.language || '') &&
    /foil|holo/i.test(i.fields?.finish || '') && !/reverse/i.test(i.fields.finish));
  if (list.length) await priceMany(list);
  if (list.every(i => { const c = items.find(x => x.id === i.id); return !c || (c.market?.at || 0) >= at; })) localStorage.setItem('fix:holo-1', '1');
}

// Una volta: lo storico delle carte con il prezzo corretto (holo, prezzi Cardmarket sbagliati) era stato riportato in scala
// più volte, su telefono e PC. I giorni lontani dall'andamento vero del mercato si ricalcolano da quello (pacchetti hist-data)
async function fixHistoryScale() {
  if (localStorage.getItem('fix:histscale-1') || navigator.onLine === false) return 0;
  const td = today(), list = items.filter(i => counted(i) && i.type === 'carte' && !i.valueManual && (i.market?.wasHolo || i.market?.cmOdd) && Math.abs(Math.log(i.value / i.market.auto)) < 0.2);
  const index = await (await fetch(HIST_URL + 'index.json', { cache: 'no-cache' })).json(), packs = new Map(), ch = new Set();
  const refs = list.map(i => [i, histRef(i, index)]).filter(([, r]) => r && index.packs.includes(r.pack)), names = [...new Set(refs.map(([, r]) => r.pack))];
  await Promise.all(Array.from({ length: 4 }, async () => { while (names.length) { const n = names.shift(); packs.set(n, await (await fetch(HIST_URL + n + '.json')).json()); } }));
  for (const [i, r] of refs) {
    const pack = packs.get(r.pack), ser = histSeries(i, pack, pack.cards[r.key]), last = ser?.[ser.length - 1], cur = Number(i.value);
    if (!(last > 0)) continue;
    for (const e of history) {
      const x = e.v[i.id]?.[0];
      if (e.day >= td || !(x > 0)) continue;
      const p = histPrice(pack, ser, e.day), want = p > 0 ? Math.round(cur * p / last * 100) / 100 : null;
      if (want == null || Math.abs(x - want) < 1 || Math.abs(Math.log(x / want)) < 0.4) continue;
      e.v[i.id] = [want, e.v[i.id][1]]; ch.add(e);
    }
  }
  if (ch.size) { ch.forEach(e => { e.p = Date.now(); }); await DB.putDays([...ch]); histDirty([...ch].map(e => e.day)); render(); syncSoon(); }
  localStorage.setItem('fix:histscale-1', '1');
  return ch.size;
}

// Sincronizzazione: la fotografia con i prezzi più recenti. Un giorno passato corretto dopo (rescaleHistory, fixHistoryScale…)
// ha una data prezzi nuova ma valori vecchi: non conta, altrimenti quei valori finirebbero sulle carte di oggi
function newestPrices(rows) {
  const day = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  return rows.reduce((a, r) => (r.data.p || 0) > (a?.data.p || 0) && r.day >= day(r.data.p) ? r : a, null);
}
// Una volta: le carte che avevano preso così un valore vecchio si riprezzano tutte
async function fixPastValues() {
  if (localStorage.getItem('fix:pastvalues-1') || navigator.onLine === false || !autoPricesOn() || priceJob) return;
  const at = Date.now();
  await refreshPrices(false);
  if ((Number(localStorage.getItem('pricesAt')) || 0) >= at) localStorage.setItem('fix:pastvalues-1', '1');
}
// Una volta: prezzi corretti tra il 24 e il 28 dicembre senza riportare in scala i giorni prima. Se quel giorno la carta
// salta e il mercato (pacchetti hist-data) è fermo, i giorni prima si portano al livello nuovo
async function fixHistorySteps() {
  if (localStorage.getItem('fix:histstep-1') || !localStorage.getItem('fix:pastvalues-1') || navigator.onLine === false) return 0;
  const index = await (await fetch(HIST_URL + 'index.json', { cache: 'no-cache' })).json(), packs = new Map(), ch = new Set(), todo = [];
  for (const i of items) {
    if (!counted(i) || i.type !== 'carte' || i.valueManual || !(i.market?.auto > 0) || colorKey(i) !== 'pokemon') continue;
    const l = history.filter(e => e.v[i.id]?.[0] > 0);
    for (let k = 1; k < l.length; k++) {
      const a = l[k - 1].v[i.id][0], b = l[k].v[i.id][0];
      if (l[k].day < '2026-12-24' || l[k].day > '2026-12-28' || Math.abs(b - a) < 1 || Math.abs(Math.log(b / a)) < 0.3) continue;
      const r = histRef(i, index);
      if (r && index.packs.includes(r.pack)) todo.push({ i, r, l, k, f: b / a });
    }
  }
  const names = [...new Set(todo.map(t => t.r.pack))];
  await Promise.all(Array.from({ length: 4 }, async () => { while (names.length) { const n = names.shift(); packs.set(n, await (await fetch(HIST_URL + n + '.json')).json()); } }));
  for (const { i, r, l, k, f } of todo) {
    const pack = packs.get(r.pack), ser = histSeries(i, pack, pack.cards[r.key]);
    const p = ser && histPrice(pack, ser, l[k - 1].day), q = ser && histPrice(pack, ser, l[k].day);
    if (!(p > 0 && q > 0) || Math.abs(Math.log(q / p)) > 0.1) continue;
    l.slice(0, k).forEach(e => { e.v[i.id] = [Math.round(e.v[i.id][0] * f * 100) / 100, e.v[i.id][1]]; ch.add(e); });
  }
  if (ch.size) { ch.forEach(e => { e.p = Date.now(); }); await DB.putDays([...ch]); histDirty([...ch].map(e => e.day)); render(); syncSoon(); }
  localStorage.setItem('fix:histstep-1', '1');
  return ch.size;
}

// Una volta: tutte le Pokémon occidentali si riprezzano con il controllo dei prezzi Cardmarket sbagliati (checkCm)
async function fixOddPrices() {
  if (localStorage.getItem('fix:cmcheck-1') || navigator.onLine === false) return;
  const at = Date.now(), list = items.filter(i => i.type === 'carte' && !gone(i) && colorKey(i) === 'pokemon' && CardImages.refOf(i)?.src === 'tcgdex' && CardImages.refOf(i).lang !== 'ja');
  for (let k = 0; k < list.length; k += 40) await priceMany(list.slice(k, k + 40));
  const left = list.filter(i => { const c = items.find(x => x.id === i.id); return c?.market && (c.market.at || 0) < at; }).length;
  if (left <= list.length * 0.02) localStorage.setItem('fix:cmcheck-1', '1');   // poche senza risposta: ci pensa l'aggiornamento del giorno
}

async function refreshPrices(manual = false) {
  if (priceJob) return;
  const list = items.filter(i => i.type === 'carte' && CardImages.refOf(i) && !gone(i));
  if (!list.length) { if (manual) toast('No recognised cards to price yet'); return; }
  priceJob = true;
  const btn = $('#btn-prices');
  try {
    const res = await CardImages.prices(list, (d, n) => { if (btn) btn.textContent = `💶 Updating prices… ${d}/${n}`; });
    let changed = 0;
    const touched = [];
    // si scrive la versione attuale di ogni carta: durante l'attesa la sincronizzazione può averla
    // sostituita con quella di un altro dispositivo, che non va sovrascritta con la copia vecchia
    for (const it of list) {
      const m = res.get(it.id), cur = items.find(i => i.id === it.id);
      if (!m || !cur) continue;
      if (applyMarket(cur, m)) changed++;
      touched.push(cur);
    }
    if (touched.length) await DB.putMany(touched);
    localStorage.setItem('pricesAt', String(Date.now()));
    if (touched.length) { localStorage.setItem('valuesAt', String(Date.now())); syncSoon(); }
    render();
    if (manual || changed) toast(`Prices updated: ${touched.length} cards${changed ? `, ${changed} values changed` : ''}`);
  } catch {
    if (manual) toast('Could not update prices: check your connection');
  } finally {
    priceJob = false;
    if (btn) btn.textContent = '💶 Update prices now';
  }
}

// Una volta al giorno, in sottofondo
function maybeRefreshPrices() {
  const last = Number(localStorage.getItem('pricesAt')) || 0;
  if (navigator.onLine !== false && Date.now() - last > 20 * 3600e3) refreshPrices(false);
}

async function priceOne(item) { return priceMany([item]); }
// prezzi di mercato subito per le carte appena aggiunte (es. dai set) o mai prezzate
async function priceMany(list) {
  try {
    const res = await CardImages.prices(list);
    const put = [];
    for (const item of list) {
      const m = res.get(item.id), cur = items.find(i => i.id === item.id);
      if (!m || !cur) continue;
      applyMarket(cur, m); put.push(cur);
    }
    if (!put.length) return;
    await DB.putMany(put);
    render();
    // la scheda aperta di una di queste carte si aggiorna
    if ($('#dlg-item').open && editing && put.some(i => i.id === editing.id)) {
      const cur = put.find(i => i.id === editing.id);
      renderItemMarket(cur);
      const f = $('#item-form'), clean = JSON.stringify(readForm()) === formAtOpen;
      // il campo valore segue il nuovo prezzo solo se non si stava modificando la scheda
      if (clean && f.value.value !== String(cur.value ?? '')) { f.value.value = cur.value ?? ''; formAtOpen = JSON.stringify(readForm()); if (typeof updateProfit === 'function') updateProfit(); }
    }
  } catch { /* senza rete: ci pensa l'aggiornamento giornaliero */ }
}

/* ---------- Storico di mercato dai prezzi passati ----------
   Ogni notte GitHub ricostruisce i prezzi degli ultimi 90 giorni di ogni set seguito (tools/build_history.py)
   e li pubblica nel ramo hist-data. L'app li usa per:
   1) dare subito l'andamento passato alle carte aggiunte dopo;
   2) riempire i giorni in cui l'app non è stata aperta.
   Magic: prezzi Cardmarket in euro. Pokémon e Yu-Gi-Oh!: prezzi TCGplayer in dollari, usati come variazione
   percentuale del valore della carta. Un valore messo a mano segue sempre la variazione in percentuale. */
const HIST_URL = 'https://raw.githubusercontent.com/archmattete/magpie/hist-data/';
const isFoilItem = i => /foil|holo|reverse/i.test(i.fields?.finish || '');
// Set giapponesi stampati solo in versione olografica: TCGplayer li vende solo "Holofoil",
// mentre TCGdex segna molte carte come "normal" (es. M6a 30th Celebration: 101 su 176)
const JP_ALL_HOLO = new Set(['m6a']);
const jpAllHolo = setId => JP_ALL_HOLO.has(String(setId || '').toLowerCase());
const jpAllHoloItem = i => i?.type === 'carte' && colorKey(i) === 'pokemon' &&
  (i.pref?.lang === 'ja' ? jpAllHolo(i.pref.set) : [...JP_ALL_HOLO].some(id => new RegExp(`^${id}:`, 'i').test(i.fields?.set || '')));
const histNum = s => (/^\d+$/.test(String(s)) ? String(Number(s)) : String(s || '').toUpperCase());
const histNorm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function histRef(i, index) {
  const f = i.fields || {}, g = colorKey(i);
  if (g === 'magic' && i.sref?.set && i.sref?.cn) return { pack: `magic-${String(i.sref.set).toLowerCase()}`, key: i.sref.cn };
  if (g === 'pokemon') {
    const a = index.alias?.[`pokemon|${histNorm(f.set)}`];
    if (a && f.number) return { pack: a, key: histNum(String(f.number).split('/')[0]) };   // set giapponesi (es. M6a) con il numero giapponese
    if (i.pref?.lang === 'ja') return null;
    const j = /^(jp|ja|japanese|giapponese)/i.test(f.language || '') && String(i.imageUrl || '').match(/tcgplayer-cdn\.tcgplayer\.com\/product\/(\d+)_/);
    if (j) return { pack: `jp-${Math.floor(j[1] / 1000)}`, key: j[1] };   // giapponesi vecchie, senza numero
    const m = String(i.imageUrl || '').match(/assets\.tcgdex\.net\/en\/[^/]+\/([^/]+)\/([^/]+)\//);
    if (i.pref?.set && i.pref?.n) return { pack: `pokemon-${i.pref.set}`, key: histNum(i.pref.n) };
    if (m) return { pack: `pokemon-${m[1]}`, key: histNum(m[2]) };
  }
  if (g === 'yugioh') {
    const n = String(f.number || '').toUpperCase().trim(), m = n.match(/^([A-Z0-9]+)-/);
    if (m) return { pack: `yugioh-${m[1].toLowerCase()}`, key: n };
  }
  return null;
}
// La serie di prezzi giusta per questa copia (finitura, rarità, edizione)
function histSeries(i, pack, e) {
  if (!e) return null;
  if (pack.cur === '€') return isFoilItem(i) ? e.f || e.n : e.n || e.f;
  const f = i.fields || {};
  let subs = e;
  if (Array.isArray(e)) {
    const r = histNorm(f.rarity);
    subs = (r && e.find(x => histNorm(x.r) === r) || r && e.find(x => histNorm(x.r).includes(r) || r.includes(histNorm(x.r))) || e[0]).s;
  }
  const names = Object.keys(subs);
  const first = /1st/i.test(f.edition || '');
  const pick = re => names.find(n => re.test(n) && (first ? /1st/i.test(n) : !/1st/i.test(n))) || names.find(n => re.test(n));
  const n = /reverse/i.test(f.finish || '') ? pick(/reverse/i) : isFoilItem(i) ? pick(/holo|foil/i) : pick(/^(normal|unlimited|1st edition|limited)$/i) || pick(/normal|unlimited/i);
  return subs[n || names[0]];
}
function histPrice(pack, ser, day) {
  const vals = ser.slice(0, -1), last = ser[ser.length - 1];
  let j = -1;
  for (let k = 0; k < pack.days.length; k++) if (pack.days[k] <= day) j = k; else break;
  if (j >= 0 && j === pack.days.length - 1 && day > pack.days[j]) return last;
  for (let k = j; k >= 0; k--) if (vals[k] != null) return vals[k];
  return vals.find(v => v != null) ?? null;
}
const dayAdd = (d, n) => { const t = new Date(d + 'T12:00:00'); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10); };
let histRunning = null;
function backfillHistory() { return histRunning || (histRunning = backfillRun().finally(() => { histRunning = null; })); }
async function backfillRun() {
  const td = today();
  if (!history.length || navigator.onLine === false) return 0;
  let index;
  try { index = await (await fetch(HIST_URL + 'index.json', { cache: 'no-cache' })).json(); } catch { return 0; }
  if (!index?.lastDay) return 0;
  let tried = {};
  try { tried = JSON.parse(localStorage.getItem('histTried') || '{}'); } catch { }
  const stamp = index.built || index.lastDay;   // si riprova a ogni nuova pubblicazione dei prezzi
  await SetsView.ensureMagicRefs().catch(() => {});   // carte Magic con l'immagine ma senza set e numero di Scryfall
  // giorni mancanti (app non aperta), negli ultimi 90 giorni
  const have = new Set(history.map(e => e.day));
  const gaps = [];
  if (localStorage.getItem('histGap') !== stamp) {
    let d = history[0].day > dayAdd(td, -90) ? history[0].day : dayAdd(td, -90);
    for (; d < td; d = dayAdd(d, 1)) if (!have.has(d)) gaps.push(d);
  }
  // Una volta: i giorni stimati vecchi (import a giorni alterni) vanno ricalcolati con gli stessi prezzi
  // dei giorni aggiunti dopo, altrimenti la curva fa a dente di sega
  const redo = localStorage.getItem('histRedo') !== '2';
  // ogni carta si prova una volta per notte, e di nuovo se cambia la stampa (es. spostata nel set giapponese)
  const tkey = i => { const r = histRef(i, index); return `${stamp}|${r ? r.pack + ':' + r.key : ''}`; };
  const need = items.filter(i => counted(i) && tried[i.id] !== tkey(i) && history.some(e => e.day < td && !e.v[i.id]));
  if (!gaps.length && !need.length && !redo) { localStorage.setItem('histGap', stamp); return 0; }
  const targets = gaps.length || redo ? items.filter(counted) : need;
  const refs = new Map();
  for (const i of targets) { const r = histRef(i, index); if (r && index.packs.includes(r.pack)) refs.set(i.id, r); }
  const packs = new Map();
  const names = [...new Set([...refs.values()].map(r => r.pack))];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (names.length) { const n = names.shift(); try { packs.set(n, await (await fetch(HIST_URL + n + '.json')).json()); } catch { } }
  }));
  // 1) crea i giorni mancanti copiando il giorno precedente
  const created = new Set(), changed = new Set();
  for (const d of gaps) {
    const prev = [...history].reverse().find(e => e.day < d);
    if (!prev) continue;
    const e = { day: d, v: { ...prev.v }, est: true };
    const at = history.findIndex(x => x.day > d);
    history.splice(at < 0 ? history.length : at, 0, e);
    created.add(e); changed.add(e);
  }
  // 2) prezzi del mercato di quei giorni
  let n = 0;
  for (const i of targets) {
    const r = refs.get(i.id), pack = r && packs.get(r.pack);
    const ser = pack && histSeries(i, pack, pack.cards[r.key]);
    if (need.includes(i)) tried[i.id] = tkey(i);
    if (!ser) continue;
    const last = ser[ser.length - 1], cur = Number(i.value), q = Number(i.quantity) || 1;
    const ratio = true;   // sempre in proporzione al valore della carta: i prezzi del mercato possono riferirsi a un'altra stampa
    let used = false;
    for (const e of history) {
      if (e.day >= td || (e.v[i.id] && !created.has(e) && !(redo && e.est))) continue;
      const p = histPrice(pack, ser, e.day);
      if (p == null || (ratio && !last)) continue;
      e.v[i.id] = [Math.round((ratio ? cur * p / last : p) * 100) / 100, q];
      changed.add(e); used = true;
    }
    if (used) n++;
  }
  localStorage.setItem('histTried', JSON.stringify(tried));
  localStorage.setItem('histGap', stamp);
  if (redo && (packs.size || !refs.size)) localStorage.setItem('histRedo', '2');
  if (changed.size) { await DB.putDays([...changed]); histDirty([...changed].map(e => e.day)); await loadHistory(); render(); syncSoon(); }
  return n;
}
