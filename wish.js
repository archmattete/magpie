/* ===================== Wishlist: avvisi di prezzo, To buy / Waiting, invio a CardTrader =====================
   item.alert = { mode: 'below' | 'drop', price, pct, days }   (avviso sul prezzo)
   item.buy   = 'yes' (spostata a mano in To buy) | 'no' (tenuta in Waiting) | undefined (decide l'avviso)
   Il prezzo di ogni giorno delle carte in wishlist è tenuto in localStorage (wishLog), riempito dai
   prezzi di ogni giorno e, per il passato, dai pacchetti dello storico notturno. */
const Wish = (() => {
  const KEEP = 120;
  // Segno tondo di Select / Deselect, come la spunta sulle carte selezionate
  const CK = on => `<svg class="ck" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/>${on ? '<path d="M7.8 12.4l2.9 2.9 5.6-6"/>' : ''}</svg>`;
  let log = {};
  try { log = JSON.parse(localStorage.getItem('wishLog') || '{}'); } catch { }
  const saveLog = () => { try { localStorage.setItem('wishLog', JSON.stringify(log)); } catch { } };
  let sub = localStorage.getItem('wishSub') || 'buy';      // sezione aperta: 'buy' | 'wait'
  let selecting = false, selWish = false;     // selWish: la selezione è partita nella wishlist
  const sel = new Set();
  let wishSet = (localStorage.getItem('wishSet') || '').toLowerCase();     // filtro per set nella wishlist ('' = tutti)
  // Stesso set scritto in modi diversi ("M6a: 30th CELEBRATION" / "M6a: 30th Celebration"): una sola etichetta
  const setOf = i => (i.fields?.set || '').trim().toLowerCase();

  const num = v => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));
  const eur = n => moneyText(n);
  const isWish = i => i.wishlist && !gone(i);

  /* ---------- Registro dei prezzi ---------- */
  function record() {
    const td = today(), from = dayAdd(td, -KEEP);
    let ch = false;
    for (const i of items) {
      if (!isWish(i)) continue;
      const v = num(i.value);
      if (v == null) continue;
      const l = log[i.id] || (log[i.id] = {});
      if (l[td] !== v) { l[td] = v; ch = true; }
    }
    for (const id of Object.keys(log)) {
      const it = items.find(i => i.id === id);
      if (!it || !isWish(it)) { delete log[id]; ch = true; continue; }
      for (const d of Object.keys(log[id])) if (d < from) { delete log[id][d]; ch = true; }
    }
    if (ch) saveLog();
  }
  // Prezzi passati dai pacchetti dello storico (una volta per aggiornamento notturno)
  let seeding = null;
  async function seed() {
    if (seeding) return seeding.then(() => seed());
    if (navigator.onLine === false) return;
    seeding = (async () => {
      let index;
      try { index = await (await fetch(HIST_URL + 'index.json', { cache: 'no-cache' })).json(); } catch { return; }
      if (!index?.lastDay) return;
      let tried = {};
      try { tried = JSON.parse(localStorage.getItem('wishSeed') || '{}'); } catch { }
      const stamp = index.built || index.lastDay, td = today();
      const list = items.filter(i => isWish(i) && i.type === 'carte' && tried[i.id] !== stamp);
      const refs = new Map();
      for (const i of list) { const r = histRef(i, index); tried[i.id] = stamp; if (r && index.packs.includes(r.pack)) refs.set(i.id, r); }
      const names = [...new Set([...refs.values()].map(r => r.pack))], packs = new Map();
      await Promise.all(Array.from({ length: 4 }, async () => {
        while (names.length) { const n = names.shift(); try { packs.set(n, await (await fetch(HIST_URL + n + '.json')).json()); } catch { } }
      }));
      let ch = false;
      for (const i of list) {
        const r = refs.get(i.id), pack = r && packs.get(r.pack);
        const ser = pack && histSeries(i, pack, pack.cards[r.key]);
        if (!ser) continue;
        const last = ser[ser.length - 1], cur = num(i.value);
        const abs = false;   // in proporzione al valore della carta, come lo storico della collezione
        if (!abs && (!last || cur == null)) continue;
        const l = log[i.id] || (log[i.id] = {});
        for (let k = 0; k < KEEP; k++) {
          const d = dayAdd(td, -k - 1);
          if (l[d] != null || d < pack.days[0]) continue;
          const p = histPrice(pack, ser, d);
          if (p == null) continue;
          l[d] = Math.round((abs ? p : cur * p / last) * 100) / 100;
          ch = true;
        }
      }
      localStorage.setItem('wishSeed', JSON.stringify(tried));
      if (ch) { saveLog(); render(); }
    })().finally(() => { seeding = null; });
    return seeding;
  }
  // il valore è cambiato fonte (es. da Cardmarket a TCGplayer): i prezzi passati si riportano in scala
  function rescale(id, k, only = () => true) {
    const l = log[id]; if (!l) return;
    for (const d of Object.keys(l)) if (only(l[d])) l[d] = Math.round(l[d] * k * 100) / 100;
    saveLog();
  }
  // Serie [{day, v}] in ordine di data
  const series = i => Object.entries(log[i.id] || {}).sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, v]) => ({ day, v }));
  function priceAgo(i, days) {
    const d = dayAdd(today(), -days), s = series(i);
    let p = null;
    for (const e of s) { if (e.day <= d) p = e.v; else break; }
    return p ?? (s.length && s[0].day <= dayAdd(today(), -Math.ceil(days / 2)) ? s[0].v : null);
  }

  /* ---------- Stato dell'avviso ---------- */
  function state(i) {
    const a = i.alert, now = num(i.value);
    if (!a || !isWish(i)) return null;
    if (a.mode === 'drop') {
      const ref = priceAgo(i, a.days || 7);
      const ch = ref && now != null ? (now - ref) / ref * 100 : null;
      const hit = ch != null && ch <= -(a.pct || 20);
      return { hit, now, ref, ch, label: ch != null ? `${ch > 0 ? '+' : ch < 0 ? '−' : ''}${Math.abs(Math.round(ch))}% in ${a.days || 7} days` : `watching −${a.pct || 20}%` };
    }
    const target = num(a.price);
    if (target == null) return null;
    return { hit: now != null && now <= target, now, target, need: now ? (target - now) / now * 100 : null,
      label: `${now != null ? eur(now) + ' · ' : ''}target ${eur(target)}` };
  }
  const hit = i => !!state(i)?.hit;
  const toBuy = i => isWish(i) && (i.buy === 'yes' || (i.buy !== 'no' && hit(i)));
  const hits = () => items.filter(inPortfolio).filter(i => isWish(i) && i.buy !== 'no' && hit(i));

  // Etichetta sotto l'immagine nella lista
  function pill(i) {
    if (!isWish(i)) return '';
    const s = state(i);
    if (i.buy === 'yes' && !s?.hit) return `<div class="wpill on">✋ ${num(i.value) != null ? eur(num(i.value)) + ' · ' : ''}moved by you</div>`;
    if (s) return `<div class="wpill${s.hit ? ' on' : ''}">🔔 ${esc(s.label)}</div>`;
    return '';
  }

  /* ---------- Sezioni nella wishlist ---------- */
  const inView = () => wishView();
  function filter(list) {
    if (!inView()) return list;
    list = list.filter(i => (sub === 'buy') === toBuy(i));
    if (wishSet && list.some(i => setOf(i) === wishSet)) list = list.filter(i => setOf(i) === wishSet);
    return list;
  }
  // Etichette dei set della sezione aperta (le più numerose prima)
  function setChips(list) {
    const n = new Map();
    const names = new Map();   // per ogni set, la grafia più usata
    for (const i of list) {
      const k = setOf(i); if (!k) continue;
      n.set(k, (n.get(k) || 0) + 1);
      const v = names.get(k) || {}, w = i.fields.set.trim(); v[w] = (v[w] || 0) + 1; names.set(k, v);
    }
    const label = k => Object.entries(names.get(k)).sort((a, b) => b[1] - a[1])[0][0];
    if (n.size < 2) return '';
    const on = n.has(wishSet) ? wishSet : '';
    const chip = (k, label) => `<button type="button" class="fchip${on === k ? ' on' : ''}" data-wset="${esc(k)}">${label}</button>`;
    return `<div class="fchips wsets">${chip('', `All sets · ${list.length}`)}${[...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, c]) => chip(k, `${esc(label(k))} · ${c}`)).join('')}</div>`;
  }
  function renderBar(scope) {
    const box = $('#wishsub');
    if (selecting && (selWish !== inView() || !selectable())) stopSelect();
    $('#btn-select').hidden = inView() || !selectable() || selecting;
    if (!inView()) { box.hidden = true; box.innerHTML = ''; $('#wish-cta').hidden = true; renderDock(); return; }
    const all = scope.filter(isWish);
    const buy = all.filter(toBuy), wait = all.filter(i => !toBuy(i));
    const tot = buy.reduce((s, i) => s + (num(i.value) || 0) * (Number(i.quantity) || 1), 0);
    const al = wait.filter(i => i.alert).length;
    box.hidden = false;
    box.innerHTML = `
      <div class="tab2s">
        <button class="tab2 buy${sub === 'buy' ? ' on' : ''}" data-sub="buy"><b>🛒 To buy · ${buy.length}</b><small class="money">${eur(tot)} in total</small></button>
        <button class="tab2 wait${sub === 'wait' ? ' on' : ''}" data-sub="wait"><b>⏳ Waiting · ${wait.length}</b><small>${al} with a price alert</small></button>
      </div>
      <div class="sub-row"><span class="hint">${sub === 'buy' ? 'At or under your price · ✋ added by you' : 'Set a price alert: the card moves to To buy when it gets there'}</span>
        <button class="btn sm" id="wish-select"${selecting ? ' hidden' : ''}>${CK(true)}Select</button></div>
      ${setChips(sub === 'buy' ? buy : wait)}`;
    const cta = $('#wish-cta');
    cta.hidden = selecting || sub !== 'buy' || !buy.length;
    cta.textContent = `🛒 Send ${buy.length} ${buy.length === 1 ? 'card' : 'cards'} to CardTrader`;
    renderDock();
  }
  function decorate() {
    if (!inView() && !selecting) return;
    for (const el of document.querySelectorAll(selecting ? '#list .item' : '#list .item.wish')) {
      const i = items.find(x => x.id === el.dataset.id);
      if (inView()) el.classList.toggle('buy', !!i && toBuy(i));
      el.classList.toggle('picked', sel.has(el.dataset.id));
      if (selecting && !el.querySelector('.tick')) el.querySelector('.thumb').insertAdjacentHTML('beforeend', '<span class="tick"></span>');
    }
  }
  function banner() {
    const n = hits().length, box = $('#wish-banner');
    const seen = localStorage.getItem('wishSeen') || '';
    const key = hits().map(i => i.id).sort().join(',');
    box.hidden = !n || (inView() && sub === 'buy') || seen === key;
    box.innerHTML = n ? `🔔 <b>${n} wishlist ${n === 1 ? 'card' : 'cards'}</b> reached your price · tap to see ${n === 1 ? 'it' : 'them'}` : '';
    box.dataset.key = key;
    const bell = $('#btn-bell');
    bell.hidden = !n;
    bell.querySelector('i').textContent = n;
  }

  /* ---------- Selezione multipla ---------- */
  // Si può selezionare nella lista normale (non nelle viste Regali / Da vedere)
  const selectable = () => currentTab !== 'gifts' && !wantView();
  function startSelect() { selecting = true; selWish = inView(); sel.clear(); document.body.classList.add('selecting'); render(); }
  function stopSelect() { selecting = false; sel.clear(); document.body.classList.remove('selecting'); $('#wish-dock').hidden = true; }
  // Tutti gli oggetti visibili nella lista sono già selezionati?
  const shown = () => [...document.querySelectorAll('#list .item')].map(e => e.dataset.id);
  const allPicked = () => { const ids = shown(); return ids.length > 0 && ids.every(id => sel.has(id)); };
  function renderDock() {
    const d = $('#wish-dock');
    d.hidden = !selecting;
    if (!selecting) return;
    const list = items.filter(i => sel.has(i.id));
    const tot = list.reduce((s, i) => s + (num(i.value) || 0) * (Number(i.quantity) || 1), 0);
    d.innerHTML = `
      <div class="dock-top"><button class="icon-btn" data-dk="close" aria-label="Cancel">✕</button><b>${sel.size} selected</b><span class="money">${eur(tot)}</span><button class="btn sm" data-dk="all">${allPicked() ? CK(false) + 'Deselect all' : CK(true) + 'Select all'}</button></div>
      ${selWish ? `<div class="dock-btns two">
        <button class="btn" data-dk="buy" ${sel.size ? '' : 'disabled'}>🛒 Move to To buy</button>
        <button class="btn" data-dk="wait" ${sel.size ? '' : 'disabled'}>⏳ Move to Waiting</button>
        <button class="btn" data-dk="alert" ${sel.size ? '' : 'disabled'}>🔔 Set price alert</button>
        <button class="btn" data-dk="pf" ${sel.size ? '' : 'disabled'}>📁 Move to portfolio</button>
        ${sub === 'buy' ? `<button class="btn primary" data-dk="send" ${sel.size ? '' : 'disabled'}>🛒 Send to CardTrader</button>` : ''}
      </div>` : `<div class="dock-btns two">
        <button class="btn" data-dk="paid" ${sel.size ? '' : 'disabled'}>💶 Purchase price</button>
        <button class="btn" data-dk="pf" ${sel.size ? '' : 'disabled'}>📁 Move to portfolio</button>
      </div>`}`;
  }
  async function bulk(fn) {
    const list = items.filter(i => sel.has(i.id)), now = Date.now();
    list.forEach(i => { fn(i); i.updatedAt = now; });
    await DB.putMany(list);
    return list;
  }
  async function dock(act) {
    if (act === 'close') { stopSelect(); render(); return; }
    if (act === 'all') {
      const ids = shown();
      if (allPicked()) sel.clear(); else ids.forEach(id => sel.add(id));
      decorate(); renderDock(); return;
    }
    if (!sel.size) return;
    if (act === 'send') { openSend(items.filter(i => sel.has(i.id))); return; }
    if (act === 'pf') { openMovePf(); return; }
    if (act === 'paid') { openPaid(); return; }
    if (act === 'buy' || act === 'wait') {
      const n = (await bulk(i => { i.buy = act === 'buy' ? 'yes' : 'no'; })).length;
      toast(`${n} ${n === 1 ? 'card' : 'cards'} moved to ${act === 'buy' ? 'To buy' : 'Waiting'}`);
      stopSelect(); render(); return;
    }
    if (act === 'alert') {
      const a = prompt('Price alert for the selected cards.\n\nWrite a drop in percent (e.g. 20 = alert when the price drops 20% in 7 days)\nor a share of today\'s price with "of" (e.g. "80 of" = alert at 80% of today\'s price).', '20');
      if (a == null) return;
      const m = a.trim().match(/^(\d+(?:[.,]\d+)?)\s*(of)?/i);
      if (!m) { toast('Write a number, e.g. 20'); return; }
      const v = Number(m[1].replace(',', '.'));
      const n = (await bulk(i => {
        if (m[2]) { const now = num(i.value); if (now != null) i.alert = { mode: 'below', price: Math.round(now * v) / 100 }; }
        else i.alert = { mode: 'drop', pct: v, days: 7 };
        if (i.buy === 'no') i.buy = undefined;
      })).length;
      toast(`Price alert set on ${n} ${n === 1 ? 'card' : 'cards'}`);
      stopSelect(); render();
    }
  }

  /* ---------- Sposta in un portfolio ---------- */
  function openMovePf() {
    const list = items.filter(i => sel.has(i.id));
    const body = $('#movepf-body');
    $('#movepf-sub').textContent = `${list.length} ${list.length === 1 ? 'item' : 'items'} selected`;
    if (portfolios.length < 2) {
      body.innerHTML = `<p class="hint">You have only one portfolio. Create another one first, e.g. "To resell".</p>
        <button type="button" class="btn primary" data-mpf-manage>📁 Manage portfolios</button>`;
    } else {
      body.innerHTML = portfolios.map((p, k) => {
        const here = list.filter(i => pf(i) === p.id).length, all = here === list.length;
        return `<button type="button" class="mpf${all ? ' on' : ''}" data-mpf="${esc(p.id)}"${all ? ' disabled' : ''}>
          <b>${esc(p.name)}${k === 0 ? ' <small>main</small>' : ''}</b>
          <span>${all ? '✓ already here' : here ? `${here} of ${list.length} already here` : `${items.filter(i => pf(i) === p.id).length} items`}</span></button>`;
      }).join('');
    }
    $('#dlg-movepf').showModal();
  }
  async function movePf(id) {
    const n = (await bulk(i => { i.portfolio = id; })).filter(Boolean).length;
    $('#dlg-movepf').close();
    toast(`${n} ${n === 1 ? 'item' : 'items'} moved to ${pfName(id)}`);
    stopSelect(); render();
  }

  /* ---------- Prezzo d'acquisto per tutti ---------- */
  // "each" = stesso prezzo per ogni pezzo; "lot" = totale pagato, diviso per il numero di pezzi
  function openPaid() {
    const list = items.filter(i => sel.has(i.id)), qtyOf = l => l.reduce((s, i) => s + (Number(i.quantity) || 1), 0);
    const had = list.filter(i => i.paid != null).length, copies = qtyOf(list), body = $('#paid-body');
    let mode = 'each';
    body.innerHTML = `<p class="hint">${list.length} ${list.length === 1 ? 'item' : 'items'} selected${copies !== list.length ? ` · ${copies} copies` : ''}</p>
      <div class="seg sm" id="paid-mode"><button type="button" class="on" data-pm="each">Price each</button><button type="button" data-pm="lot">Total to split</button></div>
      <label><span id="paid-lab">Price each (€)</span><input id="paid-val" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00"></label>
      ${had ? `<label class="paid-over"><input type="checkbox" id="paid-over"> Replace the price of ${had} ${had === 1 ? 'item that already has' : 'items that already have'} one</label>` : ''}
      <p class="hint" id="paid-sum"></p>
      <button type="button" class="btn primary" id="paid-ok" disabled>Save</button>`;
    const plan = () => {
      const t = $('#paid-val').value.trim().replace('€', '').replace(',', '.').trim(), v = /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
      const todo = list.filter(i => i.paid == null || $('#paid-over')?.checked), n = qtyOf(todo);
      return { todo, n, each: v == null || !n ? null : Math.round((mode === 'lot' ? v / n : v) * 100) / 100 };
    };
    const upd = () => {
      const { todo, n, each } = plan();
      $('#paid-ok').disabled = each == null;
      $('#paid-sum').textContent = !todo.length ? 'All the selected items already have a price.' : each == null ? '' : `${eur(each)} each × ${n} = ${eur(each * n)}${had && !$('#paid-over').checked ? ` · ${had} left as ${had === 1 ? 'it is' : 'they are'}` : ''}`;
    };
    body.oninput = upd;
    body.onclick = async e => {
      const m = e.target.closest('[data-pm]')?.dataset.pm;
      if (m) { mode = m; body.querySelectorAll('[data-pm]').forEach(b => b.classList.toggle('on', b.dataset.pm === m)); $('#paid-lab').textContent = m === 'lot' ? 'Total paid (€)' : 'Price each (€)'; upd(); return; }
      if (e.target.id !== 'paid-ok') return;
      const { todo, each } = plan(); if (each == null) return;
      $('#paid-ok').disabled = true;
      const now = Date.now(); todo.forEach(i => { i.paid = each; i.updatedAt = now; });
      await DB.putMany(todo);
      $('#dlg-paid').close(); toast(`Purchase price ${eur(each)} set on ${todo.length} ${todo.length === 1 ? 'item' : 'items'}`);
      stopSelect(); render();
    };
    upd(); $('#dlg-paid').showModal(); $('#paid-val').focus();
  }

  /* ---------- Invio a CardTrader ---------- */
  let sending = [];
  const lineOf = i => { const f = i.fields || {}; return `${Number(i.quantity) || 1} ${i.title}${f.set ? ` (${f.set})` : ''}${f.number ? ' ' + f.number : ''}`; };
  function openSend(list) {
    sending = list;
    const tot = list.reduce((s, i) => s + (num(i.value) || 0) * (Number(i.quantity) || 1), 0);
    $('#send-sub').innerHTML = `${list.length} ${list.length === 1 ? 'card' : 'cards'} · <span class="money">${eur(tot)}</span> at today's prices`;
    $('#send-body').innerHTML = `
      <div class="send-list">${list.map(i => {
        const f = i.fields || {}, img = i.photo || i.imageUrl;
        return `<div class="send-row">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : '<span class="ph0">🃏</span>'}
          <div><b>${esc(i.title)}</b><small>${esc([f.set, f.number, f.language, /foil|holo|reverse/i.test(f.finish || '') ? f.finish : ''].filter(Boolean).join(' · '))}</small></div>
          <span class="money">${num(i.value) != null ? eur(num(i.value) * (Number(i.quantity) || 1)) : '—'}</span></div>`;
      }).join('')}</div>
      <div class="hint">List to paste in CardTrader:</div>
      <textarea class="send-text" readonly rows="5">${esc(list.map(lineOf).join('\n'))}</textarea>
      <div class="send-btns"><button class="btn" id="send-copy">📋 Copy list</button><button class="btn" id="send-csv">⬇️ CSV file</button></div>
      <div class="seg sm wl-mode">${[['new', '➕ New each time'], ['replace', '🔁 Always the same list']].map(([k, l]) => `<button type="button" class="${wlMode() === k ? 'on' : ''}" data-wlmode="${k}">${l}</button>`).join('')}</div>
      <button class="btn primary send-sync" id="send-ct">🔗 Create the wishlist on CardTrader</button>
      <p class="hint" id="send-ct-out">${wlHint()}</p>
      <p class="hint">After you buy them, tap a card → "✅ Bought" to move it to your collection.</p>`;
    $('#dlg-send').showModal();
  }
  const wlMode = () => localStorage.getItem('ctWlMode') || 'new';
  const wlHint = () => wlMode() === 'new'
    ? 'Creates a new private wishlist on CardTrader, one per game, numbered: MAGPIE_mtg_wishlist_1, _2… Old ones stay as they are.'
    : 'Creates the private wishlist "MAGPIE · To buy" on CardTrader, one per game, replacing the previous one.';
  async function sendCT(btn) {
    const out = $('#send-ct-out');
    if (!Sync.user()) { out.textContent = '⚠️ Sign in to Sync in the menu first: CardTrader works through your MAGPIE account.'; return; }
    btn.disabled = true;
    try {
      const r = await CardTrader.sendWishlist(sending, (k, n) => { out.textContent = `Matching cards on CardTrader… ${k}/${n}`; }, wlMode());
      const tot = r.made.reduce((s, m) => s + m.n, 0);
      out.innerHTML = r.made.length
        ? `✅ ${r.made.map(m => `${esc(m.game)}: ${m.n} ${m.n === 1 ? 'card' : 'cards'} in "${esc(m.name)}"`).join(' · ')}.${r.missing.length ? `<br>⚠️ Not found on CardTrader: ${esc(r.missing.join(', '))}.` : ''}<br><a href="https://www.cardtrader.com/wishlists" target="_blank" rel="noopener">Open my CardTrader wishlists ↗</a>`
        : `⚠️ No card could be matched on CardTrader${r.missing.length ? ': ' + esc(r.missing.join(', ')) : ''}.`;
      if (tot) toast(`${tot} cards sent to CardTrader`);
    } catch (e) { out.textContent = '⚠️ ' + e.message; }
    finally { btn.disabled = false; }
  }
  async function copyList() {
    const txt = sending.map(lineOf).join('\n');
    try { await navigator.clipboard.writeText(txt); toast('List copied: paste it in CardTrader'); }
    catch { const t = $('#send-body .send-text'); t.select(); document.execCommand('copy'); toast('List copied'); }
  }
  function csv() {
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['Quantity', 'Name', 'Game', 'Set', 'Number', 'Language', 'Finish', 'Price EUR'],
      ...sending.map(i => { const f = i.fields || {}; return [Number(i.quantity) || 1, i.title, f.game, f.set, f.number, f.language, f.finish, num(i.value) ?? '']; })];
    const blob = new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `magpie-to-buy-${today()}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  /* ---------- Box "Price alert" nella scheda ---------- */
  function renderSheet(item) {
    const box = $('#item-alert');
    if (!item || !isWish(item)) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    const a = item.alert, s = state(item), now = num(item.value);
    const mode = a?.mode || 'below';
    const tb = toBuy(item);
    box.innerHTML = `
      <div class="al-head"><b>🔔 Price alert</b><label class="switch"><input type="checkbox" id="al-on" ${a ? 'checked' : ''}><i></i></label></div>
      ${a ? `
        <div class="fchips"><button type="button" class="fchip${mode === 'below' ? ' on' : ''}" data-al="below">Below a price</button><button type="button" class="fchip${mode === 'drop' ? ' on' : ''}" data-al="drop">Drops by %</button></div>
        <div class="al-row">${mode === 'below'
          ? `<label class="al-in">€ <input id="al-price" type="number" inputmode="decimal" step="0.01" min="0" value="${a.price ?? ''}"></label>
             <span class="hint">${now != null ? `now <span class="money">${eur(now)}</span>` : 'no price yet'}${s?.need != null ? `<br>${s.hit ? '✅ reached' : `needs ${Math.round(s.need) > 0 ? '+' : '−'}${Math.abs(Math.round(s.need))}%`}` : ''}</span>`
          : `<label class="al-in">− <input id="al-pct" type="number" inputmode="numeric" min="1" max="95" value="${a.pct ?? 20}"> % in 7 days</label>
             <span class="hint">${s?.ch != null ? `now ${s.ch > 0 ? '+' : ''}${Math.round(s.ch)}%${s.hit ? ' · ✅ reached' : ''}` : 'needs a few days of prices'}</span>`}</div>
        <p class="hint">Checked every day with the nightly prices. You see it when you open MAGPIE.</p>`
        : '<p class="hint">Turn it on to move this card to 🛒 To buy when the price is right.</p>'}
      <div class="al-foot">
        <span class="hint">${tb ? '🛒 In To buy' : '⏳ In Waiting'}</span>
        <button type="button" class="btn sm" id="al-move">${tb ? '⏳ Move to Waiting' : '🛒 Move to To buy'}</button>
        <button type="button" class="btn sm good" id="al-bought">✅ Bought</button>
      </div>`;
  }
  async function saveAlert(item, patch) {
    Object.assign(item, patch, { updatedAt: Date.now() });
    if (editing && editing.id === item.id) Object.assign(editing, patch);
    await DB.put(item);
    renderSheet(item); renderItemMarket(item); render();
  }
  function bindSheet() {
    const box = $('#item-alert');
    const cur = () => editing && items.find(i => i.id === editing.id);
    box.addEventListener('change', e => {
      const it = cur(); if (!it) return;
      if (e.target.id === 'al-on') {
        const now = num(it.value);
        saveAlert(it, { alert: e.target.checked ? { mode: 'below', price: now != null ? Math.round(now * 80) / 100 : null } : undefined, buy: it.buy === 'no' ? undefined : it.buy });
      }
      if (e.target.id === 'al-price') saveAlert(it, { alert: { ...it.alert, price: num(e.target.value) } });
      if (e.target.id === 'al-pct') saveAlert(it, { alert: { ...it.alert, pct: Math.max(1, Math.min(95, num(e.target.value) || 20)), days: 7 } });
    });
    box.addEventListener('click', e => {
      const it = cur(); if (!it) return;
      const m = e.target.closest('[data-al]');
      if (m) { saveAlert(it, { alert: { ...it.alert, mode: m.dataset.al, pct: it.alert.pct ?? 20, days: 7 } }); return; }
      if (e.target.id === 'al-move') { saveAlert(it, { buy: toBuy(it) ? 'no' : 'yes' }); return; }
      if (e.target.id === 'al-bought') {
        const f = $('#item-form');
        f.wishlist.checked = false;
        if (f.paid.value === '' && f.value.value !== '') f.paid.value = f.value.value;
        if (!f.paidDate.value) f.paidDate.value = showDate(today());
        Object.assign(it, { alert: undefined, buy: undefined });
        if (editing) Object.assign(editing, { alert: undefined, buy: undefined });
        f.requestSubmit();
      }
    });
  }

  function bind() {
    $('#wishsub').addEventListener('click', e => {
      const t = e.target.closest('[data-sub]');
      if (t) { sub = t.dataset.sub; localStorage.setItem('wishSub', sub); render(); return; }
      if (e.target.id === 'wish-select') { startSelect(); return; }
      const w = e.target.closest('[data-wset]');
      if (w) { wishSet = w.dataset.wset; localStorage.setItem('wishSet', wishSet); render(); }
    });
    $('#btn-select').addEventListener('click', startSelect);
    $('#movepf-body').addEventListener('click', e => {
      const b = e.target.closest('[data-mpf]');
      if (b) { movePf(b.dataset.mpf); return; }
      if (e.target.closest('[data-mpf-manage]')) { $('#dlg-movepf').close(); renderPortfolioManager(); $('#dlg-pf').showModal(); }
    });
    $('#wish-cta').addEventListener('click', sendToBuy);
    $('#wish-dock').addEventListener('click', e => { const b = e.target.closest('[data-dk]'); if (b) dock(b.dataset.dk); });
    $('#wish-banner').addEventListener('click', () => { localStorage.setItem('wishSeen', $('#wish-banner').dataset.key); goBuy(); });
    $('#btn-bell').addEventListener('click', goBuy);
    $('#send-body').addEventListener('click', e => { if (e.target.id === 'send-copy') copyList(); if (e.target.id === 'send-csv') csv(); if (e.target.id === 'send-ct') sendCT(e.target);
      const m = e.target.closest('[data-wlmode]');
      if (m) { localStorage.setItem('ctWlMode', m.dataset.wlmode); $('#send-body').querySelectorAll('[data-wlmode]').forEach(b => b.classList.toggle('on', b === m)); $('#send-ct-out').textContent = wlHint(); }
    });
    bindSheet();
  }
  function sendToBuy() { openSend(items.filter(inPortfolio).filter(i => toBuy(i) && (!currentGame || gameName(i) === currentGame))); }
  function goBuy() { showWish = true; sub = 'buy'; localStorage.setItem('wishSub', sub); if (['loans', 'sold'].includes(currentTab)) currentTab = 'all'; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  // Click su una carta durante la selezione: la seleziona invece di aprirla
  function pick(id) {
    if (!selecting) return false;
    if (sel.has(id)) sel.delete(id); else sel.add(id);
    decorate(); renderDock();
    return true;
  }

  return { record, seed, rescale, state, toBuy, pill, filter, renderBar, decorate, banner, renderSheet, bind, pick, series, openSend, goBuy, sendToBuy, get selecting() { return selecting; }, _log: () => log };
})();
