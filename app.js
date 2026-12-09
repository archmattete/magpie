'use strict';

/* ===================== Configurazione delle collezioni ===================== */

const CARD_GAMES = ['Magic', 'Pokémon', 'Yu-Gi-Oh!', 'Digimon', 'One Piece', 'Harry Potter', 'Altro'];
const CARD_PRODUCTS = ['Carta singola', 'Busta', 'Box / display', 'Bundle / ETB', 'Mazzo precostruito', 'Collezione / tin', 'Altro sigillato'];

// Per ogni collezione: icona, campi specifici, campo "autore" (per ordinare) e riga di sottotitolo.
const TYPES = {
  libri: {
    label: 'Libri', icon: '📚', creator: 'author',
    fields: [
      { key: 'author', label: 'Autore', wide: true },
      { key: 'publisher', label: 'Editore' },
      { key: 'year', label: 'Anno', type: 'number' },
      { key: 'series', label: 'Collana / serie' },
      { key: 'isbn', label: 'ISBN', code: true },
      { key: 'language', label: 'Lingua' },
      { key: 'pages', label: 'Pagine', type: 'number' },
    ],
    sub: f => [f.author, f.year],
  },
  film: {
    label: 'Film', icon: '🎬', creator: 'director',
    fields: [
      { key: 'director', label: 'Regista', wide: true },
      { key: 'year', label: 'Anno', type: 'number' },
      { key: 'format', label: 'Formato', options: ['DVD', 'Blu-ray', '4K UHD', 'VHS', 'Altro'] },
      { key: 'edition', label: 'Edizione' },
      { key: 'barcode', label: 'Codice a barre', code: true },
      { key: 'duration', label: 'Durata (min)', type: 'number' },
    ],
    sub: f => [f.format, f.director, f.year],
  },
  musica: {
    label: 'Vinili e musica', icon: '💿', creator: 'artist',
    fields: [
      { key: 'artist', label: 'Artista', wide: true },
      { key: 'year', label: 'Anno', type: 'number' },
      { key: 'format', label: 'Formato', options: ['LP', '45 giri', 'EP', 'CD', 'Cassetta', 'Box set', 'Altro'] },
      { key: 'label', label: 'Etichetta' },
      { key: 'catno', label: 'N. di catalogo' },
      { key: 'pressing', label: 'Stampa / paese' },
      { key: 'barcode', label: 'Codice a barre', code: true },
    ],
    sub: f => [f.artist, f.format, f.year],
  },
  fumetti: {
    label: 'Fumetti', icon: '💬', creator: 'author',
    fields: [
      { key: 'series', label: 'Serie', wide: true },
      { key: 'issue', label: 'Numero / volume' },
      { key: 'publisher', label: 'Editore' },
      { key: 'author', label: 'Autori' },
      { key: 'year', label: 'Anno', type: 'number' },
      { key: 'barcode', label: 'Codice a barre', code: true },
    ],
    sub: f => [f.series && f.issue ? `${f.series} #${f.issue}` : f.series, f.publisher],
  },
  carte: {
    label: 'Carte', icon: '🃏', creator: 'game',
    fields: [
      { key: 'game', label: 'Gioco', options: CARD_GAMES },
      { key: 'product', label: 'Prodotto', options: CARD_PRODUCTS },
      { key: 'set', label: 'Set / espansione', wide: true },
      { key: 'number', label: 'Numero' },
      { key: 'rarity', label: 'Rarità' },
      { key: 'finish', label: 'Finitura', options: ['Normale', 'Foil / Holo', 'Reverse holo', 'Altro'] },
      { key: 'edition', label: 'Edizione', options: ['1st Edition', 'Unlimited', 'Limited', 'Altro'] },
      { key: 'language', label: 'Lingua' },
      { key: 'grade', label: 'Gradazione (es. PSA 10)', wide: true },
    ],
    sub: f => [f.product && f.product !== 'Carta singola' && f.product, f.game, f.set, f.number && '#' + f.number],
  },
  giochi: {
    label: 'Giochi da tavola', icon: '🎲', creator: 'designer',
    fields: [
      { key: 'publisher', label: 'Editore' },
      { key: 'designer', label: 'Autore' },
      { key: 'year', label: 'Anno', type: 'number' },
      { key: 'kind', label: 'Tipo', options: ['Gioco base', 'Espansione', 'Accessorio'] },
      { key: 'players', label: 'Giocatori (es. 2-4)' },
      { key: 'playtime', label: 'Durata (min)' },
      { key: 'age', label: 'Età minima' },
      { key: 'barcode', label: 'Codice a barre', code: true },
    ],
    sub: f => [f.publisher, f.players && f.players + ' giocatori', f.year],
  },
};

const SPECIAL_TABS = {
  all: { label: 'Tutte', icon: '🗂️' },
  wishlist: { label: 'Desideri', icon: '⭐' },
  loans: { label: 'Prestiti', icon: '🤝' },
  sold: { label: 'Venduti', icon: '💰' },
};

/* ===================== Portfolio ===================== */

// Ogni oggetto appartiene a un portfolio (es. "Personale", "Da rivendere").
let portfolios = JSON.parse(localStorage.getItem('portfolios') || 'null') || [{ id: 'personale', name: 'Personale' }];
let currentPortfolio = localStorage.getItem('portfolio') || 'tutti';
if (currentPortfolio !== 'tutti' && !portfolios.some(p => p.id === currentPortfolio)) currentPortfolio = 'tutti';
const savePortfolios = () => localStorage.setItem('portfolios', JSON.stringify(portfolios));
const pf = i => i.portfolio || 'personale';
const pfName = id => portfolios.find(p => p.id === id)?.name || 'Personale';
const inPortfolio = i => currentPortfolio === 'tutti' || pf(i) === currentPortfolio;

function ensurePortfolio(name) {
  const n = String(name || '').trim();
  if (!n) return null;
  let p = portfolios.find(x => x.name.toLowerCase() === n.toLowerCase());
  if (!p) { p = { id: 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: n }; portfolios.push(p); savePortfolios(); }
  return p.id;
}

/* ===================== Archivio locale (IndexedDB) ===================== */

const DB = {
  db: null,
  open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('collezioni', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('items', { keyPath: 'id' });
      req.onsuccess = () => { this.db = req.result; resolve(); };
      req.onerror = () => reject(req.error);
    });
  },
  tx(mode, fn) {
    return new Promise((resolve, reject) => {
      const t = this.db.transaction('items', mode);
      const store = t.objectStore('items');
      const out = fn(store);
      t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : undefined);
      t.onerror = () => reject(t.error);
    });
  },
  all() { return this.tx('readonly', s => s.getAll()); },
  put(item) { return this.tx('readwrite', s => s.put(item)); },
  putMany(items) { return this.tx('readwrite', s => { items.forEach(i => s.put(i)); }); },
  delete(id) { return this.tx('readwrite', s => s.delete(id)); },
  clear() { return this.tx('readwrite', s => s.clear()); },
};

/* ===================== Stato e utilità ===================== */

let items = [];
let currentTab = 'all';
let editing = null;      // oggetto in modifica (null = nuovo)
let pendingPhoto;        // undefined = invariata, null = rimossa, stringa = nuova

const $ = sel => document.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const money = n => (Number(n) || 0).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });

function toast(msg, ms = 3000) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, ms);
}

function subtitle(item) {
  const def = TYPES[item.type];
  if (!def) return '';
  return def.sub(item.fields || {}).filter(Boolean).join(' · ');
}

function searchText(item) {
  return norm([item.title, ...Object.values(item.fields || {}), ...(item.tags || []),
    item.location, item.notes, item.loanedTo, TYPES[item.type]?.label].join(' '));
}

/* ===================== Elenco ===================== */

function tabFilter(tab) {
  if (tab === 'sold') return i => i.sold;
  if (tab === 'wishlist') return i => i.wishlist && !i.sold;
  if (tab === 'loans') return i => !!i.loanedTo && !i.sold;
  if (tab === 'all') return i => !i.wishlist && !i.sold;
  return i => i.type === tab && !i.wishlist && !i.sold;
}

function renderPortfolioSelect() {
  $('#portfolio').innerHTML = `<option value="tutti">Tutti i portfolio</option>` +
    portfolios.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('') +
    `<option value="__manage">⚙️ Gestisci portfolio…</option>`;
  $('#portfolio').value = currentPortfolio;
}

function renderTabs() {
  const tabs = ['all', ...Object.keys(TYPES), 'wishlist', 'loans', 'sold'];
  const scope = items.filter(inPortfolio);
  $('#tabs').innerHTML = tabs.map(k => {
    const d = TYPES[k] || SPECIAL_TABS[k];
    const n = scope.filter(tabFilter(k)).length;
    return `<button class="tab${k === currentTab ? ' active' : ''}" data-tab="${k}">${d.icon} ${esc(d.label)}<small>${n}</small></button>`;
  }).join('');
}

function sorted(list) {
  const by = $('#sort').value;
  const creator = i => norm(i.fields?.[TYPES[i.type]?.creator]);
  const cmp = {
    updated: (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0),
    title: (a, b) => norm(a.title).localeCompare(norm(b.title), 'it'),
    creator: (a, b) => creator(a).localeCompare(creator(b), 'it') || norm(a.title).localeCompare(norm(b.title), 'it'),
    year: (a, b) => (Number(b.fields?.year) || 0) - (Number(a.fields?.year) || 0),
    value: (a, b) => (b.value || 0) * (b.quantity || 1) - (a.value || 0) * (a.quantity || 1),
  }[by];
  return [...list].sort(cmp);
}

function render() {
  renderTabs();
  const q = norm($('#search').value);
  const words = q.split(/\s+/).filter(Boolean);
  let list = items.filter(inPortfolio).filter(tabFilter(currentTab));
  if (words.length) list = list.filter(i => { const t = searchText(i); return words.every(w => t.includes(w)); });
  list = sorted(list);

  const qty = list.reduce((s, i) => s + (Number(i.quantity) || 1), 0);
  $('#count').textContent = `${list.length} ${list.length === 1 ? 'oggetto' : 'oggetti'}` + (qty !== list.length ? ` (${qty} pezzi)` : '');
  $('#empty').hidden = list.length > 0;

  renderHero(list);

  $('#list').innerHTML = list.map(i => {
    const def = TYPES[i.type] || { icon: '❔', label: '' };
    const f = i.fields || {};
    const q = Number(i.quantity) || 1;
    const g = colorKey(i);
    const img = i.photo || i.imageUrl;
    const thumb = img
      ? `<img src="${esc(img)}" alt="" loading="lazy" decoding="async">`
      : `<div class="ph">
          <div class="ph-game">${esc(i.type === 'carte' ? (f.game || 'Carte') : def.label)}</div>
          <div class="ph-icon">${GAME_ICONS[g] || def.icon}</div>
          <div class="ph-title">${esc(i.title)}</div>
          <div class="ph-set">${esc([f.set, f.number].filter(Boolean).join(' · '))}</div>
        </div>`;
    const left = [], right = [];
    if (q > 1) left.push(`<span class="pill qty">×${q}</span>`);
    if (/foil|holo|reverse/i.test(f.finish || '')) right.push('<span class="pill foil">✦ Foil</span>');
    if (f.grade) right.push(`<span class="pill grade">${esc(f.grade)}</span>`);

    const badges = [];
    if (!TYPES[currentTab] && i.type !== 'carte') badges.push(`<span class="badge">${def.icon} ${esc(def.label)}</span>`);
    if (i.wishlist) badges.push('<span class="badge wish">⭐ Desiderato</span>');
    if (i.loanedTo) badges.push(`<span class="badge loan">🤝 ${esc(i.loanedTo)}</span>`);
    if (currentPortfolio === 'tutti' && portfolios.length > 1) badges.push(`<span class="badge pf">${esc(pfName(pf(i)))}</span>`);
    if (i.sold) badges.push(`<span class="badge sold">💰 Venduto</span>`);
    if (/DA VERIFICARE|incomplet/i.test(i.notes || '')) badges.push('<span class="badge check">⚠ Da verificare</span>');

    let price;
    if (i.sold) {
      price = `<span class="val">${i.soldPrice != null ? money(i.soldPrice) : '—'}</span>`;
      if (i.soldPrice != null && i.paid != null) price += gainHTML(i.soldPrice - i.paid * q, i.paid * q);
    } else if (i.value != null && i.value !== '') {
      price = `<span class="val">${money(i.value * q)}</span>`;
      if (i.paid != null) price += gainHTML((i.value - i.paid) * q, i.paid * q);
    } else {
      price = '<span class="val none">senza valore</span>';
    }

    return `<button class="item" data-id="${esc(i.id)}" data-g="${g}">
      <div class="thumb">
        ${left.length ? `<div class="corner l">${left.join('')}</div>` : ''}
        ${right.length ? `<div class="corner r">${right.join('')}</div>` : ''}
        ${thumb}
      </div>
      <div class="info">
        <div class="t">${esc(i.title)}</div>
        <div class="s">${esc(subtitle(i))}</div>
        <div class="price">${price}</div>
        ${badges.length ? `<div class="badges">${badges.join('')}</div>` : ''}
      </div>
    </button>`;
  }).join('');
}

const GAME_ICONS = { magic: '🔮', pokemon: '⚡', yugioh: '👁️', onepiece: '🏴‍☠️', digimon: '🦖', hp: '🪄' };

function colorKey(i) {
  if (i.type !== 'carte') return i.type;
  const g = norm(i.fields?.game);
  if (g.includes('magic')) return 'magic';
  if (g.includes('pokemon')) return 'pokemon';
  if (g.includes('yu-gi') || g.includes('yugi')) return 'yugioh';
  if (g.includes('one piece')) return 'onepiece';
  if (g.includes('digimon')) return 'digimon';
  if (g.includes('harry')) return 'hp';
  return 'carte';
}

function gainHTML(diff, base) {
  const pct = base > 0 ? ` (${diff >= 0 ? '+' : ''}${Math.round(diff / base * 100)}%)` : '';
  return `<span class="gain ${diff >= 0 ? 'pos' : 'neg'}">${diff >= 0 ? '+' : ''}${money(diff)}${pct}</span>`;
}

function renderHero(list) {
  const q = i => Number(i.quantity) || 1;
  const isSold = currentTab === 'sold';
  const pieces = list.reduce((s, i) => s + q(i), 0);
  const total = isSold
    ? list.reduce((s, i) => s + (Number(i.soldPrice) || 0), 0)
    : list.reduce((s, i) => s + (Number(i.value) || 0) * q(i), 0);
  const withCost = list.filter(i => i.paid != null);
  const gain = isSold
    ? withCost.filter(i => i.soldPrice != null).reduce((s, i) => s + i.soldPrice - i.paid * q(i), 0)
    : withCost.reduce((s, i) => s + ((Number(i.value) || 0) - i.paid) * q(i), 0);
  const top = [...list].filter(i => !isSold).sort((a, b) => (b.value || 0) - (a.value || 0))[0];
  const label = currentTab === 'wishlist' ? 'Valore lista desideri' : isSold ? 'Incassato' : 'Valore collezione';
  const where = currentPortfolio === 'tutti' ? 'Tutti i portfolio' : pfName(currentPortfolio);
  $('#hero').hidden = !items.length;
  $('#hero').innerHTML = `
    <div class="hero-label">${esc(label)} · ${esc(where)}</div>
    <div class="hero-value">${money(total)}</div>
    <div class="hero-row">
      <span class="chip"><b>${pieces}</b> ${pieces === 1 ? 'pezzo' : 'pezzi'}</span>
      ${withCost.length ? `<span class="chip">Guadagno ${isSold ? '' : 'potenziale '}<b class="${gain >= 0 ? 'pos' : 'neg'}">${gain >= 0 ? '+' : ''}${money(gain)}</b></span>` : ''}
      ${top && top.value ? `<span class="chip">Top: <b>${esc(top.title)}</b> ${money(top.value)}</span>` : ''}
    </div>`;
}

/* ===================== Scheda oggetto ===================== */

function renderTypeFields(type, values = {}) {
  const def = TYPES[type];
  $('#type-fields').innerHTML = def.fields.map(f => {
    const v = values[f.key] ?? '';
    const name = `f_${f.key}`;
    let input;
    if (f.options) {
      const opts = f.options.includes(v) || !v ? f.options : [v, ...f.options];
      input = `<select name="${name}"><option value="">—</option>${opts.map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    } else {
      input = `<input name="${name}" value="${esc(v)}"${f.type === 'number' ? ' type="number" inputmode="numeric"' : ''}${f.code ? ' inputmode="numeric"' : ''}>`;
    }
    return `<label class="${f.wide ? 'wide' : ''}">${esc(f.label)} ${input}</label>`;
  }).join('');
}

function showPhoto(src) {
  const img = $('#photo-preview');
  img.hidden = !src;
  img.src = src || '';
  $('#photo-remove').hidden = !src;
}

function openItem(item) {
  editing = item || null;
  pendingPhoto = undefined;
  const form = $('#item-form');
  form.reset();
  const type = item?.type || (TYPES[currentTab] ? currentTab : 'libri');
  $('#item-title').textContent = item ? 'Modifica' : 'Nuovo oggetto';
  form.type.value = type;
  form.portfolio.innerHTML = portfolios.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
  form.portfolio.value = item ? pf(item) : (currentPortfolio !== 'tutti' ? currentPortfolio : portfolios[0].id);
  renderTypeFields(type, item?.fields);
  if (item) {
    form.title.value = item.title || '';
    form.condition.value = item.condition || '';
    form.quantity.value = item.quantity ?? 1;
    form.value.value = item.value ?? '';
    form.paid.value = item.paid ?? '';
    form.paidDate.value = item.paidDate || '';
    form.location.value = item.location || '';
    form.tags.value = (item.tags || []).join(', ');
    form.wishlist.checked = !!item.wishlist;
    form.loanedTo.value = item.loanedTo || '';
    form.loanedDate.value = item.loanedDate || '';
    form.notes.value = item.notes || '';
    form.sold.checked = !!item.sold;
    form.soldPrice.value = item.soldPrice ?? '';
    form.soldDate.value = item.soldDate || '';
  } else {
    form.wishlist.checked = currentTab === 'wishlist';
  }
  showPhoto(item?.photo);
  updateProfit();
  $('#btn-delete').hidden = !item;
  $('#locations').innerHTML = [...new Set(items.map(i => i.location).filter(Boolean))].map(l => `<option value="${esc(l)}">`).join('');
  $('#dlg-item').showModal();
  if (!item) form.title.focus();
}

// Mostra nella scheda quanto stai guadagnando (o perdendo) su quell'oggetto
function updateProfit() {
  const f = $('#item-form');
  const n = v => (v === '' ? null : Number(v));
  const qty = Number(f.quantity.value) || 1;
  const paid = n(f.paid.value), value = n(f.value.value), soldPrice = n(f.soldPrice.value);
  const box = $('#profit');
  const line = (label, diff, base) => {
    const pct = base ? ` (${diff >= 0 ? '+' : ''}${Math.round(diff / base * 100)}%)` : '';
    return `${label}: <b class="${diff >= 0 ? 'pos' : 'neg'}">${diff >= 0 ? '+' : ''}${money(diff)}${pct}</b>`;
  };
  let html = '';
  if (paid == null) html = '';
  else if (f.sold.checked && soldPrice != null) html = line('Guadagno sulla vendita', soldPrice - paid * qty, paid * qty);
  else if (value != null) html = line('Guadagno potenziale', (value - paid) * qty, paid * qty) + (qty > 1 ? ` <span class="hint">su ${qty} pezzi</span>` : '');
  box.innerHTML = html;
  box.hidden = !html;
}

function readForm() {
  const form = $('#item-form');
  const type = form.type.value;
  const fields = {};
  for (const f of TYPES[type].fields) {
    const v = form[`f_${f.key}`].value.trim();
    if (v) fields[f.key] = f.type === 'number' ? Number(v) : v;
  }
  const num = v => (v === '' ? null : Number(v));
  return {
    type,
    title: form.title.value.trim(),
    fields,
    condition: form.condition.value,
    quantity: num(form.quantity.value) ?? 1,
    value: num(form.value.value),
    paid: num(form.paid.value),
    paidDate: form.paidDate.value,
    location: form.location.value.trim(),
    tags: form.tags.value.split(',').map(t => t.trim()).filter(Boolean),
    wishlist: form.wishlist.checked,
    loanedTo: form.loanedTo.value.trim(),
    loanedDate: form.loanedDate.value,
    notes: form.notes.value.trim(),
    portfolio: form.portfolio.value,
    sold: form.sold.checked,
    soldPrice: num(form.soldPrice.value),
    soldDate: form.soldDate.value || (form.sold.checked ? today() : ''),
  };
}

function findDuplicate(data, exceptId) {
  const code = Object.entries(data.fields).find(([k]) => TYPES[data.type].fields.find(f => f.key === k)?.code)?.[1];
  return items.find(i => i.id !== exceptId && i.type === data.type && (
    (code && Object.values(i.fields || {}).includes(code)) ||
    (norm(i.title) === norm(data.title) && subtitle(i) === subtitle(data))
  ));
}

async function saveItem(e) {
  e.preventDefault();
  const data = readForm();
  if (!data.title) return;
  if (!editing) {
    const dup = findDuplicate(data);
    if (dup && !confirm(`Attenzione: hai già "${dup.title}"${dup.wishlist ? ' nella lista desideri' : ''}. Aggiungerlo lo stesso?`)) return;
  }
  const now = Date.now();
  const item = { ...(editing || { id: uid(), createdAt: now }), ...data, updatedAt: now };
  if (pendingPhoto !== undefined) item.photo = pendingPhoto || undefined;
  await DB.put(item);
  const idx = items.findIndex(i => i.id === item.id);
  if (idx >= 0) items[idx] = item; else items.push(item);
  $('#dlg-item').close();
  render();
  toast(editing ? 'Modifiche salvate' : 'Aggiunto alla collezione');
}

async function deleteItem() {
  if (!editing || !confirm(`Eliminare "${editing.title}"?`)) return;
  await DB.delete(editing.id);
  items = items.filter(i => i.id !== editing.id);
  $('#dlg-item').close();
  render();
  toast('Eliminato');
}

// Riduce la foto per non occupare troppo spazio (lato lungo max 800 px).
function resizePhoto(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const max = 800;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/* ===================== Menu: statistiche, backup, importazione ===================== */

function renderStats() {
  const scope = items.filter(inPortfolio);
  const qty = i => Number(i.quantity) || 1;
  const owned = scope.filter(i => !i.wishlist && !i.sold);
  const sold = scope.filter(i => i.sold);
  const value = owned.reduce((s, i) => s + (Number(i.value) || 0) * qty(i), 0);
  const spent = owned.reduce((s, i) => s + (Number(i.paid) || 0) * qty(i), 0);
  const ownedWithCost = owned.filter(i => i.paid != null);
  const potential = ownedWithCost.reduce((s, i) => s + ((Number(i.value) || 0) - Number(i.paid)) * qty(i), 0);
  const cashed = sold.reduce((s, i) => s + (Number(i.soldPrice) || 0), 0);
  const realized = sold.filter(i => i.soldPrice != null && i.paid != null)
    .reduce((s, i) => s + Number(i.soldPrice) - Number(i.paid) * qty(i), 0);
  const signed = n => `<b class="${n >= 0 ? 'pos' : 'neg'}">${n >= 0 ? '+' : ''}${money(n)}</b>`;
  const per = Object.entries(TYPES).map(([k, d]) => {
    const n = owned.filter(i => i.type === k).length;
    return n ? `<div class="stat"><b>${n}</b><span>${d.icon} ${esc(d.label)}</span></div>` : '';
  }).join('');
  $('#stats-title').textContent = 'Riepilogo: ' + (currentPortfolio === 'tutti' ? 'tutti i portfolio' : pfName(currentPortfolio));
  $('#stats').innerHTML = `<div class="stats">
    <div class="stat"><b>${owned.length}</b><span>Oggetti posseduti</span></div>
    <div class="stat"><b>${money(value)}</b><span>Valore stimato attuale</span></div>
    <div class="stat"><b>${money(spent)}</b><span>Spesa di acquisto</span></div>
    <div class="stat">${signed(potential)}<span>Guadagno potenziale (sugli oggetti con prezzo di acquisto)</span></div>
    <div class="stat"><b>${money(cashed)}</b><span>💰 Incassato da ${sold.length} ${sold.length === 1 ? 'vendita' : 'vendite'}</span></div>
    <div class="stat">${signed(realized)}<span>Guadagno realizzato sulle vendite</span></div>
    ${per}
    <div class="stat"><b>${scope.filter(i => i.wishlist && !i.sold).length}</b><span>⭐ Desideri</span></div>
    <div class="stat"><b>${scope.filter(i => i.loanedTo && !i.sold).length}</b><span>🤝 In prestito</span></div>
  </div>`;
}

/* Gestione portfolio */
function renderPortfolioManager() {
  $('#pf-list').innerHTML = portfolios.map(p => {
    const n = items.filter(i => pf(i) === p.id).length;
    return `<div class="pf-row" data-pf="${esc(p.id)}">
      <input value="${esc(p.name)}" aria-label="Nome portfolio">
      <span class="pf-n">${n} ogg.</span>
      ${portfolios.length > 1 ? '<button type="button" class="icon-btn" data-pf-del aria-label="Elimina">🗑️</button>' : ''}
    </div>`;
  }).join('');
}

async function deletePortfolio(id) {
  const others = portfolios.filter(p => p.id !== id);
  const moved = items.filter(i => pf(i) === id);
  if (!confirm(`Eliminare il portfolio "${pfName(id)}"?` + (moved.length ? `\nI suoi ${moved.length} oggetti passeranno in "${others[0].name}".` : ''))) return;
  moved.forEach(i => { i.portfolio = others[0].id; i.updatedAt = Date.now(); });
  await DB.putMany(moved);
  portfolios = others;
  savePortfolios();
  if (currentPortfolio === id) { currentPortfolio = 'tutti'; localStorage.setItem('portfolio', 'tutti'); }
  renderPortfolioManager();
  renderPortfolioSelect();
  render();
}

function download(name, text, mime) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: mime }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const today = () => new Date().toISOString().slice(0, 10);

function exportJSON() {
  download(`collezioni-backup-${today()}.json`, JSON.stringify({ app: 'collezioni', version: 2, exportedAt: new Date().toISOString(), portfolios, items }, null, 1), 'application/json');
}

async function importJSON(file) {
  const data = JSON.parse(await file.text());
  const list = Array.isArray(data) ? data : data.items;
  if (!Array.isArray(list)) throw new Error('File non riconosciuto');
  if (!confirm(`Il backup contiene ${list.length} oggetti. Verranno aggiunti o aggiornati (gli oggetti che hai già non vengono cancellati). Continuare?`)) return;
  const valid = list.filter(i => i && i.id && i.type && i.title);
  for (const p of data.portfolios || []) if (p?.id && !portfolios.some(x => x.id === p.id)) portfolios.push({ id: p.id, name: p.name });
  savePortfolios();
  renderPortfolioSelect();
  await DB.putMany(valid);
  items = await DB.all();
  render();
  toast(`${valid.length} oggetti ripristinati`);
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[";\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function exportCSV() {
  const fieldKeys = [...new Set(Object.values(TYPES).flatMap(t => t.fields.map(f => f.key)))];
  const head = ['portfolio', 'collezione', 'titolo', ...fieldKeys, 'condizione', 'quantita', 'valore_cad', 'pagato_cad', 'posizione', 'tag', 'desiderato', 'prestato_a', 'prestato_dal', 'venduto', 'prezzo_vendita_totale', 'data_vendita', 'note'];
  const rows = items.filter(inPortfolio).map(i => [pfName(pf(i)), TYPES[i.type]?.label, i.title, ...fieldKeys.map(k => i.fields?.[k]), i.condition, i.quantity, i.value, i.paid,
    i.location, (i.tags || []).join(', '), i.wishlist ? 'sì' : '', i.loanedTo, i.loanedDate, i.sold ? 'sì' : '', i.soldPrice, i.soldDate, i.notes]);
  // Punto e virgola + BOM: Excel in italiano lo apre correttamente
  download(`collezioni-${today()}.csv`, '﻿' + [head, ...rows].map(r => r.map(csvCell).join(';')).join('\r\n'), 'text/csv');
}

// Lettore CSV che gestisce virgolette, a capo dentro le celle e separatore , oppure ;
function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0];
  const sep = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}

// Nomi di colonna possibili nell'esportazione di Collectr (da verificare con un file reale).
const COLLECTR_COLUMNS = {
  title: ['product name', 'name', 'card name', 'product', 'title', 'nome'],
  game: ['category', 'game', 'product line', 'tcg', 'category name'],
  set: ['set', 'set name', 'group', 'group name', 'expansion'],
  number: ['card number', 'number', 'collector number', 'card no', 'no'],
  rarity: ['rarity'],
  finish: ['printing', 'variance', 'variant', 'finish', 'foil'],
  edition: ['edition', 'edizione'],
  language: ['language', 'lingua'],
  condition: ['condition', 'card condition'],
  grade: ['grade', 'grading', 'grade company', 'graded'],
  quantity: ['quantity', 'qty', 'count', 'quantità'],
  value: ['market price', 'market value', 'current price', 'price', 'value', 'current value'],
  paid: ['purchase price', 'price paid', 'average cost paid', 'cost', 'paid'],
  notes: ['notes', 'note'],
  portfolio: ['portfolio', 'portfolio name', 'collection', 'collection name'],
  product: ['product type', 'type', 'item type'],
};

function mapProduct(rawType, title) {
  const s = norm(rawType + ' ' + title);
  if (/booster box|display|case\b/.test(s)) return 'Box / display';
  if (/elite trainer|\betb\b|bundle/.test(s)) return 'Bundle / ETB';
  if (/booster pack|\bpack\b|blister|busta/.test(s)) return 'Busta';
  if (/starter deck|structure deck|theme deck|precon|commander deck|\bdeck\b/.test(s)) return 'Mazzo precostruito';
  if (/\btin\b|collection box|premium collection/.test(s)) return 'Collezione / tin';
  if (/sealed/.test(s)) return 'Altro sigillato';
  return 'Carta singola';
}

function mapGame(raw) {
  const s = norm(raw);
  if (!s) return '';
  if (s.includes('magic')) return 'Magic';
  if (s.includes('pok')) return 'Pokémon';
  if (s.includes('yu-gi') || s.includes('yugi')) return 'Yu-Gi-Oh!';
  if (s.includes('digimon')) return 'Digimon';
  if (s.includes('one piece')) return 'One Piece';
  if (s.includes('harry potter')) return 'Harry Potter';
  return 'Altro';
}

function mapCondition(raw) {
  const s = norm(raw);
  if (!s) return '';
  if (s.includes('sealed') || s === 'new') return 'Nuovo / sigillato';
  if (s.includes('near mint') || s === 'nm' || s.includes('mint')) return 'Come nuovo';
  if (s.includes('lightly') || s === 'lp' || s.includes('excellent')) return 'Ottimo';
  if (s.includes('moderately') || s === 'mp' || s.includes('good')) return 'Buono';
  if (s.includes('heavily') || s === 'hp' || s.includes('played')) return 'Discreto';
  if (s.includes('damaged') || s === 'dmg' || s.includes('poor')) return 'Rovinato';
  return '';
}

function mapFinish(raw) {
  const s = norm(raw);
  if (!s) return '';
  if (s.includes('reverse')) return 'Reverse holo';
  if (s.includes('foil') || s.includes('holo')) return 'Foil / Holo';
  if (s.includes('normal') || s.includes('unlimited') || s.includes('1st')) return 'Normale';
  return 'Altro';
}

function parseNumber(raw) {
  let s = String(raw ?? '').replace(/[^\d.,-]/g, '');
  if (!s) return null;
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

async function importCollectr(file) {
  const rows = parseCSV(await file.text());
  if (rows.length < 2) throw new Error('Il file è vuoto');
  const head = rows[0].map(h => norm(h));
  const col = {};
  for (const [key, names] of Object.entries(COLLECTR_COLUMNS)) {
    const idx = names.map(n => head.indexOf(n)).find(i => i >= 0);
    if (idx !== undefined) col[key] = idx;
  }
  if (col.title === undefined) throw new Error('Non trovo la colonna con il nome della carta. Colonne lette: ' + rows[0].join(', '));
  const get = (r, k) => (col[k] !== undefined ? String(r[col[k]] ?? '').trim() : '');

  const now = Date.now();
  let added = 0, updated = 0;
  const toSave = [];
  for (const r of rows.slice(1)) {
    const title = get(r, 'title');
    if (!title) continue;
    const rawGame = get(r, 'game');
    const fields = {
      game: mapGame(rawGame), product: mapProduct(get(r, 'product'), title), set: get(r, 'set'), number: get(r, 'number'), rarity: get(r, 'rarity'),
      finish: mapFinish(get(r, 'finish')), edition: get(r, 'edition'), language: get(r, 'language'), grade: get(r, 'grade'),
    };
    Object.keys(fields).forEach(k => { if (!fields[k]) delete fields[k]; });
    const data = {
      type: 'carte', title, fields,
      condition: mapCondition(get(r, 'condition')),
      quantity: parseNumber(get(r, 'quantity')) ?? 1,
      value: parseNumber(get(r, 'value')),
      paid: parseNumber(get(r, 'paid')),
      notes: [get(r, 'notes'), fields.game === 'Altro' && rawGame ? `Categoria Collectr: ${rawGame}` : ''].filter(Boolean).join('\n'),
      tags: ['collectr'],
      portfolio: ensurePortfolio(get(r, 'portfolio')) || (currentPortfolio !== 'tutti' ? currentPortfolio : portfolios[0].id),
    };
    // Se la stessa carta c'è già (stesso nome, set, numero, finitura), aggiorno quantità e valore
    const same = items.concat(toSave).find(i => i.type === 'carte' && norm(i.title) === norm(title) &&
      pf(i) === data.portfolio && ['set', 'number', 'finish', 'game', 'product'].every(k => norm(i.fields?.[k]) === norm(fields[k])));
    if (same) {
      Object.assign(same, { quantity: data.quantity, value: data.value ?? same.value, updatedAt: now });
      if (!toSave.includes(same)) { toSave.push(same); updated++; }
    } else {
      toSave.push({ id: uid(), createdAt: now, updatedAt: now, location: '', wishlist: false, loanedTo: '', loanedDate: '', sold: false, ...data });
      added++;
    }
  }
  await DB.putMany(toSave);
  items = await DB.all();
  currentTab = 'carte';
  renderPortfolioSelect();
  render();
  toast(`Importate ${added} carte nuove, ${updated} aggiornate. Controlla che la valuta dei prezzi sia quella giusta.`, 6000);
}

/* ===================== Avvio ===================== */

function bindEvents() {
  $('#tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]');
    if (b) { currentTab = b.dataset.tab; render(); }
  });
  $('#search').addEventListener('input', render);
  $('#sort').addEventListener('change', () => { localStorage.setItem('sort', $('#sort').value); render(); });
  $('#list').addEventListener('click', e => {
    const b = e.target.closest('[data-id]');
    if (b) openItem(items.find(i => i.id === b.dataset.id));
  });
  $('#btn-add').addEventListener('click', () => openItem(null));
  $('#portfolio').addEventListener('change', e => {
    if (e.target.value === '__manage') { e.target.value = currentPortfolio; renderPortfolioManager(); $('#dlg-pf').showModal(); return; }
    currentPortfolio = e.target.value;
    localStorage.setItem('portfolio', currentPortfolio);
    render();
  });
  $('#pf-list').addEventListener('change', e => {
    const row = e.target.closest('[data-pf]');
    const p = row && portfolios.find(x => x.id === row.dataset.pf);
    const name = e.target.value.trim();
    if (p && name) { p.name = name; savePortfolios(); renderPortfolioSelect(); render(); }
  });
  $('#pf-list').addEventListener('click', e => {
    if (e.target.closest('[data-pf-del]')) deletePortfolio(e.target.closest('[data-pf]').dataset.pf);
  });
  $('#pf-add').addEventListener('submit', e => {
    e.preventDefault();
    const input = $('#pf-new');
    const name = input.value.trim();
    if (!name) return;
    if (portfolios.some(p => p.name.toLowerCase() === name.toLowerCase())) { toast('Esiste già un portfolio con questo nome'); return; }
    ensurePortfolio(name);
    input.value = '';
    renderPortfolioManager();
    renderPortfolioSelect();
  });
  $('#item-form').sold.addEventListener('change', e => {
    if (e.target.checked && !$('#item-form').soldDate.value) $('#item-form').soldDate.value = today();
  });
  $('#type-select').addEventListener('change', e => renderTypeFields(e.target.value, editing?.type === e.target.value ? editing.fields : {}));
  $('#item-form').addEventListener('submit', saveItem);
  $('#item-form').addEventListener('input', e => { if (['paid', 'value', 'quantity', 'soldPrice', 'sold'].includes(e.target.name)) updateProfit(); });
  $('#btn-delete').addEventListener('click', deleteItem);
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

  $('#photo-input').addEventListener('change', async e => {
    const f = e.target.files[0];
    if (!f) return;
    try { pendingPhoto = await resizePhoto(f); showPhoto(pendingPhoto); }
    catch { toast('Non riesco a leggere la foto'); }
    e.target.value = '';
  });
  $('#photo-remove').addEventListener('click', () => { pendingPhoto = null; showPhoto(null); });

  $('#btn-menu').addEventListener('click', () => { renderStats(); $('#dlg-menu').showModal(); });
  $('#btn-export').addEventListener('click', exportJSON);
  $('#btn-export-csv').addEventListener('click', exportCSV);
  const fileHandler = fn => async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try { await fn(f); $('#dlg-menu').close(); }
    catch (err) { alert('Importazione non riuscita: ' + err.message); }
  };
  $('#import-json').addEventListener('change', fileHandler(importJSON));
  $('#import-csv').addEventListener('change', fileHandler(importCollectr));
}

async function init() {
  $('#type-select').innerHTML = Object.entries(TYPES).map(([k, d]) => `<option value="${k}">${d.icon} ${esc(d.label)}</option>`).join('');
  $('#sort').value = localStorage.getItem('sort') || 'updated';
  savePortfolios();
  renderPortfolioSelect();
  bindEvents();
  await DB.open();
  items = await DB.all();
  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (navigator.storage?.persist) navigator.storage.persist();
}

init();
