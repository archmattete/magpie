/* ===================== "Where to find it": in quali buste, box, bundle e mazzi trovi una carta =====================
   Magic: file where-magic-<set>.json del ramo hist-data (probabilità per busta calcolate da MTGJSON, prezzi TCGplayer).
   Yu-Gi-Oh!: le stampe della carta da YGOPRODeck (set, rarità, immagine del set).
   Pokémon: solo il set, le probabilità carta per carta non sono pubbliche. */
const Where = (() => {
  const files = new Map();          // nome → Promise(json)
  let index = null, cur = null, finish = 'N', showAll = false, boxId = '#item-where';   // boxId: scheda, oppure foglio delle carte mancanti (#peek-where)
  const num = v => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));
  const eur = n => moneyText(n);
  const TCG_IMG = id => `https://tcgplayer-cdn.tcgplayer.com/product/${id}_200w.jpg`;
  const ICON = { booster_pack: '🎴', booster_box: '📦', bundle: '🎁', box_set: '🥫', deck: '🃏', multiple_decks: '🃏', deck_box: '🃏', limited_aid_tool: '🍕' };
  const few = () => (boxId === '#peek-where' ? 3 : 6);
  const oneIn = p => (p >= 0.995 ? 'always' : p >= 0.5 ? `${Math.round(p * 100)}%` : `≈1 in ${Math.round(1 / p)}`);

  async function getIndex() {
    if (index) return index;
    index = await (await fetch(HIST_URL + 'index.json', { cache: 'no-cache' })).json();
    return index;
  }
  function getFile(n) {
    if (!files.has(n)) files.set(n, fetch(HIST_URL + n + '.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { files.delete(n); throw e; }));
    return files.get(n);
  }
  const magicKey = i => (i.sref?.set && i.sref?.cn ? `${String(i.sref.set).toUpperCase()}:${i.sref.cn}` : null);

  // Probabilità di trovare la carta (normale, foil) in un prodotto
  function odds(w, pr, key) {
    let mn = 1, mf = 1;
    for (const [code, n] of Object.entries(pr.packs || {})) {
      const p = w.boosters[code]?.p[key];
      if (p) { mn *= (1 - p[0]) ** n; mf *= (1 - p[1]) ** n; }
    }
    for (const d of Object.keys(pr.decks || {})) if (w.decks[d]?.[key]) mn = 0;
    if (pr.cards?.[key + ':n']) mn = 0;
    if (pr.cards?.[key + ':f']) mf = 0;
    return [1 - mn, 1 - mf];
  }
  // Probabilità in una singola busta di un certo tipo
  const packOdds = (w, code, key) => w.boosters[code]?.p[key] || [0, 0];

  async function magicProducts(i) {
    const key = magicKey(i);
    if (!key) return null;
    const idx = await getIndex();
    const names = idx.where?.[key.split(':')[0]] || [];
    const out = [];
    for (const n of names) {
      const w = await getFile(n);
      for (const pr of w.products) {
        const [pn, pf] = odds(w, pr, key);
        if (pn > 0 || pf > 0) out.push({ w, pr, pn, pf });
      }
    }
    return { key, list: out };
  }

  /* ---------- Yu-Gi-Oh! ---------- */
  async function ygo(i) {
    const k = 'ygoSets:' + norm(i.title);
    let c = null;
    try { c = JSON.parse(localStorage.getItem(k) || 'null'); } catch { }
    if (!c || Date.now() - c.at > 7 * 864e5) {
      const r = await fetch('https://db.ygoprodeck.com/api/v7/cardinfo.php?name=' + encodeURIComponent(i.title));
      const d = r.ok ? await r.json() : null;
      c = { at: Date.now(), sets: d?.data?.[0]?.card_sets || [] };
      try { localStorage.setItem(k, JSON.stringify(c)); } catch { }
    }
    let imgs = null;
    try { imgs = JSON.parse(localStorage.getItem('ygoSetImgs') || 'null'); } catch { }
    if (!imgs || Date.now() - imgs.at > 14 * 864e5) {
      try {
        const all = await (await fetch('https://db.ygoprodeck.com/api/v7/cardsets.php')).json();
        imgs = { at: Date.now(), m: Object.fromEntries(all.filter(s => s.set_image).map(s => [s.set_name, [s.set_image, s.num_of_cards]])) };
        localStorage.setItem('ygoSetImgs', JSON.stringify(imgs));
      } catch { imgs = imgs || { m: {} }; }
    }
    // una riga per set (le rarità dello stesso set insieme)
    const by = new Map();
    for (const s of c.sets) {
      const e = by.get(s.set_name) || { name: s.set_name, code: s.set_code, prefix: s.set_code.split('-')[0], rar: [], img: imgs.m[s.set_name]?.[0], size: imgs.m[s.set_name]?.[1] };
      e.rar.push({ r: s.set_rarity, code: s.set_code, price: Number(s.set_price) > 0 ? Math.round(Number(s.set_price) * CardImages.USD_EUR * 100) / 100 : null });
      by.set(s.set_name, e);
    }
    const mine = String(i.fields?.number || '').toUpperCase();
    return [...by.values()].sort((a, b) => (b.rar.some(r => r.code === mine) - a.rar.some(r => r.code === mine)));
  }

  /* ---------- Sezione nella scheda ---------- */
  async function render(item, peek = false) {
    boxId = peek ? '#peek-where' : '#item-where';
    const box = $(boxId);
    cur = item;
    showAll = false;
    const g = item && item.type === 'carte' && (!item.fields?.product || item.fields.product === 'Single card') ? colorKey(item) : null;
    if (!g || !['magic', 'yugioh', 'pokemon'].includes(g) || !(item.wishlist || peek) || gone(item)) { box.hidden = true; box.innerHTML = ''; return; }
    finish = /foil|holo|reverse/i.test(item.fields?.finish || '') ? 'F' : 'N';
    box.hidden = false;
    box.innerHTML = '<div class="wh-head"><b>📦 Where to find it</b></div><p class="hint">Looking for products…</p>';
    try {
      if (g === 'magic') await drawMagic(item);
      else if (g === 'yugioh') await drawYgo(item);
      else drawPokemon(item);
    } catch (e) {
      if (cur === item) box.innerHTML = `<div class="wh-head"><b>📦 Where to find it</b></div><p class="hint">Could not load the products (${esc(e.message || 'offline')}).</p>`;
    }
  }
  let magicCache = null;
  async function drawMagic(item) {
    const box = $(boxId);
    const res = magicCache?.item === item ? magicCache.res : await magicProducts(item);
    magicCache = { item, res };
    if (cur !== item) return;
    if (!res) { box.innerHTML = '<div class="wh-head"><b>📦 Where to find it</b></div><p class="hint">This card is not linked to a set list yet (open it from 📚 Sets to link it).</p>'; return; }
    const k = finish === 'F' ? 'pf' : 'pn';
    const list = res.list.filter(x => x[k] > 0).sort((a, b) => (b[k] >= 0.995) - (a[k] >= 0.995) || (a.pr.cat === 'booster_pack' ? -1 : 0) - (b.pr.cat === 'booster_pack' ? -1 : 0) || b[k] - a[k]);
    const shown = showAll ? list : list.slice(0, few());
    const single = num(item.value);
    // la busta più conveniente in media per trovarla
    const packs = list.filter(x => x.pr.cat === 'booster_pack' && x.pr.price);
    const best = packs.map(x => ({ x, cost: x.pr.price / x[k] })).sort((a, b) => a.cost - b.cost)[0];
    box.innerHTML = `
      <div class="wh-head"><b>📦 Where to find it</b>
        <div class="seg sm"><button type="button" class="${finish === 'N' ? 'on' : ''}" data-wf="N">Normal</button><button type="button" class="${finish === 'F' ? 'on' : ''}" data-wf="F">✦ Foil</button></div></div>
      ${list.length ? `<div class="wh-list">${shown.map(x => {
        const p = x[k], pr = x.pr;
        return `<button type="button" class="wh-row" data-prod="${esc(x.w.set)}|${esc(pr.full)}">
          <span class="wh-img">${pr.tcg ? `<img src="${TCG_IMG(pr.tcg)}" alt="" loading="lazy" onerror="this.replaceWith('${ICON[pr.cat] || '📦'}')">` : ICON[pr.cat] || '📦'}</span>
          <span class="wh-t"><b>${esc(pr.name)}</b><small>${esc(contentsLine(pr))}</small></span>
          <span class="wh-r"><b class="${p >= 0.995 ? 'good' : ''}">${p >= 0.995 ? '✓ inside' : oneIn(p)}</b>${pr.price != null ? `<small class="money">${eur(pr.price)}</small>` : ''}</span></button>`;
      }).join('')}</div>
      ${list.length > shown.length ? `<button type="button" class="linkb" data-wall>Show all ${list.length}</button>` : ''}
      ${best && single != null ? `<p class="wh-tip">💡 The single costs <b class="money">${eur(single)}</b>. Opening ${esc(best.x.pr.name)}s you'd spend about <b class="money">${eur(best.cost)}</b> on average to pull it${best.cost > single * 1.5 ? ' — buying the single is cheaper.' : '.'}</p>` : ''}`
      : `<p class="hint">Not found in any ${finish === 'F' ? 'foil ' : ''}product of the sets MAGPIE follows.</p>`}
      <p class="hint">Odds per product from MTGJSON booster data · prices from TCGplayer.</p>`;
  }
  function contentsLine(pr) {
    const bits = [];
    for (const [c, n] of Object.entries(pr.packs || {})) bits.push(`${n} ${c.replace(/-/g, ' ')}${n > 1 ? ' packs' : ' pack'}`);
    const d = Object.keys(pr.decks || {}).filter(d => !/land pack/i.test(d));
    if (d.length) bits.push(d.length === 1 ? 'deck' : `${d.length} decks`);
    if (pr.cards) bits.push('promo card');
    return bits.join(' + ') || (pr.cat || '').replace(/_/g, ' ');
  }
  async function drawYgo(item) {
    const box = $(boxId);
    const sets = await ygo(item);
    if (cur !== item) return;
    const mine = String(item.fields?.number || '').toUpperCase();
    box.innerHTML = `
      <div class="wh-head"><b>📦 Where to find it</b></div>
      ${sets.length ? `<div class="wh-list">${sets.slice(0, showAll ? 99 : few()).map(s => `
        <button type="button" class="wh-row${s.rar.some(r => r.code === mine) ? ' mine' : ''}" data-yset="${esc(s.name)}">
          <span class="wh-img">${s.img ? `<img src="${esc(s.img)}" alt="" loading="lazy" onerror="this.replaceWith('🎴')">` : '🎴'}</span>
          <span class="wh-t"><b>${esc(s.name)}</b><small>${esc(s.rar.map(r => r.r).join(' · '))}</small></span>
          <span class="wh-r"><b>${esc(s.code)}</b>${s.rar.find(r => r.price) ? `<small class="money">${eur(Math.min(...s.rar.filter(r => r.price).map(r => r.price)))}</small>` : ''}</span></button>`).join('')}</div>
        ${sets.length > few() && !showAll ? `<button type="button" class="linkb" data-wall>Show all ${sets.length}</button>` : ''}`
      : '<p class="hint">No prints found on YGOPRODeck.</p>'}
      <p class="hint">Prints from YGOPRODeck · prices are TCGplayer singles. Pull rates aren't published card by card.</p>`;
    ygoSets = sets;
  }
  let ygoSets = [];
  function drawPokemon(item) {
    const f = item.fields || {};
    $(boxId).innerHTML = `
      <div class="wh-head"><b>📦 Where to find it</b></div>
      <div class="wh-list"><div class="wh-row"><span class="wh-img">🎴</span><span class="wh-t"><b>${esc(f.set || 'Its set')} booster packs</b><small>${esc([f.rarity, f.number].filter(Boolean).join(' · '))}</small></span></div></div>
      <p class="hint">Pokémon doesn't publish odds card by card, so MAGPIE can't say which box is best. Booster boxes, ETBs and blisters of this set all contain these packs.</p>`;
  }

  /* ---------- Scheda prodotto ---------- */
  function wishOthers(pred) {
    return items.filter(i => i.wishlist && !gone(i) && i.id !== cur?.id && i.type === 'carte').map(i => ({ i, p: pred(i) })).filter(x => x.p > 0).sort((a, b) => b.p - a.p);
  }
  async function openMagicProduct(setCode, full) {
    const res = magicCache?.res;
    const x = res?.list.find(y => y.w.set === setCode && y.pr.full === full);
    if (!x) return;
    const { w, pr } = x, key = res.key, k = finish === 'F' ? 'pf' : 'pn';
    const others = wishOthers(i => {
      const kk = magicKey(i);
      if (!kk) return 0;
      const o = odds(w, pr, kk);
      return isFoilItem(i) ? o[1] : o[0];
    });
    const all = [{ i: cur, p: x[k] }, ...others];
    const atLeast = 1 - all.reduce((m, o) => m * (1 - o.p), 1);
    const singles = all.reduce((s, o) => s + (num(o.i.value) || 0), 0);
    const packRows = Object.entries(pr.packs || {}).map(([c, n]) => {
      const p = packOdds(w, c, key)[finish === 'F' ? 1 : 0];
      return `<div class="mk-row"><span>${n} × ${esc((w.boosters[c]?.name || c).replace(w.name + ' ', ''))}</span><b>${p ? oneIn(p) + ' per pack' : '—'}</b></div>`;
    }).join('');
    $('#prod-title').textContent = pr.name;
    $('#prod-body').innerHTML = `
      <div class="pd-top">
        <div class="pd-img">${pr.tcg ? `<img src="${TCG_IMG(pr.tcg)}" alt="" onerror="this.replaceWith('${ICON[pr.cat] || '📦'}')">` : ICON[pr.cat] || '📦'}</div>
        <div><div class="hint">${esc(w.name)}</div><b class="pd-name">${esc(pr.full)}</b>
          ${pr.price != null ? `<div class="pd-price money">${eur(pr.price)}</div><div class="hint">TCGplayer market, in €</div>` : '<div class="hint">No market price</div>'}</div>
      </div>
      <h4 class="scan-h">Contents</h4>
      <ul class="pd-cont">${(pr.other?.length ? pr.other : [contentsLine(pr)]).map(o => `<li>${esc(o.replace(w.name + ' ', ''))}</li>`).join('')}${Object.keys(pr.decks || {}).filter(d => /land pack/i.test(d)).map(d => `<li>${esc(d.replace(w.name + ' ', ''))}</li>`).join('')}${pr.cards ? Object.keys(pr.cards).map(c => `<li>Promo: ${esc(w.names[c.replace(/:[nf]$/, '')] || c)}${c.endsWith(':f') ? ' ✦ foil' : ''}</li>`).join('') : ''}</ul>
      <h4 class="scan-h">${esc(cur.title)}${finish === 'F' ? ' ✦ foil' : ''}</h4>
      <div class="mk-list">${packRows}<div class="mk-row"><span><b>In the whole product</b></span><b class="${x[k] >= 0.995 ? 'good' : ''}">${x[k] >= 0.995 ? '✓ inside' : `${(x[k] * 100).toFixed(x[k] < 0.1 ? 1 : 0)}%`}</b></div></div>
      ${others.length ? `<h4 class="scan-h">⭐ Also from your wishlist</h4>
        <div class="mk-list">${others.slice(0, 12).map(o => `<div class="mk-row"><span>${esc(o.i.title)}<small>${esc([o.i.fields?.number, isFoilItem(o.i) ? '✦ foil' : ''].filter(Boolean).join(' · '))}</small></span><b>${o.p >= 0.995 ? '✓' : `${(o.p * 100).toFixed(o.p < 0.1 ? 1 : 0)}%`}</b></div>`).join('')}</div>
        <p class="wh-tip">Chance of at least one of these ${all.length} cards: <b>${Math.round(atLeast * 100)}%</b> · as singles they cost <b class="money">${eur(singles)}</b>${pr.price != null ? ` vs <b class="money">${eur(pr.price)}</b> for the product` : ''}.</p>` : ''}
      <div class="pd-btns"><button class="btn" id="pd-wish">⭐ Wishlist</button><a class="btn primary" target="_blank" rel="noopener" href="https://www.cardtrader.com/search?q=${encodeURIComponent(pr.full)}">🛒 Find on CardTrader</a></div>
      <p class="hint">Odds are averages: a single product can have more or none.</p>`;
    prodToAdd = { title: pr.full, set: w.name, cat: pr.cat, price: pr.price, img: pr.tcg ? TCG_IMG(pr.tcg) : '', game: 'Magic' };
    $('#dlg-product').showModal();
  }
  function openYgoSet(name) {
    const s = ygoSets.find(x => x.name === name);
    if (!s) return;
    const others = items.filter(i => i.wishlist && !gone(i) && i.id !== cur.id && colorKey(i) === 'yugioh' && String(i.fields?.number || '').toUpperCase().startsWith(s.prefix + '-'));
    const singles = [cur, ...others].reduce((t, i) => t + (num(i.value) || 0), 0);
    $('#prod-title').textContent = s.name;
    $('#prod-body').innerHTML = `
      <div class="pd-top">
        <div class="pd-img">${s.img ? `<img src="${esc(s.img)}" alt="" onerror="this.replaceWith('🎴')">` : '🎴'}</div>
        <div><div class="hint">Yu-Gi-Oh! · ${esc(s.prefix)}${s.size ? ` · ${s.size} cards` : ''}</div><b class="pd-name">${esc(s.name)}</b></div>
      </div>
      <h4 class="scan-h">${esc(cur.title)} in this set</h4>
      <div class="mk-list">${s.rar.map(r => `<div class="mk-row"><span>${esc(r.r)}<small>${esc(r.code)}</small></span><b>${r.price != null ? `<span class="money">${eur(r.price)}</span>` : '—'}</b></div>`).join('')}</div>
      ${others.length ? `<h4 class="scan-h">⭐ Also from your wishlist</h4>
        <div class="mk-list">${others.map(i => `<div class="mk-row"><span>${esc(i.title)}<small>${esc([i.fields?.number, i.fields?.rarity].filter(Boolean).join(' · '))}</small></span><b>${num(i.value) != null ? `<span class="money">${eur(num(i.value))}</span>` : '—'}</b></div>`).join('')}</div>
        <p class="wh-tip">${others.length + 1} wishlist cards come from this set · as singles <b class="money">${eur(singles)}</b>.</p>` : ''}
      <div class="pd-btns"><button class="btn" id="pd-wish">⭐ Wishlist</button><a class="btn primary" target="_blank" rel="noopener" href="https://www.cardtrader.com/search?q=${encodeURIComponent(s.name)}">🛒 Find on CardTrader</a></div>
      <p class="hint">Pull rates per card aren't published for Yu-Gi-Oh!.</p>`;
    prodToAdd = { title: s.name, set: s.name, cat: 'booster_pack', price: null, img: s.img || '', game: 'Yu-Gi-Oh!' };
    $('#dlg-product').showModal();
  }
  let prodToAdd = null;
  async function addProduct() {
    const p = prodToAdd;
    if (!p) return;
    if (items.some(i => i.wishlist && !gone(i) && norm(i.title) === norm(p.title))) { toast('Already in your wishlist'); return; }
    const kind = { booster_pack: 'Booster pack', booster_box: 'Booster box / display', bundle: 'Bundle / ETB', deck: 'Precon deck', multiple_decks: 'Precon deck', box_set: 'Collection box / tin' }[p.cat] || 'Other sealed';
    const now = Date.now();
    const it = { id: uid(), createdAt: now, updatedAt: now, type: 'carte', title: p.title, quantity: 1, wishlist: true, sold: false, location: '', loanedTo: '', loanedDate: '',
      portfolio: newPf(), condition: '',
      fields: { game: p.game, product: kind, set: p.set, language: 'EN' }, imageUrl: p.img || undefined, imageExact: !!p.img, noAutoImage: !p.img || undefined, value: p.price ?? null };
    items.push(it); await DB.put(it);
    render();
    toast(`${p.title} added to the wishlist`);
  }

  function bind() {
    for (const id of ['#item-where', '#peek-where']) $(id).addEventListener('click', e => {
      const f = e.target.closest('[data-wf]');
      if (f) { finish = f.dataset.wf; drawMagic(cur); return; }
      if (e.target.closest('[data-wall]')) { showAll = true; colorKey(cur) === 'magic' ? drawMagic(cur) : drawYgo(cur); return; }
      const p = e.target.closest('[data-prod]');
      if (p) { const [s, ...rest] = p.dataset.prod.split('|'); openMagicProduct(s, rest.join('|')); return; }
      const y = e.target.closest('[data-yset]');
      if (y) openYgoSet(y.dataset.yset);
    });
    $('#prod-body').addEventListener('click', e => { if (e.target.id === 'pd-wish') addProduct(); });
  }
  return { render, bind };
})();
