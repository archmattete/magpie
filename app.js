'use strict';

/* ===================== Configurazione delle collezioni ===================== */

const CARD_GAMES = ['Magic', 'Pokémon', 'Yu-Gi-Oh!', 'Digimon', 'One Piece', 'Harry Potter', 'Other'];
const CARD_PRODUCTS = ['Single card', 'Booster pack', 'Booster box / display', 'Bundle / ETB', 'Precon deck', 'Collection box / tin', 'Other sealed'];

// Per ogni collezione: icona, campi specifici, campo "autore" (per ordinare) e riga di sottotitolo.
const TYPES = {
  libri: {
    label: 'Books', icon: ico('libri'), creator: 'author',
    fields: [
      { key: 'author', label: 'Author', wide: true },
      { key: 'publisher', label: 'Publisher' },
      { key: 'year', label: 'Year', type: 'number' },
      { key: 'series', label: 'Series' },
      { key: 'isbn', label: 'ISBN', code: true },
      { key: 'language', label: 'Language' },
      { key: 'pages', label: 'Pages', type: 'number' },
    ],
    sub: f => [f.author, f.year],
  },
  film: {
    label: 'Films', icon: ico('film'), creator: 'director',
    fields: [
      { key: 'director', label: 'Director', wide: true },
      { key: 'year', label: 'Year', type: 'number' },
      { key: 'format', label: 'Format', options: ['DVD', 'Blu-ray', '4K UHD', 'VHS', 'Digital', 'Other'] },
      { key: 'edition', label: 'Edition' },
      { key: 'barcode', label: 'Barcode', code: true },
      { key: 'duration', label: 'Runtime (min)', type: 'number' },
    ],
    sub: f => [f.format, f.director, f.year],
  },
  musica: {
    label: 'Music', icon: ico('musica'), creator: 'artist',
    fields: [
      { key: 'artist', label: 'Artist', wide: true },
      { key: 'year', label: 'Year', type: 'number' },
      { key: 'format', label: 'Format', options: ['Vinyl LP · 33⅓', 'Vinyl 7" · 45', 'Vinyl 12" · 45', 'Vinyl 78', 'CD', 'Cassette', 'Digital · FLAC', 'Digital · MP3', 'Digital · other', 'Box set', 'Other'] },
      { key: 'label', label: 'Label' },
      { key: 'catno', label: 'Catalog no.' },
      { key: 'pressing', label: 'Pressing / country' },
      { key: 'barcode', label: 'Barcode', code: true },
    ],
    sub: f => [f.artist, f.format, f.year],
  },
  fumetti: {
    label: 'Comics', icon: ico('fumetti'), creator: 'author',
    fields: [
      { key: 'series', label: 'Series', wide: true },
      { key: 'issue', label: 'Issue / volume' },
      { key: 'publisher', label: 'Publisher' },
      { key: 'author', label: 'Creators' },
      { key: 'year', label: 'Year', type: 'number' },
      { key: 'barcode', label: 'Barcode', code: true },
    ],
    sub: f => [f.series && f.issue ? `${f.series} #${f.issue}` : f.series, f.publisher],
  },
  manga: {
    label: 'Manga', icon: ico('manga'), creator: 'author',
    fields: [
      { key: 'series', label: 'Series', wide: true },
      { key: 'issue', label: 'Volume' },
      { key: 'author', label: 'Mangaka' },
      { key: 'publisher', label: 'Publisher' },
      { key: 'language', label: 'Language' },
      { key: 'edition', label: 'Edition', options: ['Regular', 'Variant', 'Limited', 'Box set', 'Deluxe', 'Other'] },
      { key: 'year', label: 'Year', type: 'number' },
      { key: 'isbn', label: 'ISBN / barcode', code: true },
    ],
    sub: f => [f.series && f.issue ? `${f.series} vol. ${f.issue}` : f.series, f.publisher],
  },
  riviste: {
    label: 'Magazines', icon: ico('riviste'), creator: 'magazine',
    fields: [
      { key: 'magazine', label: 'Magazine', wide: true },
      { key: 'issue', label: 'Issue no.' },
      { key: 'date', label: 'Issue date (e.g. 2024-03)' },
      { key: 'publisher', label: 'Publisher' },
      { key: 'language', label: 'Language' },
      { key: 'cover', label: 'Cover story', wide: true },
      { key: 'featured', label: 'Featured (architects, projects, authors…)', wide: true },
      { key: 'extras', label: 'Extras (supplements, posters, gadgets…)', wide: true },
      { key: 'issn', label: 'ISSN' },
      { key: 'barcode', label: 'Barcode', code: true },
    ],
    sub: f => [f.date, f.cover || f.featured, f.publisher],
  },
  carte: {
    label: 'Cards', icon: ico('carte'), creator: 'game',
    fields: [
      { key: 'game', label: 'Game', options: CARD_GAMES },
      { key: 'product', label: 'Product', options: CARD_PRODUCTS },
      { key: 'set', label: 'Set / expansion', wide: true },
      { key: 'number', label: 'Number' },
      { key: 'rarity', label: 'Rarity' },
      { key: 'finish', label: 'Finish', options: ['Normal', 'Foil / Holo', 'Reverse holo', 'Other'] },
      { key: 'edition', label: 'Edition', options: ['1st Edition', 'Unlimited', 'Limited', 'Other'] },
      { key: 'language', label: 'Language' },
      { key: 'year', label: 'Year', type: 'number' },
      { key: 'grade', label: 'Grade (e.g. PSA 10)', wide: true },
    ],
    sub: f => [f.product && f.product !== 'Single card' && f.product, f.game, f.set, f.number && '#' + f.number],
  },
  giochi: {
    label: 'Board games', icon: ico('giochi'), creator: 'designer',
    fields: [
      { key: 'publisher', label: 'Publisher' },
      { key: 'designer', label: 'Designer' },
      { key: 'artist', label: 'Artist' },
      { key: 'year', label: 'Year', type: 'number' },
      { key: 'edition', label: 'Edition' },
      { key: 'language', label: 'Language' },
      { key: 'kind', label: 'Type', options: ['Base game', 'Expansion', 'Accessory'] },
      { key: 'players', label: 'Players (e.g. 2-4)' },
      { key: 'bestplayers', label: 'Best with (BGG)' },
      { key: 'playtime', label: 'Play time (min, e.g. 60-90)' },
      { key: 'age', label: 'Minimum age' },
      { key: 'weight', label: 'Complexity (BGG, 1–5)' },
      { key: 'rating', label: 'BGG rating (1–10)' },
      { key: 'rank', label: 'BGG rank' },
      { key: 'barcode', label: 'Barcode', code: true },
      { key: 'categories', label: 'Categories', wide: true },
      { key: 'mechanics', label: 'Mechanics', wide: true },
      { key: 'description', label: 'Description', wide: true, area: true },
    ],
    sub: f => [f.publisher, f.players && f.players + ' players', f.year],
  },
  videogiochi: {
    label: 'Video games', icon: ico('videogiochi'), creator: 'developer',
    fields: [
      { key: 'platform', label: 'Platform', options: ['PlayStation 5', 'PlayStation 4', 'PlayStation 3', 'PlayStation 2', 'PlayStation', 'PSP', 'PS Vita',
        'Nintendo Switch 2', 'Nintendo Switch', 'Wii U', 'Wii', 'GameCube', 'Nintendo 64', 'SNES', 'NES', 'Game Boy', 'Game Boy Color', 'Game Boy Advance', 'Nintendo DS', 'Nintendo 3DS',
        'Xbox Series X|S', 'Xbox One', 'Xbox 360', 'Xbox', 'PC', 'Mac', 'Mega Drive', 'Saturn', 'Dreamcast', 'Other'] },
      { key: 'format', label: 'Format', options: ['Disc', 'Cartridge', 'Digital code', 'Digital (store)'] },
      { key: 'store', label: 'Store / account (digital)', options: ['', 'Steam', 'PlayStation Store', 'Nintendo eShop', 'Xbox Store', 'GOG', 'Epic Games', 'Other'] },
      { key: 'kind', label: 'Type', options: ['Game', 'Console', 'Accessory', 'Amiibo / figure'] },
      { key: 'completeness', label: 'Completeness', options: ['', 'Sealed', 'Complete in box (CIB)', 'Box + game', 'Loose (game only)'] },
      { key: 'region', label: 'Region', options: ['', 'PAL', 'NTSC-U (USA)', 'NTSC-J (Japan)', 'Region free'] },
      { key: 'edition', label: 'Edition' },
      { key: 'developer', label: 'Developer' },
      { key: 'publisher', label: 'Publisher' },
      { key: 'year', label: 'Year', type: 'number' },
      { key: 'series', label: 'Series' },
      { key: 'age', label: 'Age rating (e.g. PEGI 12)' },
      { key: 'modes', label: 'Modes' },
      { key: 'rating', label: 'IGDB rating (0–100)' },
      { key: 'barcode', label: 'Barcode', code: true },
      { key: 'genres', label: 'Genres', wide: true },
      { key: 'description', label: 'Description', wide: true, area: true },
    ],
    sub: f => [f.platform, /digital/i.test(f.format || '') ? (f.store || 'Digital') : f.completeness, f.year],
  },
};

const SPECIAL_TABS = {
  all: { label: 'All', icon: ico('all') },
  wishlist: { label: 'Wishlist', icon: ico('wish') },
  loans: { label: 'Loaned', icon: ico('loans') },
  sold: { label: 'Sold', icon: ico('sold') },
  gifts: { label: 'Gifts', icon: ico('gifts') },
};

/* ===================== Conversione dati salvati in italiano → inglese ===================== */

const VALUE_MAP = {
  condition: { 'Nuovo / sigillato': 'New / sealed', 'Come nuovo': 'Near mint', 'Ottimo': 'Excellent', 'Buono': 'Good', 'Discreto': 'Played', 'Rovinato': 'Damaged' },
  product: { 'Carta singola': 'Single card', 'Busta': 'Booster pack', 'Box / display': 'Booster box / display', 'Mazzo precostruito': 'Precon deck', 'Collezione / tin': 'Collection box / tin', 'Altro sigillato': 'Other sealed' },
  finish: { 'Normale': 'Normal', 'Altro': 'Other' },
  edition: { 'Altro': 'Other' },
  game: { 'Altro': 'Other' },
  format: { 'Altro': 'Other', '45 giri': 'Vinyl 7" · 45', '7" single': 'Vinyl 7" · 45', 'LP': 'Vinyl LP · 33⅓', 'Cassetta': 'Cassette' },
  kind: { 'Gioco base': 'Base game', 'Espansione': 'Expansion', 'Accessorio': 'Accessory' },
};
const NOTE_MAP = {
  'Numero incompleto negli screenshot di Collectr: completalo controllando la carta': 'Incomplete number in the Collectr screenshots: complete it by checking the card',
  'DA VERIFICARE: prezzo, rarità e finitura ricavati dal totale del portfolio (non visibili negli screenshot)': 'TO CHECK: price, rarity and finish worked out from the portfolio total (not visible in the screenshots)',
  'DA VERIFICARE: prezzo e finitura ricavati dal totale del portfolio (non visibili negli screenshot)': 'TO CHECK: price and finish worked out from the portfolio total (not visible in the screenshots)',
  'DA VERIFICARE: set, numero, finitura e prezzo non leggibili negli screenshot': 'TO CHECK: set, number, finish and price not readable in the screenshots',
};
function migrateItem(i) {
  if (VALUE_MAP.condition[i.condition]) i.condition = VALUE_MAP.condition[i.condition];
  if (NOTE_MAP[i.notes]) i.notes = NOTE_MAP[i.notes];
  const f = i.fields || {};
  for (const k of ['product', 'finish', 'edition', 'game', 'format', 'kind']) if (VALUE_MAP[k][f[k]]) f[k] = VALUE_MAP[k][f[k]];
  return i;
}

/* ===================== Portfolio ===================== */

// Ogni oggetto appartiene a un portfolio (es. "Personale", "Da rivendere").
let portfolios = JSON.parse(localStorage.getItem('portfolios') || 'null') || [{ id: 'personale', name: 'Personal' }];
let currentPortfolio = localStorage.getItem('portfolio') || 'tutti';
if (currentPortfolio !== 'tutti' && !portfolios.some(p => p.id === currentPortfolio)) currentPortfolio = 'tutti';
const savePortfolios = () => {
  const json = JSON.stringify(portfolios);
  if (localStorage.getItem('portfolios') !== json) { localStorage.setItem('portfolios', json); localStorage.setItem('pfAt', String(Date.now())); syncSoon(); }
};
// Avvisa la sincronizzazione che qualcosa è cambiato (se è attiva)
const syncSoon = () => { if (typeof Sync !== 'undefined') Sync.schedule(); };
// Un oggetto senza portfolio, o con un portfolio che non esiste più, sta nel primo della lista (il principale)
const pf = i => { const id = i.portfolio || 'personale'; return portfolios.some(p => p.id === id) ? id : portfolios[0].id; };
const pfName = id => (portfolios.find(p => p.id === id) || portfolios[0]).name;
// Portfolio per un oggetto nuovo: quello che stai guardando, altrimenti il principale
const newPf = () => currentPortfolio !== 'tutti' ? currentPortfolio : portfolios[0].id;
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
      const req = indexedDB.open('collezioni', 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('items')) db.createObjectStore('items', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('history')) db.createObjectStore('history', { keyPath: 'day' });   // valori giorno per giorno
      };
      req.onsuccess = () => { this.db = req.result; resolve(); };
      req.onerror = () => reject(req.error);
    });
  },
  tx(mode, fn, name = 'items') {
    return new Promise((resolve, reject) => {
      const t = this.db.transaction(name, mode);
      const store = t.objectStore(name);
      const out = fn(store);
      t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : undefined);
      t.onerror = () => reject(t.error);
    });
  },
  all() { return this.tx('readonly', s => s.getAll()); },
  put(item) { syncSoon(); return this.tx('readwrite', s => s.put(item)); },
  putMany(items) { syncSoon(); return this.tx('readwrite', s => { items.forEach(i => s.put(i)); }); },
  delete(id) { syncSoon(); return this.tx('readwrite', s => s.delete(id)); },
  clear() { return this.tx('readwrite', s => s.clear()); },
  allHistory() { return this.tx('readonly', s => s.getAll(), 'history'); },
  putDay(e) { return this.tx('readwrite', s => s.put(e), 'history'); },
  putDays(list) { return this.tx('readwrite', s => { list.forEach(e => s.put(e)); }, 'history'); },
};

/* ===================== Stato e utilità ===================== */

let items = [];
let currentTab = 'all';
let showWish = false;    // dentro ogni categoria: collezione oppure wishlist
const wishView = () => showWish && !['loans', 'sold', 'gifts'].includes(currentTab);
// Liste "da vedere / leggere / giocare": non sono possedute, con lo storico di quelle già fatte
const WANT = {
  film: { icon: ico('eye'), label: 'Want to watch', done: 'Watched', verb: 'watch', noun: ['film', 'films'] },
  libri: { icon: ico('read'), label: 'Want to read', done: 'Read', verb: 'read', noun: ['book', 'books'] },
  fumetti: { icon: ico('read'), label: 'Want to read', done: 'Read', verb: 'read', noun: ['comic', 'comics'] },
  manga: { icon: ico('read'), label: 'Want to read', done: 'Read', verb: 'read', noun: ['manga', 'manga'] },
  riviste: { icon: ico('read'), label: 'Want to read', done: 'Read', verb: 'read', noun: ['magazine', 'magazines'] },
  giochi: { icon: ico('giochi'), label: 'Want to play', done: 'Played', verb: 'play', noun: ['game', 'games'] },
  musica: { icon: ico('listen'), label: 'Want to listen', done: 'Listened', verb: 'listen to', noun: ['album', 'albums'] },
  videogiochi: { icon: ico('play'), label: 'Want to play', done: 'Played', verb: 'play', noun: ['game', 'games'] },
};
let showWant = false;
const wantView = () => showWant && !!WANT[currentTab];
let giftView = 'given';  // sezione Regali: regalati da me oppure ricevuti
// fuori dalla collezione: venduto oppure regalato a qualcuno
// (anche le liste "want": non fanno parte della collezione)
const gone = i => !!(i.sold || i.gifted || i.want);
const received = i => !!(i.giftIn || i.giftFrom);
let currentGame = '';    // filtro per gioco di carte ('' = tutti)
let editing = null;      // oggetto in modifica (null = nuovo)
let pendingPhoto;        // undefined = invariata, null = rimossa, stringa = nuova

const $ = sel => document.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const moneyText = n => (Number(n) || 0).toLocaleString('en-IE', { style: 'currency', currency: 'EUR' });
// Gli importi sono sempre avvolti in .money: in modalità privacy vengono sfocati
const money = n => `<span class="money">${moneyText(n)}</span>`;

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
    item.location, item.notes, item.loanedTo, item.giftFrom, item.giftTo, TYPES[item.type]?.label].join(' '));
}

/* ===================== Ricerca di una lista =====================
   Più nomi separati da ";" (o incollati uno per riga): si vedono tutte le carte della lista, e sopra quali mancano.
   Per ogni nome: tutte le parole → senza parole come "foil" o "alt" → nome in un'altra lingua, chiesto a Scryfall (Magic). */
const ListQ = (() => {
  const EXTRA = /^(foil|holo|reverse|alt|alternat\w*|promo|prerelease|special\w*|showcase|borderless|extended|art|fullart|full)$/;
  const SMALL = /^(di|del|dello|della|dei|degli|delle|dal|dalla|il|lo|la|i|gli|le|the|of|and|e|a|da|x\d+|\d+x)$/;
  const names = new Map();   // termine → nomi inglesi trovati online ([] = nessuno)
  const words = t => norm(t).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  let timer = 0, back = '', busy = false;
  const parse = q => { const l = [...new Map(q.split(/[;\n]/).map(t => t.replace(/^\s*(\d+\s*x\s+|[-•*]\s*)/i, '').trim()).filter(t => words(t).length).map(t => [norm(t), t])).values()]; return /[;\n]/.test(q) && l.length > 1 ? l : null; };
  function find(term, pool) {
    const w = words(term), hit = ws => ws.length ? pool.filter(({ t }) => ws.every(x => t.includes(x))) : [];
    let r = hit(w);
    if (!r.length) r = hit(w.filter(x => !EXTRA.test(x)));
    if (!r.length) { const n = names.get(norm(term)); if (n?.length) r = pool.filter(({ i }) => n.includes(norm(i.title))); }
    return r.map(x => x.i);
  }
  // ultima possibilità: solo l'inizio del nome ("Traumatize spider man" → Traumatize); si segnala come simile
  function near(term, p) {
    const w = words(term).filter(x => !EXTRA.test(x));
    for (let n = w.length - 1; n > 0; n--) { const h = w.slice(0, n); if (!h.some(x => x.length > 4)) break; const l = p.filter(({ i }) => { const t = words(i.title); return h.every(x => t.includes(x)); }); if (l.length) return l.map(x => x.i); }
    return [];
  }
  const pool = l => l.map(i => ({ i, t: searchText(i) }));
  // un nome alla volta (Scryfall chiede una pausa tra le richieste); l'elenco si aggiorna man mano
  async function online(terms) {
    if (busy) return;
    busy = true;
    for (const t of terms) {
      const k = norm(t); if (names.has(k)) continue;
      const w = words(t).filter(x => !EXTRA.test(x) && !SMALL.test(x)); let l = [];
      if (w.length) {
        try { l = [...new Set(((await SetsView.cj(`https://api.scryfall.com/cards/search?q=${encodeURIComponent('lang:any ' + w.join(' '))}`)).data || []).map(c => norm(c.name)))]; }
        catch { /* nessun risultato o niente rete */ }
        await new Promise(r => setTimeout(r, 100));
      }
      names.set(k, l); if (l.length) render();
    }
    busy = false; render();
  }
  // toglie dall'elenco ciò che non è nella lista e disegna il riepilogo
  function filter(list, q) {
    const el = $('#listq'), terms = parse(q);
    clearTimeout(timer);
    if (!terms) { el.hidden = !back; if (back) el.innerHTML = '<button type="button" class="btn sm" data-lqback>‹ Back to the list</button>'; return null; }
    back = '';
    const p = pool(list), keep = new Set(), miss = [], like = [];
    for (const t of terms) {
      let r = find(t, p);
      if (!r.length && names.has(norm(t)) && !names.get(norm(t)).length && (r = near(t, p)).length) like.push(`${t} → ${r[0].title}`);
      if (r.length) r.forEach(i => keep.add(i)); else miss.push(t);
    }
    const todo = miss.filter(t => !names.has(norm(t)));
    const rest = miss.length ? pool(items.filter(i => !gone(i))) : [];
    const where = t => { const i = find(t, rest)[0] || (names.has(norm(t)) && !names.get(norm(t)).length && near(t, rest)[0]); return !i ? '' : i.wishlist && !showWish ? '⭐ Wishlist' : !i.wishlist && showWish ? '📦 Collection' : !inPortfolio(i) ? `📁 ${pfName(pf(i))}` : i.type !== currentTab && TYPES[currentTab] ? TYPES[i.type]?.label || '' : 'filtered out'; };
    el.hidden = false;
    el.innerHTML = `<div class="lq-top">📋 <b>${terms.length - miss.length} of ${terms.length}</b> found${todo.length ? '<span class="lq-wait"> · checking other languages…</span>' : ''}</div>${like.length ? `<div class="lq-like">≈ Similar, check: ${like.map(esc).join(' · ')}</div>` : ''}${miss.length ? `<div class="lq-miss"><span>Not here:</span>${miss.map(t => { const w = where(t); return `<button type="button" class="fchip" data-lq="${esc(t)}">${esc(t)}${w ? ` · ${esc(w)}` : ''}</button>`; }).join('')}</div>` : ''}`;
    if (todo.length && !busy) timer = setTimeout(() => online(todo), 600);
    return list.filter(i => keep.has(i));
  }
  function bind() {
    $('#listq').addEventListener('click', e => {
      const s = $('#search'), b = e.target.closest('[data-lq]');
      if (b) { back = s.value; s.value = b.dataset.lq; render(); } else if (e.target.closest('[data-lqback]')) { s.value = back; render(); }
    });
    $('#search').addEventListener('input', () => { back = ''; });
    // elenco incollato, un nome per riga: la barra toglierebbe gli a capo
    $('#search').addEventListener('paste', e => {
      const t = e.clipboardData?.getData('text') || ''; if (!/\S\s*\n\s*\S/.test(t)) return;
      e.preventDefault(); const s = e.target;
      s.setRangeText(t.split(/\r?\n/).map(x => x.trim()).filter(Boolean).join('; '), s.selectionStart, s.selectionEnd, 'end'); s.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  return { parse, filter, bind };
})();

/* ===================== Elenco ===================== */

function tabFilter(tab) {
  if (tab === 'sold') return i => i.sold;
  if (tab === 'loans') return i => !!i.loanedTo && !gone(i);
  if (tab === 'gifts') return giftView === 'given' ? (i => i.gifted) : received;
  if (tab === 'all') return i => !gone(i) && !!i.wishlist === showWish;
  if (showWant && WANT[tab]) return i => i.type === tab && i.want && !i.sold && !i.gifted;
  return i => i.type === tab && !gone(i) && !!i.wishlist === showWish;
}

function renderPortfolioSelect() {
  $('#portfolio').innerHTML = `<option value="tutti">All portfolios</option>` +
    portfolios.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('') +
    `<option value="__manage">⚙️ Manage portfolios…</option>`;
  $('#portfolio').value = currentPortfolio;
}

function renderTabs() {
  const scope = items.filter(inPortfolio);
  const giftN = scope.filter(i => i.gifted || received(i)).length;
  const tabs = ['all', ...Object.keys(TYPES), 'loans', 'sold', ...(giftN || currentTab === 'gifts' ? ['gifts'] : [])];
  $('#tabs').innerHTML = tabs.map(k => {
    const d = TYPES[k] || SPECIAL_TABS[k];
    const n = k === 'gifts' ? giftN : scope.filter(tabFilter(k)).length;
    return `<button class="tab${k === currentTab ? ' active' : ''}" data-tab="${k}">${d.icon} ${esc(d.label)}<small>${n}</small></button>`;
  }).join('');
  // Collezione / Wishlist della categoria scelta
  const seg = $('#wishseg');
  seg.hidden = ['loans', 'sold'].includes(currentTab);
  if (currentTab === 'gifts') {
    const given = scope.filter(i => i.gifted).length, got = scope.filter(received).length;
    seg.innerHTML = `<button class="${giftView === 'given' ? 'on' : ''}" data-gift="given">${ico('gifts')} Given<small>${given}</small></button><button class="${giftView === 'received' ? 'on' : ''}" data-gift="received">${ico('gifts')} Received<small>${got}</small></button>`;
  } else if (!seg.hidden) {
    const inCat = i => !gone(i) && (currentTab === 'all' || i.type === currentTab);
    const own = scope.filter(i => inCat(i) && !i.wishlist).length, wish = scope.filter(i => inCat(i) && i.wishlist).length;
    const W = WANT[currentTab], wv = wantView();
    const wantN = W ? scope.filter(i => i.type === currentTab && i.want && !i.sold && !i.gifted && !i.doneAt).length : 0;
    seg.classList.toggle('three', !!W);
    seg.innerHTML = `<button class="${!showWish && !wv ? 'on' : ''}" data-wish="0">${ico('own')} Collection<small>${own}</small></button>` +
      (W ? `<button class="want${wv ? ' on' : ''}" data-want="1">${W.icon} ${W.label}<small>${wantN}</small></button>` : '') +
      `<button class="${showWish && !wv ? 'on' : ''}" data-wish="1">${ico('wish')} Wishlist<small>${wish}</small></button>`;
  }
}

const GAME_ORDER = ['magic', 'pokemon', 'yugioh', 'onepiece', 'digimon', 'hp', 'carte'];
const gameRank = i => { const k = colorKey(i); const r = GAME_ORDER.indexOf(k); return r < 0 ? 99 : r; };
const gameName = i => (i.type === 'carte' ? (i.fields?.game || 'Other') : '');

// Musica e film: filtri rapidi per supporto (vinile, CD, DVD, digitale…)
const FMT_GROUPS = {
  musica: [['Vinyl', /vinyl|^lp|^ep$|7"|12"|10"|78/i], ['CD', /^cd/i], ['Cassette', /cassette/i], ['Digital', /digital/i], ['Box set', /box/i]],
  videogiochi: [['PlayStation', /playstation|^ps/i], ['Nintendo', /nintendo|wii|gamecube|nes|game boy/i], ['Xbox', /xbox/i], ['PC', /^pc|^mac/i]],
  film: [['DVD', /^dvd/i], ['Blu-ray', /blu/i], ['4K UHD', /4k|uhd/i], ['VHS', /vhs/i], ['Digital', /digital/i]],
};
let currentFmt = '';
const fmtGroup = i => (FMT_GROUPS[i.type] || []).find(g => g[1].test((i.type === 'videogiochi' ? i.fields?.platform : i.fields?.format) || ''))?.[0] || 'Other';
function renderFormats(list) {
  const groups = FMT_GROUPS[currentTab];
  const counts = {};
  list.forEach(i => { const g = fmtGroup(i); counts[g] = (counts[g] || 0) + 1; });
  const shown = [...groups, ['Other']].filter(g => counts[g[0]]);
  if (currentFmt && !counts[currentFmt]) currentFmt = '';
  $('#games').hidden = shown.length < 2;
  $('#games').innerHTML = `<button class="tab${!currentFmt ? ' active' : ''}" data-fmt="">${currentTab === 'videogiochi' ? 'All platforms' : 'All formats'}<small>${list.length}</small></button>` +
    shown.map(([g]) => `<button class="tab${g === currentFmt ? ' active' : ''}" data-fmt="${esc(g)}">${esc(g)}<small>${counts[g]}</small></button>`).join('');
}

/* ---------- Riviste: filtro per testata e numeri mancanti (solo se li attivi per quella testata) ---------- */
let currentMag = '';
const magName = i => String(i.fields?.magazine || '').trim();
const magKey = i => norm(magName(i)) || '~';
const issueNo = i => Number(String(i.fields?.issue || '').match(/\d+/)?.[0]) || 0;
const magTrack = () => { try { return JSON.parse(localStorage.getItem('magTrack') || '{}') || {}; } catch { return {}; } };
// si salva con le impostazioni sincronizzate (come i portfolio): stessa scelta su tutti i dispositivi
function setMagTrack(k, v) {
  const all = magTrack();
  if (v) all[k] = v; else delete all[k];
  localStorage.setItem('magTrack', JSON.stringify(all));
  localStorage.setItem('pfAt', String(Date.now()));
  if (typeof syncSoon === 'function') syncSoon();
}
function renderMagChips(list) {
  const counts = {}, names = {};
  list.forEach(i => { const k = magKey(i); counts[k] = (counts[k] || 0) + 1; if (!names[k]) names[k] = magName(i) || 'No magazine name'; });
  const keys = Object.keys(counts).sort((a, b) => (a === '~') - (b === '~') || names[a].localeCompare(names[b]));
  if (currentMag && !counts[currentMag]) currentMag = '';
  $('#games').hidden = keys.length < 2 && !currentMag;
  $('#games').innerHTML = `<button class="tab${!currentMag ? ' active' : ''}" data-mag="">All magazines<small>${list.length}</small></button>` +
    keys.map(k => `<button class="tab${k === currentMag ? ' active' : ''}" data-mag="${esc(k)}">${esc(names[k])}<small>${counts[k]}</small></button>`).join('');
}
// riquadro della testata scelta: quanti numeri, da quale a quale, e i buchi se il controllo è acceso
function renderMagPanel() {
  const box = $('#magpanel');
  const show = currentTab === 'riviste' && currentMag && currentMag !== '~' && !wantView() && !wishView();
  box.hidden = !show;
  if (!show) { box.innerHTML = ''; return; }
  const all = items.filter(inPortfolio).filter(i => i.type === 'riviste' && magKey(i) === currentMag);
  const owned = all.filter(i => !gone(i) && !i.wishlist && !i.want);
  const nums = [...new Set(owned.map(issueNo).filter(Boolean))].sort((a, b) => a - b);
  const wished = new Set(all.filter(i => i.wishlist && !gone(i)).map(issueNo).filter(Boolean));
  const name = magName(all[0] || {}) || 'Magazine';
  const tr = magTrack()[currentMag];
  const head = `<div class="mp-head"><b>${esc(name)}</b><small>${owned.length} issue${owned.length === 1 ? '' : 's'}${nums.length ? ` · #${nums[0]}${nums.length > 1 ? `–${nums[nums.length - 1]}` : ''}` : ''}${owned.length > nums.length ? ` · ${owned.length - nums.length} without number` : ''}</small></div>`;
  const toggle = `<label class="check mp-on"><input type="checkbox" id="mp-on"${tr ? ' checked' : ''}> Track missing issues</label>`;
  if (!tr) { box.innerHTML = head + toggle + '<p class="hint">Off: no missing issues are shown for this magazine.</p>'; return; }
  const from = Number(tr.from) || nums[0] || 1, to = Number(tr.to) || nums[nums.length - 1] || from;
  const range = `<div class="mp-range"><label>From # <input id="mp-from" inputmode="numeric" value="${tr.from ? esc(tr.from) : ''}" placeholder="${nums[0] || 1}"></label><label>To # <input id="mp-to" inputmode="numeric" value="${tr.to ? esc(tr.to) : ''}" placeholder="${nums[nums.length - 1] ? `latest (${nums[nums.length - 1]})` : ''}"></label></div>`;
  // buchi tra i numeri posseduti dentro l'intervallo: piccoli → un numero per volta, grandi → una riga sola
  const have = nums.filter(n => n >= from && n <= to);
  const gaps = [];
  let prev = from - 1;
  for (const n of [...have, to + 1]) { if (n - prev > 1) gaps.push([prev + 1, n - 1]); prev = n; }
  const missing = gaps.reduce((t, [a, b]) => t + b - a + 1, 0);
  const one = n => wished.has(n) ? `<span class="mp-x wished" title="In your wishlist">★ #${n}</span>` : `<button type="button" class="mp-x" data-magwish="${n}" title="Add to wishlist">#${n}</button>`;
  const chips = gaps.map(([a, b]) => b - a < 12 ? Array.from({ length: b - a + 1 }, (_, k) => one(a + k)).join('') : `<span class="mp-x big">#${a}–${b} · ${b - a + 1} issues</span>`).join('');
  box.innerHTML = head + toggle + range + (from > to ? '<p class="hint">“From” is after “To”.</p>' : missing
    ? `<div class="lbl">Missing ${missing} of ${to - from + 1} · #${from}–${to}</div><div class="mp-miss">${chips}</div><p class="hint">Tap a number to add it to your wishlist.</p>`
    : `<p class="hint">🎉 No gaps from #${from} to #${to}.</p>`);
}
function magWish(n) {
  const all = items.filter(i => i.type === 'riviste' && magKey(i) === currentMag);
  const src = [...all].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
  const f = src?.fields || {};
  showWish = false; showWant = false;
  openItem(null);
  const form = $('#item-form');
  form.type.value = 'riviste'; renderTypeFields('riviste', { magazine: f.magazine, publisher: f.publisher, language: f.language, issn: f.issn, issue: String(n) });
  form.title.value = `${f.magazine || ''} #${n}`.trim();
  form.wishlist.checked = true; listVal = 'wish'; listUI();
  formAtOpen = '';
}

function renderGames(list) {
  if (currentTab === 'riviste') { renderMagChips(list); return; }
  if (FMT_GROUPS[currentTab]) { renderFormats(list); return; }
  const counts = {};
  list.filter(i => i.type === 'carte').forEach(i => { counts[gameName(i)] = (counts[gameName(i)] || 0) + 1; });
  const games = Object.keys(counts).sort((a, b) => gameRank({ type: 'carte', fields: { game: a } }) - gameRank({ type: 'carte', fields: { game: b } }));
  if (currentGame && !counts[currentGame]) currentGame = '';
  $('#games').hidden = !games.length || (games.length < 2 && !games.some(g => ['Magic', 'Pokémon', 'Yu-Gi-Oh!'].includes(g)));
  $('#games').innerHTML = `<button class="tab${!currentGame ? ' active' : ''}" data-game="">All games<small>${list.length}</small></button>` +
    `<button class="tab sets-btn" data-sets>${ico('sets')} Sets</button>` +
    (counts.Magic ? `<button class="tab sets-btn" data-decks>${ico('decks')} Decks</button>` : '') +
    games.map(g => {
      const key = colorKey({ type: 'carte', fields: { game: g } });
      return `<button class="tab game${g === currentGame ? ' active' : ''}" data-game="${esc(g)}" data-g="${key}">${GAME_ICONS[key] || ico('carte')} ${esc(g)}<small>${counts[g]}</small></button>`;
    }).join('');
}

/* Ordine: il menu dice per cosa, la freccia accanto il verso (ricordato per ogni voce). [verso iniziale, ↑, ↓] */
const SORT_DIR = { set: [1, 'A–Z, 1–99', 'Z–A, 99–1'], value: [-1, 'Lowest', 'Highest'], updated: [-1, 'Oldest', 'Newest'], title: [1, 'A–Z', 'Z–A'], creator: [1, 'A–Z', 'Z–A'], year: [-1, 'Oldest', 'Newest'] };
let sortDirs = {};
try { sortDirs = JSON.parse(localStorage.getItem('sortDir') || '{}') || {}; } catch { }
const sortDir = by => sortDirs[by] || SORT_DIR[by]?.[0] || 1;
// Freccia quasi quadrata, su un'altezza di 100: L braccio, w spessore, g gambo
function arrowSVG(up) {
  const L = 71.8, w = 14.7, g = 14.6, k = Math.SQRT1_2, a = L * k, r = x => +x.toFixed(1);
  const half = [[a, a], [a - w * k, a + w * k], [g / 2, g / 2 + w / k], [g / 2, 100]];
  const pts = [[0, 0], ...half, ...half.slice().reverse().map(([x, y]) => [-x, y])].map(q => q.map(r).join()).join(' ');
  return `<svg class="arr" viewBox="-54 -4 108 108" aria-hidden="true"><polygon points="${pts}"${up ? '' : ' transform="rotate(180 0 50)"'}/></svg>`;
}
function sortDirUI() {
  const by = $('#sort').value, b = $('#sort-dir'), d = SORT_DIR[by];
  b.hidden = !d;
  if (!d) return;
  const up = sortDir(by) > 0;
  b.innerHTML = arrowSVG(up);
  b.setAttribute('aria-label', `${up ? d[1] : d[2]} first. Tap to reverse`);
}
function flipSort() {
  const by = $('#sort').value;
  sortDirs[by] = -sortDir(by);
  localStorage.setItem('sortDir', JSON.stringify(sortDirs));
  render();
  const d = SORT_DIR[by];
  toast(`${$('#sort').selectedOptions[0].text}: ${(sortDirs[by] > 0 ? d[1] : d[2])}${/–/.test(d[1]) ? '' : ' first'}`, 1400);
}
// Le voci vecchie avevano il verso nel nome (setDesc, valueAsc, yearAsc)
function loadSort() {
  const old = { setAsc: ['set', 1], setDesc: ['set', -1], valueAsc: ['value', 1], yearAsc: ['year', 1] }[localStorage.getItem('sort')];
  if (old) {
    localStorage.setItem('sort', old[0]); sortDirs[old[0]] = old[1];
    localStorage.setItem('sortDir', JSON.stringify(sortDirs));
  }
  $('#sort').value = localStorage.getItem('sort') || 'game';
}

// Anno di un oggetto; per le carte è l'anno di uscita del set
const sortYear = i => Number(i.fields?.year) || Number(String(SetsView.dateOf(i) || '').slice(0, 4)) || null;
// Le voci che nella categoria aperta non ordinerebbero nulla non si vedono (la scelta resta ricordata per le altre)
function sortOptions() {
  const cards = currentTab === 'carte', other = !!TYPES[currentTab] && !cards;
  const off = { value: valuesHidden(), creator: cards, set: other };
  for (const [k, no] of Object.entries(off)) { const o = $(`#sort option[value="${k}"]`); o.hidden = o.disabled = no; }
  const want = localStorage.getItem('sort') || 'game';
  $('#sort').value = off[want] ? 'game' : want;
  sortDirUI();
}

function sorted(list) {
  let by = $('#sort').value;
  if (by === 'value' && valuesHidden()) by = 'game';   // l'ordine per valore rivelerebbe le carte più care
  const dir = sortDir(by);
  const name = (a, b) => norm(a.title).localeCompare(norm(b.title), 'en');
  // Numero nel set: "013/198" → 13, "LOB-EN001" → 1, "OP15-045" → 45 (senza numero in fondo)
  const setNo = i => { const m = String(i.fields?.number || '').split('/')[0].match(/(\d+)\D*$/); return m ? Number(m[1]) : null; };
  // chi non ha il dato va in fondo in tutti e due i versi
  const by1 = (get, cmp = (x, y) => x - y) => (a, b) => { const x = get(a), y = get(b); return (x == null) - (y == null) || (x == null ? 0 : dir * cmp(x, y)); };
  const text = (x, y) => x.localeCompare(y, 'en');
  const no = by1(setNo), creator = by1(i => (i.type === 'carte' ? null : norm(i.fields?.[TYPES[i.type]?.creator]) || null), text);
  const worth = by1(i => (i.value == null || i.value === '' ? null : i.value * (i.quantity || 1))), year = by1(i => sortYear(i)), day = by1(i => SetsView.dateOf(i), text);
  const inSet = (a, b) => text(norm(a.fields?.set), norm(b.fields?.set)) || (setNo(a) ?? 1e9) - (setNo(b) ?? 1e9);
  const cmp = {
    set: (a, b) => gameRank(a) - gameRank(b) || by1(i => norm(i.fields?.set) || null, text)(a, b) || no(a, b)
      || String(a.fields?.number || '').localeCompare(String(b.fields?.number || ''), 'en', { numeric: true }) || name(a, b),
    updated: (a, b) => dir * ((a.updatedAt || 0) - (b.updatedAt || 0)),
    title: (a, b) => dir * name(a, b),
    creator: (a, b) => creator(a, b) || name(a, b),
    game: (a, b) => gameRank(a) - gameRank(b) || (b.value || 0) * (b.quantity || 1) - (a.value || 0) * (a.quantity || 1),
    year: (a, b) => year(a, b) || day(a, b) || inSet(a, b) || name(a, b),
    value: worth,
  }[by];
  return [...list].sort(cmp);
}

function render() {
  renderAll();
  Explore.update(ListQ.parse($('#search').value) ? '' : $('#search').value);   // sotto l'elenco: i risultati online
}
function renderAll() {
  applyPrivacy();
  renderTabs();
  const q = norm($('#search').value);
  const words = q.split(/\s+/).filter(Boolean);
  let list = items.filter(inPortfolio).filter(tabFilter(currentTab));
  renderGames(list);
  if (currentGame) list = list.filter(i => gameName(i) === currentGame);
  if (currentFmt && FMT_GROUPS[currentTab]) list = list.filter(i => fmtGroup(i) === currentFmt);
  if (currentMag && currentTab === 'riviste') list = list.filter(i => magKey(i) === currentMag);
  renderMagPanel();
  Wish.renderBar(list);
  list = Wish.filter(list);
  const inList = ListQ.filter(list, $('#search').value);
  if (inList) list = inList;
  else if (words.length) list = list.filter(i => { const t = searchText(i); return words.every(w => t.includes(w)); });
  sortOptions();
  if ($('#sort').value === 'year') SetsView.loadDates(list, render);
  list = sorted(list);
  // una sola testata e ordine predefinito: i numeri dal più recente
  if (currentMag && currentTab === 'riviste' && $('#sort').value === 'game') list = [...list].sort((a, b) => issueNo(b) - issueNo(a));

  const qty = list.reduce((s, i) => s + (Number(i.quantity) || 1), 0);
  $('#count').innerHTML = `<span>${list.length} ${list.length === 1 ? 'item' : 'items'} ·</span> <span>${qty} ${qty === 1 ? 'copy' : 'copies'}</span>`;
  $('#empty').hidden = list.length > 0;

  scheduleSnapshot();
  if (currentTab === 'gifts') { renderGifts(list); return; }
  if (wantView()) { renderWant(list); return; }
  $('#list').classList.remove('glist', 'wlist');
  renderHero(list);
  navList = list.map(i => i.id);
  const trend = trendStart(list);
  const byYear = $('#sort').value === 'year';   // ordinando per anno, sotto le carte si legge l'anno del set

  $('#list').innerHTML = list.map(i => {
    const def = TYPES[i.type] || { icon: '❔', label: '' };
    const f = i.fields || {};
    const q = Number(i.quantity) || 1;
    const g = colorKey(i);
    const img = i.photo || i.imageUrl;
    const thumb = img
      ? `<img src="${esc(img)}" alt="" loading="lazy" decoding="async">`
      : `<div class="ph">
          <div class="ph-game">${esc(i.type === 'carte' ? (f.game || 'Cards') : def.label)}</div>
          <div class="ph-icon">${GAME_ICONS[g] || def.icon}</div>
          <div class="ph-title">${esc(i.title)}</div>
          <div class="ph-set">${esc([f.set, f.number].filter(Boolean).join(' · '))}</div>
        </div>`;
    const left = [], right = [];
    if (q > 1) left.push(`<span class="pill qty">×${q}</span>`);
    let trendChip = '';
    const t0 = trend.get(i.id), tv = Number(i.value);
    if (i.wishlist && t0 > 0 && tv > 0 && !gone(i)) {   // solo wishlist: per le carte possedute la variazione è nella scheda
      const pct = (tv - t0) / t0 * 100;
      if (Math.abs(pct) >= 0.5) trendChip = `<span class="trend ${pct > 0 ? 'up' : 'down'} wishc" title="Change · ${rangeKey}">${pct > 0 ? '▲' : '▼'} ${Math.abs(pct) < 10 ? Math.abs(pct).toFixed(1) : Math.round(Math.abs(pct))}%</span>`;
    }
    if (/foil|holo|reverse/i.test(f.finish || '')) right.push('<span class="pill foil">✦ Foil</span>');
    if (f.grade) right.push(`<span class="pill grade">${esc(f.grade)}</span>`);
    if (!i.photo && i.imageUrl && i.imageExact === false) left.push('<span class="pill approx" title="Similar image: same card, maybe a different print">≈</span>');

    const badges = [];
    if (!TYPES[currentTab] && i.type !== 'carte') badges.push(`<span class="badge">${def.icon} ${esc(def.label)}</span>`);
    if (i.wishlist && !wishView()) badges.push(`<span class="badge wish">${ico('wish')} Wanted</span>`);
    if (WANT[i.type] && (i.doneAt || i.rating)) badges.push(`<span class="badge seen">✓ ${i.rating ? '★'.repeat(i.rating) : esc(WANT[i.type].done)}</span>`);
    if (i.loanedTo) badges.push(`<span class="badge loan">${ico('loans')} ${esc(i.loanedTo)}</span>`);
    if (i.gifted) badges.push(`<span class="badge gift">${ico('gifts')} ${esc(i.giftTo || 'Gifted')}</span>`);
    else if (received(i)) badges.push(`<span class="badge got">${ico('gifts')} ${esc(i.giftFrom || 'Gift')}</span>`);
    if (currentPortfolio === 'tutti' && portfolios.length > 1) badges.push(`<span class="badge pf">${esc(pfName(pf(i)))}</span>`);
    if (i.sold) badges.push(`<span class="badge sold">${ico('sold')} Sold</span>`);
    if (/TO CHECK|incomplete|DA VERIFICARE|incomplet/i.test(i.notes || '')) badges.push('<span class="badge check">⚠ To check</span>');

    let price;
    if (i.gifted && !i.sold) {
      price = `<span class="val">${i.giftValue != null ? money(i.giftValue) : '—'}</span>`;
    } else if (i.sold) {
      price = `<span class="val">${i.soldPrice != null ? money(i.soldPrice) : '—'}</span>`;
      if (i.soldPrice != null && i.paid != null) price += gainHTML(i.soldPrice - i.paid * q, i.paid * q);
    } else if (i.value != null && i.value !== '') {
      price = `<span class="val">${money(i.value * q)}</span>${trendChip}`;
      if (i.paid != null) price += gainHTML((i.value - i.paid) * q, i.paid * q);
    } else {
      price = NO_VALUE[i.type] ? '' : '<span class="val none">no value</span>';
    }

    return `<button class="item${i.wishlist && !gone(i) ? ' wish' : ''}" data-id="${esc(i.id)}" data-g="${g}">
      <div class="thumb${/foil|holo|reverse/i.test(f.finish || '') ? ' foilfx' : ''}">
        ${left.length ? `<div class="corner l">${left.join('')}</div>` : ''}
        ${right.length ? `<div class="corner r">${right.join('')}</div>` : ''}
        ${thumb}
        ${Wish.pill(i)}
      </div>
      <div class="info">
        <div class="t">${esc(i.title)}</div>
        <div class="s">${esc(byYear && i.type === 'carte' && sortYear(i) ? [sortYear(i), f.set, f.number && '#' + f.number].filter(Boolean).join(' · ') : subtitle(i))}</div>
        <div class="price">${price}${badges.join('')}</div>
      </div>
    </button>`;
  }).join('');
  Wish.decorate();
  Wish.banner();
  Wish.record();
}

/* ---------- 🎁 Regali: dati e ricevuti, per anno ---------- */
const giftYear = d => String(d || '').slice(0, 4);
const giftWhen = d => {
  const s = String(d || '');
  if (/^\d{4}$/.test(s)) return s;
  const m = s.match(/^(\d{4})-(\d{2})/);
  return m ? `${new Date(Number(m[1]), Number(m[2]) - 1, 1).toLocaleString('en-GB', { month: 'short' })} ${m[1]}` : '';
};
// "quando" di un regalo: un anno (2019) oppure una data (2019/12/25)
const readGiftDate = v => { const t = String(v || '').trim(); return /^\d{4}$/.test(t) ? t : readDate(t); };
/* ---------- 👀 Da vedere / leggere / giocare, con lo storico ---------- */
const stars = n => n ? '★'.repeat(n) + '☆'.repeat(5 - n) : '';
const doneWhen = d => { const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
function renderWant(list) {
  const W = WANT[currentTab];
  const todo = list.filter(i => !i.doneAt).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const done = list.filter(i => i.doneAt).sort((a, b) => String(b.doneAt).localeCompare(String(a.doneAt)));
  const n = k => `${k} ${W.noun[k === 1 ? 0 : 1]}`;
  $('#count').textContent = `${n(todo.length)} to ${W.verb} · ${done.length} ${W.done.toLowerCase()}`;
  $('#empty').hidden = list.length > 0;
  // quanto tempo (film) o quante pagine (libri) ti aspettano
  const mins = currentTab === 'film' ? todo.reduce((s, i) => s + (Number(i.fields?.duration) || 0), 0) : 0;
  const pages = ['libri', 'fumetti', 'manga'].includes(currentTab) ? todo.reduce((s, i) => s + (Number(i.fields?.pages) || 0), 0) : 0;
  const month = today().slice(0, 7);
  const added = todo.filter(i => i.createdAt && new Date(i.createdAt).toISOString().slice(0, 7) === month).length;
  const doneYear = done.filter(i => String(i.doneAt).slice(0, 4) === month.slice(0, 4)).length;
  $('#hero').hidden = false;
  $('#hero').classList.remove('clickable');
  $('#hero').innerHTML = `${heroIcon()}<div class="hero-label">${W.icon} ${W.label}</div>
    <div class="hero-value">${n(todo.length)}</div>
    <div class="hero-row">${mins ? `<span class="chip">about <b>${Math.floor(mins / 60)} h ${mins % 60} min</b> to watch</span>` : ''}${pages ? `<span class="chip">about <b>${pages.toLocaleString('en-GB')}</b> pages</span>` : ''}${added ? `<span class="chip"><b>${added}</b> added this month</span>` : ''}<span class="chip"><b>${doneYear}</b> ${W.done.toLowerCase()} in ${month.slice(0, 4)}</span></div>`;
  navList = [...todo, ...done].map(i => i.id);
  const extra = i => [i.type === 'film' && i.fields?.duration ? `${i.fields.duration} min` : '', ['libri', 'fumetti', 'manga'].includes(i.type) && i.fields?.pages ? `${i.fields.pages} pages` : ''].filter(Boolean);
  const row = (i, isDone) => {
    const img = i.photo || i.imageUrl;
    const sub = [...TYPES[i.type].sub(i.fields || {}).filter(x => x && !/^(DVD|Blu-ray|4K UHD|VHS|Digital|Other)$/.test(x)), ...extra(i)].join(' · ');
    return `<div class="wrow${isDone ? ' done' : ''}" data-id="${esc(i.id)}">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<span class="wph">${TYPES[i.type].icon}</span>`}
      <span class="t"><b>${esc(i.title)}</b><small>${esc(sub)}</small>${isDone ? `<small class="when">${esc(W.done)} ${esc(doneWhen(i.doneAt))}${i.rating ? ` · <span class="stars">${stars(i.rating)}</span>` : ''}</small>` : i.wantWhy ? `<small class="why">💬 ${esc(i.wantWhy)}</small>` : ''}</span>
      ${isDone ? '' : `<button type="button" class="wdone" data-done="${esc(i.id)}">✓ ${esc(W.done)}</button>`}</div>`;
  };
  $('#list').classList.remove('glist');
  $('#list').classList.add('wlist');
  $('#list').innerHTML = todo.map(i => row(i, false)).join('') +
    (done.length ? `<div class="gyear">✓ ${esc(W.done)} <span>${done.length}</span></div>` + done.map(i => row(i, true)).join('') : '');
}
// "✓ Watched": voto facoltativo, poi resta nello storico oppure passa in wishlist / collezione
let doneItem = null, doneStars = 0;
function openDone(item) {
  const W = WANT[item.type];
  doneItem = item; doneStars = item.rating || 0;
  $('#done-title').textContent = `✓ ${W.done} “${item.title}”`;
  $('#done-own').textContent = `📦 I own it now · move to Collection`;
  $('#done-wish').textContent = `⭐ Move to Wishlist (I want to buy it)`;
  doneStarsUI();
  $('#dlg-done').showModal();
}
function doneStarsUI() { document.querySelectorAll('#done-stars button').forEach((b, k) => b.classList.toggle('on', k < doneStars)); }
async function finishDone(where) {
  const it = doneItem;
  if (!it) return;
  const W = WANT[it.type];
  const item = { ...it, doneAt: it.doneAt || today(), rating: doneStars || undefined, updatedAt: Date.now() };
  if (where === 'wish') Object.assign(item, { want: undefined, wishlist: true });
  if (where === 'own') Object.assign(item, { want: undefined, wishlist: false });
  await DB.put(item);
  items[items.findIndex(i => i.id === item.id)] = item;
  $('#dlg-done').close();
  doneItem = null;
  render();
  toast(where === 'wish' ? `${item.title}: ${W.done.toLowerCase()}, now in your wishlist` : where === 'own' ? `${item.title}: ${W.done.toLowerCase()}, now in your collection` : `${item.title}: ${W.done.toLowerCase()} ✓`);
}

function renderGifts(list) {
  const given = giftView === 'given';
  const when = i => given ? i.giftDate : i.giftInDate;
  const who = i => given ? i.giftTo : i.giftFrom;
  const val = i => given ? (i.giftValue ?? (Number(i.value) || 0) * (Number(i.quantity) || 1)) : (Number(i.value) || 0) * (Number(i.quantity) || 1);
  list = [...list].sort((a, b) => String(when(b) || '').localeCompare(String(when(a) || '')) || norm(a.title).localeCompare(norm(b.title)));
  const total = list.reduce((s, i) => s + (Number(val(i)) || 0), 0);
  const people = new Set(list.map(i => norm(who(i))).filter(Boolean)).size;
  const years = list.map(i => giftYear(when(i))).filter(Boolean).sort();
  $('#hero').hidden = false;
  $('#hero').classList.remove('clickable');
  $('#hero').innerHTML = `${heroIcon()}<div class="hero-label">${given ? 'Value given' : 'Value received'} · ${esc(heroWhere())}</div>
    <div class="hero-value" data-reveal>${money(total)}</div>
    <div class="hero-row"><span class="chip"><b>${list.length}</b> ${list.length === 1 ? 'gift' : 'gifts'}</span>${people ? `<span class="chip"><b>${people}</b> ${people === 1 ? 'person' : 'people'}</span>` : ''}${years.length ? `<span class="chip">since <b>${years[0]}</b></span>` : ''}</div>`;
  const groups = new Map();
  for (const i of list) { const y = giftYear(when(i)) || 'No date'; if (!groups.has(y)) groups.set(y, []); groups.get(y).push(i); }
  $('#list').classList.add('glist');
  $('#list').innerHTML = [...groups].map(([y, l]) => {
    const sum = l.reduce((s, i) => s + (Number(val(i)) || 0), 0);
    return `<div class="gyear">${esc(y)} <span>${l.length} ${l.length === 1 ? 'gift' : 'gifts'} · ${money(sum)}</span></div>` + l.map(i => {
      const img = i.photo || i.imageUrl;
      const def = TYPES[i.type] || { icon: '❔' };
      const line = `${given ? '→' : '←'} ${who(i) || 'someone'}${giftWhen(when(i)) ? ' · ' + giftWhen(when(i)) : ''}`;
      return `<button class="gitem" data-id="${esc(i.id)}">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<span class="gph">${def.icon}</span>`}
        <span class="t"><b>${esc(i.title)}</b><small>${esc(line)}</small></span>
        <span class="v">${money(val(i))}<small>${given && i.giftValue != null ? 'that day' : 'today'}</small></span></button>`;
    }).join('');
  }).join('');
}

const GAME_ICONS = { magic: ico('magic'), pokemon: ico('pokemon'), yugioh: ico('yugioh'), onepiece: ico('onepiece'), digimon: ico('digimon'), hp: ico('hp') };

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

// Valore di ogni oggetto all'inizio del periodo scelto (1W, 1M…): storico per la collezione, registro per la wishlist
function trendStart(list) {
  const first = new Map();
  const n = RANGES[rangeKey], from = isFinite(n) ? dayAdd(today(), -n) : '';
  for (const i of list) {
    if (!i.wishlist || gone(i)) continue;
    const s = Wish.series(i), k = s.findIndex(e => e.day >= from);
    const e = k < 0 ? null : s[Math.max(0, k - 1)];
    if (e && e.day < today()) first.set(i.id, e.v); else first.delete(i.id);
  }
  return first;
}

/* ---------- Scorrere da una scheda all'altra ---------- */
let navList = [];
let formAtOpen = '';
function navStep(dir) {
  if (!editing) return;
  const k = navList.indexOf(editing.id);
  const id = navList[k + dir];
  if (k < 0 || !id) return;
  const dirty = JSON.stringify(readForm()) !== formAtOpen || pendingPhoto !== undefined;
  if (dirty && !confirm('Discard the changes to this card?')) return;
  const body = $('#dlg-item .dlg-body');
  openItem(items.find(i => i.id === id));
  body.scrollTop = 0;
  const card = $('#dlg-item');
  card.classList.remove('nav-l', 'nav-r'); void card.offsetWidth; card.classList.add(dir > 0 ? 'nav-r' : 'nav-l');
}
function navUI() {
  const k = editing ? navList.indexOf(editing.id) : -1;
  $('#item-nav').hidden = k < 0 || navList.length < 2;
  if (k < 0) return;
  $('#nav-prev').disabled = k === 0;
  $('#nav-next').disabled = k === navList.length - 1;
  $('#nav-pos').textContent = `${k + 1} / ${navList.length}`;
}

function gainHTML(diff, base) {
  const pct = base > 0 ? ` (${diff >= 0 ? '+' : ''}${Math.round(diff / base * 100)}%)` : '';
  return `<span class="gain money ${diff >= 0 ? 'pos' : 'neg'}">${diff >= 0 ? '+' : ''}${money(diff)}${pct}</span>`;
}

const HERO_ICONS = {
  all: '<path d="M3 10.5h18v8.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M3 10.5V9a4.5 4.5 0 0 1 4.5-4.5h9A4.5 4.5 0 0 1 21 9v1.5"/><path d="M3 13.5h7.5M13.5 13.5H21M7.5 4.5v6M16.5 4.5v6"/><rect x="10.5" y="12" width="3" height="4" rx=".6"/><path d="M19.5 1.5v2M18.5 2.5h2M4 2v1.6M3.2 2.8h1.6"/>',
  libri: '<path d="M3 5.5c3-1.3 6-1.1 9 .8v13c-3-1.9-6-2.1-9-.8z"/><path d="M21 5.5c-3-1.3-6-1.1-9 .8v13c3-1.9 6-2.1 9-.8z"/><path d="M5.5 9c1.6-.4 3.2-.2 4.7.5M5.5 12c1.6-.4 3.2-.2 4.7.5M13.8 9.5c1.5-.7 3.1-.9 4.7-.5"/>',
  film: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="6.6" r="2.1"/><circle cx="12" cy="17.4" r="2.1"/><circle cx="6.6" cy="12" r="2.1"/><circle cx="17.4" cy="12" r="2.1"/><path d="M12 21h9"/>',
  musica: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="3.3"/><circle cx="12" cy="12" r=".7"/><path d="M5.05 9.47A7.4 7.4 0 0 1 10.08 4.85 M7.15 9.20A5.6 5.6 0 0 1 9.63 6.92 M18.95 14.53A7.4 7.4 0 0 1 13.92 19.15 M16.85 14.80A5.6 5.6 0 0 1 14.37 17.08"/>',
  fumetti: '<path d="M7.51 16.02A9.19 6.75 0 1 1 12.08 16.87L6.3 19.4z"/>',
  manga: '<path d="M2.8 12.2h18.4c0 4.4-4.1 7.8-9.2 7.8s-9.2-3.4-9.2-7.8z"/><path d="M9 20l.5 1.5h5l.5-1.5"/><path d="M4.6 12.2c.6-2.9 3.7-4.7 7.4-4.7s6.8 1.8 7.4 4.7"/><path d="M8 10.2l.8-.4M10.8 9.2l.9-.1M7.2 15.2c2.8 1 6.8 1 9.6 0"/><path d="M12.6 10.4L21.8 3.2M14.8 11.4l7.9-6.4"/>',
  carte: '<defs><rect id="hc-c" x="7.6" y="3.5" width="8.8" height="13" rx="1.3"/><mask id="hc-a"><rect x="-5" y="-5" width="34" height="34" fill="#fff"/><use href="#hc-c" fill="#000"/><use href="#hc-c" fill="#000" transform="rotate(26 12 21)"/></mask><mask id="hc-b"><rect x="-5" y="-5" width="34" height="34" fill="#fff"/><use href="#hc-c" fill="#000" transform="rotate(26 12 21)"/></mask></defs><use href="#hc-c" transform="rotate(-26 12 21)" mask="url(#hc-a)"/><use href="#hc-c" mask="url(#hc-b)"/><g transform="rotate(26 12 21)"><use href="#hc-c"/><path d="M12 7.6l1.7 2.4-1.7 2.4-1.7-2.4z"/></g>',
  giochi: '<g transform="translate(-.6 3.6) scale(.72)" stroke-width="1.53"><path d="M12 2.8l8.2 4.6v9.2L12 21.2l-8.2-4.6V7.4z"/><path d="M3.8 7.4L12 12l8.2-4.6M12 12v9.2"/><ellipse cx="12" cy="7.4" rx="1.3" ry=".75"/><circle cx="6.3" cy="11.2" r=".8"/><circle cx="9.5" cy="17.2" r=".8"/><circle cx="18" cy="10.9" r=".8"/><circle cx="16" cy="14.3" r=".8"/><circle cx="14" cy="17.6" r=".8"/></g><circle cx="18.6" cy="6.6" r="2.3"/><path d="M17 9.3h3.2M17.4 9.6c-.1 3.4-1.1 6-2.6 8h7.6c-1.5-2-2.5-4.6-2.6-8"/><path d="M14.2 17.6h8.8a.5.5 0 0 1 .5.5v1.4a.5.5 0 0 1-.5.5h-8.8a.5.5 0 0 1-.5-.5v-1.4a.5.5 0 0 1 .5-.5z"/>',
  riviste: '<rect x="5" y="2.8" width="14" height="18.4" rx="1.4"/><path d="M7.8 6.4h8.4M7.8 9.6h3.6M7.8 12.4h3.6M7.8 15.2h3.6M7.8 18h8.4"/><rect x="13" y="9.6" width="3.2" height="5.6" rx=".5"/>',
  videogiochi: '<path d="M7.2 7.5h9.6a5 5 0 0 1 4.8 6.3l-.9 3.4a2.3 2.3 0 0 1-3.9 1l-2.1-2.4H9.3l-2.1 2.4a2.3 2.3 0 0 1-3.9-1l-.9-3.4a5 5 0 0 1 4.8-6.3z"/><path d="M7.5 10.2v3.6M5.7 12h3.6"/><circle cx="15.6" cy="10.8" r=".8"/><circle cx="17.6" cy="12.8" r=".8"/>',
  // Handshake: from Lucide (lucide.dev), ISC License, Copyright (c) Lucide Icons and Contributors
  loans: '<path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/>',
  sold: '<defs><mask id="hp-0"><rect x="-5" y="-5" width="34" height="34" fill="#fff"/><ellipse cx="8.9" cy="6.9" rx="2.85" ry="1.4" transform="rotate(-16 8.9 6.9)" fill="#000"/><ellipse cx="15.3" cy="6.6" rx="2.75" ry="1.4" transform="rotate(22 15.3 6.6)" fill="#000"/><ellipse cx="11.6" cy="8.3" rx="2.95" ry="1.4" transform="rotate(3 11.6 8.3)" fill="#000"/></mask><mask id="hp-1"><rect x="-5" y="-5" width="34" height="34" fill="#fff"/><ellipse cx="15.3" cy="6.6" rx="2.75" ry="1.4" transform="rotate(22 15.3 6.6)" fill="#000"/><ellipse cx="11.6" cy="8.3" rx="2.95" ry="1.4" transform="rotate(3 11.6 8.3)" fill="#000"/></mask><mask id="hp-2"><rect x="-5" y="-5" width="34" height="34" fill="#fff"/><ellipse cx="11.6" cy="8.3" rx="2.95" ry="1.4" transform="rotate(3 11.6 8.3)" fill="#000"/></mask><mask id="hp-r"><rect x="-5" y="-5" width="34" height="34" fill="#fff"/><ellipse cx="12.4" cy="5.7" rx="2.6500000000000004" ry="1.35" transform="rotate(10 12.4 5.7)" fill="#000"/><ellipse cx="8.9" cy="6.9" rx="2.85" ry="1.4" transform="rotate(-16 8.9 6.9)" fill="#000"/><ellipse cx="15.3" cy="6.6" rx="2.75" ry="1.4" transform="rotate(22 15.3 6.6)" fill="#000"/><ellipse cx="11.6" cy="8.3" rx="2.95" ry="1.4" transform="rotate(3 11.6 8.3)" fill="#000"/></mask><mask id="hp-b"><rect x="-5" y="-5" width="34" height="34" fill="#fff"/><path d="M15.2 19.6v1.4a3.4 1.5 0 0 0 6.8 0v-1.4a3.4 1.5 0 0 0-6.8 0z" fill="#000"/></mask></defs><g mask="url(#hp-0)"><ellipse cx="12.4" cy="5.7" rx="2.2" ry="0.9" transform="rotate(10 12.4 5.7)"/></g><g mask="url(#hp-1)"><ellipse cx="8.9" cy="6.9" rx="2.4" ry="0.95" transform="rotate(-16 8.9 6.9)"/></g><g mask="url(#hp-2)"><ellipse cx="15.3" cy="6.6" rx="2.3" ry="0.95" transform="rotate(22 15.3 6.6)"/></g><ellipse cx="11.6" cy="8.3" rx="2.5" ry="0.95" transform="rotate(3 11.6 8.3)"/><path d="M5.4 9.4a6.6 2 0 0 1 13.2 0" mask="url(#hp-r)"/><g mask="url(#hp-b)"><path d="M5.4 9.4a6.6 2 0 0 0 13.2 0"/><path d="M5.9 10.6c-1.7 1.4-3.5 3.7-3.5 6.4 0 3 2.6 4.6 5.6 4.6h8c3 0 5.6-1.6 5.6-4.6 0-2.7-1.8-5-3.5-6.4"/><path d="M6.4 12.2c3.7 1 7.5 1 11.2 0"/><path d="M15.7 12.8l1.1 3M15.7 12.8l-.7 3.2"/></g><ellipse cx="18.6" cy="21" rx="3" ry="1.1"/><path d="M15.6 21v-1.3M21.6 21v-1.3"/><ellipse cx="18.9" cy="19.6" rx="3" ry="1.1" transform="rotate(-6 18.9 19.6)"/><path d="M3.6 3.2v2M2.6 4.2h2M20.6 2.2v1.6M19.8 3h1.6"/>',
  gifts: '<rect x="3.5" y="9" width="17" height="11.5" rx="1"/><path d="M2.5 9h19v3.5h-19zM12 9v11.5M12 9c-2-4-6.5-4.5-6.5-2S9 9 12 9zM12 9c2-4 6.5-4.5 6.5-2S15 9 12 9z"/>',
};
const NO_VALUE = { film: ['film', 'films'], videogiochi: ['game', 'games'] };
const heroWhere = () => {
  const cat = TYPES[currentTab]?.label || { all: 'All categories', loans: 'Loaned out', gifts: 'Gifts' }[currentTab] || '';
  return [cat, currentGame, currentPortfolio === 'tutti' ? '' : pfName(currentPortfolio)].filter(Boolean).join(' · ');
};
const heroIcon = () => HERO_ICONS[currentTab] ? `<svg class="hero-ico" viewBox="0 0 24 24" aria-hidden="true">${HERO_ICONS[currentTab]}</svg>` : '';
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
  const label = wishView() ? 'Wishlist value' : isSold ? 'Total sold' : 'Collection value';
  const where = heroWhere();
  if (NO_VALUE[currentTab] && !isSold && !wishView() && !total) {
    const fam = {}; list.forEach(i => { const g = fmtGroup(i); fam[g] = (fam[g] || 0) + 1; });
    const dig = list.filter(i => /digital/i.test(i.fields?.format || '')).length;
    $('#hero').hidden = !items.length; $('#hero').classList.remove('clickable');
    $('#hero').innerHTML = `${heroIcon()}<div class="hero-label">${esc(heroWhere())}</div>
      <div class="hero-value">${list.length} <span class="hero-unit">${NO_VALUE[currentTab][list.length === 1 ? 0 : 1]}</span></div>
      <div class="hero-row">${(FMT_GROUPS[currentTab].concat([['Other']])).filter(g => fam[g[0]] && g[0] !== 'Digital').map(([g]) => `<span class="chip"><b>${fam[g]}</b> ${esc(g)}</span>`).join('')}
        <span class="chip"><b>${list.length - dig}</b> physical · <b>${dig}</b> digital</span></div>`;
    return;
  }
  const trend = isSold ? { svg: '', delta: '' } : wishView() ? wishHeroTrend(list) : heroTrend(list);
  $('#hero').hidden = !items.length;
  $('#hero').classList.toggle('clickable', !isSold && !wishView());
  $('#hero').innerHTML = `${heroIcon()}${trend.svg}
    <div class="hero-label">${esc(label)}${where ? ' · ' + esc(where) : ''}</div>
    <div class="hero-value" data-reveal>${money(total)}${!isSold && !wishView() ? '<span class="hero-more">›</span>' : ''}</div>
    ${trend.delta ? `<div class="hero-delta" data-reveal>${trend.delta}</div>` : ''}
    <div class="hero-row">
      <span class="chip"><b>${list.length}</b> ${list.length === 1 ? 'item' : 'items'}</span>
      <span class="chip"><b>${pieces}</b> ${pieces === 1 ? 'copy' : 'copies'}</span>
      ${withCost.length ? `<span class="chip">${isSold ? 'Profit' : 'Potential profit'} <b class="money ${gain >= 0 ? 'pos' : 'neg'}">${gain >= 0 ? '+' : ''}${money(gain)}</b></span>` : ''}
      ${top && top.value ? `<span class="chip money">Top: <b>${esc(top.title)}</b> ${money(top.value)}</span>` : ''}
    </div>`;
}

/* ===================== Scheda oggetto ===================== */

function renderTypeFields(type, values = {}) {
  const def = TYPES[type];
  // carte: niente regali (ricevuti o fatti) e prestiti (restano visibili solo se una carta li ha già)
  const cards = type === 'carte';
  $('#fs-giftin').hidden = cards && !editing?.giftIn;
  $('#fs-loan').hidden = cards && !editing?.loanedTo;
  $('#fs-giftout').hidden = cards && !editing?.gifted;
  $('#type-fields').innerHTML = def.fields.map(f => {
    const v = values[f.key] ?? '';
    const name = `f_${f.key}`;
    let input;
    if (f.options) {
      const opts = f.options.includes(v) || !v ? f.options : [v, ...f.options];
      input = `<select name="${name}"><option value="">—</option>${opts.map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    } else if (f.area) {
      input = `<textarea name="${name}" rows="4">${esc(v)}</textarea>`;
    } else {
      input = `<input name="${name}" value="${esc(v)}"${f.type === 'number' ? ' type="number" inputmode="numeric"' : ''}${f.code ? ' inputmode="numeric"' : ''}>`;
    }
    return `<label class="${f.wide ? 'wide' : ''}">${esc(f.label)} ${input}</label>`;
  }).join('') +
    // giochi da tavolo: i dati vengono da BoardGameGeek, che chiede il logo "Powered by BGG" con il link al sito
    (type === 'giochi' && (editing?.bggId || values.weight) ? `<div class="wide bgg-credit">Data from BoardGameGeek ${BGG_BADGE(editing?.bggId ? `https://boardgamegeek.com/boardgame/${encodeURIComponent(editing.bggId)}` : undefined)}</div>` : '') +
    // videogiochi trovati su IGDB: fonte con link alla pagina del gioco
    (type === 'videogiochi' && /^https:\/\/www\.igdb\.com\//.test(editing?.igdbUrl || '') ? `<div class="wide bgg-credit">Data from <a href="${esc(editing.igdbUrl)}" target="_blank" rel="noopener">IGDB.com</a></div>` : '');
}

// Carte: l'anno è quello di uscita del set e si compila da solo. Si salva sulla carta solo se lo cambi a mano
function autoYear() {
  const x = $('#item-form').elements.f_year;
  if (!x || !editing || $('#type-select').value !== 'carte' || x.value) return;
  const y = sortYear({ ...editing, fields: { ...editing.fields, year: undefined } });
  if (y) x.value = x.dataset.auto = String(y);
  else SetsView.loadDates([editing], autoYear);
}

// "Change cover": libri, fumetti, manga, film e musica (edizioni online o foto tua)
const coverBtn = () => { $('#photo-cover').hidden = !Lookup.coverTypes.includes($('#type-select').value); };
function showPhoto(src) {
  const img = $('#photo-preview');
  img.hidden = !src;
  img.src = src || '';
  $('#photo-remove').hidden = !src;
  showFoil();
}
// Bollino foil sull'immagine della scheda
function showFoil() {
  const fin = $('#item-form').elements['f_finish']?.value || '';
  const on = /foil|holo|reverse/i.test(fin) && !$('#photo-preview').hidden;
  $('#pv-wrap').classList.toggle('foilfx', on);
  $('#pv-foil').hidden = !on;
  $('#pv-foil').textContent = /reverse/i.test(fin) ? '✧ Reverse' : '✦ Foil';
}

function openItem(item) {
  editing = item || null;
  pendingPhoto = undefined;
  const form = $('#item-form');
  form.reset();
  const type = item?.type || (TYPES[currentTab] ? currentTab : 'libri');
  $('#item-title').textContent = item ? 'Edit' : 'New entry';
  form.type.value = type;
  form.portfolio.innerHTML = portfolios.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
  form.portfolio.value = item ? pf(item) : (currentPortfolio !== 'tutti' ? currentPortfolio : portfolios[0].id);
  renderTypeFields(type, item?.fields);
  autoYear();
  if (item) {
    form.title.value = item.title || '';
    form.condition.value = item.condition || '';
    form.quantity.value = item.quantity ?? 1;
    form.value.value = item.value ?? '';
    form.paid.value = item.paid ?? '';
    form.paidDate.value = showDate(item.paidDate);
    form.location.value = item.location || '';
    form.tags.value = (item.tags || []).join(', ');
    form.wishlist.checked = !!item.wishlist;
    listVal = item.want ? 'want' : item.wishlist ? 'wish' : 'own';
    form.wantWhy.value = item.wantWhy || '';
    form.doneAt.value = showDate(item.doneAt);
    form.rating.value = item.rating || '';
    form.loanedTo.value = item.loanedTo || '';
    form.loanedDate.value = showDate(item.loanedDate);
    form.notes.value = item.notes || '';
    form.sold.checked = !!item.sold;
    form.giftIn.checked = received(item);
    form.giftFrom.value = item.giftFrom || '';
    form.giftInDate.value = showDate(item.giftInDate);
    form.gifted.checked = !!item.gifted;
    form.giftTo.value = item.giftTo || '';
    form.giftDate.value = showDate(item.giftDate);
    form.soldPrice.value = item.soldPrice ?? '';
    form.soldDate.value = showDate(item.soldDate);
  } else {
    form.wishlist.checked = wishView();
    listVal = wantView() ? 'want' : wishView() ? 'wish' : 'own';
    form.rating.value = '';
  }
  giftUI();
  listUI();
  showPhoto(item?.photo || item?.imageUrl);
  updateProfit();
  renderItemMarket(item);
  // carta senza prezzi di mercato (es. aggiunta da un set) o con prezzi vecchi: li prende adesso
  if (item?.type === 'carte' && CardImages.refOf(item) && !gone(item) && (!item.market || Date.now() - (item.market.at || 0) > 20 * 3600e3)) priceOne(item);
  Wish.renderSheet(item);
  Grade.renderSheet(item);
  CardAttrs.render(item);
  Where.render(item);
  Lookup.show(!item);
  coverBtn();
  $('#btn-delete').hidden = !item;
  $('#add-version').hidden = !(item?.type === 'carte' && !item.wishlist && !gone(item) && !jpAllHoloItem(item));
  navUI();
  formAtOpen = item ? JSON.stringify(readForm()) : '';
  $('#locations').innerHTML = [...new Set(items.map(i => i.location).filter(Boolean))].map(l => `<option value="${esc(l)}">`).join('');
  $('#dlg-item').showModal();
  if (!item) ($('#lk-q') || form.title).focus();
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
    return `${label}: <b class="money ${diff >= 0 ? 'pos' : 'neg'}">${diff >= 0 ? '+' : ''}${money(diff)}${pct}</b>`;
  };
  let html = '';
  if (paid == null) html = '';
  else if (f.sold.checked && soldPrice != null) html = line('Profit on sale', soldPrice - paid * qty, paid * qty);
  else if (value != null) html = line('Potential profit', (value - paid) * qty, paid * qty) + (qty > 1 ? ` <span class="hint">on ${qty} copies</span>` : '');
  box.innerHTML = html;
  box.hidden = !html;
}

// campi del regalo attivi solo con la casella spuntata
let listVal = 'own';
function listUI() {
  const f = $('#item-form'), W = WANT[f.type.value];
  $('#list-f').hidden = !W;
  $('#wish-check').hidden = !!W;
  $('#seen-fs').hidden = !W;
  if (!W) return;
  if (!['own', 'want', 'wish'].includes(listVal)) listVal = 'own';
  $('#list-want').innerHTML = `${W.icon} ${W.label}`;
  document.querySelectorAll('#list-seg [data-list]').forEach(b => b.classList.toggle('on', b.dataset.list === listVal));
  f.wishlist.checked = listVal === 'wish';
  $('#want-why').hidden = listVal !== 'want';
  $('#want-why-l').textContent = `Why I want to ${W.verb} it`;
  $('#seen-legend').textContent = `✓ ${W.done}`;
  $('#seen-when-l').firstChild.textContent = `${W.done} on `;
  document.querySelectorAll('#rate-stars button').forEach((b, k) => b.classList.toggle('on', k < Number(f.rating.value || 0)));
}
function giftUI() {
  const f = $('#item-form');
  for (const [box, sel] of [['giftIn', '#gift-in-f'], ['gifted', '#gift-out-f']]) {
    const on = f[box].checked;
    $(sel).classList.toggle('off', !on);
    $(sel).querySelectorAll('input').forEach(x => { x.disabled = !on; });
  }
}

function readForm() {
  const form = $('#item-form');
  const type = form.type.value;
  const fields = {};
  for (const f of TYPES[type].fields) {
    const v = form[`f_${f.key}`].value.trim();
    if (v && v !== form[`f_${f.key}`].dataset.auto) fields[f.key] = f.type === 'number' ? Number(v) : v;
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
    paidDate: readDate(form.paidDate.value),
    location: form.location.value.trim(),
    tags: form.tags.value.split(',').map(t => t.trim()).filter(Boolean),
    wishlist: WANT[type] ? listVal === 'wish' : form.wishlist.checked,
    want: (WANT[type] && listVal === 'want') || undefined,
    wantWhy: WANT[type] && listVal === 'want' ? form.wantWhy.value.trim() || undefined : undefined,
    doneAt: WANT[type] ? readDate(form.doneAt.value) || undefined : undefined,
    rating: WANT[type] ? Number(form.rating.value) || undefined : undefined,
    loanedTo: form.loanedTo.value.trim(),
    loanedDate: readDate(form.loanedDate.value),
    notes: form.notes.value.trim(),
    portfolio: form.portfolio.value,
    sold: form.sold.checked,
    soldPrice: num(form.soldPrice.value),
    soldDate: readDate(form.soldDate.value) || (form.sold.checked ? today() : ''),
    giftIn: form.giftIn.checked || undefined,
    giftFrom: form.giftIn.checked ? form.giftFrom.value.trim() : '',
    giftInDate: form.giftIn.checked ? readGiftDate(form.giftInDate.value) : '',
    gifted: form.gifted.checked || undefined,
    giftTo: form.gifted.checked ? form.giftTo.value.trim() : '',
    giftDate: form.gifted.checked ? (readGiftDate(form.giftDate.value) || today()) : '',
  };
}

function findDuplicate(data, exceptId) {
  const code = Object.entries(data.fields).find(([k]) => TYPES[data.type].fields.find(f => f.key === k)?.code)?.[1];
  return items.find(i => i.id !== exceptId && i.type === data.type && (
    (code && Object.values(i.fields || {}).includes(code)) ||
    (norm(i.title) === norm(data.title) && subtitle(i) === subtitle(data))
  ));
}

/* ---------- Copie della stessa carta in versioni diverse (normale, foil, reverse) ----------
   Ogni versione è una voce a sé: finitura, prezzo e quantità propri. */
const FINISH = { N: ['Normal', 'Normal'], F: ['✦ Foil', 'Foil / Holo'], R: ['✧ Reverse', 'Reverse holo'] };
const finKey = v => { const f = typeof v === 'string' ? v : v?.fields?.finish || ''; return /reverse/i.test(f) ? 'R' : /foil|holo/i.test(f) ? 'F' : 'N'; };
const sameCard = (a, b) => a.type === b.type && norm(a.title) === norm(b.title) && ['game', 'set', 'number', 'language'].every(k => norm(a.fields?.[k]) === norm(b.fields?.[k]));
// Aggiunge una copia nella versione scelta: aumenta la voce che c'è già, altrimenti ne crea una dalla stessa carta
async function addVersion(base, fk, list) {
  const now = Date.now();
  const pool = (list || items.filter(i => sameCard(i, base) && pf(i) === pf(base))).filter(i => !i.wishlist && !gone(i) && finKey(i) === fk);
  let it = pool[0];
  if (it) { it.quantity = (Number(it.quantity) || 1) + 1; it.updatedAt = now; }
  else {
    it = { id: uid(), createdAt: now, updatedAt: now, type: base.type, title: base.title, quantity: 1, wishlist: false, sold: false, location: '', loanedTo: '', loanedDate: '',
      portfolio: pf(base), condition: '', value: null, fields: { ...base.fields, finish: FINISH[fk][1] } };
    for (const k of ['imageUrl', 'imageExact', 'photo', 'noAutoImage', 'sref', 'pref']) if (base[k] !== undefined) it[k] = base[k];
    items.push(it);
  }
  await DB.put(it);
  if (!it.market) await priceOne(it);
  return it;
}
// Finestra con poche scelte grandi: restituisce il valore scelto, null se si annulla
function askChoice(title, text, options) {
  return new Promise(res => {
    const d = $('#dlg-choice'); let v = null;
    $('#choice-title').textContent = title; $('#choice-text').textContent = text;
    $('#choice-body').innerHTML = options.map(([k, l, sub]) => `<button type="button" class="copy-row" data-choice="${esc(k)}"><span class="cr-main"><b>${esc(l)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="cr-go">›</span></button>`).join('');
    $('#choice-body').onclick = e => { const b = e.target.closest('[data-choice]'); if (b) { v = b.dataset.choice; d.close(); } };
    d.addEventListener('close', () => res(v), { once: true });
    d.showModal();
  });
}
async function askVersion() {
  const it = editing;
  if (!it) return;
  const have = finKey(it), all = colorKey(it) === 'pokemon' ? ['N', 'F', 'R'] : ['N', 'F'];
  const fk = await askChoice('Add another version', `${it.title}: which version is the new copy?`, all.filter(k => k !== have).map(k => [k, FINISH[k][0], 'Saved as its own copy, with its own price']));
  if (!fk) return;
  await addVersion(it, fk);
  render();
  toast(`${FINISH[fk][0]} copy of ${it.title} added`);
}

async function saveItem(e) {
  e.preventDefault();
  const bad = ['paidDate', 'loanedDate', 'soldDate'].find(n => { const v = e.target[n].value.trim(); return v && !readDate(v); });
  if (bad) { toast('Please write dates as yyyy/mm/dd, e.g. 2026/12/09'); e.target[bad].focus(); return; }
  const badGift = ['giftInDate', 'giftDate'].find(n => { const v = e.target[n].value.trim(); return v && !readGiftDate(v); });
  if (badGift) { toast('Write the gift date as a year (2024) or a date (2024/12/25)'); e.target[badGift].focus(); return; }
  const data = readForm();
  if (!data.title) return;
  if (!editing) {
    const dup = findDuplicate(data);
    if (dup && !confirm(`Heads up: you already have "${dup.title}"${dup.wishlist ? ' in your wishlist' : ''}. Add it anyway?`)) return;
  }
  const now = Date.now();
  // Più copie in una voce e versione cambiata: vale per una sola copia o per tutte?
  let split = null;
  const finChanged = !!editing && data.type === 'carte' && finKey(editing) !== finKey(data);
  if (editing && data.type === 'carte' && editing.type === 'carte' && data.quantity > 1 && !data.sold && !data.gifted && !editing.wishlist && !data.wishlist) {
    const old = editing.fields || {}, was = [], is = [];
    if (finChanged) { was.push(FINISH[finKey(editing)][0]); is.push(FINISH[finKey(data)][0]); }
    if (old.language && data.fields.language && old.language !== data.fields.language) { was.push(old.language); is.push(data.fields.language); }
    if (editing.condition && data.condition && editing.condition !== data.condition) { was.push(editing.condition); is.push(data.condition); }
    if (is.length) {
      const n = data.quantity, rest = n - 1;
      const c = await askChoice(`You have ${n} copies`, `Change ${was.join(', ')} → ${is.join(', ')} on:`, [
        ['one', 'Just 1 copy', `The other ${rest === 1 ? 'one stays' : rest + ' stay'} ${was.join(', ')}`], ['all', `All ${n} copies`, `Every copy becomes ${is.join(', ')}`]]);
      if (!c) return;
      if (c === 'one') split = { ...editing, quantity: rest, updatedAt: now };
    }
  }
  const item = { ...(editing || { id: uid(), createdAt: now }), ...data, updatedAt: now };
  // controllo della condizione appena fatto; se poi la condizione cambia a mano, la stima non vale più
  const chk = Grade.take(editing?.id);
  if (chk) item.check = chk.check; else if (editing?.check && editing.condition !== data.condition) item.check = undefined;
  if (split) { item.id = uid(); item.createdAt = now; item.quantity = 1; item.scanfp = undefined; }
  // dati trovati con la ricerca online (immagine, riferimento della carta…)
  // in modifica c'è solo se hai usato "Change cover"
  const lk = Lookup.extra();
  if (lk) { const { _autoValue, ...rest } = lk; Object.assign(item, rest); lk._auto = _autoValue; }
  // Un valore scritto a mano non viene più sovrascritto dai prezzi di mercato (svuotalo per tornare automatico)
  if (!editing ? data.value != null : data.value !== (editing.value ?? null)) item.valueManual = data.value != null || undefined;
  // cambiata la finitura: il prezzo automatico va cercato di nuovo (foil e normale hanno prezzi diversi)
  if (finChanged && data.value === (editing.value ?? null)) { if (split) item.valueManual = undefined; if (!item.valueManual) item.market = undefined; }
  if (lk && lk._auto != null && data.value === lk._auto) item.valueManual = undefined;   // prezzo di mercato trovato: resta automatico
  // regalo ricevuto senza prezzo d'acquisto: conta come pagato 0
  if (item.giftIn && item.paid == null) item.paid = 0;
  // regalato: si tiene il valore di quel giorno (non cambia più con il mercato)
  if (item.gifted && (!editing?.gifted || item.giftValue == null)) item.giftValue = item.value != null ? Math.round(Number(item.value) * (Number(item.quantity) || 1) * 100) / 100 : undefined;
  if (!item.gifted) item.giftValue = undefined;
  // copertina online scelta (e nessuna foto nuova): sostituisce la foto vecchia
  if (lk?.imageUrl && pendingPhoto === undefined) item.photo = undefined;
  if (pendingPhoto !== undefined) {
    item.photo = pendingPhoto || undefined;
    if (pendingPhoto === null) { item.imageUrl = undefined; item.imageExact = undefined; item.noAutoImage = true; }
    else item.noAutoImage = undefined;
  }
  // Se cambiano nome, set o numero, l'immagine automatica va cercata di nuovo
  const keyOf = i => [i.title, i.fields?.game, i.fields?.set, i.fields?.number].join('|');
  if (editing && keyOf(editing) !== keyOf(item) && !item.photo && !lk?.imageUrl) { item.imageUrl = undefined; item.noAutoImage = undefined; }
  if (split) { await DB.put(split); items[items.findIndex(i => i.id === split.id)] = split; }
  await DB.put(item);
  const idx = items.findIndex(i => i.id === item.id);
  if (idx >= 0) items[idx] = item; else items.push(item);
  if (chk?.scale && !split) rescaleHistory(item.id, chk.scale);   // la carta era così anche prima: niente perdita finta nel grafico
  $('#dlg-item').close();
  render();
  if (!editing) playTreasure(false, item.want ? 'soft' : item.wishlist ? 'star' : 'treasure');
  toast(editing ? (item.gifted && !editing.gifted ? `🎁 Gift to ${item.giftTo || 'someone'} saved` : 'Changes saved') : 'Added to collection');
  if (needsImage(item)) autoImage(item);
  else if (item.type === 'carte' && CardImages.refOf(item) && !item.market) priceOne(item);
  // storico prezzi dei giorni passati subito, non alla prossima apertura
  if (item.type === 'carte' && counted(item)) setTimeout(() => backfillHistory().catch(() => {}), 1500);
}

// 🔊 Il suono di MAGPIE quando aggiungi qualcosa alla collezione (si spegne nel Menu → Notifications)
// collezione: Treasure · wishlist: Star · liste "want to": Soft
const SOUNDS = {};
function playTreasure(always, kind = 'treasure') {
  if (!always && localStorage.getItem('sound:add') === '0') return;
  try { const a = SOUNDS[kind] || (SOUNDS[kind] = new Audio(`sounds/magpie-${kind}.mp3`)); a.currentTime = 0; a.play().catch(() => {}); } catch { }
}

async function deleteItem() {
  if (!editing || !confirm(`Delete "${editing.title}"?`)) return;
  await DB.delete(editing.id);
  if (typeof Sync !== 'undefined') Sync.markDeleted(editing.id);
  items = items.filter(i => i.id !== editing.id);
  $('#dlg-item').close();
  render();
  toast('Deleted');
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
  const owned = scope.filter(i => !i.wishlist && !gone(i));
  const sold = scope.filter(i => i.sold);
  const value = owned.reduce((s, i) => s + (Number(i.value) || 0) * qty(i), 0);
  const spent = owned.reduce((s, i) => s + (Number(i.paid) || 0) * qty(i), 0);
  const ownedWithCost = owned.filter(i => i.paid != null);
  const potential = ownedWithCost.reduce((s, i) => s + ((Number(i.value) || 0) - Number(i.paid)) * qty(i), 0);
  const cashed = sold.reduce((s, i) => s + (Number(i.soldPrice) || 0), 0);
  const realized = sold.filter(i => i.soldPrice != null && i.paid != null)
    .reduce((s, i) => s + Number(i.soldPrice) - Number(i.paid) * qty(i), 0);
  const signed = n => `<b class="money ${n >= 0 ? 'pos' : 'neg'}">${n >= 0 ? '+' : ''}${money(n)}</b>`;
  const per = Object.entries(TYPES).map(([k, d]) => {
    const n = owned.filter(i => i.type === k).length;
    return n ? `<div class="stat"><b>${n}</b><span>${d.icon} ${esc(d.label)}</span></div>` : '';
  }).join('');
  $('#stats-title').textContent = '📊 Summary: ' + (currentPortfolio === 'tutti' ? 'all portfolios' : pfName(currentPortfolio));
  $('#stats').innerHTML = `<div class="stats">
    <div class="stat"><b>${owned.length}</b><span>Items</span></div>
    <div class="stat"><b>${owned.reduce((s, i) => s + qty(i), 0)}</b><span>Copies</span></div>
    <div class="stat"><b>${money(value)}</b><span>Current estimated value</span></div>
    <div class="stat"><b>${money(spent)}</b><span>Total spent</span></div>
    <div class="stat">${signed(potential)}<span>Potential profit (on items with a purchase price)</span></div>
    <div class="stat"><b>${money(cashed)}</b><span>${ico('sold')} Earned from ${sold.length} ${sold.length === 1 ? 'sale' : 'sales'}</span></div>
    <div class="stat">${signed(realized)}<span>Realized profit on sales</span></div>
    ${per}
    <div class="stat"><b>${scope.filter(i => i.wishlist && !gone(i)).length}</b><span>${ico('wish')} Wishlist</span></div>
    <div class="stat"><b>${scope.filter(i => i.loanedTo && !gone(i)).length}</b><span>${ico('loans')} Loaned out</span></div>
    <div class="stat"><b>${scope.filter(i => i.gifted).length}</b><span>${ico('gifts')} Given as gifts</span></div>
    <div class="stat"><b>${scope.filter(received).length}</b><span>${ico('gifts')} Received as gifts</span></div>
  </div>`;
  $('#mh-sum').innerHTML = `<span class="k">${currentPortfolio === 'tutti' ? 'YOUR COLLECTION' : esc(pfName(currentPortfolio)).toUpperCase()}</span>
    <span class="v">${money(value)}</span>
    <span class="r"><span><b>${owned.length}</b> items</span><span><b>${scope.filter(i => i.wishlist && !gone(i)).length}</b> wishlist</span><span><b>${scope.filter(i => i.want && !i.sold && !i.gifted).length}</b> want to</span>${ownedWithCost.length ? `<span>${signed(potential)} profit</span>` : ''}</span>
    <span class="more">See all statistics ›</span>`;
  renderMenuHome();
}

/* Menu a pagine: home con le categorie, ogni categoria apre la sua pagina */
function menuGo(page) {
  document.querySelectorAll('#dlg-menu .mpage').forEach(s => { s.hidden = s.dataset.mpage !== page; });
  $('#dlg-menu .dlg-body').scrollTop = 0;
  if (page === 'home') renderMenuHome();
  if (typeof Magpie !== 'undefined') Magpie.menuPage(page);   // riga e pagina del nido della gazza
}
function renderMenuHome() {
  const on = '<span class="ok">●</span> ', off = '<span class="off">●</span> ';
  const u = typeof Sync !== 'undefined' && Sync.user();
  const last = Number(localStorage.getItem('sync:lastSync')) || 0;
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };
  const bk = Number(localStorage.getItem('backupAt')) || 0;
  $('#ms-account').innerHTML = !u ? `${off}Not signed in · sign in to sync and back up`
    : `${on}${last ? 'Synced ' + ago(last) : 'Signed in'}${bk ? ' · backup checked ' + new Date(bk).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''}`;
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const sound = localStorage.getItem('sound:add') === '0' ? 'sound off' : 'Treasure sound';
  $('#ms-notify').innerHTML = (u && perm === 'granted' ? `${on}On on this device` : perm === 'denied' ? `${off}Blocked in the browser` : `${off}Off on this device`) + ' · ' + sound;
  $('#ms-prices').textContent = `Daily update ${autoPricesOn() ? 'on' : 'off'} · card images · CardTrader`;
  $('#ms-pf').textContent = portfolios.map(p => p.name).join(' · ');
  // Play: i giochi con i loro strumenti (per ora Magic → deck builder)
  const dk = typeof Decks !== 'undefined' ? Decks.all() : [];
  const lastDk = [...dk].sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))[0];
  const dkTxt = dk.length ? `${dk.length} ${dk.length === 1 ? 'deck' : 'decks'}${lastDk ? ' · last: ' + lastDk.name : ''}` : 'no decks yet';
  $('#ms-play').textContent = `Magic: The Gathering · ${dk.length ? dk.length + (dk.length === 1 ? ' deck' : ' decks') : 'deck builder'}`;
  $('#ms-mtg').textContent = `Deck builder · ${dkTxt}`;
}

/* Gestione portfolio */
function renderPortfolioManager() {
  const last = portfolios.length - 1;
  $('#pf-list').innerHTML = portfolios.map((p, k) => {
    const n = items.filter(i => pf(i) === p.id).length;
    return `<div class="pf-row" data-pf="${esc(p.id)}">
      ${last ? '<span class="pf-drag" data-pf-drag aria-label="Drag to reorder" title="Drag to reorder">⠿</span>' : ''}
      <input value="${esc(p.name)}" aria-label="Portfolio name">
      <span class="pf-n">${n} items${k === 0 && last ? '<small>main</small>' : ''}</span>
      ${portfolios.length > 1 ? '<button type="button" class="icon-btn" data-pf-del aria-label="Delete">🗑️</button>' : ''}
    </div>`;
  }).join('');
}

async function deletePortfolio(id) {
  const others = portfolios.filter(p => p.id !== id);
  const moved = items.filter(i => pf(i) === id);
  if (!confirm(`Delete the portfolio "${pfName(id)}"?` + (moved.length ? `\nIts ${moved.length} items will be moved to "${others[0].name}".` : ''))) return;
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

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// Le date sono salvate come yyyy-mm-dd e mostrate come yyyy/mm/dd
const showDate = iso => (iso ? String(iso).replace(/-/g, '/') : '');
function readDate(v) {
  const m = String(v || '').trim().match(/^(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})$/);
  if (!m) return '';
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return '';
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function bindDateFields() {
  document.querySelectorAll('.date-field').forEach(box => {
    const text = box.querySelector('.date'), nat = box.querySelector('.date-native');
    // Inserisce le barre mentre scrivi: 20261209 → 2026/12/09
    text.addEventListener('input', e => {
      if (e.inputType && e.inputType.startsWith('delete')) return;
      const digits = text.value.replace(/\D/g, '').slice(0, 8);
      text.value = [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6, 8)].filter(Boolean).join('/');
    });
    text.addEventListener('blur', () => { const iso = readDate(text.value); if (iso) text.value = showDate(iso); });
    box.querySelector('.date-pick').addEventListener('click', () => {
      nat.value = readDate(text.value) || today();
      try { nat.showPicker(); } catch { nat.focus(); nat.click(); }
    });
    nat.addEventListener('change', () => { if (nat.value) { text.value = showDate(nat.value); text.dispatchEvent(new Event('input', { bubbles: true })); } });
  });
}

function exportJSON() {
  download(`collections-backup-${today()}.json`, JSON.stringify({ app: 'collezioni', version: 3, exportedAt: new Date().toISOString(), portfolios, items, history, maggie: Magpie.share() }, null, 1), 'application/json');
}

async function applyPatch(data) {
  const byId = new Map(items.map(i => [i.id, i]));
  const changed = data.patches.filter(p => byId.has(p.id) && p.set && typeof p.set === 'object').map(p => {
    const it = { ...byId.get(p.id), updatedAt: Date.now() };
    for (const [k, v] of Object.entries(p.set)) { if (v === null) delete it[k]; else it[k] = v; }
    return it;
  });
  if (changed.length) { await DB.putMany(changed); items = await DB.all(); render(); }
  return changed.length;
}

/* ---------- Spazio occupato sul dispositivo ---------- */
const fmtMB = b => !b ? "0 KB" : b >= 1024 * 1024 * 100 ? `${Math.round(b / 1048576)} MB` : b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
function swAsk(msg) {
  const sw = navigator.serviceWorker?.controller;
  if (!sw) return Promise.resolve(null);
  return new Promise(res => { const ch = new MessageChannel(); ch.port1.onmessage = e => res(e.data); sw.postMessage(msg, [ch.port2]); setTimeout(() => res(null), 20000); });
}
async function cacheBytes(name) {
  try {
    if (!(await caches.has(name))) return 0;
    const c = await caches.open(name); let t = 0;
    for (const k of await c.keys()) { const r = await c.match(k); if (r && r.type !== 'opaque') t += (await r.blob()).size; }
    return t;
  } catch { return 0; }
}
async function renderSpace() {
  const box = $('#space-box');
  if (!box) return;
  const enc = s => new Blob([s]).size;
  let photos = 0;
  const slim = items.map(i => { if (i.photo) { photos += Math.round(i.photo.length * 0.75); const { photo, ...r } = i; return r; } return i; });
  const data = enc(JSON.stringify(slim)) + enc(JSON.stringify(history)) + enc(JSON.stringify(localStorage));
  const appName = (await caches.keys().catch(() => [])).find(k => /^magpie-v\d+$/.test(k));
  const [img, sets, app] = await Promise.all([swAsk('img-info'), cacheBytes('magpie-sets'), appName ? cacheBytes(appName) : 0]);
  const rows = [
    ['🖼️ Card images', img ? img.total : null, img ? `${img.count} images · limit ${fmtMB(img.limit)}` : 'available once the app is installed'],
    ['🗂️ Cards, prices, history, decks', data, `${items.length} items`],
    ['📷 Your photos', photos, `${items.filter(i => i.photo).length} photos`],
    ['📚 Set lists', sets, 'kept 7 days'],
    ['📱 The app itself', app, ''],
  ];
  const total = rows.reduce((t, r) => t + (r[1] || 0), 0);
  const max = Math.max(...rows.map(r => r[1] || 0), 1);
  box.innerHTML = `<div class="sp-total"><b>${fmtMB(total)}</b> <span class="hint">used by MAGPIE on this device</span></div>` +
    rows.map(([l, b, sub]) => `<div class="sp-row"><div class="sp-l"><span>${l}</span><b>${b == null ? '—' : fmtMB(b)}</b></div>
      <div class="sp-bar"><i style="width:${b ? Math.max(2, b / max * 100) : 0}%"></i></div>${sub ? `<div class="hint">${esc(sub)}</div>` : ''}</div>`).join('') +
    `<p class="hint">Only a copy of your data and photos is kept on the sync server; card images live only on the device.</p>`;
}
async function clearImageCache() {
  if (!confirm('Empty the card image cache? Images will download again when you look at them. Your data is not touched.')) return;
  const r = await swAsk('img-clear');
  if (!r) await caches.delete('magpie-card-images').catch(() => {});
  toast('Image cache emptied');
  renderSpace();
}

// Correzioni distribuite con l'app: applicate una sola volta per dispositivo
// Aggiunge oggetti con id fisso: se esistono già (o li hai cancellati) non li tocca
async function applyAdd(data) {
  const have = new Set(items.map(i => i.id));
  const gone = new Set((JSON.parse(localStorage.getItem('sync:deleted') || '[]') || []).map(t => t.id));
  const now = Date.now();
  // data di modifica attuale: così la sincronizzazione le porta anche sugli altri dispositivi
  const add = data.items.filter(i => i?.id && !have.has(i.id) && !gone.has(i.id)).map(i => migrateItem({ ...i, updatedAt: now }));
  if (add.length) { await DB.putMany(add); items = await DB.all(); render(); }
  return add.length;
}

const FIXES = ['fixes/pokemon-images-1.json', 'fixes/history-1.json', 'fixes/wishlist-pokemon-1.json', 'fixes/wishlist-pokemon-images-1.json'];
async function migrateM6a(flag) {
  const list = items.filter(i => i.type === 'carte' && colorKey(i) === 'pokemon' && i.pref?.lang !== 'ja' &&
    (/assets\.tcgdex\.net\/en\/[^/]+\/30th(-c)?\//.test(i.imageUrl || '') || /30th (celebration|classic)/i.test(i.fields?.set || '')));
  if (!list.length) { localStorage.setItem(flag, String(Date.now())); return 0; }
  const J = u => fetch(u).then(r => r.json());
  const [ja, en, enc, tp] = await Promise.all([J('https://api.tcgdex.net/v2/ja/sets/M6a'), J('https://api.tcgdex.net/v2/en/sets/30th'), J('https://api.tcgdex.net/v2/en/sets/30th-c'), CardImages.jpSet('M6a')]);
  if (!ja?.cards?.length || !Object.keys(tp).length) return 0;     // dati non ancora pronti: riprova alla prossima apertura
  const ids = new Set(ja.cards.map(c => c.localId));
  // nome senza le aggiunte di TCGplayer: "Gengar (Prime)", "N (Supporter)", "Palkia LV.X", "… Legend (Top)"
  const base = s => norm(s).replace(/\([^)]*\)/g, ' ').replace(/\b(legend|lv\W?x|prime)\b/g, ' ').replace(/[^a-z0-9]+/g, '');
  const jpBy = b => Object.entries(tp).filter(([, e]) => base(e[1]) === b).map(([k]) => k).sort((x, y) => x - y);
  const now = Date.now(), done = [], left = [];
  for (const i of list) {
    const b = base(i.title);
    const m = String(i.fields?.number || '').match(/^\s*(\d+)\s*(?:\/\s*(\d+))?/);
    const im = (i.imageUrl || '').match(/\/(30th(?:-c)?)\/(\d+)\//);
    // la stampa inglese (dall'immagine o dal numero xxx/128 o xxx/30)
    const enSet = im ? im[1] : m && m[2] === '128' ? '30th' : m && m[2] === '30' ? '30th-c' : null;
    const enNum = im ? Number(im[2]) : enSet ? Number(m[1]) : 0;
    let n = null;
    if (m && (!m[2] || m[2] === '103') && tp[String(Number(m[1]))] && base(tp[String(Number(m[1]))][1]) === b) n = String(Number(m[1]));   // numero giapponese giusto
    if (!n) {
      let c = jpBy(b);
      const special = enSet ? enSet === '30th-c' || enNum > 128 : /classic/i.test(i.fields?.rarity || '') ? true : null;
      if (c.length > 1 && special !== null) c = c.filter(k => (Number(k) > 103) === !!special);
      if (c.length > 1 && enSet && enNum) {
        // più stampe con lo stesso nome (es. i Pikachu): stessa posizione nell'elenco inglese
        const el = ((enSet === '30th' ? en : enc)?.cards || []).filter(x => base(x.name) === b && (enSet === '30th-c' || (Number(x.localId) > 128) === (enNum > 128)))
          .map(x => Number(x.localId)).sort((x, y) => x - y);
        const r = el.indexOf(enNum);
        if (r >= 0 && el.length === c.length) c = [c[r]];
      }
      if (c.length === 1) n = c[0];
    }
    const id = n && [...ids].find(x => String(Number(x)) === n);
    if (!id) { left.push(i.title); continue; }
    i.pref = { set: 'M6a', n: id, lang: 'ja' };
    i.fields = { ...(i.fields || {}), language: 'JP', set: /^m6a\b/i.test(i.fields?.set || '') ? i.fields.set : 'M6a: 30th Celebration' };   // il nome che lega lo storico prezzi giapponese
    if (/^\d+$/.test(id) && String(i.fields.number || '').trim() !== `${id}/103`) i.fields.number = `${id}/103`;
    const e = tp[String(Number(id))];
    if (e && !i.photo) { i.imageUrl = `https://tcgplayer-cdn.tcgplayer.com/product/${e[0]}_in_1000x1000.jpg`; i.imageExact = true; }
    i.updatedAt = now;
    done.push(i);
  }
  if (done.length) { await DB.putMany(done); render(); }
  localStorage.setItem(flag, String(now));
  if (done.length || left.length) toast(`30th Celebration: ${done.length} card${done.length === 1 ? '' : 's'} moved to the Japanese set${left.length ? ` · not recognised (${left.length}): ${left.slice(0, 6).join(', ')}${left.length > 6 ? '…' : ''}` : ''}`, 9000);
  return done.length;
}
// Una volta: le carte dei set giapponesi solo olografici (M6a) salvate come "Normal" diventano "Foil / Holo"
async function migrateJpHolo(flag) {
  const list = items.filter(i => jpAllHoloItem(i) && !/foil|holo|reverse/i.test(i.fields?.finish || ''));
  if (list.length) {
    const now = Date.now();
    list.forEach(i => { i.fields = { ...(i.fields || {}), finish: 'Foil / Holo' }; i.updatedAt = now; });
    await DB.putMany(list); render();
    priceMany(list).catch(() => {});   // il prezzo segue la finitura olografica
    toast(`30th Celebration: ${list.length} card${list.length === 1 ? '' : 's'} set to Foil / Holo (the whole set is holo)`, 7000);
  }
  if (items.length) localStorage.setItem(flag, String(Date.now()));   // app appena installata: riprova quando arrivano le carte
  return list.length;
}
async function applyBundledFixes() {
  // Una volta: prezzi di mercato anche per le carte della wishlist appena aggiunte
  if (!localStorage.getItem('wlprice:1')) { localStorage.removeItem('pricesAt'); localStorage.setItem('wlprice:1', '1'); }
  // La prima versione della wishlist Pokémon aveva una data vecchia e non veniva sincronizzata
  if (!localStorage.getItem('touch:wl-pkmn-1')) {
    const old = items.filter(i => i.updatedAt === 1765360800000 && String(i.id).startsWith('wl-pkmn-'));
    if (old.length) { const now = Date.now(); old.forEach(i => { i.updatedAt = now; }); await DB.putMany(old); }
    localStorage.setItem('touch:wl-pkmn-1', '1');
  }
  for (const f of FIXES) {
    const key = 'fix:' + f;
    if (localStorage.getItem(key)) continue;
    try {
      const res = await fetch(f, { cache: 'no-store' });
      if (!res.ok) continue;
      const data = await res.json();
      const n = data.kind === 'history' ? await applyHistorySeed(data) : data.kind === 'add' ? await applyAdd(data) : await applyPatch(data);
      // senza carte (app appena installata) riprova alla prossima apertura
      if (n || data.kind === 'add' || items.some(i => i.value != null)) localStorage.setItem(key, String(Date.now()));
      if (n) toast(data.kind === 'add' ? `${data.title}: ${n} cards added to the wishlist` : f.includes('history') ? `Price history added: ${n} past days` : `Card images fixed: ${n} items updated`);
    } catch { /* offline: riprova alla prossima apertura */ }
  }
  // Una volta: le carte del 30° anniversario sono giapponesi (set M6a), non della stampa inglese
  // (la seconda passata riconosce anche le Classic Collection e le carte con lo stesso nome)
  if (!localStorage.getItem('migrate:m6a-2')) await migrateM6a('migrate:m6a-2').catch(() => {});
  if (!localStorage.getItem('migrate:m6a-holo-1')) await migrateJpHolo('migrate:m6a-holo-1').catch(() => {});
  // Una volta: le carte Pokémon del portfolio "Personale" passano al portfolio Pokémon
  if (!localStorage.getItem('move:pkmn-1')) {
    const dest = portfolios.find(p => p.id !== 'personale' && norm(p.name).includes('pokemon'));
    if (dest) {
      const mv = items.filter(i => (i.portfolio || 'personale') === 'personale' && i.type === 'carte' && colorKey(i) === 'pokemon');
      if (mv.length) {
        const now = Date.now();
        mv.forEach(i => { i.portfolio = dest.id; i.updatedAt = now; });
        await DB.putMany(mv); render();
        toast(`${mv.length} Pokémon cards moved to the "${dest.name}" portfolio`);
      }
      localStorage.setItem('move:pkmn-1', '1');
    }
  }
}

async function importJSON(file) {
  const data = JSON.parse(await file.text());
  // File di correzione: cambia solo alcuni campi di oggetti già presenti
  if (data?.kind === 'patch' && Array.isArray(data.patches)) {
    const n = data.patches.filter(p => items.some(i => i.id === p.id)).length;
    if (!n) return toast('Nothing to fix: none of these items are in your collection');
    if (!confirm(`${data.title || 'This fix'} will update ${n} items. Continue?`)) return;
    return toast(`${await applyPatch(data)} items updated`);
  }
  const list = Array.isArray(data) ? data : data.items;
  if (!Array.isArray(list)) throw new Error('Unrecognized file');
  if (!confirm(`This backup contains ${list.length} items. They will be added or updated (nothing you already have will be deleted). Continue?`)) return;
  const valid = list.filter(i => i && i.id && i.type && i.title).map(migrateItem);
  for (const p of data.portfolios || []) if (p?.id && !portfolios.some(x => x.id === p.id)) portfolios.push({ id: p.id, name: p.name });
  savePortfolios();
  renderPortfolioSelect();
  await DB.putMany(valid);
  // Storico dei valori: aggiunge i giorni che qui mancano
  const have = new Set(history.map(e => e.day));
  const newDays = (Array.isArray(data.history) ? data.history : []).filter(e => e?.day && e.v && !have.has(e.day));
  if (newDays.length) { await DB.putDays(newDays); await loadHistory(); }
  if (data.maggie) { Magpie.absorb(data.maggie); syncSoon(); }   // tesori e piume del nido
  items = await DB.all();
  render();
  toast(`${valid.length} items restored`);
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[";\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function exportCSV() {
  const fieldKeys = [...new Set(Object.values(TYPES).flatMap(t => t.fields.map(f => f.key)))];
  const head = ['portfolio', 'collection', 'title', ...fieldKeys, 'condition', 'quantity', 'value_each', 'paid_each', 'location', 'tags', 'wanted', 'loaned_to', 'loaned_since', 'sold', 'sold_price_total', 'sold_date', 'gift_from', 'gift_received', 'gifted_to', 'gift_given', 'gift_value', 'want_list', 'done_date', 'rating', 'notes'];
  const rows = items.filter(inPortfolio).map(i => [pfName(pf(i)), TYPES[i.type]?.label, i.title, ...fieldKeys.map(k => i.fields?.[k]), i.condition, i.quantity, i.value, i.paid,
    i.location, (i.tags || []).join(', '), i.wishlist ? 'yes' : '', i.loanedTo, showDate(i.loanedDate), i.sold ? 'yes' : '', i.soldPrice, showDate(i.soldDate), received(i) ? (i.giftFrom || 'yes') : '', showDate(i.giftInDate), i.gifted ? (i.giftTo || 'yes') : '', showDate(i.giftDate), i.giftValue, i.want ? (WANT[i.type]?.label || 'yes') : '', showDate(i.doneAt), i.rating, i.notes]);
  // Punto e virgola + BOM: Excel in italiano lo apre correttamente
  download(`collections-${today()}.csv`, '﻿' + [head, ...rows].map(r => r.map(csvCell).join(';')).join('\r\n'), 'text/csv');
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
  if (/booster box|display|case\b/.test(s)) return 'Booster box / display';
  if (/elite trainer|\betb\b|bundle/.test(s)) return 'Bundle / ETB';
  if (/booster pack|\bpack\b|blister|busta/.test(s)) return 'Booster pack';
  if (/starter deck|structure deck|theme deck|precon|commander deck|\bdeck\b/.test(s)) return 'Precon deck';
  if (/\btin\b|collection box|premium collection/.test(s)) return 'Collection box / tin';
  if (/sealed/.test(s)) return 'Other sealed';
  return 'Single card';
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
  return 'Other';
}

function mapCondition(raw) {
  const s = norm(raw);
  if (!s) return '';
  if (s.includes('sealed') || s === 'new') return 'New / sealed';
  if (s.includes('near mint') || s === 'nm' || s.includes('mint')) return 'Near mint';
  if (s.includes('lightly') || s === 'lp' || s.includes('excellent')) return 'Excellent';
  if (s.includes('moderately') || s === 'mp' || s.includes('good')) return 'Good';
  if (s.includes('heavily') || s === 'hp' || s.includes('played')) return 'Played';
  if (s.includes('damaged') || s === 'dmg' || s.includes('poor')) return 'Damaged';
  return '';
}

function mapFinish(raw) {
  const s = norm(raw);
  if (!s) return '';
  if (s.includes('reverse')) return 'Reverse holo';
  if (s.includes('foil') || s.includes('holo')) return 'Foil / Holo';
  if (s.includes('normal') || s.includes('unlimited') || s.includes('1st')) return 'Normal';
  return 'Other';
}

function parseNumber(raw) {
  let s = String(raw ?? '').replace(/[^\d.,-]/g, '');
  if (!s) return null;
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// L'importazione vera e propria (anteprima, formati) è in import.js

/* ===================== Modalità privacy: valori nascosti ===================== */

let privacyOn = localStorage.getItem('privacy') === '1';
let revealedUntil = 0;
let revealTimer = null;
const REVEAL_SECONDS = 60;
// Occhio in alto: nasconde e mostra i valori con un tocco. Con la Privacy mode del menu accesa resta la conferma, e si mostrano per 60 s
let quickHide = localStorage.getItem('quickHide') === '1';
const setQuickHide = on => { quickHide = on; localStorage.setItem('quickHide', on ? '1' : '0'); };
const valuesHidden = () => (privacyOn ? Date.now() >= revealedUntil : quickHide);
// Scimmia che si copre gli occhi: disegno originale
const MONKEY = '<svg class="ico ln" viewBox="0 0 24 24" aria-hidden="true"><mask id="mk-m"><g fill="#fff" stroke="none"><circle cx="12" cy="11" r="8.4"/><circle cx="3.6" cy="11" r="3"/><circle cx="20.4" cy="11" r="3"/></g><path fill="#000" stroke="none" d="M12 8.2C10.9 6.5 9.3 5.9 7.8 6.3 5.6 7 5 9.6 6.4 11.9 6.8 15 9 17.7 12 17.7s5.2-2.7 5.6-5.8C19 9.6 18.4 7 16.2 6.3 14.7 5.9 13.1 6.5 12 8.2z"/><path d="M10.5 15.5q1.5 1.1 3 0" stroke="#fff" stroke-width="1.2"/><path d="M9.2 10.6C6.8 11.9 5 14.8 4.6 20.4M14.8 10.6C17.2 11.9 19 14.8 19.4 20.4" stroke="#000" stroke-width="5.3"/><path d="M6.5 12.6C5.9 11.7 5.6 10.6 5.7 9.4M17.5 12.6C18.1 11.7 18.4 10.6 18.3 9.4" stroke="#000" stroke-width="3.2"/></mask><rect width="24" height="24" fill="currentColor" stroke="none" mask="url(#mk-m)"/><path d="M9.2 10.6C6.8 11.9 5 14.8 4.6 20.4M14.8 10.6C17.2 11.9 19 14.8 19.4 20.4" stroke-width="3.8"/><path d="M6.5 12.6C5.9 11.7 5.6 10.6 5.7 9.4M17.5 12.6C18.1 11.7 18.4 10.6 18.3 9.4" stroke-width="1.9"/></svg>';

function applyPrivacy() {
  const hidden = valuesHidden();
  document.body.classList.toggle('privacy', hidden);
  const eye = $('#btn-eye');
  eye.innerHTML = hidden ? MONKEY : ico('eye');
  eye.setAttribute('aria-label', hidden ? 'Show values' : 'Hide values');
  sortOptions();
  $('#privacy-toggle').checked = privacyOn;
}

function hideValues() {
  revealedUntil = 0;
  clearTimeout(revealTimer);
  render();
  if ($('#dlg-menu').open) renderStats();
}

// Chiede conferma, poi esegue `then` (mostra per 60 s oppure disattiva la privacy)
function askReveal(then) {
  const dlg = $('#dlg-reveal');
  dlg.returnValue = '';
  dlg.showModal();
  dlg.onclose = () => { if (dlg.returnValue === 'ok') then(); };
}

function revealForAWhile() {
  revealedUntil = Date.now() + REVEAL_SECONDS * 1000;
  clearTimeout(revealTimer);
  revealTimer = setTimeout(hideValues, REVEAL_SECONDS * 1000);
  render();
  if ($('#dlg-menu').open) renderStats();
  toast(`Values visible for ${REVEAL_SECONDS} seconds`);
}

function bindPrivacy() {
  const toggle = () => {
    if (privacyOn) return valuesHidden() ? askReveal(revealForAWhile) : hideValues();
    setQuickHide(!quickHide); render(); if ($('#dlg-menu').open) renderStats();
  };
  $('#btn-eye').addEventListener('click', toggle);
  document.addEventListener('click', e => {
    if (valuesHidden() && e.target.closest('[data-reveal]')) { e.stopPropagation(); e.preventDefault(); toggle(); }
  }, true);
  $('#privacy-toggle').addEventListener('change', e => {
    if (e.target.checked) {
      setQuickHide(false); privacyOn = true; localStorage.setItem('privacy', '1'); hideValues(); renderStats();
      toast('Privacy mode on: values are hidden');
    } else {
      e.target.checked = true;   // per spegnerla serve la conferma
      askReveal(() => { privacyOn = false; localStorage.setItem('privacy', '0'); clearTimeout(revealTimer); render(); renderStats(); toast('Privacy mode off'); });
    }
  });
  // Se esci dall'app, i valori tornano nascosti
  document.addEventListener('visibilitychange', () => { if (document.hidden && privacyOn && revealedUntil) hideValues(); });
}

/* ===================== Immagini automatiche (vedi cardimages.js) ===================== */

const needsImage = i => !i.photo && !i.imageUrl && !i.noAutoImage && CardImages.supported(i);
const AUTO_NUMBER_NOTE = 'Incomplete number in the Collectr screenshots: complete it by checking the card';

// Applica il risultato: immagine e, per Yu-Gi-Oh, il numero completo
function applyImage(item, r) {
  item.imageUrl = r.url;
  item.imageExact = !!r.exact;
  if (r.number && item.fields) {
    item.fields.number = r.number;
    if (item.notes === AUTO_NUMBER_NOTE) item.notes = '';
  }
  item.updatedAt = Date.now();
}

async function autoImage(item) {
  try {
    const r = await CardImages.find(item);
    if (!r) return;
    const cur = items.find(i => i.id === item.id);
    if (!cur || !needsImage(cur)) return;
    applyImage(cur, r);
    await DB.put(cur);
    render();
    priceOne(cur);
  } catch { /* senza rete si riprova dal menu */ }
}

/* Immagini delle carte aggiunte da poco (es. un elenco importato) e prezzi di quelle mai prezzate, a gruppi. Se l'app si chiude
   prima della fine, riprende alla riapertura o quando torna in primo piano. */
let finishing = false;
const finishTried = new Set();   // già cercate in questa sessione, trovate o no
async function finishCards() {
  if (finishing || navigator.onLine === false) return;
  finishing = true;
  const recent = i => Date.now() - (i.createdAt || 0) < 3 * 864e5;
  const next = (ok, k, n) => items.filter(i => i.type === 'carte' && !gone(i) && ok(i) && !finishTried.has(k + i.id)).slice(0, n);
  let did = false, errors = 0;
  try {
    for (let l; errors < 3 && (l = next(i => recent(i) && needsImage(i), 'i', 24)).length;) {
      const got = [];
      for (const it of l) {
        try { const r = await CardImages.find(it); finishTried.add('i' + it.id); errors = 0; if (r) got.push([it.id, r]); }
        catch { if (++errors >= 3) break; }   // senza rete: si riprova più tardi
      }
      const put = [];
      for (const [id, r] of got) { const cur = items.find(i => i.id === id); if (cur && needsImage(cur)) { applyImage(cur, r); put.push(cur); } }
      if (put.length) { await DB.putMany(put); render(); did = true; }
    }
    for (let l; errors < 3 && !document.hidden && (l = next(i => !i.market && CardImages.refOf(i), 'p', 24)).length;) {
      l.forEach(i => finishTried.add('p' + i.id));
      await priceMany(l); did = true;
    }
    if (did) { await backfillHistory().catch(() => {}); await Wish.seed(); }   // andamento passato delle carte appena aggiunte
  } catch { /* si riprova più tardi */ } finally { finishing = false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(finishCards, 1500); });

let imageJob = null;   // ricerca in corso (dal menu)
async function findAllImages() {
  const btn = $('#btn-images');
  if (imageJob) { imageJob.stop = true; return; }          // secondo tocco: interrompe
  const todo = items.filter(inPortfolio).filter(needsImage);
  if (!todo.length) { toast('All your cards already have an image'); return; }
  imageJob = { stop: false };
  let found = 0, numbers = 0, done = 0, failed = 0;
  const label = () => { btn.textContent = `⏹ Finding images… ${done}/${todo.length} (tap to stop)`; };
  label();
  for (const it of todo) {
    if (imageJob.stop) break;
    try {
      const r = await CardImages.find(it);
      if (r) {
        const hadShort = it.fields?.number;
        applyImage(it, r);
        if (r.number && r.number !== hadShort) numbers++;
        await DB.put(it);
        found++;
      }
    } catch { failed++; }
    done++;
    label();
    if (done % 12 === 0) render();
  }
  const stopped = imageJob.stop;
  imageJob = null;
  btn.textContent = '🖼️ Find card images';
  render();
  toast(`${stopped ? 'Stopped. ' : ''}Found ${found} images` + (numbers ? `, completed ${numbers} card numbers` : '') +
    (failed ? `. ${failed} failed (check your connection)` : '') + '.', 6000);
}

/* ===================== Avvio ===================== */

function bindEvents() {
  $('#nav-prev').addEventListener('click', () => navStep(-1));
  $('#nav-next').addEventListener('click', () => navStep(1));
  // swipe orizzontale sulla scheda (non su grafici e campi)
  let sx = null, sy = 0, st = 0;
  $('#dlg-item').addEventListener('touchstart', e => {
    const t = e.target;
    sx = t.closest('.chart-box, input, select, textarea, .fchips, .seg, .tabs') ? null : e.touches[0].clientX;
    sy = e.touches[0].clientY; st = Date.now();
  }, { passive: true });
  $('#dlg-item').addEventListener('touchend', e => {
    if (sx == null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2 && Date.now() - st < 600) navStep(dx < 0 ? 1 : -1);
  }, { passive: true });
  Wish.bind();
  Where.bind();
  Notify.bind();
  $('#tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]');
    if (b) { currentTab = b.dataset.tab; currentFmt = ''; currentMag = ''; render(); }
  });
  $('#wishseg').addEventListener('click', e => {
    const g = e.target.closest('[data-gift]');
    if (g) { giftView = g.dataset.gift; render(); return; }
    if (e.target.closest('[data-want]')) { showWant = true; showWish = false; render(); return; }
    const b = e.target.closest('[data-wish]');
    if (b) { showWish = b.dataset.wish === '1'; showWant = false; render(); }
  });
  $('#games').addEventListener('click', e => {
    if (e.target.closest('[data-decks]')) { Decks.open(); return; }
    if (e.target.closest('[data-sets]')) { SetsView.open(colorKey({ type: 'carte', fields: { game: currentGame } })); return; }
    const f = e.target.closest('[data-fmt]');
    if (f) { currentFmt = f.dataset.fmt; render(); return; }
    const m = e.target.closest('[data-mag]');
    if (m) { currentMag = m.dataset.mag; render(); return; }
    const b = e.target.closest('[data-game]');
    if (b) { currentGame = b.dataset.game; render(); }
  });
  // riviste: interruttore dei numeri mancanti, intervallo e aggiunta alla wishlist
  $('#magpanel').addEventListener('change', e => {
    const tr = magTrack()[currentMag];
    if (e.target.id === 'mp-on') { setMagTrack(currentMag, e.target.checked ? (tr || { on: true }) : null); render(); return; }
    if (e.target.id === 'mp-from' || e.target.id === 'mp-to') {
      const v = e.target.value.replace(/\D/g, '');
      setMagTrack(currentMag, { ...(tr || { on: true }), [e.target.id === 'mp-from' ? 'from' : 'to']: v || undefined });
      render();
    }
  });
  $('#magpanel').addEventListener('click', e => { const b = e.target.closest('[data-magwish]'); if (b) magWish(Number(b.dataset.magwish)); });
  ListQ.bind();
  $('#search').addEventListener('input', render);
  Explore.bind();
  $('#sort').addEventListener('change', () => { localStorage.setItem('sort', $('#sort').value); render(); });
  $('#sort-dir').addEventListener('click', flipSort);
  $('#list').addEventListener('click', e => {
    const d = e.target.closest('[data-done]');
    if (d) { openDone(items.find(i => i.id === d.dataset.done)); return; }
    const b = e.target.closest('[data-id]');
    if (b && Wish.pick(b.dataset.id)) return;
    if (b) openItem(items.find(i => i.id === b.dataset.id));
  });
  $('#btn-add').addEventListener('click', () => openItem(null));
  $('#done-stars').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = Number(b.dataset.s); doneStars = doneStars === k ? 0 : k; doneStarsUI(); });
  $('#done-keep').addEventListener('click', () => finishDone('keep'));
  $('#done-wish').addEventListener('click', () => finishDone('wish'));
  $('#done-own').addEventListener('click', () => finishDone('own'));
  // Scheda: in quale lista (collezione / da vedere / wishlist), voto e data
  $('#list-seg').addEventListener('click', e => { const b = e.target.closest('[data-list]'); if (!b) return; listVal = b.dataset.list; listUI(); });
  $('#rate-stars').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const f = $('#item-form'); const k = Number(b.dataset.s); f.rating.value = Number(f.rating.value) === k ? '' : k; listUI(); });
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
  // Trascina ⠿ per riordinare: il primo portfolio è il principale (accoglie gli oggetti dei portfolio cancellati)
  let pfDrag = null;
  $('#pf-list').addEventListener('pointerdown', e => {
    const h = e.target.closest('[data-pf-drag]');
    if (!h) return;
    e.preventDefault();
    h.setPointerCapture(e.pointerId);
    const row = h.closest('[data-pf]');
    row.classList.add('dragging');
    pfDrag = { row, y: e.clientY };
  });
  $('#pf-list').addEventListener('pointermove', e => {
    if (!pfDrag) return;
    const { row } = pfDrag, list = row.parentNode;
    let dy = e.clientY - pfDrag.y;
    const prev = row.previousElementSibling, next = row.nextElementSibling;
    if (prev && dy < (prev.offsetTop - row.offsetTop) / 2) {
      const step = row.offsetTop - prev.offsetTop;
      list.insertBefore(row, prev); pfDrag.y -= step; dy += step;
    } else if (next && dy > (next.offsetTop - row.offsetTop) / 2) {
      const step = next.offsetTop - row.offsetTop;
      list.insertBefore(next, row); pfDrag.y += step; dy -= step;
    }
    row.style.transform = `translateY(${dy}px)`;
  });
  const pfDrop = () => {
    if (!pfDrag) return;
    const { row } = pfDrag; pfDrag = null;
    row.style.transform = ''; row.classList.remove('dragging');
    const order = [...$('#pf-list').children].map(r => r.dataset.pf);
    if (order.join() === portfolios.map(p => p.id).join()) return;
    portfolios = order.map(id => portfolios.find(p => p.id === id));
    savePortfolios(); renderPortfolioManager(); renderPortfolioSelect();
  };
  $('#pf-list').addEventListener('pointerup', pfDrop);
  $('#pf-list').addEventListener('pointercancel', pfDrop);
  $('#pf-add').addEventListener('submit', e => {
    e.preventDefault();
    const input = $('#pf-new');
    const name = input.value.trim();
    if (!name) return;
    if (portfolios.some(p => p.name.toLowerCase() === name.toLowerCase())) { toast('A portfolio with this name already exists'); return; }
    ensurePortfolio(name);
    input.value = '';
    renderPortfolioManager();
    renderPortfolioSelect();
  });
  $('#item-form').giftIn.addEventListener('change', giftUI);
  $('#item-form').gifted.addEventListener('change', giftUI);
  $('#item-form').sold.addEventListener('change', e => {
    if (e.target.checked && !$('#item-form').soldDate.value) $('#item-form').soldDate.value = showDate(today());
  });
  $('#type-select').addEventListener('change', e => { renderTypeFields(e.target.value, editing?.type === e.target.value ? editing.fields : {}); Lookup.typeChanged(); coverBtn(); listUI(); });
  $('#type-fields').addEventListener('change', e => { if (e.target.name === 'f_game') Lookup.typeChanged(); });
  $('#item-form').addEventListener('input', e => e.target.classList?.remove('lk-f'));
  Lookup.bind();
  $('#item-form').addEventListener('submit', saveItem);
  $('#add-version').addEventListener('click', askVersion);
  $('#item-form').addEventListener('change', e => { if (/finish/.test(e.target.name)) showFoil(); });
  $('#item-form').addEventListener('input', e => { if (['paid', 'value', 'quantity', 'soldPrice', 'sold'].includes(e.target.name)) updateProfit(); });
  $('#btn-delete').addEventListener('click', deleteItem);
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

  const takePhoto = async e => {
    const f = e.target.files[0];
    if (!f) return;
    try { pendingPhoto = await resizePhoto(f); showPhoto(pendingPhoto); Lookup.coverClosed(); }
    catch { toast('Could not read the photo'); }
    e.target.value = '';
  };
  $('#photo-input').addEventListener('change', takePhoto);
  $('#photo-gal').addEventListener('change', takePhoto);
  $('#photo-cover').addEventListener('click', () => Lookup.cover());
  $('#photo-remove').addEventListener('click', () => { pendingPhoto = null; showPhoto(null); });

  $('#btn-menu').addEventListener('click', () => { menuGo('home'); renderStats(); $('#dlg-menu').showModal(); renderSpace(); Backup.refresh(); });
  $('#dlg-menu').addEventListener('click', e => { const b = e.target.closest('[data-mgo]'); if (b) menuGo(b.dataset.mgo); });
  $('#menu-mtg').addEventListener('click', () => { $('#dlg-menu').close(); Decks.open(); });
  $('#menu-pf').addEventListener('click', () => { renderPortfolioManager(); $('#dlg-pf').showModal(); });
  $('#dlg-pf').addEventListener('close', () => { if ($('#dlg-menu').open) renderMenuHome(); });
  caches.keys().then(k => { const v = k.map(n => n.match(/^magpie-v(\d+)$/)).find(Boolean); if (v) $('#menu-ver').textContent = `MAGPIE · version ${v[1]}`; }).catch(() => {});
  $('#btn-space-clear').addEventListener('click', clearImageCache);
  $('#btn-export').addEventListener('click', exportJSON);
  $('#btn-export-csv').addEventListener('click', exportCSV);
  $('#btn-images').addEventListener('click', findAllImages);
  $('#btn-prices').addEventListener('click', () => refreshPrices(true));
  $('#btn-ct-test').addEventListener('click', ctTest);
  SetsView.bind();
  Scan.bind();
  Decks.bind();
  $('#btn-ct-buys').addEventListener('click', ctImportPurchases);
  // Tocco sull'immagine: la mostra a schermo intero (la versione grande, se esiste)
  $('#photo-preview').addEventListener('click', () => {
    const src = $('#photo-preview').src;
    if (!src) return;
    $('#viewer-img').src = src.replace('/low.webp', '/high.webp').replace('/normal/front/', '/large/front/');
    $('#dlg-viewer').showModal();
  });
  $('#dlg-viewer').addEventListener('click', () => $('#dlg-viewer').close());
  $('#autoprice-toggle').checked = autoPricesOn();
  $('#autoprice-toggle').addEventListener('change', e => { localStorage.setItem('autoPrices', e.target.checked ? '1' : '0'); if (e.target.checked) refreshPrices(true); });
  $('#hero').addEventListener('click', () => {
    if (!$('#hero').classList.contains('clickable')) return;
    if (valuesHidden()) askReveal(revealForAWhile); else openValue();
  });
  $('#val-back').addEventListener('click', () => { valView = 'all'; valSolo = null; renderValue(); });
  const fileHandler = fn => async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try { await fn(f); $('#dlg-menu').close(); }
    catch (err) { alert('Import failed: ' + err.message); }
  };
  $('#import-json').addEventListener('change', fileHandler(importJSON));
  ImportList.bind();
}

// La splash resta almeno 1,8 s (per vedere il logo e il riflesso), poi si dissolve
const splashStart = performance.now();
// il suono della splash parte da index.html, agganciato al tempo dell'animazione del riflesso
if (window.SPLASH_AUDIO) SOUNDS.treasure = window.SPLASH_AUDIO;
function hideSplash() {
  const el = $('#splash');
  if (!el || el.classList.contains('gone')) return;
  setTimeout(() => { el.classList.add('gone'); setTimeout(() => el.remove(), 600); }, Math.max(0, 1800 - (performance.now() - splashStart)));
}

// Se l'apertura non riesce, invece di una pagina vuota mostra cosa è successo e un pulsante per ricaricare
const startErrors = [];
function showStartError(err) {
  if (document.getElementById('start-error')) return;
  const box = document.createElement('div');
  box.id = 'start-error';
  box.className = 'start-error';
  box.innerHTML = `<b>MAGPIE didn't open properly</b><p>Often it's a weak connection while the app was updating. Your data is safe on this device.</p>
    <button type="button" class="btn primary">↻ Reload</button><small>${esc(String(err?.message || err || '').slice(0, 160))}</small>`;
  box.querySelector('button').onclick = () => location.reload();
  document.querySelector('main, .main, body').prepend(box);
}
window.addEventListener('error', e => { if (!items.length && !document.querySelector('#tabs')?.children.length) showStartError(e.error || e.message); });

async function init() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
      // Quando torni nell'app controlla se c'è una versione nuova
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
    // Versione nuova installata: ricarica da sola (una volta), così non serve chiudere l'app.
    // La ricarica salta la splash, altrimenti si vedrebbe partire una seconda volta.
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded || document.querySelector('dialog[open]')) return;
      reloaded = true;
      try { sessionStorage.setItem('quietStart', '1'); } catch {}
      location.reload();
    });
  }
  $('#type-select').innerHTML = Object.entries(TYPES).map(([k, d]) => `<option value="${k}">${esc(d.label)}</option>`).join('');
  loadSort();
  savePortfolios();
  renderPortfolioSelect();
  for (const step of [bindEvents, bindDateFields, bindPrivacy]) {
    try { step(); } catch (e) { console.error(e); startErrors.push(e); }
  }
  await DB.open();
  items = await DB.all();
  await loadHistory().catch(() => {});
  hideSplash();
  const toMigrate = items.filter(i => JSON.stringify(i) !== JSON.stringify(migrateItem({ ...i, fields: { ...i.fields } })));
  if (toMigrate.length) { items = items.map(migrateItem); await DB.putMany(items); }
  try { render(); } catch (e) { console.error(e); startErrors.push(e); showStartError(e); }
  applyBundledFixes().then(() => { fixOddHistory(); render(); }).then(() => backfillHistory()).catch(() => {}).then(() => fillHoles()).catch(() => {}).then(() => Wish.seed()).catch(() => {});
  // carte Pokémon giapponesi ancora senza immagine: la cerca (TCGdex giapponese o TCGplayer)
  setTimeout(() => items.filter(i => i.pref?.lang === 'ja' && needsImage(i)).slice(0, 30).forEach(autoImage), 3000);
  maybeRefreshPrices();
  setTimeout(finishCards, 5000);
  setTimeout(() => fixStaleValues().then(fixSpikes).then(fixHoloPrices).then(fixOddPrices).then(fixHistoryScale).then(fixPastValues).then(fixHistorySteps).catch(() => {}), 9000);   // dopo la prima sincronizzazione
  Sync.init();
  Notify.listen();
  Notify.deepLink();
  if (navigator.storage?.persist) navigator.storage.persist();
}

init().catch(err => { hideSplash(); console.error(err); showStartError(err); });
