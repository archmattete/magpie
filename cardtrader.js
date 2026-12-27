/* ===================== CardTrader (tramite la funzione Supabase "cardtrader") ===================== */
// Il token CardTrader resta nei secret di Supabase: qui passa solo il login MAGPIE.
const CardTrader = (() => {
  const FN = `${SUPA_URL}/functions/v1/cardtrader`;
  const GAME_RX = { magic: /magic/i, pokemon: /pok[eé]mon/i, yugioh: /yu-?gi-?oh/i, onepiece: /one ?piece/i };
  const mem = { games: null, exps: null, bps: new Map() };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const list = j => (Array.isArray(j) ? j : j && (j.array || Object.values(j).find(Array.isArray))) || [];
  const clean = s => norm(s).replace(/[^a-z0-9]+/g, ' ').trim();
  const numKey = s => String(s ?? '').split('/')[0].trim().toUpperCase().replace(/^0+(?=\d)/, '');
  const digits = s => { const m = String(s ?? '').split('/')[0].match(/(\d+)\D*$/); return m ? Number(m[1]) : null; };

  async function call(path, params = {}, method = 'GET', body) {
    if (!Sync.user()) throw new Error('Sign in to MAGPIE sync first');
    const q = new URLSearchParams({ path, ...params });
    const r = await fetch(`${FN}?${q}`, { method, headers: { Authorization: `Bearer ${await Sync.token()}`, apikey: SUPA_KEY, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined });
    const t = await r.text();
    let j = null; try { j = JSON.parse(t); } catch { /* testo */ }
    if (!r.ok) {
      const why = j?.error || t.slice(0, 120);
      if (r.status === 403 && why === 'forbidden') throw new Error('This MAGPIE account is not the one in MAGPIE_OWNER');
      if (why === 'not configured') throw new Error('Supabase secrets missing (MAGPIE_OWNER / CARDTRADER_TOKEN)');
      if (r.status === 401) throw new Error('CardTrader refused the token (401): check CARDTRADER_TOKEN');
      if (r.status === 404) throw new Error('Function "cardtrader" not found on Supabase');
      if (why === 'method' || why === 'write not allowed' || r.status === 405) throw new Error('Update the "cardtrader" function on Supabase to the new version first');
      throw new Error(`${r.status} ${why}`);
    }
    return j;
  }

  const test = () => call('info');

  /* ---------- Da carta MAGPIE a "blueprint" CardTrader ---------- */
  async function games() { return mem.games ||= list(await call('games')); }
  async function expansions() { return mem.exps ||= list(await call('expansions')); }
  async function blueprints(expId) {
    if (!mem.bps.has(expId)) { mem.bps.set(expId, list(await call('blueprints/export', { expansion_id: expId }))); await sleep(120); }
    return mem.bps.get(expId);
  }
  const bpNumber = b => b.fixed_properties?.collector_number ?? b.collector_number ?? b.properties?.collector_number;

  // Codice del set da cui partire: Scryfall per Magic, prefisso del numero per YGO/One Piece
  async function setCode(item, ref) {
    const n = item.fields?.number || '';
    if (ref?.src === 'scryfall') {
      const c = await fetch(`https://api.scryfall.com/cards/${ref.id}`).then(r => r.ok ? r.json() : null).catch(() => null);
      if (c) return { code: c.set, number: c.collector_number, scryfall: c.id };
    }
    const m = n.match(/^([A-Z0-9]{2,5})-/i);
    return { code: m ? m[1] : null, number: n };
  }

  // Giapponesi vecchie: la carta porta set e numero inglesi, ma la stampa è quella del prodotto TCGplayer dell'immagine.
  // Su CardTrader si cerca lo stesso prodotto nelle espansioni giapponesi; senza, il nome (se è uno solo) nel set che corrisponde
  const JP_SET = { 'base set': 'expansion pack', jungle: 'pokemon jungle', fossil: 'mystery of the fossils', 'team rocket': 'rocket gang', 'gym heroes': 'leaders stadium',
    'gym challenge': 'challenge from the darkness', 'neo genesis': 'gold silver to a new world', 'neo discovery': 'crossing the ruins', 'neo revelation': 'awakening legends', 'neo destiny': 'darkness and to light' };
  const oldJp = item => { const r = CardImages.refOf(item); return r?.src === 'tcgjp' ? r.id : null; };
  const isJa = item => item.pref?.lang === 'ja' || !!oldJp(item);
  const plain = s => clean(String(s || '').replace(/['’]/g, '')).replace(/\b(japanese|japan|jpn|jp|ja)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const noLv = s => plain(String(s || '').replace(/\(.*?\)/g, ' ').replace(/\blv\.?\s*\d+/ig, ' '));   // "Dark Dugtrio Lv.18" → "dark dugtrio"
  // parole in comune tra due nomi di set (da 0 a 1), per piccole differenze di scrittura
  const share = (a, b) => { const A = a.split(' '), B = b.split(' '); return A.length < 3 ? 0 : A.filter(w => B.includes(w)).length / Math.max(A.length, B.length); };
  async function findOldJp(item, pid) {
    const ids = (await games()).filter(g => GAME_RX.pokemon.test(`${g.name} ${g.display_name || ''}`)).map(g => g.id);
    const en = plain(item.fields?.set), jpName = JP_SET[en] || '', name = noLv(item.title);
    const premium = /premium file/i.test(item.notes || '');
    // i set giapponesi hanno di solito il loro nome ("Rocket Gang"); con il nome inglese valgono solo se segnati come giapponesi
    const jpMark = e => /japan|jpn|\bjp\b|\(ja\)/i.test(`${e.name} ${e.code}`);
    const score = e => {
      const n = plain(e.name), mark = jpMark(e);
      if (/premium file/.test(n)) return premium ? 4 : 1;
      if (jpName && (n === jpName || share(jpName, n) >= 0.6)) return 3;
      if (mark && n === en) return 3;
      return (jpName && n.includes(jpName)) || (mark && n.includes(en)) ? 2 : 0;
    };
    const cands = (await expansions()).filter(e => ids.includes(e.game_id))
      .map(e => [score(e), e]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 8);
    const out = (b, e) => ({ bp: b.id, exp: e.id, name: b.name, set: e.name, jp: 1 });
    let byName = null;
    for (const [s, e] of cands) {
      const bps = await blueprints(e.id), hit = bps.find(b => String(b.tcg_player_id ?? '') === String(pid));
      if (hit) return out(hit, e);
      const same = s >= 3 && !(premium && s === 3) ? bps.filter(b => noLv(b.name) === name) : [];
      if (!byName && same.length === 1) byName = out(same[0], e);
    }
    return byName;
  }

  async function findBlueprint(item) {
    const key = colorKey(item);
    if (!GAME_RX[key]) return null;
    const pid = oldJp(item);
    if (pid) return findOldJp(item, pid);
    const game = (await games()).find(g => GAME_RX[key].test(`${g.name} ${g.display_name || ''}`));
    if (!game) return null;
    const ref = CardImages.refOf(item);
    const { code, number, scryfall } = await setCode(item, ref);
    const ja = item.pref?.lang === 'ja';
    // carte giapponesi: solo espansioni giapponesi (stesso nome della inglese, ma numeri diversi)
    const gameIds = ja ? (await games()).filter(g => GAME_RX[key].test(`${g.name} ${g.display_name || ''}`)).map(g => g.id) : [game.id];
    const exps = (await expansions()).filter(e => gameIds.includes(e.game_id));
    const setName = clean(String(item.fields?.set || '').replace(/^[A-Za-z0-9-]+:\s*/, ''));
    const jpMark = e => /japan|jpn|\bjp\b|\(ja\)/i.test(`${e.name} ${e.code}`) || (ja && norm(e.code) === norm(item.pref.set));
    const score = e => (code && norm(e.code) === norm(code) ? 3 : 0) + (ja && norm(e.code) === norm(item.pref.set) ? 4 : 0)
      + (setName && clean(e.name).replace(/\b(japanese|japan|jp)\b/g, ' ').replace(/\s+/g, ' ').trim() === setName ? 2 : setName && (clean(e.name).includes(setName) || setName.includes(clean(e.name))) ? 1 : 0);
    const cands = exps.filter(e => !ja || jpMark(e)).map(e => [score(e), e]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 4).map(x => x[1]);
    const title = clean(item.title.replace(/\(.*?\)/g, ''));
    for (const e of cands) {
      const bps = await blueprints(e.id);
      let hit = scryfall && bps.find(b => b.scryfall_id === scryfall);
      if (!hit && number) {
        const byNum = bps.filter(b => numKey(bpNumber(b)) === numKey(number) || (digits(bpNumber(b)) != null && digits(bpNumber(b)) === digits(number)));
        hit = byNum.find(b => clean(b.name) === title) || byNum.find(b => title.startsWith(clean(b.name)) || clean(b.name).startsWith(title))
          || (byNum.length === 1 ? byNum[0] : null);
      }
      if (hit) return { bp: hit.id, exp: e.id, name: hit.name, set: e.name, jp: ja ? 1 : undefined };
    }
    return null;
  }

  /* ---------- Prezzi del marketplace ---------- */
  const isFoilItem = i => /foil|holo/i.test(i.fields?.finish || '');
  const LANG = { EN: 'en', JP: 'jp', JA: 'jp', IT: 'it', DE: 'de', FR: 'fr', ES: 'es', PT: 'pt', KO: 'kr', ZH: 'zh' };
  function cents(p) {
    if (p.price_cents != null) return { v: p.price_cents / 100, cur: p.price_currency || 'EUR' };
    if (p.price?.cents != null) return { v: p.price.cents / 100, cur: p.price.currency || 'EUR' };
    return null;
  }
  async function market(item) {
    let ct = item.ct;
    if (!ct?.bp || (isJa(item) && ct.jp !== 1)) {   // (le giapponesi trovate prima nel set inglese vanno ricercate)
      ct = await findBlueprint(item);
      if (!ct) return { none: true };
    }
    const j = await call('marketplace/products', { blueprint_id: ct.bp });
    const prods = list(j[ct.bp] || j[String(ct.bp)] || j);
    const want = LANG[String(item.fields?.language || 'EN').toUpperCase().slice(0, 2)] || 'en';
    const foil = isFoilItem(item);
    const ok = p => {
      const h = p.properties_hash || {};
      const lang = Object.entries(h).find(([k]) => /language$/.test(k))?.[1];
      if (lang && String(lang).toLowerCase() !== want) return false;
      const f = Object.entries(h).find(([k]) => /foil$/.test(k))?.[1];
      if (colorKey(item) === 'magic' && f != null && Boolean(f) !== foil) return false;
      return !p.graded;
    };
    const good = prods.filter(ok).map(p => ({ p, c: cents(p) })).filter(x => x.c).sort((a, b) => a.c.v - b.c.v);
    const zero = good.filter(x => x.p.user?.can_sell_via_hub);
    const nm = good.filter(x => /near mint|mint/i.test(x.p.properties_hash?.condition || ''));
    return { ...ct, at: Date.now(), n: good.length, cur: good[0]?.c.cur || 'EUR',
      low: good[0]?.c.v ?? null, zero: zero[0]?.c.v ?? null, nm: nm[0]?.c.v ?? null };
  }

  // Copie in vendita divise per condizione (nomi dell'app), prezzi in euro dal più basso; nella lingua della carta, o in tutte se non ce ne sono
  const COND = { 'mint': 'Near mint', 'near mint': 'Near mint', 'slightly played': 'Excellent', 'moderately played': 'Good', 'played': 'Played', 'heavily played': 'Played', 'poor': 'Damaged' };
  async function offersByCondition(item) {
    const ct = item.ct?.bp ? item.ct : await findBlueprint(item);
    if (!ct?.bp) return { by: {} };
    const j = await call('marketplace/products', { blueprint_id: ct.bp }), prods = list(j[ct.bp] || j[String(ct.bp)] || j);
    const want = LANG[String(item.fields?.language || 'EN').toUpperCase().slice(0, 2)] || 'en', first = /1st/i.test(item.fields?.edition || '');
    const prop = (p, rx) => Object.entries(p.properties_hash || {}).find(([k]) => rx.test(k))?.[1];
    const pick = anyLang => {
      const by = {};
      for (const p of prods) {
        const c = cents(p), k = COND[String(prop(p, /^condition$/) || '').toLowerCase()], l = prop(p, /language$/), f = prop(p, /foil$/), e = prop(p, /first_edition$/);
        if (!k || !c || c.cur !== 'EUR' || p.graded || (!anyLang && l && String(l).toLowerCase() !== want)) continue;
        if (colorKey(item) === 'magic' && f != null && Boolean(f) !== isFoilItem(item)) continue;
        if (e != null && Boolean(e) !== first) continue;
        (by[k] || (by[k] = [])).push(c.v);
      }
      Object.values(by).forEach(a => a.sort((x, y) => x - y));
      return by;
    };
    const by = pick(false);
    return Object.keys(by).length ? { by } : { by: pick(true), anyLang: true };
  }

  // Scheda carta: carica i prezzi CardTrader in sottofondo e aggiorna le righe
  const pending = new Set();
  async function loadFor(item, onDone) {
    if (pending.has(item.id)) return;
    pending.add(item.id);
    try {
      const m = await market(item);
      const cur = items.find(i => i.id === item.id);
      if (cur) {
        if (m.none) cur.ct = { none: true, at: Date.now(), jv: 2 };
        else cur.ct = m;
        await DB.put(cur);
        onDone(cur);
      }
    } catch (e) { onDone(null, e); }
    finally { pending.delete(item.id); }
  }
  const fresh = ct => ct && Date.now() - (ct.at || 0) < (ct.err ? 600e3 : 12 * 3600e3);
  const link = ct => `https://www.cardtrader.com/cards/${ct.bp}`;
  // Ricerca nel gioco giusto (quella generale del sito parte da Magic). Solo il nome: con il set insieme non trova nulla
  const SLUG = { pokemon: 'pokemon', yugioh: 'yu-gi-oh', onepiece: 'one-piece' };
  const search = (g, name) => {
    const q = String(name || '').replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' ').trim();
    return SLUG[g] ? `https://www.cardtrader.com/en/games/${SLUG[g]}/blueprints_search?${new URLSearchParams({ q, 'blueprints_search[name_en_or_version_cont]': q })}`
      : `https://www.cardtrader.com/search?q=${encodeURIComponent(q)}`;
  };

  /* ---------- Acquisti ---------- */
  function itemPrice(it) {
    for (const k of ['price_cents', 'buyer_price_cents', 'seller_price_cents']) if (it[k] != null) return it[k] / 100;
    for (const k of ['price', 'buyer_price', 'seller_price']) if (it[k]?.cents != null) return it[k].cents / 100;
    return null;
  }
  async function purchases(onProgress = () => {}) {
    const out = [];
    for (let page = 1; page < 50; page++) {
      const orders = list(await call('orders', { order_as: 'buyer', page, limit: 100, from: '2015-01-01', to: new Date().toISOString().slice(0, 10) }));
      onProgress(page, out.length);
      if (!orders.length) break;
      for (const o of orders) {
        if (/cancel|refund/i.test(o.state || '')) continue;
        const date = String(o.paid_at || o.created_at || o.sent_at || '').slice(0, 10);
        for (const it of o.order_items || []) {
          out.push({ order: o.code || o.id, date, bp: it.blueprint_id, name: it.name || it.blueprint?.name || '?',
            set: it.expansion?.name || it.expansion?.name_en || '', qty: Number(it.quantity) || 1, price: itemPrice(it),
            lang: Object.entries(it.properties_hash || {}).find(([k]) => /language$/.test(k))?.[1] || '' });
        }
      }
      if (orders.length < 100) break;
      await sleep(250);
    }
    return out;
  }

  // Quando non trova acquisti: descrive cosa risponde CardTrader (senza dati personali)
  async function diagnose() {
    const shape = j => Array.isArray(j) ? `list of ${j.length}` : j && typeof j === 'object' ? `object {${Object.keys(j).slice(0, 6).join(', ')}}` : typeof j;
    const parts = [];
    const span = { from: '2015-01-01', to: new Date().toISOString().slice(0, 10) };
    for (const [label, params] of [['buyer', { order_as: 'buyer' }], ['no filter', {}], ['buyer+dates', { order_as: 'buyer', ...span }],
      ['dates', span], ['newest', { sort: 'date.desc' }], ['buyer+newest', { order_as: 'buyer', sort: 'date.desc', ...span }]]) {
      try {
        const j = await call('orders', { ...params, page: 1, limit: 100 });
        const l = list(j);
        const states = [...new Set(l.map(o => o.state).filter(Boolean))].slice(0, 5).join('/');
        const keys = l[0] ? Object.keys(l[0]).slice(0, 12).join(',') : '';
        parts.push(`${label}: ${shape(j)}${states ? ` [${states}]` : ''}${keys ? ` keys: ${keys}` : ''}`);
      } catch (e) { parts.push(`${label}: ${e.message}`); }
      await sleep(250);
    }
    return parts.join(' · ');
  }

  /* ---------- Wishlist su CardTrader ----------
     mode 'new': ogni invio crea una wishlist nuova numerata per gioco (MAGPIE_mtg_wishlist_1, _2…)
     mode 'replace': una sola wishlist "MAGPIE · To buy" per gioco, sostituita a ogni invio */
  const WL_NAME = 'MAGPIE · To buy';
  const WL_CODE = { magic: 'mtg', pokemon: 'pkm', yugioh: 'ygo', onepiece: 'op' };
  async function sendWishlist(list, onProgress = () => {}, mode = 'new') {
    const byGame = new Map(), missing = [], made = [];
    let k = 0;
    for (const it of list) {
      onProgress(++k, list.length);
      let ct = it.ct?.bp ? it.ct : null;
      try { if (!ct) ct = await findBlueprint(it); } catch { ct = null; }
      if (!ct?.bp) { missing.push(it.title); continue; }
      if (!it.ct?.bp) { it.ct = { ...(it.ct || {}), ...ct, none: undefined }; if (!it._temp) DB.put(it); }
      const key = colorKey(it), f = it.fields || {};
      const lang = LANG[String(f.language || 'EN').toUpperCase().slice(0, 2)];
      const d = { blueprint_id: ct.bp, quantity: Number(it.quantity) || 1 };
      if (lang) d.language = lang;
      if (key === 'magic') d.foil = isFoilItem(it) ? 'true' : 'false';
      if (key === 'pokemon' && /reverse/i.test(f.finish || '')) d.reverse = 'true';
      if (/1st/i.test(f.edition || '')) d.first_edition = true;
      if (!byGame.has(key)) byGame.set(key, []);
      byGame.get(key).push(d);
    }
    for (const [key, deckItems] of byGame) {
      const game = (await games()).find(g => GAME_RX[key].test(`${g.name} ${g.display_name || ''}`));
      if (!game) { missing.push(...deckItems.map(() => '?')); continue; }
      let name = WL_NAME;
      if (mode === 'replace') {
        // sostituisce la wishlist MAGPIE già presente per questo gioco
        const old = list_(await call('wishlists', { game_id: game.id, limit: 100 })).filter(w => w.name === WL_NAME && (w.game_id == null || w.game_id === game.id));
        for (const w of old) await call(`wishlists/${w.id}`, {}, 'DELETE');
      } else {
        // prossimo numero libero, guardando tutte le pagine delle wishlist
        const pre = `MAGPIE_${WL_CODE[key] || key}_wishlist_`;
        let max = 0;
        for (let page = 1; page < 20; page++) {
          const ws = list_(await call('wishlists', { game_id: game.id, page, limit: 100 }));
          for (const w of ws) { const m = String(w.name || '').match(new RegExp('^' + pre + '(\\d+)$')); if (m) max = Math.max(max, Number(m[1])); }
          if (ws.length < 100) break;
        }
        name = pre + (max + 1);
      }
      const res = await call('wishlists', {}, 'POST', { deck: { game_id: game.id, name, public: false, deck_items_attributes: deckItems } });
      made.push({ game: game.display_name || game.name, id: res?.id, n: deckItems.length, name });
    }
    return { made, missing };
  }
  const list_ = list;

  return { isJa, sendWishlist, call, test, market, offersByCondition, diagnose, loadFor, fresh, link, search, purchases, findBlueprint, clean };
})();

/* ---------- Interfaccia ---------- */
function ctRows(item) {
  const ct = item.ct;
  if (!Sync.user()) return [['CardTrader', 'sign in to Sync in the menu', '<span class="soon">—</span>']];
  if (ct?.err && ct.low === undefined) return [['CardTrader', ct.err, '<span class="soon">⚠️</span>']];
  if (ct?.none) return [['CardTrader', 'not matched automatically · search it on CardTrader', '<span class="soon">—</span>',
    CardTrader.search(colorKey(item), item.title)]];
  if (!ct?.bp || ct.low === undefined) return [['CardTrader', 'loading…', '<span class="soon">…</span>']];
  const sym = ct.cur === 'USD' ? '$' : '';
  const p = v => (v == null ? '<span class="soon">—</span>' : sym ? `<span class="money">$${v.toFixed(2)}</span>` : money(v));
  return [
    ['CardTrader Zero', 'cheapest copy shipped via Zero', p(ct.zero), CardTrader.link(ct)],
    ['CardTrader lowest', `${ct.n} offers in your language${ct.nm != null ? ` · NM from ${sym || '€'}${ct.nm.toFixed(2)}` : ''}${ct.set ? ` · ${ct.set}` : ''}`, p(ct.low), CardTrader.link(ct)],
  ];
}

function ctMaybeLoad(item) {
  if (item?.type !== 'carte' || !Sync.user() || (CardTrader.fresh(item.ct) && !(CardTrader.isJa(item) && (item.ct?.bp ? item.ct.jp !== 1 : item.ct?.none && item.ct.jv !== 2)))) return;
  CardTrader.loadFor(item, (cur, err) => {
    if (err) { item.ct = { ...(item.ct || {}), err: err.message, at: Date.now() }; }
    const open = $('#dlg-item').open && editing && editing.id === item.id;
    if (open) renderItemMarket(cur || item);
    if (err) toast('CardTrader: ' + err.message, 5000);
  });
}

async function ctTest() {
  const out = $('#ct-status');
  out.textContent = 'Connecting…';
  try {
    const j = await CardTrader.test();
    out.textContent = `Connected to CardTrader as ${j?.name || j?.username || 'your account'}.`;
  } catch (e) { out.textContent = '⚠️ ' + e.message; }
}

async function ctImportPurchases() {
  const out = $('#ct-status');
  try {
    out.textContent = 'Reading your CardTrader orders…';
    const buys = await CardTrader.purchases((p, n) => { out.textContent = `Reading your CardTrader orders… page ${p} (${n} cards)`; });
    if (!buys.length) { out.textContent = 'No purchases found. Checking what CardTrader answers…'; out.textContent = 'No purchases found. Details: ' + await CardTrader.diagnose(); return; }
    const C = CardTrader.clean;
    const cards = items.filter(i => i.type === 'carte');
    const rows = buys.map(b => {
      const byBp = cards.find(i => i.ct?.bp === b.bp);
      const byName = byBp || cards.find(i => C(i.title.replace(/\(.*?\)/g, '')) === C(b.name) && (!b.set || C(i.fields?.set).includes(C(b.set)) || C(b.set).includes(C(i.fields?.set))))
        || cards.find(i => C(i.title.replace(/\(.*?\)/g, '')) === C(b.name));
      return { b, item: byName || null };
    });
    showPurchases(rows);
    out.textContent = `${buys.length} purchased cards read, ${rows.filter(r => r.item).length} matched to your collection.`;
  } catch (e) { out.textContent = '⚠️ ' + e.message; }
}

function showPurchases(rows) {
  const body = $('#ctp-body');
  const fmt = v => (v == null ? '—' : moneyText(v));
  body.innerHTML = `
    <p class="hint">Tick the cards whose purchase price and date you want to fill in. Ticked by default: matched cards that have no purchase price yet.</p>
    <div class="ctp-list">${rows.map((r, k) => `
      <label class="ctp-row${r.item ? '' : ' none'}">
        <input type="checkbox" data-k="${k}" ${r.item ? '' : 'disabled'} ${r.item && r.item.paid == null && r.b.price != null ? 'checked' : ''}>
        <span><b>${esc(r.b.name)}</b><small>${esc([r.b.set, r.b.lang && r.b.lang.toUpperCase(), r.b.qty > 1 && `×${r.b.qty}`, showDate(r.b.date)].filter(Boolean).join(' · '))}</small>
          <small>${r.item ? `→ ${esc(r.item.title)} · ${esc(r.item.fields?.set || '')}${r.item.paid != null ? ` · now paid ${fmt(r.item.paid)}` : ''}` : 'not in your collection'}</small></span>
        <b class="money">${fmt(r.b.price)}</b>
      </label>`).join('')}</div>
    <div class="menu-actions"><button class="btn primary" id="ctp-apply">Fill in ticked cards</button></div>`;
  $('#ctp-apply').addEventListener('click', async () => {
    const changed = [];
    body.querySelectorAll('input[data-k]:checked').forEach(cb => {
      const { b, item } = rows[cb.dataset.k];
      if (!item || b.price == null) return;
      item.paid = b.price;
      if (b.date) item.paidDate = b.date;
      if (b.bp && !item.ct?.bp) item.ct = { bp: b.bp };
      item.updatedAt = Date.now();
      changed.push(item);
    });
    if (changed.length) { await DB.putMany(changed); render(); }
    $('#dlg-ctp').close();
    toast(`Purchase price filled in on ${changed.length} cards`);
  });
  $('#dlg-ctp').showModal();
}
