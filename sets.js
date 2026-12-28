/* ===================== Set completi: carte possedute e mancanti, pagine binder, stampa ===================== */
// Fonti: Scryfall (Magic), TCGdex (Pokémon), YGOPRODeck (Yu-Gi-Oh!). Gli elenchi restano in cache per 7 giorni.
const SetsView = (() => {
  const G = {
    magic: { label: 'Magic', icon: ico('magic'), cur: '€' },
    pokemon: { label: 'Pokémon', icon: ico('pokemon'), cur: '' },
    yugioh: { label: 'Yu-Gi-Oh!', icon: ico('yugioh'), cur: '$' },
  };
  const SET_CACHE = 'magpie-sets';
  const WEEK = 7 * 864e5;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const numOf = cn => { const m = String(cn ?? '').match(/(\d+)\D*$/); return m ? Number(m[1]) : Infinity; };
  const cleanName = s => norm(s).replace(/[^a-z0-9]+/g, ' ').trim();
  const sets = new Map();        // "g:key" → set caricato
  const loading = new Map();
  let st = { screen: 'list', g: null, key: null, view: 'grid', filter: 'all', sort: 'num', variants: !!localStorage.getItem('sets:variants'), listSort: 'done', listRev: false };

  /* ---------- Rete con cache ---------- */
  async function cj(url) {
    let cache = null;
    try { cache = await caches.open(SET_CACHE); } catch { /* senza Cache API */ }
    const hit = cache && await cache.match(url);
    if (hit && Date.now() - Number(hit.headers.get('x-at') || 0) < WEEK) return hit.json();
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      if (cache) await cache.put(url, new Response(JSON.stringify(j), { headers: { 'Content-Type': 'application/json', 'x-at': String(Date.now()) } }));
      return j;
    } catch (e) { if (hit) return hit.json(); throw e; }
  }

  /* ---------- Da carta posseduta a (gioco, set, numero) ---------- */
  function refFor(i) {
    if (i.type !== 'carte') return null;
    const g = colorKey(i);
    const u = i.imageUrl || '';
    let m;
    if (g === 'magic') return i.sref ? { g, key: i.sref.set, k: i.sref.id, cn: i.sref.cn } : null;
    if (g === 'pokemon' && i.pref?.set && i.pref.lang === 'ja') return { g, key: 'ja:' + i.pref.set, k: i.pref.n, cn: i.pref.n };
    if (g === 'pokemon' && i.pref?.set && !/assets\.tcgdex\.net/.test(u)) return { g, key: i.pref.set, k: i.pref.n, cn: i.pref.n };
    if (g === 'pokemon' && (m = u.match(/assets\.tcgdex\.net\/en\/[^/]+\/([^/]+)\/([^/]+)\//))) return { g, key: m[1], k: m[2], cn: m[2] };
    if (g === 'yugioh') {
      const n = String(i.fields?.number || '').toUpperCase().trim();
      if ((m = n.match(/^([A-Z0-9]+)-/))) return { g, key: null, code: m[1], k: n, cn: n, setName: i.fields?.set || '' };
    }
    return null;
  }

  /* ---------- Data di uscita dei set, per ordinare le carte per anno ----------
     Per ogni gioco un elenco { codice del set o 'n:nome': data }, scaricato solo quando serve e tenuto una settimana. */
  const DATES = (() => { try { return JSON.parse(localStorage.getItem('setDates') || '{}') || {}; } catch { return {}; } })();
  const dn = s => 'n:' + norm(s);
  function dateOf(i) {
    const g = i.type === 'carte' && colorKey(i), m = DATES[g]?.m;
    if (!m) return null;
    const r = refFor(i), set = String(i.fields?.set || '').replace(/·.*$/, ''), n = m[dn(set)] || m[dn(set.replace(/^[A-Za-z0-9.-]+:\s*/, ''))];
    if (g === 'yugioh') return n || m[r?.code] || null;
    return m[r?.key] || n || null;
  }
  const DATE_SRC = {
    pokemon: async () => {
      const j = await (await fetch('https://api.tcgdex.net/v2/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: '{en:sets{id name releaseDate} ja:sets @locale(lang:"ja"){id name releaseDate}}' }) })).json();
      return [...j.data.ja.map(s => ['ja:' + s.id, s.name, s.releaseDate]), ...j.data.en.map(s => [s.id, s.name, s.releaseDate])];
    },
    magic: async () => (await (await fetch('https://api.scryfall.com/sets', { headers: { Accept: 'application/json' } })).json()).data.map(s => [s.code, s.name, s.released_at]),
    yugioh: async () => (await (await fetch('https://db.ygoprodeck.com/api/v7/cardsets.php')).json()).map(s => [s.set_code, s.set_name, s.tcg_date]),
  };
  const datesBusy = new Set();
  function loadDates(list, done) {
    for (const g of new Set(list.filter(i => i.type === 'carte').map(colorKey))) {
      if (!DATE_SRC[g] || datesBusy.has(g) || navigator.onLine === false || Date.now() - (DATES[g]?.at || 0) < 7 * 864e5) continue;
      datesBusy.add(g);
      DATE_SRC[g]().then(rows => {
        const m = {};
        for (const [id, name, d] of rows) if (/^[12]\d{3}/.test(d || '')) { m[dn(name)] ??= d; if (!m[id] || d < m[id]) m[id] = d; }
        DATES[g] = { at: Date.now(), m };
        try { localStorage.setItem('setDates', JSON.stringify(DATES)); } catch { }
        datesBusy.delete(g); done();
      }).catch(() => setTimeout(() => datesBusy.delete(g), 60e3));   // senza rete: riprova più tardi
    }
  }

  // Magic: set e numero da Scryfall (una volta sola, poi restano salvati sulla carta)
  async function ensureMagicRefs() {
    const need = items.filter(i => i.type === 'carte' && colorKey(i) === 'magic' && !i.sref && CardImages.refOf(i)?.src === 'scryfall');
    for (let k = 0; k < need.length; k += 75) {
      const part = need.slice(k, k + 75);
      const ids = [...new Set(part.map(i => CardImages.refOf(i).id))];
      const j = await fetch('https://api.scryfall.com/cards/collection', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ identifiers: ids.map(id => ({ id })) }) }).then(r => r.ok ? r.json() : null).catch(() => null);
      const by = new Map((j?.data || []).map(c => [c.id, c]));
      const changed = [];
      for (const i of part) { const c = by.get(CardImages.refOf(i).id); if (c) { i.sref = { set: c.set, cn: c.collector_number, id: c.id }; changed.push(i); } }
      if (changed.length) await DB.putMany(changed);
      await sleep(120);
    }
  }

  // Yu-Gi-Oh!: il prefisso del codice (LVAL) può valere per più set: sceglie quello col nome giusto
  let ygoSets = null;
  async function ygoSetName(ref) {
    ygoSets ||= await cj('https://db.ygoprodeck.com/api/v7/cardsets.php');
    const cands = ygoSets.filter(s => s.set_code === ref.code);
    if (!cands.length) return null;
    const want = cleanName(ref.setName);
    return (cands.find(s => cleanName(s.set_name) === want) || cands.sort((a, b) => b.num_of_cards - a.num_of_cards)[0]).set_name;
  }

  /* ---------- Caricamento di un set ---------- */
  async function fetchSet(g, key) {
    if (g === 'magic') {
      const meta = await cj(`https://api.scryfall.com/sets/${key}`);
      const cards = [];
      let url = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(`e:${key} unique:prints`)}&order=set&dir=asc`;
      while (url) { const j = await cj(url); cards.push(...(j.data || [])); url = j.has_more ? j.next_page : null; if (url) await sleep(110); }
      // i token stanno in un set a parte, con una "t" davanti (tmt → ttmt); se non esiste, niente filtro Tokens
      const tset = 't' + key;
      const toks = meta.set_type === 'token' ? [] : await cj(`https://api.scryfall.com/cards/search?q=${encodeURIComponent(`e:${tset} t:token unique:prints`)}&order=set&dir=asc`).then(j => j.data || []).catch(() => []);
      const ps = meta.printed_size;
      const conv = c => {
        const im = c.image_uris || c.card_faces?.[0]?.image_uris || {};
        const fx = c.frame_effects || [];
        const plain = /^\d+$/.test(c.collector_number);
        const main = ps ? plain && Number(c.collector_number) <= ps
          : plain && c.border_color !== 'borderless' && !fx.includes('extendedart') && !fx.includes('showcase') && !c.promo
            && ((c.finishes || []).includes('nonfoil') || !(c.promo_types || []).some(t => /foil$/.test(t)));   // surge foil e simili: doppioni speciali delle carte normali
        const p = c.prices || {};
        const eur = Number(p.eur || p.eur_foil) || null;
        return { k: c.id, cn: c.collector_number, n: numOf(c.collector_number), name: c.name, img: im.small, big: im.normal || im.large,
          imgUrl: im.normal, price: eur, priceFoil: Number(p.eur_foil) || null, cur: '€', main, rarity: c.rarity, fins: [...(c.finishes || []).includes('nonfoil') ? ['N'] : [], ...(c.finishes || []).some(f => f !== 'nonfoil') ? ['F'] : []] };
      };
      const out = {
        g, key, name: meta.name, date: meta.released_at, icon: meta.icon_svg_uri, iconSvg: true,
        cards: cards.map(conv),
        toks: toks.map(c => ({ ...conv(c), main: false, tok: tset, tokName: c.set_name })).sort((a, b) => a.n - b.n),
      };
      if (!out.cards.some(c => c.main)) out.cards.forEach(c => { c.main = true; });   // set senza numerazione "principale"
      return out;
    }
    if (g === 'pokemon') {
      const ja = key.startsWith('ja:'), id = ja ? key.slice(3) : key;   // set giapponesi: "ja:M6a"
      const s = await cj(`https://api.tcgdex.net/v2/${ja ? 'ja' : 'en'}/sets/${id}`);
      const tp = ja ? await CardImages.jpSet(id).catch(() => ({})) : {};   // giapponesi: immagine e nome inglese da TCGplayer
      const tpOf = c => tp[/^\d+$/.test(c.localId) ? String(Number(c.localId)) : c.localId];
      // i set giapponesi su TCGdex non hanno simbolo né logo: quelli del set inglese con lo stesso nome
      let enTwin = null;
      if (ja) {
        const l = await cj('https://api.tcgdex.net/v2/en/sets').catch(() => []);
        const tw = (l || []).find(x => x.name.toLowerCase() === String(s.name || '').toLowerCase());
        if (tw) enTwin = await cj(`https://api.tcgdex.net/v2/en/sets/${tw.id}`).catch(() => null);
      }
      const tpImg = (c, size) => { const e = tpOf(c); return e ? `https://tcgplayer-cdn.tcgplayer.com/product/${e[0]}_${size}.jpg` : null; };
      const off = s.cardCount?.official || Infinity;
      return {
        g, key, ja, id, name: ja ? `${s.name} · 🇯🇵 JP` : s.name, rawName: s.name, date: s.releaseDate,
        // TCGdex a volte non indica il simbolo anche se c'è: prova il percorso standard, poi il logo
        icon: s.symbol ? s.symbol + '.png' : enTwin ? (enTwin.symbol ? enTwin.symbol + '.png' : `https://assets.tcgdex.net/univ/${enTwin.serie?.id || ''}/${enTwin.id}/symbol.png`) : `https://assets.tcgdex.net/univ/${s.serie?.id || ''}/${id}/symbol.png`,
        iconAlt: s.logo ? s.logo + '.png' : enTwin?.logo ? enTwin.logo + '.png' : null,
        // le carte senza immagine su TCGdex restano: si usa l'immagine della tua carta, se c'è
        cards: (s.cards || []).map(c => ({ k: c.localId, cn: c.localId, n: numOf(c.localId), name: (ja && tpOf(c)?.[1]) || c.name,
          img: c.image ? c.image + '/low.webp' : tpImg(c, '200w'), big: c.image ? c.image + '/high.webp' : tpImg(c, 'in_1000x1000'), imgUrl: c.image ? c.image + '/high.webp' : tpImg(c, 'in_1000x1000'), price: null, cur: '',
          main: /^\d+$/.test(c.localId) && Number(c.localId) <= off })),
      };
    }
    if (g === 'yugioh') {
      const j = await cj(`https://db.ygoprodeck.com/api/v7/cardinfo.php?cardset=${encodeURIComponent(key)}`);
      const by = new Map();
      for (const c of j.data || []) for (const e of c.card_sets || []) {
        if (e.set_name !== key) continue;
        const code = e.set_code.toUpperCase();
        const prev = by.get(code);
        if (prev) { if (!prev.rarity.includes(e.set_rarity)) prev.rarity += ' / ' + e.set_rarity; continue; }
        const im = c.card_images?.[0] || {};
        by.set(code, { k: code, cn: code, n: numOf(code), name: c.name, img: im.image_url_small, big: im.image_url,
          imgUrl: `https://images.ygoprodeck.com/images/cards/${c.id}.jpg`, price: Number(e.set_price) || null, cur: '$', main: true, rarity: e.set_rarity });
      }
      const meta = (ygoSets || []).find(s => s.set_name === key);
      return { g, key, name: key, date: meta?.tcg_date, icon: meta?.set_image, cards: [...by.values()] };
    }
  }
  function loadSet(g, key) {
    const id = `${g}:${key}`;
    if (sets.has(id)) return Promise.resolve(sets.get(id));
    if (!loading.has(id)) loading.set(id, fetchSet(g, key).then(s => {
      s.cards.sort((a, b) => a.n - b.n || String(a.cn).localeCompare(String(b.cn), 'en', { numeric: true }));
      sets.set(id, s); return s;
    }).finally(() => loading.delete(id)));
    return loading.get(id);
  }

  /* ---------- Carte possedute / in wishlist raggruppate per set ---------- */
  async function groups() {
    const out = new Map(), jp = [];
    for (const i of items.filter(inPortfolio)) {
      if (gone(i)) continue;
      const tw = jpTwin(i);
      if (tw) { jp.push([tw, i]); continue; }
      const r = refFor(i);
      if (!r) continue;
      if (r.g === 'yugioh') r.key = await ygoSetName(r);
      if (!r.key) continue;
      const id = `${r.g}:${r.key}`;
      if (!out.has(id)) out.set(id, { g: r.g, key: r.key, label: i.fields?.set || r.key, own: new Map(), wish: new Map() });
      const grp = out.get(id);
      const bag = i.wishlist ? grp.wish : grp.own;
      if (!bag.has(r.k)) bag.set(r.k, []);
      bag.get(r.k).push(i);
    }
    for (const [key, i] of jp) {
      const id = 'pokemon:' + key;
      if (!out.has(id) && JP_MODE === 'show') continue;
      if (!out.has(id)) out.set(id, { g: 'pokemon', key, label: i.fields.set, own: new Map(), wish: new Map() });
      (out.get(id).jp ||= []).push(i);
    }
    return out;
  }
  // Una carta è "posseduta" se combacia per id, oppure (Magic) per numero di collezione
  /* Giapponesi vecchie (fino a Neo): i set corrispondono a quelli occidentali ma la numerazione è un'altra, quindi si abbinano
     per nome, e holo / non holo dove il set ha le due versioni. Se resta un dubbio (es. i due Feraligatr holo) non si abbinano.
     PROVA, da scegliere: 'show' = mostrate con il bollino JP ma non contate; 'count' = contate come possedute. */
  const JP_MODE = localStorage.getItem('jpInSets') === 'count' ? 'count' : 'show';
  const JP_TWIN = { base1: ['expansion pack', 'expansion pack no rarity', 'base set'], base2: ['pokemon jungle', 'jungle'], base3: ['mystery of the fossils', 'fossil'], base5: ['rocket gang', 'team rocket'],
    gym1: ['leaders stadium', 'gym heroes'], gym2: ['challenge from the darkness', 'gym challenge'], neo1: ['gold silver to a new world', 'neo genesis'], neo2: ['crossing the ruins', 'neo discovery'],
    neo3: ['awakening legends', 'neo revelation'], neo4: ['darkness and to light', 'neo destiny'] };
  const jpTwin = i => {
    if (i.type !== 'carte' || i.wishlist || i.pref?.set || colorKey(i) !== 'pokemon' || !/^(jp|ja|giapp)/i.test(i.fields?.language || '')) return null;
    const n = cleanName(String(i.fields?.set || '').replace(/['’]/g, ''));
    return Object.keys(JP_TWIN).find(k => JP_TWIN[k].includes(n)) || null;
  };
  const jpName = t => cleanName(String(t).replace(/\bLv\.?\s*\d+/i, '').replace(/['’]/g, ''));
  function jpOf(s, grp, c) {
    if (!grp?.jp?.length || s.g !== 'pokemon' || s.ja) return null;
    if (!grp.jpMap) {
      grp.jpMap = new Map();
      for (const i of grp.jp) {
        const same = s.cards.filter(x => jpName(x.name) === jpName(i.title)).sort((a, b) => a.n - b.n);
        const hit = same.length === 1 ? same[0] : same.length === 2 && ['base2', 'base3', 'base5', 'neo2', 'neo3'].includes(s.key) ? same[isFoil(i) ? 0 : 1] : null;
        if (hit) grp.jpMap.set(hit.k, [...(grp.jpMap.get(hit.k) || []), i]);
      }
    }
    return grp.jpMap.get(c.k) || null;
  }
  function ownedIn(s, grp, c, bag = 'own') {
    const w = westIn(s, grp, c, bag), j = bag === 'own' && JP_MODE === 'count' ? jpOf(s, grp, c) : null;
    return j ? [...(w || []), ...j] : w;
  }
  function westIn(s, grp, c, bag = 'own') {
    if (c.tok) grp = G_CACHE?.get(`magic:${c.tok}`);   // i token posseduti stanno nel gruppo del loro set
    const m = grp?.[bag];
    if (!m) return null;
    if (m.has(c.k)) return m.get(c.k);
    if (s.g === 'magic') for (const list of m.values()) if (list[0].sref?.cn === c.cn) return list;
    if (s.g === 'pokemon') { const a = String(Number(c.cn)); for (const [k, list] of m) if (String(Number(k)) === a && a !== 'NaN') return list; }
    return null;
  }
  // Immagine del set, altrimenti quella della carta posseduta o in wishlist
  function imgOf(s, grp, c, big) {
    const u = big ? c.big : c.img;
    if (u) return u;
    const it = (ownedIn(s, grp, c) || ownedIn(s, grp, c, 'wish') || []).find(i => i.photo || i.imageUrl);
    return it ? it.photo || it.imageUrl : '';
  }
  const imgTag = (src, name) => src ? `<img src="${esc(src)}" alt="${esc(name)}" loading="lazy">` : `<div class="noimg">${esc(name)}</div>`;
  const isFoil = i => /foil|holo|reverse/i.test(i.fields?.finish || '');
  // ×2 normali, ✦1 foil: due bollini separati
  function qtyBadges(list) {
    const n = qtyOf(list.filter(i => !isFoil(i))), f = qtyOf(list.filter(isFoil));
    return `<span class="qs">${n ? `<span class="q">×${n}</span>` : ''}${f ? `<span class="q foil">✦${f}</span>` : ''}</span>`;
  }
  // Più copie della stessa carta: si sceglie quale aprire
  function openCopies(c, list) {
    if (list.length === 1) { openItem(list[0]); return; }
    $('#copies-title').textContent = c.name;
    $('#copies-body').innerHTML = list.map(i => {
      const f = i.fields || {};
      return `<button class="copy-row" data-copy="${esc(i.id)}"><span class="pill${isFoil(i) ? ' foil' : ''}">${isFoil(i) ? (/reverse/i.test(f.finish) ? '✧ Reverse' : '✦ Foil') : 'Normal'}</span>
        <span class="cr-main"><b>×${Number(i.quantity) || 1}</b> · ${esc(f.language || '—')}${f.condition || i.condition ? ` · ${esc(f.condition || i.condition)}` : ''}${i.wishlist ? ' · ⭐ wishlist' : ''}</span><span class="cr-go">›</span></button>`;
    }).join('');
    $('#copies-body').onclick = e => { const b = e.target.closest('[data-copy]'); if (!b) return; $('#dlg-copies').close(); openItem(list.find(i => i.id === b.dataset.copy)); };
    $('#dlg-copies').showModal();
  }
  const qtyOf = list => (list || []).reduce((t, i) => t + (Number(i.quantity) || 1), 0);

  const allOf = s => (s.toks?.length ? [...s.cards, ...s.toks] : s.cards);
  // carte su cui lavorano "Wishlist missing" e "Print missing"
  const baseOf = s => (st.filter === 'tok' && st.view === 'grid' ? s.toks || [] : s.cards.filter(c => st.variants || c.main));
  /* Pokémon: gli elenchi non hanno i prezzi. Un solo file, rifatto ogni notte (tools/build_history.py), dà la versione meno cara
     di ogni carta di ogni set, in dollari TCGplayer. Se la carta è in wishlist con il prezzo di mercato, vale quello (europeo). */
  let PK = null, pkBusy = null;
  function loadPk() {
    if (PK && Date.now() - PK.at < 12 * 36e5) return Promise.resolve(false);
    return pkBusy ||= fetch(HIST_URL + 'pokemon-prices.json').then(r => (r.ok ? r.json() : null)).then(j => { if (j) PK = { at: Date.now(), sets: j.sets }; return !!j; })
      .catch(() => false).finally(() => { pkBusy = null; });
  }
  function priceOf(s, grp, c) {
    if (c.price != null || s.g !== 'pokemon') return c.price ?? null;
    const w = (ownedIn(s, grp, c, 'wish') || []).find(i => i.market?.auto > 0 && Number(i.value) > 0);
    if (w) return Number(w.value);
    const usd = PK?.sets[s.key]?.[histNum(c.cn)];
    return usd > 0 ? Math.round(usd * CardImages.USD_EUR * 100) / 100 : null;
  }
  function stats(s, grp) {
    const main = s.cards.filter(c => c.main);
    const have = main.filter(c => ownedIn(s, grp, c)).length;
    const extra = s.cards.filter(c => !c.main && ownedIn(s, grp, c)).length;
    const missVals = main.filter(c => !ownedIn(s, grp, c)).map(c => priceOf(s, grp, c));
    const missValue = missVals.some(v => v != null) ? missVals.reduce((t, v) => t + (v || 0), 0) : null;
    return { total: main.length, have, extra, noPrice: missVals.filter(v => v == null).length, variants: s.cards.length - main.length, missValue, pct: main.length ? have / main.length : 0 };
  }
  const missText = (s, t) => (s.g === 'pokemon' ? '≈ ' + (t.missValue >= 100 ? moneyText(Math.round(t.missValue)).replace(/\.00$/, '') : moneyText(t.missValue)) : priceText(t.missValue, s.cards[0]?.cur));
  const priceText = (v, cur) => (v == null ? '—' : cur === '$' ? `$${v.toFixed(2)}` : moneyText(v));

  /* ---------- Elenco dei set ---------- */
  let G_CACHE = null;
  const initials = n => String(n).split(/[\s:&-]+/).filter(w => /^[A-Za-z0-9]/.test(w)).map(w => w[0]).join('').slice(0, 3).toUpperCase();
  async function renderList() {
    const body = $('#sets-body');
    $('#sets-title').textContent = 'Sets';
    $('#sets-back').hidden = true;
    if (!G_CACHE) {
      body.innerHTML = '<p class="hint">Reading your cards…</p>';
      try { await ensureMagicRefs(); } catch { /* offline: Magic senza set */ }
      G_CACHE = await groups().catch(() => new Map());
    }
    if (st.g === 'pokemon' || !st.g) loadPk().then(ok => { if (ok) renderListSoon(); });
    const all = [...G_CACHE.values()];
    const games = Object.keys(G).filter(g => all.some(x => x.g === g));
    if (!st.g || !games.includes(st.g)) st.g = games[0];
    if (!st.g) { body.innerHTML = '<p class="hint">No Magic, Pokémon or Yu-Gi-Oh! cards recognised yet. Sets appear for cards with an automatic image.</p>'; return; }
    const mine = all.filter(x => x.g === st.g);
    const rows = mine.map(grp => {
      const s = sets.get(`${grp.g}:${grp.key}`);
      return { grp, s, t: s ? stats(s, grp) : null };
    });
    const sorters = {
      // a pari percentuale, prima i set dove hai più carte (anche solo rare speciali)
      done: (a, b) => (b.t?.pct ?? -1) - (a.t?.pct ?? -1) || ((b.t?.have || 0) + (b.t?.extra || 0)) - ((a.t?.have || 0) + (a.t?.extra || 0)),
      date: (a, b) => String(b.s?.date || '').localeCompare(String(a.s?.date || '')),
      name: (a, b) => (a.s?.name || a.grp.label).localeCompare(b.s?.name || b.grp.label),
      miss: (a, b) => (a.t?.missValue ?? 1e9) - (b.t?.missValue ?? 1e9),
    };
    // toccando di nuovo lo stesso pulsante si inverte il verso; i set senza il dato restano in fondo
    const none = x => !x.t || (st.listSort === 'date' && !x.s?.date) || (st.listSort === 'miss' && x.t.missValue == null), srt = sorters[st.listSort];
    rows.sort((a, b) => none(a) - none(b) || (st.listRev ? -1 : 1) * srt(a, b));
    const chip = (k, l) => `<button class="fchip${st.listSort === k ? ' on' : ''}" data-ls="${k}">${l}${st.listSort === k ? ` ${arrowSVG((k === 'done' || k === 'date') === st.listRev)}` : ''}</button>`;
    body.innerHTML = `
      <div class="seg">${games.map(g => `<button class="${g === st.g ? 'on' : ''}" data-gg="${g}" data-g="${g}">${G[g].icon} ${G[g].label}</button>`).join('')}</div>
      <div class="fchips">${chip('done', 'Completion')}${chip('date', 'Release date')}${chip('name', 'Name')}${chip('miss', 'Cost to complete')}</div>
      ${rows.map(({ grp, s, t }) => `
        <button class="setrow" data-set="${esc(grp.key)}" data-g="${grp.g}">
          ${s?.icon ? `<img class="seticon${s.iconSvg ? ' svg' : ''}" src="${esc(s.icon)}" alt="${esc(initials(s?.name || grp.label))}" loading="lazy" ${s.iconAlt ? ` data-alt="${esc(s.iconAlt)}"` : ''} onerror="if(this.dataset.alt){this.src=this.dataset.alt;this.removeAttribute('data-alt');this.classList.add('logo')}else this.replaceWith(Object.assign(document.createElement('span'),{className:'seticon ini',textContent:this.alt}))">` : `<span class="seticon ini">${esc(initials(s?.name || grp.label))}</span>`}
          <span class="tx">
            <span class="nm">${esc(s?.name || grp.label)}</span>
            <span class="bar"><i style="width:${t ? Math.max(1.5, t.pct * 100) : 0}%"></i></span>
            <span class="sub"><span>${t ? `${t.have} / ${t.total} cards · ${Math.round(t.pct * 100)}%${t.extra ? ` · +${t.extra} variants` : ''}` : 'loading…'}</span>${st.listSort === 'miss' && t?.missValue != null ? `<span class="money cost">${missText(s, t)}</span>` : `<span>${esc(String(s?.date || '').slice(0, 4))}</span>`}</span>
          </span><span class="chev">›</span>
        </button>`).join('')}
      <p class="hint">Only cards with an automatic image are counted. Set lists come from ${st.g === 'magic' ? 'Scryfall' : st.g === 'pokemon' ? 'TCGdex (English sets)' : 'YGOPRODeck'}.</p>`;
    // carica in sottofondo i set non ancora pronti
    const todo = rows.filter(r => !r.s);
    if (todo.length) {
      (async () => {
        for (const r of todo) {
          await loadSet(r.grp.g, r.grp.key).catch(() => null);
          if (st.screen === 'list' && $('#dlg-sets').open) renderListSoon();
        }
      })();
    }
  }
  let listTimer = null;
  const renderListSoon = () => { clearTimeout(listTimer); listTimer = setTimeout(() => { if (st.screen === 'list' && $('#dlg-sets').open) renderList(); }, 250); };

  /* ---------- Un set ---------- */
  function visibleCards(s, grp) {
    let cards = s.cards.filter(c => st.variants || c.main || ownedIn(s, grp, c));
    if (st.view === 'grid') {
      if (st.filter === 'tok') cards = s.toks || [];
      if (st.filter === 'own') cards = cards.filter(c => ownedIn(s, grp, c));
      if (st.filter === 'miss') cards = cards.filter(c => !ownedIn(s, grp, c));
      if (st.sort === 'name') cards = [...cards].sort((a, b) => a.name.localeCompare(b.name));
      if (st.sort === 'value') cards = [...cards].sort((a, b) => (priceOf(s, grp, b) ?? -1) - (priceOf(s, grp, a) ?? -1));
    }
    return cards;
  }
  // Formato del binder, per gioco: 3×3 (9 tasche) o 4×3 (12 tasche, tipico Yu-Gi-Oh!)
  const FMTS = { '3x3': [3, 3], '4x3': [4, 3], '2x2': [2, 2] };
  const binderFmt = g => { const f = localStorage.getItem('binderFmt:' + g); return FMTS[f] ? f : g === 'yugioh' ? '4x3' : '3x3'; };
  const perPage = g => FMTS[binderFmt(g)][0] * FMTS[binderFmt(g)][1];
  // Posizione nel binder: ordine di numero, 9 o 12 tasche per pagina
  function slots(s, grp) {
    const order = s.cards.filter(c => st.variants || c.main || ownedIn(s, grp, c)), per = perPage(s.g);
    return new Map(order.map((c, i) => [c.k, { page: Math.floor(i / per) + 1, slot: (i % per) + 1 }]));
  }

  async function renderSet() {
    const body = $('#sets-body');
    $('#sets-back').hidden = false;
    const grp = G_CACHE?.get(`${st.g}:${st.key}`) || { own: new Map(), wish: new Map() };
    $('#sets-title').textContent = grp.label || st.key;
    let s = sets.get(`${st.g}:${st.key}`);
    if (!s) {
      body.innerHTML = '<p class="hint">Downloading the set list…</p>';
      try { s = await loadSet(st.g, st.key); } catch (e) { body.innerHTML = `<p class="hint">⚠️ Could not download this set (${esc(e.message)}). Check the connection and try again.</p>`; return; }
      if (st.screen !== 'set') return;
    }
    $('#sets-title').textContent = s.name;
    if (s.g === 'pokemon') loadPk().then(ok => { if (ok && st.screen === 'set' && st.key === s.key) renderSet(); });
    const t = stats(s, grp);
    const cards = visibleCards(s, grp);
    const pos = slots(s, grp);
    const tile = c => {
      const own = ownedIn(s, grp, c), wish = ownedIn(s, grp, c, 'wish');
      const p = pos.get(c.k), jp = jpOf(s, grp, c), west = westIn(s, grp, c), ji = jp && !west && (jp[0].photo || jp[0].imageUrl);
      return `<div class="sc${own ? '' : ' miss'}${jp ? ' jp' : ''}${own && own.some(isFoil) ? ' foilfx' : ''}" data-k="${esc(c.k)}">
        ${imgTag(ji || imgOf(s, grp, c), c.name)}
        ${jp ? `<button class="jpb${own ? ' low' : ''}" data-jp="${esc(c.k)}" aria-label="Your Japanese copy">JP</button>` : ''}
        <span class="n">${esc(s.g === 'yugioh' ? String(c.cn).replace(/^[A-Z0-9]+-[A-Z]*(?=\d)/i, '') : c.cn)}</span>
        ${own ? qtyBadges(own) : `<button class="add" data-own="${esc(c.k)}" aria-label="I own it" title="I own it">＋</button><button class="h${wish ? ' on' : ''}" data-wish="${esc(c.k)}" aria-label="Wishlist">${wish ? '♥' : '♡'}</button>`}
        ${st.view === 'grid' && st.sort !== 'num' && p ? `<span class="ps">p.${p.page}·${p.slot}</span>` : ''}
      </div>`;
    };
    let grid;
    if (st.view === 'binder') {
      const pages = [], per = perPage(s.g), fmt = binderFmt(s.g);
      for (let i = 0; i < cards.length; i += per) pages.push(cards.slice(i, i + per));
      grid = `<div class="bfmt"><span>📒 Your binder</span>${Object.keys(FMTS).map(f => `<button class="fchip${fmt === f ? ' on' : ''}" data-bfmt="${f}">${f.replace('x', '×')}${f === fmt ? ` · ${FMTS[f][0] * FMTS[f][1]}` : ''}</button>`).join('')}</div>`
        + pages.map((pg, n) => `<div class="pg"><span>Binder page ${n + 1} · slots ${n * per + 1}–${n * per + pg.length}</span><span>${pg.filter(c => ownedIn(s, grp, c)).length}/${pg.length}</span></div>
        <div class="pgbox"><div class="sgrid c${FMTS[fmt][0]}">${pg.map(tile).join('')}</div></div>`).join('');
    } else grid = `<div class="sgrid">${cards.map(tile).join('')}</div>`;
    const chip = (attr, k, l) => `<button class="fchip${st[attr] === k ? ' on' : ''}" data-${attr}="${k}">${l}</button>`;
    const missing = s.cards.filter(c => (st.variants || c.main) && !ownedIn(s, grp, c));
    body.innerHTML = `
      <div class="sethead" data-g="${s.g}">
        <div class="sh-top"><div><div class="hint">Completed</div><div class="big">${t.have} <small>/ ${t.total}</small></div></div>
          ${t.missValue != null ? `<div class="r"><div class="hint">To complete</div><b class="money">${missText(s, t)}</b>${t.noPrice && s.g === 'pokemon' ? `<div class="hint">${t.noPrice} without a price</div>` : ''}</div>` : ''}</div>
        <div class="bar"><i style="width:${Math.max(1, t.pct * 100)}%"></i></div>
        <div class="sh-sub"><span>${Math.round(t.pct * 100)}% · main set${t.extra ? ` · you also own ${t.extra} special rare${t.extra === 1 ? '' : 's'}` : ''}${grp.jpMap?.size ? ` · ${JP_MODE === 'show' ? '+' : 'incl. '}${grp.jpMap.size} Japanese` : ''}</span>
          ${t.variants ? `<label class="vtog"><input type="checkbox" id="sets-var" ${st.variants ? 'checked' : ''}> Show the ${t.variants} special rares</label>` : ''}</div>
      </div>
      ${s.g !== 'yugioh' ? '<button class="btn scanbtn" id="sets-scan">📷 Scan a binder page</button>' : ''}
      <div class="seg">${['grid', 'binder'].map(v => `<button class="${st.view === v ? 'on' : ''}" data-view="${v}">${v === 'grid' ? 'Grid' : 'Binder pages'}</button>`).join('')}</div>
      ${st.view === 'grid' ? `<div class="fchips">${chip('filter', 'all', 'All')}${chip('filter', 'own', `Owned ${t.have + (st.variants ? t.extra : 0)}`)}${chip('filter', 'miss', `Missing ${missing.length}`)}${s.toks?.length ? chip('filter', 'tok', `Tokens ${s.toks.filter(c => ownedIn(s, grp, c)).length}/${s.toks.length}`) : ''}
        ${chip('sort', 'num', '№ ↑')}${chip('sort', 'name', 'Name')}${s.cards.some(c => priceOf(s, grp, c) != null) ? chip('sort', 'value', 'Value') : ''}</div>` : ''}
      ${grid}
      <div class="sets-actions"><button class="btn" id="sets-wishall">♡ Wishlist missing</button><button class="btn primary" id="sets-print">🖨 Print missing</button></div>`;
    // lo storico del set si scarica in anticipo: serve all'andamento del prezzo nella carta aperta
    setHist(s).then(pk => { if (pk && $('#dlg-cardview').open) cvRender(); });
  }

  /* ---------- Andamento del prezzo delle carte, nella carta aperta (dai pacchetti dello storico) ---------- */
  const HIST = new Map();   // nome del pacchetto → pacchetto | null
  let histIndex = null;
  async function setHist(s) {
    if (navigator.onLine === false || !s.cards.length) return null;
    try { histIndex = histIndex || await (await fetch(HIST_URL + 'index.json', { cache: 'no-cache' })).json(); } catch { return null; }
    const r = histRef(newWish(s, s.cards[0]), histIndex);
    if (!r || !histIndex.packs.includes(r.pack)) return null;
    if (!HIST.has(r.pack)) HIST.set(r.pack, fetch(HIST_URL + r.pack + '.json').then(x => x.json()).catch(() => null).then(pk => (HIST.set(r.pack, pk), pk)));
    return HIST.get(r.pack);
  }
  // { now, pct }: prezzo di oggi (in €) e variazione nel periodo scelto (1W, 1M…), come in wishlist
  const TREND = new Map();
  function cardTrend(s, c) {
    const it = newWish(s, c), r = histIndex && histRef(it, histIndex);
    const pack = r && HIST.get(r.pack);
    if (!pack || typeof pack.then === 'function') return null;
    const ck = `${r.pack}|${r.key}|${c.k}|${rangeKey}`;
    if (TREND.has(ck)) return TREND.get(ck);
    const ser = histSeries(it, pack, pack.cards[r.key]);
    let out = null;
    if (ser && ser.length > 1) {
      const last = ser[ser.length - 1];
      const n = RANGES[rangeKey], from = isFinite(n) ? dayAdd(today(), -n) : pack.days[0];
      const p0 = histPrice(pack, ser, from);
      const now = c.cur === '€' && c.price != null ? c.price : last != null ? (pack.cur === '$' ? last * 0.86 : last) : null;
      out = { now, pct: p0 > 0 && last > 0 ? (last - p0) / p0 * 100 : null };
    }
    TREND.set(ck, out);
    return out;
  }
  const pctText = p => Math.abs(p) < 10 ? Math.abs(p).toFixed(1) : String(Math.round(Math.abs(p)));
  // carte mancanti: salire è rosso (costa di più), come in wishlist; carte possedute: salire è verde (valgono di più)
  const trendChip = (t, owned = false) => t?.pct != null && Math.abs(t.pct) >= 0.5
    ? `<i class="strend ${t.pct > 0 ? 'up' : 'down'}${owned ? ' mine' : ''}" title="Change · ${rangeKey}">${t.pct > 0 ? '▲' : '▼'} ${pctText(t.pct)}%</i>` : '';

  /* ---------- Wishlist ---------- */
  const gameLabel = g => G[g].label === 'Magic' ? 'Magic' : G[g].label;
  function newWish(s, c) {
    const now = Date.now();
    return { id: uid(), createdAt: now, updatedAt: now, type: 'carte', title: c.name, quantity: 1, wishlist: true, sold: false, location: '', loanedTo: '', loanedDate: '',
      portfolio: newPf(), condition: '',
      fields: { game: gameLabel(s.g), product: 'Single card', set: s.ja ? `${s.id}: ${s.rawName}` : c.tokName || s.name, number: c.cn, language: s.ja ? 'JP' : 'EN', rarity: c.rarity ? c.rarity[0].toUpperCase() + c.rarity.slice(1) : '', ...(s.ja && jpAllHolo(s.id) ? { finish: 'Foil / Holo' } : {}) },
      imageUrl: c.imgUrl, imageExact: true, value: c.cur === '€' && c.price != null ? c.price : null,
      ...(s.g === 'magic' ? { sref: { set: c.tok || s.key, cn: c.cn, id: c.k } } : {}),
      ...(s.g === 'pokemon' ? { pref: { set: s.id, n: c.cn, ...(s.ja ? { lang: 'ja' } : {}) } } : {}) };
  }
  // dalla ricerca online (explore.js): ♡ su una carta senza aprire il set
  async function wish(g, key, k) {
    const s = await loadSet(g, key); G_CACHE = await groups();
    const old = { g: st.g, key: st.key }; st.g = g; st.key = key;
    const c = allOf(s).find(x => String(x.k) === String(k)); if (!c) throw new Error('card');
    await toggleWish(c.k); Object.assign(st, old);
  }
  // … e la carta aperta nel visore, con il resto del set da scorrere; chiudendo il set si torna alla ricerca
  async function show(g, key, k) {
    const s = await loadSet(g, key), c = allOf(s).find(x => String(x.k) === String(k)); if (!c) throw new Error('card');
    G_CACHE = await groups();
    Object.assign(st, { g, key, screen: 'set', view: 'grid', filter: 'all', sort: 'num', from: 'search' });
    if (!c.main) st.variants = true;   // una rara speciale: si vedono anche le altre (solo per questa volta)
    $('#dlg-sets').classList.add('found'); $('#dlg-cardview').classList.add('found');
    $('#dlg-sets').showModal(); await renderSet(); $('#sets-body').scrollTop = 0; openCardView(c.k);
  }
  async function toggleWish(k) {
    const s = sets.get(`${st.g}:${st.key}`);
    const grp = G_CACHE.get(`${st.g}:${st.key}`);
    const c = allOf(s).find(x => x.k === k);
    const have = ownedIn(s, grp, c, 'wish');
    if (have) {
      for (const i of have) { await DB.delete(i.id); Sync.markDeleted(i.id); }
      const ids = new Set(have.map(i => i.id));
      items = items.filter(i => !ids.has(i.id));
      toast(`${c.name} removed from the wishlist`);
    } else {
      const it = newWish(s, c);
      items.push(it); await DB.put(it); priceOne(it);
      toast(`${c.name} added to the wishlist`);
    }
    G_CACHE = await groups(); render(); if ($('#dlg-sets').open) renderSet();
  }
  // ＋ su una carta mancante: la aggiunge alla collezione (se era in wishlist, la sposta)
  async function addOwned(k) {
    const s = sets.get(`${st.g}:${st.key}`);
    const grp = G_CACHE.get(`${st.g}:${st.key}`);
    const c = allOf(s).find(x => x.k === k);
    const wish = (ownedIn(s, grp, c, 'wish') || [])[0];
    let it;
    if (wish) { it = wish; it.wishlist = false; it.updatedAt = Date.now(); }
    else { it = newWish(s, c); it.wishlist = false; const fs = finsOf(s, c); if (!fs.includes('N')) it.fields.finish = FINISH[fs[0]][1]; items.push(it); }
    await DB.put(it);
    if (!it.market) priceOne(it);
    await backfillHistory().catch(() => {});
    G_CACHE = await groups(); render(); renderSet();
    toast(`${c.name} added to your collection${wish ? ' (moved from the wishlist)' : ''} · tap the card to edit language and condition`, 4500);
  }
  // Versioni che esistono per una carta (più quelle che hai già, qualunque siano)
  function finsOf(s, c, own) {
    const base = c.fins?.length ? c.fins : s.ja && jpAllHolo(s.id) ? ['F'] : s.g === 'pokemon' ? ['N', 'F', 'R'] : ['N'];
    return ['N', 'F', 'R'].filter(k => base.includes(k) || (own || []).some(i => finKey(i) === k));
  }
  // ＋/− dalla vista a schermo intero, per ogni versione (normale, foil, reverse);
  // con tutte le copie di quella versione a ×1, il − toglie l'ultima aggiunta (chiedendo conferma)
  async function changeQty(k, d, fk) {
    const s = sets.get(`${st.g}:${st.key}`);
    const grp = G_CACHE.get(`${st.g}:${st.key}`);
    const c = allOf(s).find(x => x.k === k);
    const all = ownedIn(s, grp, c);
    if (!all) return;
    const q = i => Number(i.quantity) || 1;
    const own = all.filter(i => finKey(i) === fk);
    if (d > 0) await addVersion(own[0] || all[0], fk, own);
    else if (!own.length) return;
    else if (own.some(i => q(i) > 1)) {
      const it = own.find(i => q(i) > 1);
      it.quantity = q(it) + d; it.updatedAt = Date.now();
      await DB.put(it);
    } else {
      const it = [...own].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0];
      const f = it.fields || {};
      const desc = [f.language, f.condition || it.condition, isFoil(it) ? 'foil' : ''].filter(Boolean).join(', ');
      if (!confirm(all.length > 1 ? `Remove this copy of ${c.name}${desc ? ` (${desc})` : ''} from your collection?` : `Remove ${c.name} from your collection?`)) return;
      await DB.delete(it.id); Sync.markDeleted(it.id);
      items = items.filter(i => i.id !== it.id);
    }
    G_CACHE = await groups(); render(); renderSet();
  }
  async function wishAll() {
    const s = sets.get(`${st.g}:${st.key}`);
    const grp = G_CACHE.get(`${st.g}:${st.key}`);
    const miss = baseOf(s).filter(c => !ownedIn(s, grp, c) && !ownedIn(s, grp, c, 'wish'));
    if (!miss.length) { toast('All missing cards are already in the wishlist'); return; }
    if (!confirm(`Add ${miss.length} missing cards of ${s.name} to the wishlist?`)) return;
    const add = miss.map(c => newWish(s, c));
    items.push(...add); await DB.putMany(add); priceMany(add);
    G_CACHE = await groups(); render(); renderSet();
    toast(`${add.length} cards added to the wishlist`);
  }

  /* ---------- Scansione del binder (vedi scan.js) ---------- */
  function startScan() {
    const s = sets.get(`${st.g}:${st.key}`);
    if (!s) return;
    const grp = () => G_CACHE?.get(`${s.g}:${s.key}`) || { own: new Map(), wish: new Map() };
    const order = () => s.cards.filter(c => st.variants || c.main || ownedIn(s, grp(), c));
    Scan.open({
      s, variants: st.variants, order, layout: binderFmt(s.g),
      pages: per => Math.max(1, Math.ceil(order().length / per)),
      owned: c => !!ownedIn(s, grp(), c),
      fingerprints: () => {
        const out = [];
        for (const c of s.cards) {
          const it = (ownedIn(s, grp(), c) || []).find(i => i.scanfp);
          const f = it && Scan.unpackFp(it.scanfp);
          if (f) out.push([c.k, f]);
        }
        return out;
      },
      save: async list => {
        const now = Date.now(), put = new Map(), fresh = new Map();
        let added = 0, converted = 0, kept = 0;
        const foilish = f => /foil|holo|reverse/i.test(f || '') ? (/reverse/i.test(f) ? 'R' : 'F') : 'N';
        for (const { card, lang, fp, finish: fin0 } of list) {
          const finish = s.ja && jpAllHolo(s.id) ? 'Foil / Holo' : fin0;   // set giapponesi solo olografici (M6a)
          const fk = foilish(finish), key = card.k + ':' + fk;
          if (fresh.has(key)) { const it = fresh.get(key); it.quantity = (Number(it.quantity) || 1) + 1; continue; }   // stessa carta due volte nella pagina
          const own = (ownedIn(s, grp(), card) || []).find(i => foilish(i.fields?.finish) === fk);
          if (own) {
            kept++;
            if (fp && !(own.scanfp && Scan.unpackFp(own.scanfp))) { own.scanfp = fp; own.updatedAt = now; put.set(own.id, own); }
            continue;
          }
          const wish = (ownedIn(s, grp(), card, 'wish') || []).find(i => !put.has(i.id));
          let it;
          if (wish) {
            it = wish; it.wishlist = false; converted++;
            it.fields = { ...(it.fields || {}), language: lang, finish };
          } else {
            it = newWish(s, card); it.wishlist = false; it.fields.language = lang; it.fields.finish = finish; added++;
            if (fk !== 'N' && card.priceFoil != null) it.value = card.priceFoil;   // le foil hanno il loro prezzo
            items.push(it);
          }
          if (fp) it.scanfp = fp;
          it.updatedAt = now;
          fresh.set(key, it); put.set(it.id, it);
        }
        if (put.size) await DB.putMany([...put.values()]);
        await backfillHistory().catch(() => {});   // storico di mercato delle carte appena aggiunte
        G_CACHE = await groups(); render(); renderSet();
        return { added, converted, kept };
      }
    });
  }

  /* ---------- Stampa delle mancanti (63×88 mm, 9 per foglio A4) ---------- */
  function askPrint() {
    const s = sets.get(`${st.g}:${st.key}`);
    const grp = G_CACHE.get(`${st.g}:${st.key}`);
    const miss = baseOf(s).filter(c => !ownedIn(s, grp, c));
    const wished = miss.filter(c => ownedIn(s, grp, c, 'wish'));
    const sheets = n => `${n} ${n === 1 ? 'card' : 'cards'} · ${Math.ceil(n / 9)} ${Math.ceil(n / 9) === 1 ? 'sheet' : 'sheets'}`;
    $('#prt-opts').innerHTML = `
      <button class="btn" data-prt="all" ${miss.length ? '' : 'disabled'}>All missing<small>${sheets(miss.length)}</small></button>
      <button class="btn" data-prt="wish" ${wished.length ? '' : 'disabled'}>Only missing in wishlist<small>${sheets(wished.length)}</small></button>`;
    $('#prt-opts').onclick = e => {
      const b = e.target.closest('[data-prt]');
      if (!b) return;
      $('#dlg-prt').close();
      openPrint(s, b.dataset.prt === 'wish' ? wished : miss, slots(s, grp));
    };
    $('#dlg-prt').showModal();
  }
  function openPrint(s, cards, pos) {
    const grp = G_CACHE?.get(`${s.g}:${s.key}`);
    const pv = $('#print-view');
    const pages = [];
    for (let i = 0; i < cards.length; i += 9) pages.push(cards.slice(i, i + 9));
    pv.querySelector('.pv-sheets').innerHTML = pages.map((pg, n) => `
      <div class="sheet">
        <div class="sh-hd"><b>MAGPIE · ${esc(s.name)} — missing cards</b><span>Sheet ${n + 1} of ${pages.length} · cut along the dashed lines · 63×88 mm</span></div>
        <div class="sh-grid">${pg.map(c => { const p = pos.get(c.k); return `
          <div class="pc">${imgTag(imgOf(s, grp, c, true), c.name).replace(' loading="lazy"', '')}<span class="wm">PLACEHOLDER</span>
            <div class="lb"><b>#${esc(c.cn)} ${esc(c.name)}</b><span>${p ? `p.${p.page} · slot ${p.slot}` : ''}</span></div></div>`; }).join('')}</div>
      </div>`).join('');
    pv.querySelector('.pv-info').textContent = `${cards.length} ${cards.length === 1 ? 'card' : 'cards'} · ${pages.length} ${pages.length === 1 ? 'sheet' : 'sheets'}`;
    $('#dlg-sets').close();
    pv.hidden = false;
    document.body.classList.add('printing');
    fitSheets();
  }
  function fitSheets() {
    const pv = $('#print-view');
    const w = pv.clientWidth - 24;
    pv.style.setProperty('--z', Math.min(1, w / 794).toFixed(3));   // 210 mm ≈ 794 px
  }
  async function doPrint() {
    const imgs = [...$('#print-view').querySelectorAll('img')];
    const btn = $('#pv-print');
    btn.disabled = true; btn.textContent = 'Loading images…';
    await Promise.all(imgs.map(im => im.complete ? null : new Promise(r => { im.onload = im.onerror = r; })));
    btn.disabled = false; btn.textContent = '🖨 Print';
    window.print();
  }
  function closePrint() {
    $('#print-view').hidden = true;
    document.body.classList.remove('printing');
    $('#dlg-sets').showModal();
  }

  /* ---------- Carte a schermo intero: scorrendo si passa alla carta prima o dopo ---------- */
  // stesso ordine della griglia o delle pagine del binder (con filtri e ordinamento)
  let cv = null;
  function cvList() {
    const s = sets.get(`${st.g}:${st.key}`);
    const grp = G_CACHE?.get(`${st.g}:${st.key}`) || { own: new Map(), wish: new Map() };
    return { s, grp, cards: visibleCards(s, grp) };
  }
  function openCardView(k) {
    const { cards } = cvList();
    const i = cards.findIndex(c => c.k === k);
    if (i < 0) return;
    cv = { i };
    cvRender();
    $('#dlg-cardview').showModal();
  }
  function cvSlide(s, grp, c) {
    if (!c) return '<div class="cv-slide"></div>';
    const own = ownedIn(s, grp, c);
    const src = imgOf(s, grp, c, true);
    return `<div class="cv-slide${own ? '' : ' miss'}">${src ? `<img src="${esc(src)}" alt="${esc(c.name)}" draggable="false">` : `<div class="noimg">${esc(c.name)}</div>`}</div>`;
  }
  function cvRender() {
    const { s, grp, cards } = cvList();
    if (!cards.length) { $('#dlg-cardview').close(); return; }
    cv.i = Math.max(0, Math.min(cv.i, cards.length - 1));
    const c = cards[cv.i];
    $('#cv-count').textContent = `${cv.i + 1} / ${cards.length}`;
    const tr = $('#cv-track');
    tr.classList.remove('anim');
    tr.innerHTML = cvSlide(s, grp, cards[cv.i - 1]) + cvSlide(s, grp, c) + cvSlide(s, grp, cards[cv.i + 1]);
    tr.style.transform = 'translateX(-100%)';
    $('#cv-prev').hidden = cv.i === 0; $('#cv-next').hidden = cv.i === cards.length - 1;
    const own = ownedIn(s, grp, c), wish = ownedIn(s, grp, c, 'wish');
    const p = slots(s, grp).get(c.k);
    const n = own ? qtyOf(own.filter(i => !isFoil(i))) : 0, f = own ? qtyOf(own.filter(isFoil)) : 0;
    const pt = cardTrend(s, c);   // Pokémon: l'elenco del set non ha prezzi, si usa quello dello storico
    const ownVal = own?.find(i => i.value != null)?.value;   // ultima risorsa: il valore salvato nella carta posseduta
    const price = c.price != null ? priceText(c.price, c.cur) : pt?.now != null ? moneyText(pt.now) : ownVal != null ? moneyText(ownVal) : '';
    const fins = finsOf(s, c, own);
    // contatori minimi, con gli stessi simboli dei bollini nella griglia: ×2 normali, ✦1 foil, ✧1 reverse
    const stepper = k => { const x = qtyOf((own || []).filter(i => finKey(i) === k)); return `<div class="cv-qty${fins.length > 1 ? ' mini' : ''}${x ? '' : ' none'}"><button data-cv="minus" data-fin="${k}" aria-label="One less ${FINISH[k][1]}"${x ? '' : ' disabled'}>−</button><b class="${k === 'N' ? '' : 'foil'}" title="${FINISH[k][1]}">${{ N: '×', F: '✦', R: '✧' }[k]}${x}</b><button data-cv="plus" data-fin="${k}" aria-label="One more ${FINISH[k][1]}">＋</button></div>`; };
    $('#cv-info').innerHTML = `
      <div class="cv-name"><span class="no">${esc(c.cn)}</span><b>${esc(c.name)}</b></div>
      <div class="cv-meta">${own ? `<span class="own">✓ Owned${n ? ` ×${n}` : ''}${f ? ` ✦${f}` : ''}</span>` : '<span class="miss">Missing</span>'}${wish ? '<span class="wish">♥ Wishlist</span>' : ''}
        ${c.tok ? '<span>Token</span>' : !c.main ? '<span>Special rare</span>' : ''}${c.rarity && !c.tok ? `<span>${esc(c.rarity)}</span>` : ''}${p ? `<span>📒 page ${p.page} · slot ${p.slot}</span>` : ''}${price ? `<span class="pr">${price}${trendChip(pt, !!own)}</span>` : ''}</div>
      <div class="cv-btns">${own ? `${fins.map(stepper).join('')}<button class="btn primary" data-cv="open">${fins.length > 1 ? 'Open' : 'Open card'} ›</button>`
        : `<button class="btn primary" data-cv="own">＋ I own it</button><button class="btn" data-cv="wish">${wish ? '♥ In wishlist' : '♡ Wishlist'}</button><button class="btn cv-det" data-cv="peek">Details ›</button>`}</div>${st.from ? `<button class="btn cv-set" data-cv="set">🗂 More from ${esc(s.name)} · ${s.cards.length} cards</button>` : ''}`;
    // le immagini vicine si caricano in anticipo
    for (const d of [2, -2]) { const x = cards[cv.i + d]; const u = x && imgOf(s, grp, x, true); if (u) new Image().src = u; }
  }
  function cvGo(d) {
    const { cards } = cvList();
    const j = cv.i + d;
    const tr = $('#cv-track');
    if (j < 0 || j >= cards.length) { tr.classList.add('anim'); tr.style.transform = 'translateX(-100%)'; return; }
    tr.classList.add('anim');
    tr.style.transform = `translateX(${d > 0 ? -200 : 0}%)`;
    setTimeout(() => { cv.i = j; cvRender(); }, 260);
  }
  /* ---------- Carta mancante: foglio con prezzo, avviso e dove trovarla ----------
     La carta non è ancora in wishlist: si lavora su una copia provvisoria, salvata solo quando si imposta un avviso. */
  let pk = null;   // { s, c, it, saved }
  function openPeek(s, grp, c) {
    const wish = (ownedIn(s, grp, c, 'wish') || [])[0], it = wish || newWish(s, c);
    const me = pk = { s, c, it, saved: !!wish };
    const fs = finsOf(s, c); if (!wish && !fs.includes('N')) it.fields.finish = FINISH[fs[0]][1];
    $('#peek-title').textContent = c.name;
    drawPeek(); $('#dlg-peek').showModal(); $('#dlg-peek .dlg-body').scrollTop = 0;
    Where.render(it, true);
    const fresh = () => { if (pk === me && $('#dlg-peek').open) drawPeek(); };
    if (!it.market) CardImages.prices([it]).then(r => { const m = r.get(it.id); if (m) { applyMarket(it, m); fresh(); if (pk === me) Where.render(it, true); } }).catch(() => {});
    if (Sync.user() && !CardTrader.fresh(it.ct)) CardTrader.market(it).then(m => { it.ct = m.none ? { none: true, at: Date.now() } : m; fresh(); }).catch(() => {});
  }
  function peekSeries({ it }) {
    const r = histIndex && histRef(it, histIndex), pack = r && HIST.get(r.pack);
    if (!pack || typeof pack.then === 'function') return [];
    const ser = histSeries(it, pack, pack.cards[r.key]); if (!ser) return [];
    const n = RANGES[rangeKey], from = isFinite(n) ? dayAdd(today(), -n) : pack.days[0];
    return pack.days.map((d, k) => [d, ser[k]]).filter(([d, v]) => d >= from && v != null).map(x => x[1]).concat(ser[ser.length - 1] ?? []);
  }
  function spark(v) {
    if (v.length < 3) return '';
    const lo = Math.min(...v), hi = Math.max(...v), pt = v.map((y, k) => `${(k / (v.length - 1) * 118 + 1).toFixed(1)},${(33 - (hi > lo ? (y - lo) / (hi - lo) : .5) * 30).toFixed(1)}`).join(' ');
    return `<svg class="peek-spark" viewBox="0 0 120 36" aria-hidden="true"><polyline points="${pt}"/></svg>`;
  }
  function drawPeek() {
    const { s, c, it, saved } = pk, m = it.market, t = cardTrend(s, c), now = it.value ?? t?.now ?? null;
    const src = [['Cardmarket', m?.cm?.trend != null ? moneyText(m.cm.trend) : '', m?.cmUrl], ['TCGplayer', m?.us ? '$' + Number(m.us.price).toFixed(2) : '', m?.tpId && `https://www.tcgplayer.com/product/${m.tpId}`],
      ['CT Zero', it.ct?.zero != null ? (it.ct.cur === 'USD' ? '$' + it.ct.zero.toFixed(2) : moneyText(it.ct.zero)) : '', it.ct?.bp && CardTrader.link(it.ct)]].filter(x => x[1]);
    $('#peek-market').innerHTML = `<div class="peek-mk"><div><small>Market value</small><div class="peek-v money">${now != null ? moneyText(now) : c.price != null ? priceText(c.price, c.cur) : '—'}${trendChip(t)}</div></div>${spark(peekSeries(pk))}</div>
      ${src.length ? `<div class="peek-src">${src.map(([n, v, u]) => u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${n} <b class="money">${v}</b> ↗</a>` : `<span>${n} <b class="money">${v}</b></span>`).join('')}</div>` : ''}`;
    const a = saved && it.alert, drop = a?.mode === 'drop', st = a && Wish.state(it);
    $('#peek-alert').innerHTML = a
      ? `<div class="peek-al"><span>🔔 ${drop ? `Drops by <b>${a.pct || 20}%</b>` : `Below <b class="money">${moneyText(a.price)}</b>`}<small>${st?.hit ? '✅ Reached · in To buy' : '♥ In your wishlist'}</small></span><button type="button" class="btn sm" data-pk="off">Remove alert</button></div>`
      : it.value == null ? '<small>🔔 Price alerts need a price in euro: this card doesn\'t have one.</small>'
      : `<form class="peek-al"><label>🔔 Tell me below <span class="peek-in">€<input id="peek-price" type="number" inputmode="decimal" step="0.01" min="0.01" value="${now != null ? Math.max(.01, Math.round(now * 80) / 100) : ''}"></span></label><button class="btn sm primary">Set alert</button></form>
        ${saved ? '' : '<small class="peek-note">Setting an alert adds the card to your wishlist.</small>'}`;
  }
  async function setPeekAlert(price) {
    const { it, c, saved } = pk;
    it.alert = price != null ? { mode: 'below', price } : undefined; it.updatedAt = Date.now();
    if (!saved) { it.createdAt = Date.now(); items.push(it); pk.saved = true; }
    await DB.put(it);
    G_CACHE = await groups(); render(); if ($('#dlg-sets').open) renderSet();
    drawPeek(); cvRender();
    toast(price == null ? 'Alert removed · the card stays in your wishlist' : saved ? 'Price alert set' : `${c.name} added to the wishlist with a price alert`);
  }
  function bindPeek() {
    $('#peek-alert').addEventListener('submit', e => { e.preventDefault(); const v = Number($('#peek-price').value); if (v > 0) setPeekAlert(Math.round(v * 100) / 100); });
    $('#peek-alert').addEventListener('click', e => { if (e.target.closest('[data-pk="off"]')) setPeekAlert(null); });
  }
  function bindCardView() {
    bindPeek();
    const dlg = $('#dlg-cardview'), stage = $('#cv-stage'), tr = $('#cv-track');
    $('#cv-close').addEventListener('click', () => dlg.close());
    $('#cv-prev').addEventListener('click', () => cvGo(-1));
    $('#cv-next').addEventListener('click', () => cvGo(1));
    dlg.addEventListener('keydown', e => { if (e.key === 'ArrowRight') cvGo(1); if (e.key === 'ArrowLeft') cvGo(-1); });
    // il dito trascina la carta; oltre un quinto dello schermo (o con uno scatto veloce) passa alla successiva
    let x0 = null, y0 = 0, t0 = 0, dx = 0, horiz = null;
    stage.addEventListener('touchstart', e => { if (e.touches.length !== 1) { x0 = null; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); dx = 0; horiz = null; tr.classList.remove('anim'); }, { passive: true });
    stage.addEventListener('touchmove', e => {
      if (x0 == null) return;
      dx = e.touches[0].clientX - x0;
      const dy = e.touches[0].clientY - y0;
      if (horiz == null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) horiz = Math.abs(dx) > Math.abs(dy);
      if (horiz) tr.style.transform = `translateX(calc(-100% + ${dx}px))`;
    }, { passive: true });
    stage.addEventListener('touchend', () => {
      if (x0 == null) return;
      x0 = null;
      if (!horiz) return;
      const w = stage.clientWidth, fast = Math.abs(dx) > 40 && Date.now() - t0 < 300;
      if (Math.abs(dx) > w / 5 || fast) cvGo(dx < 0 ? 1 : -1);
      else { tr.classList.add('anim'); tr.style.transform = 'translateX(-100%)'; }
    }, { passive: true });
    $('#cv-info').addEventListener('click', async e => {
      const b = e.target.closest('[data-cv]');
      if (!b) return;
      const { s, grp, cards } = cvList();
      const c = cards[cv.i];
      if (b.dataset.cv === 'set') { dlg.close(); return; }
      if (b.dataset.cv === 'open') { const own = ownedIn(s, grp, c) || ownedIn(s, grp, c, 'wish'); if (own) openCopies(c, own); return; }
      if (b.dataset.cv === 'peek') { openPeek(s, grp, c); return; }
      b.disabled = true;
      if (b.dataset.cv === 'own') await addOwned(c.k);
      if (b.dataset.cv === 'wish') await toggleWish(c.k);
      if (b.dataset.cv === 'plus') { if (typeof playTreasure === 'function') playTreasure(false, { F: 'foil', R: 'reverse' }[b.dataset.fin] || 'ding'); await changeQty(c.k, 1, b.dataset.fin); }   // "ding" per le normali, luccicante per le foil, ancora di più per le reverse (tools/build_foil_dings.py)
      if (b.dataset.cv === 'minus') { if (typeof playTreasure === 'function') playTreasure(false, 'tin'); await changeQty(c.k, -1, b.dataset.fin); }   // un "tin" più grave quando togli una copia
      // con un filtro (es. "Missing") la carta può uscire dall'elenco: resta sulla stessa posizione
      const now = cvList().cards, at = now.findIndex(x => x.k === c.k);
      if (at >= 0) cv.i = at;
      cvRender();
    });
    // dopo aver modificato la carta dalla sua scheda, aggiorna la vista
    $('#dlg-item').addEventListener('close', () => setTimeout(() => { if (dlg.open) cvRender(); }, 300));
  }

  /* ---------- Apertura ed eventi ---------- */
  async function open(gameKey) {
    G_CACHE = null;
    if (G[gameKey]) st.g = gameKey;
    st.screen = 'list';
    $('#dlg-sets').showModal();
    renderList();
  }
  function rerender() { return st.screen === 'set' ? renderSet() : renderList(); }

  function bind() {
    $('#dlg-sets').addEventListener('close', () => { if (!st.from) return; st.from = null; st.variants = !!localStorage.getItem('sets:variants'); for (const d of ['#dlg-sets', '#dlg-cardview']) $(d).classList.remove('found'); render(); });
    const toList = () => { if (st.from) { $('#dlg-sets').close(); return; } st.screen = 'list'; renderList(); $('#sets-body').scrollTop = 0; };
    $('#sets-back').addEventListener('click', toList);
    // Dentro un set, ✕ e il tasto Indietro di Android tornano all'elenco dei set
    $('#dlg-sets').addEventListener('click', e => {
      if (st.screen === 'set' && e.target.closest('[data-close]')) { e.preventDefault(); e.stopImmediatePropagation(); toList(); }
    }, true);
    $('#dlg-sets').addEventListener('cancel', e => { if (st.screen === 'set') { e.preventDefault(); toList(); } });
    $('#sets-body').addEventListener('click', e => {
      const b = e.target.closest('button, .sc');
      if (!b) return;
      if (b.dataset.gg) { st.g = b.dataset.gg; renderList(); return; }
      if (b.dataset.ls) { st.listRev = st.listSort === b.dataset.ls && !st.listRev; st.listSort = b.dataset.ls; renderList(); return; }
      if (b.dataset.set) { st.screen = 'set'; st.key = b.dataset.set; st.g = b.dataset.g; st.filter = 'all'; st.sort = 'num'; renderSet(); $('#sets-body').scrollTop = 0; return; }
      if (b.dataset.bfmt) { localStorage.setItem('binderFmt:' + st.g, b.dataset.bfmt); renderSet(); return; }
      if (b.dataset.view) { st.view = b.dataset.view; renderSet(); return; }
      if (b.dataset.filter) { st.filter = b.dataset.filter; renderSet(); return; }
      if (b.dataset.sort) { st.sort = b.dataset.sort; renderSet(); return; }
      if (b.dataset.wish) { toggleWish(b.dataset.wish); return; }
      if (b.dataset.jp) { const s = sets.get(`${st.g}:${st.key}`), g = G_CACHE.get(`${st.g}:${st.key}`), c = s.cards.find(x => x.k === b.dataset.jp); openCopies(c, jpOf(s, g, c)); return; }
      if (b.dataset.own) { addOwned(b.dataset.own); return; }
      if (b.id === 'sets-wishall') { wishAll(); return; }
      if (b.id === 'sets-print') { askPrint(); return; }
      if (b.id === 'sets-scan') { startScan(); return; }
      if (b.classList.contains('sc')) openCardView(b.dataset.k);
    });
    $('#sets-body').addEventListener('change', e => { if (e.target.id === 'sets-var') { st.variants = e.target.checked; localStorage.setItem('sets:variants', st.variants ? '1' : ''); renderSet(); } });
    // dopo aver modificato una carta, aggiorna il set
    $('#dlg-item').addEventListener('close', async () => { if ($('#dlg-sets').open) { G_CACHE = await groups(); rerender(); } });
    bindCardView();
    $('#pv-print').addEventListener('click', doPrint);
    $('#pv-close').addEventListener('click', closePrint);
    window.addEventListener('resize', () => { if (!$('#print-view').hidden) fitSheets(); });
  }

  return { ensureMagicRefs, open, bind, refFor, cj, show, wish, dateOf, loadDates };
})();
