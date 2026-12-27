'use strict';

/* ===================== Import list =====================
   Menu → Import, export & storage → 📥 Import list: si sceglie il formato, si vede l'anteprima, poi si importa.
   - testo incollato: una carta per riga ("2 Lightning Bolt (M11) 149 foil"), anche con nomi italiani
   - CSV: Collectr, ManaBox, Moxfield, il foglio esportato da MAGPIE, o un altro CSV con i nomi delle colonne nella prima riga
   Il formato del file si riconosce dalle colonne: la scelta nell'elenco serve a sapere cosa si può importare.
   Le carte Magic si cercano su Scryfall (stampa esatta, immagine, prezzo); le altre restano come nel file. */
const ImportList = (() => {
  const FORMATS = [
    ['text', '📋', 'Paste a list', 'One card per line, e.g. 2 Lightning Bolt (M11) 149 foil'],
    ['collectr', '🃏', 'Collectr', 'CSV exported from the app'],
    ['manabox', '📦', 'ManaBox', 'CSV exported from the app'],
    ['moxfield', '🌙', 'Moxfield', 'CSV of your collection'],
    ['magpie', '🐦', 'MAGPIE spreadsheet', 'CSV made with Export spreadsheet, any category'],
    ['csv', '📄', 'Other CSV', 'First row with the column names: Name, Set, Number, Quantity, Purchase price…'],
  ];
  const LANG = { english: 'EN', italian: 'IT', japanese: 'JP', ja: 'JP', german: 'DE', french: 'FR', spanish: 'ES', portuguese: 'PT', korean: 'KO', chinese: 'ZH', 'simplified chinese': 'ZH', 'traditional chinese': 'ZH' };
  const lang = s => LANG[norm(s)] || String(s || '').trim().toUpperCase().slice(0, 2);
  const flat = s => norm(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const body = () => $('#imp-body');
  let S = null, tok = 0;   // S = { src, rows, dest, pf, game, dup, paid }

  /* ---------- Lettura ---------- */
  function detect(head) {
    const has = (...x) => x.some(n => head.includes(n));
    if (has('value_each') && has('title')) return 'magpie';
    if (has('manabox id') || (has('scryfall id') && has('set code'))) return 'manabox';
    if (has('tradelist count')) return 'moxfield';
    if (has('product name', 'average cost paid', 'portfolio name')) return 'collectr';
    return 'csv';
  }
  const finish = s => /etched/i.test(s) ? 'Foil / Holo' : mapFinish(s);
  function fromCSV(text) {
    const rows = parseCSV(text);
    if (rows.length < 2) throw new Error('The file is empty.');
    const head = rows[0].map(norm), src = detect(head);
    if (src === 'magpie') return { src, rows: rows.slice(1).map(r => ownRow(head, r)).filter(Boolean) };
    const cols = { ...COLLECTR_COLUMNS, setCode: ['set code', 'edition code'], sid: ['scryfall id'], img: ['image', 'image url'], quantity: [...COLLECTR_COLUMNS.quantity, 'qta'], paid: [...COLLECTR_COLUMNS.paid, 'paid_each', 'prezzo di acquisto'] };
    if (src === 'moxfield') { cols.setCode = ['edition']; cols.set = []; cols.edition = []; }
    if (src === 'manabox' || src === 'moxfield') { cols.portfolio = []; cols.value = []; cols.product = []; }
    const col = {};
    for (const [k, names] of Object.entries(cols)) { const i = names.map(n => head.indexOf(n)).find(i => i >= 0); if (i !== undefined) col[k] = i; }
    if (col.title === undefined) throw new Error('Could not find the column with the card name. Columns found: ' + rows[0].join(', '));
    const out = [];
    for (const r of rows.slice(1)) {
      const g = k => (col[k] !== undefined ? String(r[col[k]] ?? '').trim() : ''), title = g('title');
      if (!title) continue;
      const magic = src === 'manabox' || src === 'moxfield', raw = g('game');
      const fields = { game: magic ? 'Magic' : mapGame(raw), product: mapProduct(g('product'), title), set: g('set'), number: g('number'), rarity: g('rarity'),
        finish: finish(g('finish')) || (magic ? 'Normal' : ''), edition: g('edition'), language: g('language') && lang(g('language')), grade: g('grade') };
      out.push({ type: 'carte', title, fields, setCode: g('setCode').toLowerCase(), sid: g('sid'), img: /^https:\/\//i.test(g('img')) ? g('img') : '', exact: true, quantity: parseNumber(g('quantity')) ?? 1, value: parseNumber(g('value')), paid: parseNumber(g('paid')),
        condition: mapCondition(g('condition').replace(/_/g, ' ')), notes: [g('notes'), fields.game === 'Other' && raw ? `Collectr category: ${raw}` : ''].filter(Boolean).join('\n'), pfName: g('portfolio') });
    }
    return { src, rows: out };
  }
  // riga del foglio esportato da MAGPIE: tutte le categorie, con prestiti, vendite e regali
  function ownRow(head, r) {
    const g = k => String(r[head.indexOf(k)] ?? '').trim(), title = g('title'); if (!title) return null;
    const type = Object.keys(TYPES).find(k => norm(TYPES[k].label) === norm(g('collection'))) || 'carte', fields = {};
    for (const f of TYPES[type].fields) { const v = g(norm(f.key)); if (v) fields[f.key] = f.type === 'number' ? parseNumber(v) ?? v : v; }
    const yes = k => { const v = g(k); return v === 'yes' ? '' : v; }, want = !!g('want_list');
    return { type, title, fields, quantity: parseNumber(g('quantity')) ?? 1, value: parseNumber(g('value_each')), paid: parseNumber(g('paid_each')), condition: g('condition'), notes: g('notes'), pfName: g('portfolio'), own: true, wish: !!g('wanted'),
      extra: { location: g('location'), tags: g('tags').split(',').map(t => t.trim()).filter(Boolean), loanedTo: g('loaned_to'), loanedDate: readDate(g('loaned_since')) || '', want: want || undefined, doneAt: readDate(g('done_date')) || undefined, rating: parseNumber(g('rating')) || undefined,
        ...(g('sold') ? { sold: true, soldPrice: parseNumber(g('sold_price_total')), soldDate: readDate(g('sold_date')) || '' } : {}),
        ...(g('gift_from') ? { giftIn: true, giftFrom: yes('gift_from'), giftInDate: readGiftDate(g('gift_received')) || '' } : {}),
        ...(g('gifted_to') ? { gifted: true, giftTo: yes('gifted_to'), giftDate: readGiftDate(g('gift_given')) || '', giftValue: parseNumber(g('gift_value')) ?? undefined } : {}) } };
  }
  function fromText(text) {
    return { src: 'text', rows: text.split(/[\n;]/).map(l => {
      let t = l.trim().replace(/^[-•*]\s+/, ''); if (!t || /^(deck|sideboard|commander|companion|maybeboard|about|name .*|\/\/.*|#.*)$/i.test(t)) return null;
      let quantity = 1, m = t.match(/^(\d{1,3})\s*x?\s+(.+)$/i); if (m) { quantity = Number(m[1]); t = m[2]; }
      const foil = /\*[fe]\*|\b(foil|holo|etched)\b/i.test(t); t = t.replace(/\*[fe]\*/ig, '').replace(/[([]?\b(foil|holo|etched)\b[)\]]?/ig, '').replace(/\s+/g, ' ').trim();
      let setCode = '', number = ''; m = t.match(/^(.+?)\s*[([]([a-z0-9]{2,6})[)\]]\s*#?([a-z0-9★-]*)\s*$/i); if (m) { t = m[1]; setCode = m[2].toLowerCase(); number = m[3]; }
      t = t.trim(); return t ? { type: 'carte', title: t, fields: { game: '', product: 'Single card', set: '', number, finish: foil ? 'Foil / Holo' : 'Normal' }, setCode, quantity, value: null, paid: null } : null;
    }).filter(Boolean) };
  }

  /* ---------- Carte Magic: stampa esatta da Scryfall ---------- */
  const sameName = (c, t) => { const a = flat(t); return [c.name, c.flavor_name, ...(c.card_faces || []).map(f => f.name)].some(n => n && flat(n) === a) || flat(c.name).startsWith(a + ' ') || a.startsWith(flat(c.name)); };
  function take(r, c, exact) {
    const im = c.image_uris || c.card_faces?.[0]?.image_uris || {}, foil = /foil/i.test(r.fields.finish || ''), p = c.prices || {};
    r.found = true; r.exact = exact; r.title = c.name; r.img = im.normal; r.small = im.small;
    Object.assign(r.fields, { game: 'Magic', set: c.set_name, number: c.collector_number, rarity: c.rarity[0].toUpperCase() + c.rarity.slice(1) });
    if (!foil && !(c.finishes || []).includes('nonfoil') && (c.finishes || []).length) r.fields.finish = 'Foil / Holo';
    r.sref = { set: c.set, cn: c.collector_number, id: c.id };
    r.price = Number(/foil/i.test(r.fields.finish || '') ? p.eur_foil : p.eur) || null;
  }
  async function resolve(rows, step) {
    const todo = rows.filter(r => !r.own && !r.found && r.type === 'carte' && (r.fields.game || S.game) === 'Magic' && (r.fields.product || 'Single card') === 'Single card');
    if (!todo.length) return;
    if (todo.some(r => !r.setCode && r.fields.set)) {
      const by = new Map(((await SetsView.cj('https://api.scryfall.com/sets').catch(() => null))?.data || []).map(s => [flat(s.name), s.code]));
      for (const r of todo) if (!r.setCode && r.fields.set) r.setCode = by.get(flat(r.fields.set)) || '';
    }
    const cn = r => String(r.fields.number || '').split('/')[0].replace(/^#/, '').replace(/^0+(?=\d)/, ''), name = r => r.title.replace(/\s*\([^)]*\)\s*$/, '');
    // tre passaggi: id o set+numero, nome+set, solo nome (versione da controllare)
    const steps = [[r => r.sid ? { id: r.sid } : r.setCode && cn(r) ? { set: r.setCode, collector_number: cn(r) } : null, true], [r => r.setCode ? { name: name(r), set: r.setCode } : null, false], [r => ({ name: name(r) }), false]];
    let done = 0;
    for (const [id, exact] of steps) {
      const l = todo.filter(r => !r.found && id(r));
      for (let i = 0; i < l.length; i += 75) {
        const part = l.slice(i, i + 75);
        const res = await fetch('https://api.scryfall.com/cards/collection', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ identifiers: part.map(id) }) });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = (await res.json()).data || [];
        for (const r of part) { const q = id(r), c = data.find(c => q.id ? c.id === q.id : q.collector_number ? c.set === q.set && c.collector_number.toLowerCase() === q.collector_number.toLowerCase() : sameName(c, q.name) && (!q.set || c.set === q.set));
          if (c && (q.id || !exact || sameName(c, name(r)) || r.fields.language !== 'EN')) { take(r, c, exact); done++; } }
        step(done, todo.length); await new Promise(r => setTimeout(r, 110));
      }
    }
    // nomi in un'altra lingua o non esatti
    for (const r of todo.filter(r => !r.found)) {
      const w = flat(name(r)).split(' ').filter(x => !/^(di|del|dal|la|il|lo|le|i|gli|dei|the|of|alt|promo|prerelease|special|showcase|borderless)$/.test(x)).join(' ');
      const j = await SetsView.cj(`https://api.scryfall.com/cards/search?q=${encodeURIComponent('lang:any ' + w)}`).catch(() => null), l = j?.data || [];
      const c = l.find(c => flat(c.printed_name || c.name) === flat(name(r))) || (new Set(l.map(c => c.name)).size === 1 ? l[0] : null);
      if (c) { const t = r.title; take(r, c, false); r.said = t; r.redo = true; if (c.lang !== 'en' && !r.fields.language) r.fields.language = lang(c.lang); }
      step(Math.min(++done, todo.length), todo.length); await new Promise(r => setTimeout(r, 110));
    }
    // trovate solo per nome: si sceglie una stampa che esiste in quella finitura (e prerelease/promo se è scritto)
    for (const r of todo.filter(r => r.found && !r.exact && !r.setCode && (r.redo || /foil/i.test(r.fields.finish)))) {
      const l = ((await SetsView.cj(`https://api.scryfall.com/cards/search?q=${encodeURIComponent(`!"${r.title}" game:paper`)}&unique=prints&order=released&dir=asc`).catch(() => null))?.data || []);
      const foil = /foil/i.test(r.fields.finish), said = r.said || '', pre = /prerelease/i.test(said), pro = pre || /promo/i.test(said);
      const score = c => ((c.finishes || []).some(f => (f !== 'nonfoil') === foil) ? 8 : 0) + (pro && c.promo && (!pre || (c.promo_types || []).includes('prerelease')) ? 4 : 0) + (!pro && !c.promo ? 2 : 0) + (['expansion', 'core', 'commander'].includes(c.set_type) ? 1 : 0);
      const c = l.map(c => [score(c), c]).sort((a, b) => b[0] - a[0])[0]?.[1];
      if (c) take(r, c, false);
      await new Promise(r => setTimeout(r, 110));
    }
    if (S.src === 'text') todo.forEach(r => { if (!r.found) r.off = true; });
  }

  /* ---------- Schermate ---------- */
  function open() { S = null; tok++; pick(); $('#dlg-import').showModal(); }
  function pick() {
    $('#imp-back').hidden = true; $('#imp-title').textContent = '📥 Import list';
    body().innerHTML = `<p class="hint">Where does your list come from? You see a preview before anything is added.</p>
      <div class="mgrp imp-fmts">${FORMATS.map(([k, ic, n, d]) => k === 'text' ? `<button type="button" class="mrow" data-if="text"><span class="ic c-blue">${ic}</span><span class="tx"><b>${n}</b><small>${d}</small></span><span class="go">›</span></button>`
        : `<label class="mrow"><span class="ic c-violet">${ic}</span><span class="tx"><b>${n}</b><small>${d}</small></span><span class="go">›</span><input type="file" accept=".csv,text/csv,text/comma-separated-values,application/vnd.ms-excel,text/plain" data-ifile="${k}" hidden></label>`).join('')}</div>`;
  }
  function textForm(v = '') {
    $('#imp-back').hidden = false; $('#imp-title').textContent = '📋 Paste a list';
    body().innerHTML = `<p class="hint">One card per line. Quantity, set code, number and “foil” are optional: with set and number the version is exact. Italian names work for Magic.</p>
      <textarea id="imp-text" rows="10" placeholder="2 Lightning Bolt (M11) 149\nNodo del Fato (FRF) 65\nKalamax foil">${esc(v)}</textarea>
      <button type="button" class="btn primary" data-inext>Preview ›</button>`;
    $('#imp-text').focus();
  }
  const keyOf = (r, id) => [r.type, r.title, id, ...['set', 'number', 'finish', 'game', 'product'].map(k => k === 'finish' ? (/foil|holo/i.test(r.fields?.finish || '') ? 'f' : /reverse/i.test(r.fields?.finish || '') ? 'r' : 'n') : k === 'number' ? String(r.fields?.number || '').replace(/^0+(?=\d)/, '') : r.fields?.[k] || (k === 'product' && r.type === 'carte' ? 'Single card' : ''))].map(norm).join('|');
  /* Stessa carta in lingue o edizioni diverse = voci separate. Un campo vuoto va bene con tutto (non si sa). */
  const langOf = r => { const v = r.fields?.language; return v ? lang(v) : ''; }, edOf = r => { const v = r.fields?.edition; return !v ? '' : r.type !== 'carte' ? norm(v) : /1st|first|prima/i.test(v) ? '1st' : norm(v); };
  const fits = (r, i) => { let n = 1; for (const f of [langOf, edOf]) { const a = f(r), b = f(i); if (a === b) n++; else if (a && b) return 0; } return n; };   // 0 = altra stampa; più alto = più uguale
  const best = (r, l) => (l || []).map(i => [fits(r, i), i]).filter(x => x[0]).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
  /* Carta importata nella collezione che era in wishlist: si sposta, come con "I own it" nei set.
     La lingua non conta, tranne il giapponese (è un'altra stampa); la finitura solo se in wishlist è scritta. */
  const cardKey = r => [r.title, r.fields?.game, r.fields?.set, String(r.fields?.number || '').split('/')[0].replace(/^0+(?=\d)/, '')].map(norm).join('|');
  const fin = r => /foil|holo/i.test(r.fields?.finish || '') && !/reverse/i.test(r.fields.finish) ? 'f' : /reverse/i.test(r.fields?.finish || '') ? 'r' : 'n';
  function wishes() {
    const m = new Map(), used = new Set();
    for (const i of items) if (i.type === 'carte' && i.wishlist && !gone(i)) { const k = cardKey(i); if (!m.has(k)) m.set(k, []); m.get(k).push(i); }
    for (const r of S.rows) {
      r.wished = null;
      if (S.dest !== 'own' || r.own || r.off || r.type !== 'carte' || !r.fields.set || !r.fields.number || (r.same && S.dup === 'skip')) continue;
      const w = (m.get(cardKey(r)) || []).find(i => !used.has(i) && (langOf(r) === 'JP') === (langOf(i) === 'JP') && (!i.fields?.finish || fin(i) === fin(r)));
      if (w) { used.add(w); r.wished = w; }
    }
  }
  const pfOf = r => portfolios.find(p => norm(p.name) === norm(r.pfName))?.id || (r.pfName ? 'new:' + r.pfName : S.pf);
  function dups() { const m = new Map(); for (const i of items) if (!gone(i) && !!i.wishlist === (S.dest === 'wish')) { const k = keyOf(i, pf(i)); if (!m.has(k)) m.set(k, []); m.get(k).push(i); } for (const r of S.rows) { if (!r.fields.game && r.type === 'carte') r.fields.game = S.game; r.same = r.extra?.sold || r.extra?.gifted ? null : best(r, m.get(keyOf(r, pfOf(r)))); } wishes(); }
  async function load(data, text) {
    const my = ++tok;
    S = { ...data, text, dest: 'own', pf: currentPortfolio !== 'tutti' ? currentPortfolio : portfolios[0].id, game: 'Magic', dup: data.src === 'collectr' ? 'set' : 'skip', paid: '' };
    if (!S.rows.length) throw new Error('No cards found in this list.');
    S.noGame = S.rows.some(r => r.type === 'carte' && !r.fields.game);
    await look(my);
  }
  async function look(my) {
    $('#imp-back').hidden = false; $('#imp-title').textContent = 'Preview';
    body().innerHTML = '<div class="scan-busy"><div class="spin"></div><p id="imp-step">Looking up the cards…</p></div>';
    try { await resolve(S.rows, (d, n) => { const p = $('#imp-step'); if (p && my === tok) p.textContent = `Looking up the cards… ${d}/${n}`; }); S.net = false; } catch { S.net = true; }
    if (my === tok) { preview(); shownAt = performance.now(); }
  }
  // prezzo già scritto nel file: si vede in corsivo dentro il campo; se scrivi un prezzo, vale il tuo per tutte
  function fromFile(l) {
    const p = l.map(r => r.paid).filter(v => v != null), one = new Set(p).size === 1;
    if (!p.length) return 'optional';
    return p.length < l.length ? `${p.length} of ${l.length} from file` : one ? `${eur(p[0])} from file` : 'mixed, from file';
  }
  const eur = v => '€' + Number(v).toFixed(2);
  let shownAt = 0;   // un doppio tocco sul file arriverebbe sul pulsante Import: per un attimo non conta
  function preview() {
    dups();
    const on = S.rows.filter(r => !r.off), qty = on.reduce((s, r) => s + r.quantity, 0), same = on.filter(r => r.same).length, wished = on.filter(r => r.wished).length, add = S.dup === 'skip' ? on.length - same : on.length;
    const unk = r => r.type === 'carte' && (r.fields.game === 'Magic') && !r.own && !r.found && (r.fields.product || 'Single card') === 'Single card';
    const chk = on.filter(r => r.found && !r.exact).length, no = S.rows.filter(unk).length;
    const seg = (attr, cur, l) => `<div class="seg sm">${l.map(([k, t]) => `<button type="button" class="${cur === k ? 'on' : ''}" data-${attr}="${k}">${t}</button>`).join('')}</div>`;
    const own = S.src === 'magpie', noPf = S.rows.some(r => !r.pfName);
    body().innerHTML = `<div class="imp-sum"><b>${on.length} ${on.length === 1 ? 'entry' : 'entries'}</b> · ${qty} ${qty === 1 ? 'copy' : 'copies'} <small>${esc(FORMATS.find(f => f[0] === S.src)[2])}</small></div>
      ${S.net ? '<p class="hint">⚠️ The online lookup did not answer: names, pictures and prices may be incomplete.</p>' : ''}
      ${chk || no ? `<p class="hint">${[chk ? `<b class="imp-c">≈ ${chk}</b> found by name: check the version` : '', no ? `<b class="imp-c">? ${no}</b> not recognised${S.src === 'text' ? ': left out, tap to add anyway' : ''}` : ''].filter(Boolean).join(' · ')}</p>` : ''}
      ${S.noGame ? `<label>Game<select id="imp-game">${TYPES.carte.fields.find(f => f.key === 'game').options.map(o => `<option${o === S.game ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>` : ''}
      ${own ? '' : seg('idest', S.dest, [['own', '📦 Collection'], ['wish', '⭐ Wishlist']])}
      ${noPf || !own ? `<div class="imp-two">${noPf ? `<label>Portfolio<select id="imp-pf">${portfolios.map(p => `<option value="${esc(p.id)}"${p.id === S.pf ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>` : ''}
        ${S.dest === 'own' && !own ? `<label>Price paid each (€)<input id="imp-paid" inputmode="decimal" autocomplete="off" placeholder="${esc(fromFile(on))}" value="${esc(S.paid)}"></label>` : ''}</div>` : ''}
      ${same ? `<div><p class="hint">${same} already in MAGPIE:</p>${seg('idup', S.dup, [['skip', 'Skip'], ['add', 'Add copies'], ['set', 'Update quantity']])}</div>` : ''}
      ${wished ? `<p class="hint">⭐ ${wished} in your wishlist: ${wished === 1 ? 'it moves' : 'they move'} to the collection.</p>` : ''}
      <p class="hint">Tap a row to leave it out.</p>
      <div class="imp-list">${S.rows.map((r, k) => `<button type="button" class="imp-row${r.off ? ' off' : ''}" data-ir="${k}">${r.small ? `<img src="${esc(r.small)}" alt="" loading="lazy">` : `<span class="ph0">${TYPES[r.type]?.icon || '🃏'}</span>`}
        <span class="t"><b>${r.quantity > 1 ? `${r.quantity}× ` : ''}${esc(r.title)}</b><small>${esc([r.fields.set, r.fields.number && '#' + r.fields.number, /foil|holo|reverse/i.test(r.fields.finish || '') ? '✦ Foil' : '', r.fields.language, edOf(r) === '1st' ? '1st edition' : ''].filter(Boolean).join(' · '))}</small></span>
        <span class="s">${r.off ? (unk(r) ? '<i>?</i>' : 'left out') : r.same ? 'already here' : r.wished ? '⭐' : unk(r) ? '<i>?</i>' : r.found && !r.exact ? '<i>≈</i>' : ''}</span></button>`).join('')}</div>
      <div class="imp-go"><button type="button" class="btn primary" data-igo ${add ? '' : 'disabled'}>${add ? `Import ${add} ${add === 1 ? 'entry' : 'entries'}` : 'Nothing new to import'}</button></div>`;
  }
  async function run() {
    dups();
    const now = Date.now(), t = S.paid.replace(',', '.').replace('€', '').trim(), paid0 = /^\d+(\.\d+)?$/.test(t) ? Number(t) : null, put = new Map(), fresh = new Map(); let added = 0, updated = 0, skipped = 0, moved = 0;
    for (const r of S.rows) {
      if (r.off) continue;
      const w = r.wished;
      if (r.same) {
        if (w) { await DB.delete(w.id); if (typeof Sync !== 'undefined') Sync.markDeleted(w.id); moved++; }   // ce l'hai già: via dalla wishlist
        if (S.dup === 'skip') { skipped++; continue; }
        r.same.quantity = S.dup === 'add' ? (Number(r.same.quantity) || 1) + r.quantity : r.quantity;
        if (S.src === 'collectr' && r.value != null && !r.same.valueManual) r.same.value = r.value;
        r.same.updatedAt = now; put.set(r.same.id, r.same); updated++; continue;
      }
      const id = (r.pfName && ensurePortfolio(r.pfName)) || S.pf, k = [keyOf(r, id), langOf(r), edOf(r)].join('|'), wish = r.own ? r.wish : S.dest === 'wish';
      if (!r.own && fresh.has(k)) { fresh.get(k).quantity += r.quantity; continue; }   // stessa carta su due righe
      const fields = { ...r.fields }; Object.keys(fields).forEach(x => { if (fields[x] === '' || fields[x] == null) delete fields[x]; });
      if (w) {   // stessa voce, ora posseduta: restano immagine, avvisi e storico dei prezzi
        Object.assign(w, { wishlist: false, updatedAt: now, portfolio: id, quantity: r.quantity, paid: paid0 ?? r.paid ?? w.paid ?? null, condition: r.condition || w.condition || '', notes: [w.notes, r.notes].filter(Boolean).join('\n'), fields: { ...w.fields, ...fields } });
        fresh.set(k, w); put.set(w.id, w); added++; moved++; continue;
      }
      const it = { id: uid(), createdAt: now, updatedAt: now, type: r.type, title: r.title, fields, condition: r.condition || '', quantity: r.quantity, value: r.value ?? r.price ?? null, paid: r.own ? r.paid : wish ? r.paid ?? null : paid0 ?? r.paid ?? null,
        notes: r.notes || '', tags: [], location: '', loanedTo: '', loanedDate: '', sold: false, wishlist: wish, portfolio: id, ...(r.extra || {}), ...(r.img ? { imageUrl: r.img, imageExact: r.exact } : {}), ...(r.sref ? { sref: r.sref } : {}) };
      fresh.set(k, it); put.set(it.id, it); added++;
    }
    await DB.putMany([...put.values()]);
    items = await DB.all();
    if (!S.rows.some(r => r.own)) { currentTab = 'carte'; showWish = S.dest === 'wish'; }
    renderPortfolioSelect(); render();
    $('#dlg-import').close(); $('#dlg-menu').close();
    toast([`${added} added`, moved ? `${moved} off the wishlist` : '', updated ? `${updated} updated` : '', skipped ? `${skipped} already here` : ''].filter(Boolean).join(' · '), 5000);
    // immagini degli altri giochi, una alla volta
    (async () => {
      for (const it of fresh.values()) if (needsImage(it)) await autoImage(it);
      await backfillHistory().catch(() => {}); await Wish.seed();   // andamento passato delle carte appena aggiunte
    })().catch(() => {});
  }

  function bind() {
    $('#btn-import-list').addEventListener('click', open);
    const d = $('#dlg-import');
    $('#imp-back').addEventListener('click', () => { tok++; if (S?.src === 'text') { const t = S.text; S = null; textForm(t); } else { S = null; pick(); } });
    d.addEventListener('close', () => { tok++; });
    d.addEventListener('change', async e => {
      const t = e.target;
      if (t.dataset.ifile) { const f = t.files[0]; t.value = ''; if (!f) return; try { const x = await f.text(); await load(fromCSV(x)); } catch (err) { S = null; pick(); alert('Import failed: ' + err.message); } return; }
      if (t.id === 'imp-pf') { S.pf = t.value; preview(); }
      if (t.id === 'imp-game') { S.game = t.value; S.rows.forEach(r => { if (!r.found) r.fields.game = ''; }); await look(++tok); }
    });
    d.addEventListener('input', e => { if (e.target.id === 'imp-paid') S.paid = e.target.value; });
    d.addEventListener('click', async e => {
      const b = e.target.closest('[data-if],[data-inext],[data-idest],[data-idup],[data-ir],[data-igo]'); if (!b) return;
      if (b.dataset.if) { textForm(); return; }
      if ('inext' in b.dataset) { const x = $('#imp-text').value; try { await load(fromText(x), x); } catch (err) { S = null; textForm(x); alert(err.message); } return; }
      const top = d.querySelector('.dlg-body').scrollTop;
      if (b.dataset.idest) S.dest = b.dataset.idest;
      if (b.dataset.idup) S.dup = b.dataset.idup;
      if (b.dataset.ir) { const r = S.rows[b.dataset.ir]; r.off = !r.off; }
      if ('igo' in b.dataset) { if (performance.now() - shownAt < 900) return; b.disabled = true; await run(); return; }
      preview(); d.querySelector('.dlg-body').scrollTop = top;
    });
  }
  return { bind, open };
})();
