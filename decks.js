/* ===================== Mazzi Magic: Commander, Standard, Pauper e i tuoi mazzi ===================== */
// Dati: Scryfall (carte, legalità, prezzi) ed EDHREC (consigli Commander). Nessun servizio a pagamento.
const Decks = (() => {
  const FORMATS = { commander: 'Commander', standard: 'Standard', pauper: 'Pauper' };
  const COLOR_NAME = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
  const BASIC = { W: 'Plains', U: 'Island', B: 'Swamp', R: 'Mountain', G: 'Forest', C: 'Wastes' };
  const FMT = f => FORMATS[f] || (f === 'casual' ? 'Casual' : f);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const front = n => String(n || '').split(' // ')[0];
  const nkey = n => front(n).toLowerCase();
  const isLand = c => /\bLand\b/.test(c.type || '');
  const isBasic = c => /Basic Land/.test(c.type || '');
  // Simboli di mana veri (font Mana) e simboli dei set (font Keyrune)
  const ms = s => `<i class="ms ms-${s} ms-cost ms-shadow"></i>`;
  const pips = ci => (ci && ci.length ? ci : ['C']).map(c => ms(c.toLowerCase())).join('');
  const costHTML = mc => (String(mc || '').split(' // ')[0].match(/\{[^}]+\}/g) || []).map(t => ms(t.slice(1, -1).replace('/', '').toLowerCase())).join('');
  const setSym = (s, cls = '') => {
    const ch = KEYRUNE[s.code] || KEYRUNE[s.parent];
    return ch ? `<i class="ss ${cls}">&#${ch};</i>` : s.icon ? `<img class="ssimg" src="${esc(s.icon)}" alt="">` : '';
  };
  const eur = v => (v == null ? '—' : moneyText(v));

  let decks = JSON.parse(localStorage.getItem('decks') || '[]');
  const saveDecks = () => { localStorage.setItem('decks', JSON.stringify(decks)); localStorage.setItem('pfAt', String(Date.now())); syncSoon(); };

  /* ---------- Carte Scryfall in forma compatta ---------- */
  function slim(c) {
    const f0 = c.card_faces?.[0] || {};
    const im = c.image_uris || f0.image_uris || {};
    const p = c.prices || {};
    return { id: c.id, name: c.name, ci: c.color_identity || [], cmc: c.cmc ?? f0.cmc ?? 0, type: c.type_line || f0.type_line || '',
      kw: c.keywords || [], text: c.oracle_text || (c.card_faces || []).map(f => f.oracle_text || '').join(' '),
      leg: { commander: c.legalities?.commander, standard: c.legalities?.standard, pauper: c.legalities?.pauper },
      mc: c.mana_cost || (c.card_faces || []).map(f => f.mana_cost).filter(Boolean).join(' // '), er: c.edhrec_rank ?? null,
      rarity: c.rarity, img: im.small, big: im.normal, art: im.art_crop, eur: Number(p.eur || p.eur_foil) || null,
      set: c.set_name, setc: c.set, cn: c.collector_number,
      commander: (/Legendary/.test(c.type_line || f0.type_line || '') && /Creature/.test(c.type_line || f0.type_line || '')) || /can be your commander/i.test(c.oracle_text || f0.oracle_text || '') };
  }
  const byName = new Map();   // cache di carte cercate per nome
  async function collection(identifiers) {
    const out = [];
    for (let k = 0; k < identifiers.length; k += 75) {
      const j = await fetch('https://api.scryfall.com/cards/collection', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ identifiers: identifiers.slice(k, k + 75) }) }).then(r => r.ok ? r.json() : null).catch(() => null);
      out.push(...(j?.data || []).map(slim));
      if (k + 75 < identifiers.length) await sleep(120);
    }
    return out;
  }
  async function cardsByName(names) {
    const need = [...new Set(names.map(front))].filter(n => !byName.has(n.toLowerCase()));
    if (need.length) for (const c of await collection(need.map(name => ({ name })))) byName.set(nkey(c.name), c);
    return names.map(n => byName.get(nkey(n))).filter(Boolean);
  }

  /* ---------- La tua collezione Magic ---------- */
  let mine = null;   // Map nome → { c, qty, items }
  async function loadMine(force) {
    if (mine && !force) return mine;
    const own = items.filter(i => i.type === 'carte' && colorKey(i) === 'magic' && !i.wishlist && !gone(i) && CardImages.refOf(i)?.src === 'scryfall');
    const cacheKey = 'magicCards';
    const cached = JSON.parse(localStorage.getItem(cacheKey) || '{}');
    const fresh = Date.now() - (cached.at || 0) < 7 * 864e5;
    const have = new Map(fresh ? (cached.cards || []).map(c => [c.id, c]) : []);
    const ids = [...new Set(own.map(i => CardImages.refOf(i).id))];
    const missing = ids.filter(id => !have.has(id));
    if (missing.length) for (const c of await collection(missing.map(id => ({ id })))) have.set(c.id, c);
    localStorage.setItem(cacheKey, JSON.stringify({ at: fresh ? cached.at : Date.now(), cards: [...have.values()].filter(c => ids.includes(c.id)) }));
    mine = new Map();
    for (const i of own) {
      const c = have.get(CardImages.refOf(i).id);
      if (!c) continue;
      const k = nkey(c.name);
      if (!mine.has(k)) mine.set(k, { c, qty: 0, items: [] });
      const m = mine.get(k);
      m.qty += Number(i.quantity) || 1; m.items.push(i);
    }
    return mine;
  }
  const owned = name => mine?.get(nkey(name));
  const legalIn = (c, f) => f === 'casual' || c.leg?.[f] === 'legal';
  const inIdentity = (c, ci) => c.ci.every(x => ci.includes(x));

  /* ---------- Curva di mana: barre + curva morbida ---------- */
  function curveCounts(cards) {
    const n = [0, 0, 0, 0, 0, 0, 0];
    for (const { c, qty } of cards) if (!isLand(c)) n[Math.min(6, Math.round(c.cmc || 0))] += qty || 1;
    return n;
  }
  function curveSVG(counts) {
    const W = 320, H = 120, top = 18, base = 96, bw = 30, gap = (W - 7 * bw) / 8;
    const max = Math.max(1, ...counts);
    const pts = counts.map((v, i) => [gap + i * (bw + gap) + bw / 2, base - (v / max) * (base - top)]);
    // interpolazione monotona (Fritsch–Carlson): morbida, senza scendere sotto lo zero
    const d = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / (p[0] - pts[i][0]));
    const m = pts.map((p, i) => (i === 0 ? d[0] : i === pts.length - 1 ? d[i - 1] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
    for (let i = 0; i < d.length; i++) {
      if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
      const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
      if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
    }
    let path = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = (x1 - x0) / 3;
      path += ` C${(x0 + h).toFixed(1)},${(y0 + m[i] * h).toFixed(1)} ${(x1 - h).toFixed(1)},${(y1 - m[i + 1] * h).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
    }
    const area = `${path} L${pts[6][0]},${base} L${pts[0][0]},${base} Z`;
    return `<svg class="mcurve" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mana curve">
      <defs><linearGradient id="mcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a9cc8" stop-opacity=".35"/><stop offset="1" stop-color="#3a9cc8" stop-opacity="0"/></linearGradient></defs>
      ${counts.map((v, i) => { const x = gap + i * (bw + gap), h = (v / max) * (base - top); return `<rect x="${x}" y="${base - h}" width="${bw}" height="${h}" rx="4" fill="#3a9cc8" opacity=".28"/>`; }).join('')}
      <path d="${area}" fill="url(#mcg)"/>
      <path d="${path}" fill="none" stroke="#a99cff" stroke-width="2.4" stroke-linecap="round"/>
      ${pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3" fill="#fff"/>${counts[i] ? `<text x="${x}" y="${y - 7}" text-anchor="middle" class="cv">${counts[i]}</text>` : ''}<text x="${x}" y="${H - 6}" text-anchor="middle" class="cl">${i < 6 ? i : '6+'}</text>`).join('')}
      <line x1="${gap / 2}" x2="${W - gap / 2}" y1="${base}" y2="${base}" stroke="var(--line)"/>
    </svg>`;
  }

  /* ---------- Temi dalle carte (parole chiave e testo) ---------- */
  const THEMES = [['Tokens', /\btokens?\b/i], ['+1/+1 counters', /\+1\/\+1 counter/i], ['Treasure', /Treasure/], ['Artifacts', /\bartifacts?\b/i],
    ['Card draw', /\bdraw\b/i], ['Removal', /\b(destroy|exile)s? (target|all|each|up to)|deals? [^.]*damage to (any target|target|each (creature|opponent's creature)|that creature)|(target|each) (creature|opponent's creature)[^.]* gets? [-−]\d+\/[-−]\d+|gets? [-−]\d+\/[-−]\d+ until|sacrifices? (a|an|that|target) (creature|nonland permanent|permanent)|\bfights? (target|another|up to)|return (target|up to one target) (creature|nonland permanent)[^.]* to (its|their) owner's hand|put target (creature|nonland permanent) on (the )?(top|bottom)|can't attack or block|can't attack and|loses all abilities/i], ['Lifegain', /gain \d+ life|you gain life/i], ['Flying', /\bFlying\b/]];
  const themesOf = cards => {
    const t = new Map();
    for (const c of cards) for (const [n, rx] of THEMES) {
      // "Artifacts" solo se la carta È un artefatto (non per il testo dei Treasure)
      const hay = n === 'Artifacts' ? c.type : c.text.replace(/\([^)]*\)/g, '') + ' ' + c.kw.join(' ');
      if (rx.test(hay)) t.set(n, (t.get(n) || 0) + 1);
    }
    return [...t].sort((a, b) => b[1] - a[1]);
  };

  /* ---------- Navigazione ---------- */
  let tab = 'commander';
  const stack = [];
  const body = () => $('#decks-body');
  function go(screen, arg, push = true) {
    if (push) stack.push({ screen, arg });
    $('#decks-back').hidden = stack.length < 2;
    body().scrollTop = 0;
    ({ home: renderHome, cmd: renderCommander, pair: renderPair, deck: renderDeck, colors: renderColors })[screen](arg);
  }
  function back() { if (stack.length > 1) { stack.pop(); const s = stack[stack.length - 1]; go(s.screen, s.arg, false); } }
  const rerender = () => { const s = stack[stack.length - 1]; if (s) go(s.screen, s.arg, false); };

  async function open() {
    stack.length = 0;
    $('#dlg-decks').showModal();
    body().innerHTML = '<p class="hint">Reading your Magic cards…</p>';
    try { await loadMine(true); } catch { /* offline */ }
    go('home');
  }

  /* ---------- Schermata principale ---------- */
  const segHTML = () => `<div class="seg">${[...Object.entries(FORMATS), ['colors', '🎨 Colours'], ['mine', 'My decks']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>`;
  function renderHome() {
    $('#decks-title').textContent = 'Decks';
    if (tab === 'colors') return renderColors();
    if (!mine || !mine.size) { body().innerHTML = segHTML() + '<p class="hint">No Magic cards with an automatic image yet: decks use the cards MAGPIE recognises.</p>'; return; }
    if (tab === 'commander') return renderCommanderHome();
    if (tab === 'mine') return renderMyDecks();
    renderFormatHome(tab);
  }
  function summaryBox() {
    const all = [...mine.values()];
    const cc = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
    all.forEach(({ c }) => { if (isLand(c)) return; if (!c.ci.length) cc.C++; else c.ci.forEach(x => cc[x]++); });
    const tot = Object.values(cc).reduce((a, b) => a + b, 0) || 1;
    const col = { W: '#f6f0d0', U: '#3d8fd6', B: '#6b5f78', R: '#e0473a', G: '#2f9a5a', C: '#a8a8b0' };
    const n = f => all.filter(({ c }) => legalIn(c, f)).length;
    return `<div class="dbox"><div class="drow-h"><b>Your Magic collection</b><span>${all.length} cards</span></div>
      <div class="cbar">${Object.keys(cc).map(c => `<i style="width:${cc[c] / tot * 100}%;background:${col[c]}"></i>`).join('')}</div>
      <div class="cleg">${Object.keys(cc).map(c => `${pips([c])}${cc[c]}`).join(' ')}</div>
      <div class="flegal">${Object.keys(FORMATS).map(f => `<div><b>${n(f)}</b><small>${FORMATS[f]}</small></div>`).join('')}</div></div>`;
  }

  /* ---------- Commander ---------- */
  const edhSlug = n => front(n).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[',.!?:&"]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const edhMem = new Map();
  async function edhrec(name) {
    const slug = edhSlug(name);
    if (edhMem.has(slug)) return edhMem.get(slug);
    const d = await SetsView.cj(`https://json.edhrec.com/pages/commanders/${slug}.json`);
    const jd = d?.container?.json_dict || {};
    const recs = [], seen = new Set();
    for (const l of jd.cardlists || []) for (const v of l.cardviews || []) {
      if (seen.has(v.name)) continue;
      seen.add(v.name);
      recs.push({ name: v.name, syn: v.synergy ?? null, n: v.num_decks || 0, pot: v.potential_decks || 0, cat: l.header });
    }
    const out = { slug, decks: jd.card?.num_decks || 0, tags: (d?.panels?.taglinks || []).slice(0, 8), recs };
    edhMem.set(slug, out);
    return out;
  }
  async function renderCommanderHome() {
    const cmds = [...mine.values()].filter(({ c }) => c.commander && legalIn(c, 'commander'));
    const rows = cmds.map(({ c }) => ({ c, inid: [...mine.values()].filter(o => o.c.name !== c.name && inIdentity(o.c, c.ci)).length, e: edhMem.get(edhSlug(c.name)) }));
    const score = r => r.e ? r.e.recs.filter(x => owned(x.name)).length : -1;
    rows.sort((a, b) => score(b) - score(a) || b.inid - a.inid);
    body().innerHTML = segHTML() + summaryBox() + `
      <div class="dh3">Your possible commanders · ${rows.length}</div>
      ${rows.map(r => `<button class="cmdrow" data-cmd="${esc(r.c.name)}">
        <img src="${esc(r.c.art || r.c.img)}" alt="" loading="lazy">
        <span class="t"><span class="n">${esc(front(r.c.name))}</span>
          <span class="s">${pips(r.c.ci)} ${r.inid} of your cards in its colors${r.e ? ` · ${r.e.decks.toLocaleString('en')} decks on EDHREC` : ''}</span></span>
        <span class="score">${r.e ? `${score(r)} picks` : '…'}</span></button>`).join('') || '<p class="hint">No legendary creatures in your collection yet.</p>'}
      <p class="hint">"Picks": cards EDHREC players use with that commander that you already own.</p>
      <div class="dh3">Combos</div><div class="dbox" id="combo-box"><button class="btn" data-combos="mine">🔎 Find combos in your collection</button></div>`;
    const todo = rows.filter(r => !r.e);
    for (const r of todo) {
      try { await edhrec(r.c.name); } catch { edhMem.set(edhSlug(r.c.name), { decks: 0, tags: [], recs: [] }); }
      if (stack[stack.length - 1]?.screen === 'home' && tab === 'commander') { clearTimeout(renderCommanderHome.t); renderCommanderHome.t = setTimeout(renderCommanderHome, 300); }
      await sleep(150);
    }
  }
  async function renderCommander(name) {
    const m = owned(name);
    const c = m?.c || (await cardsByName([name]).catch(() => []))[0];
    $('#decks-title').textContent = front(name);
    if (!c) { body().innerHTML = '<p class="hint">⚠️ Card data not available right now.</p>'; return; }
    body().innerHTML = '<p class="hint">Reading EDHREC…</p>';
    let e;
    try { e = await edhrec(name); } catch (err) { body().innerHTML = `<p class="hint">⚠️ EDHREC is not reachable right now (${esc(err.message)}).</p>`; return; }
    const hits = e.recs.filter(r => owned(r.name)).sort((a, b) => (b.syn ?? -1) - (a.syn ?? -1));
    const missRecs = e.recs.filter(r => !owned(r.name) && r.syn != null && !/^(Plains|Island|Swamp|Mountain|Forest)$/.test(r.name)).sort((a, b) => b.syn - a.syn).slice(0, 12);
    const missCards = await cardsByName(missRecs.map(r => r.name)).catch(() => []);
    const mc = new Map(missCards.map(x => [nkey(x.name), x]));
    const inid = [...mine.values()].filter(o => o.c.name !== c.name && inIdentity(o.c, c.ci)).length;
    const syn = s => (s == null ? '' : `${s >= 0 ? '+' : '−'}${Math.abs(Math.round(s * 100))}%`);
    const wished = n => items.some(i => i.wishlist && !gone(i) && nkey(i.title) === nkey(n));
    body().innerHTML = `
      <div class="chero"><img src="${esc(c.art || c.big)}" alt=""><div class="ov"><b>${esc(front(c.name))}</b><span>${pips(c.ci)} Commander · ${e.decks.toLocaleString('en')} decks on EDHREC</span></div></div>
      ${e.tags.length ? `<div class="dh3">Themes players build around</div><div class="dtags">${e.tags.map(t => `<span>${esc(t.value)}<b>${t.count}</b></span>`).join('')}</div>` : ''}
      <div class="dbox"><div class="drow-h"><b>You already own</b><span class="good">${hits.length} EDHREC picks</span></div>
        ${hits.map(h => { const o = owned(h.name).c; return `<div class="crow"><img src="${esc(o.img)}" alt="" loading="lazy"><span class="t">${esc(h.name)}<small>${esc(h.cat)}</small></span><span class="syn">${syn(h.syn)}</span></div>`; }).join('') || '<p class="hint">None yet.</p>'}
        <p class="hint">${inid} of your cards fit its colors.</p></div>
      <div class="dbox"><div class="drow-h"><b>Best picks you're missing</b><span>synergy · price</span></div>
        ${missRecs.map(h => { const x = mc.get(nkey(h.name)); return `<div class="crow miss"><img src="${esc(x?.img || '')}" alt="" loading="lazy"><span class="t">${esc(h.name)}<small>${esc(h.cat)}</small></span><span class="syn">${syn(h.syn)}</span><span class="pr">${eur(x?.eur)}</span>
          <button class="hh${wished(h.name) ? ' on' : ''}" data-wishname="${esc(h.name)}" aria-label="Wishlist">${wished(h.name) ? '♥' : '♡'}</button></div>`; }).join('')}</div>
      <div class="dacts"><button class="btn" data-wishmiss="${esc(c.name)}">♡ Missing to wishlist</button><button class="btn primary" data-build="${esc(c.name)}">＋ Build this deck</button></div>
      <p class="hint">Data from EDHREC. Synergy = how much more often a card appears in this commander's decks than in other decks of the same colors.</p>`;
  }

  /* ---------- Standard / Pauper ---------- */
  function pairsFor(f) {
    const legal = [...mine.values()].filter(({ c }) => legalIn(c, f) && !isBasic(c));
    const out = [];
    const cols = Object.keys(COLOR_NAME);
    for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) {
      const p = [cols[a], cols[b]];
      const inp = legal.filter(({ c }) => inIdentity(c, p));
      const non = inp.filter(({ c }) => !isLand(c));
      out.push({ p, cards: inp, n: inp.length, cre: inp.filter(({ c }) => /Creature/.test(c.type)).length,
        avg: non.length ? Math.round(non.reduce((s, { c }) => s + c.cmc, 0) / non.length * 10) / 10 : 0, themes: themesOf(inp.map(x => x.c)) });
    }
    return out.sort((x, y) => y.n - x.n);
  }
  let pairSel = {};
  function renderFormatHome(f) {
    const P = pairsFor(f);
    const total = [...mine.values()].filter(({ c }) => legalIn(c, f)).length;
    const sel = P.find(x => x.p.join('') === pairSel[f]) || P[0];
    body().innerHTML = segHTML() + `
      <div class="dbox muted"><b>${total} of your cards are ${FORMATS[f]}-legal.</b> Which colour pair gives you the best start for a 60-card deck:</div>
      <div class="pairs">${P.slice(0, 10).map(x => `<button class="pair${x === sel ? ' on' : ''}" data-pair="${x.p.join('')}">
        <span class="c"><span>${pips(x.p)}</span><b>${x.n}</b></span><small>${x.p.map(c => COLOR_NAME[c]).join('-')} · ${x.cre} creatures${x.themes[0] ? ' · ' + x.themes[0][0] : ''}</small></button>`).join('')}</div>
      ${sel && sel.n ? pairBox(f, sel) : '<p class="hint">No legal cards for this format yet.</p>'}`;
  }
  function advice(f, x) {
    const non = x.cards.filter(({ c }) => !isLand(c));
    const cheap = non.filter(({ c }) => c.cmc <= 2).length;
    const style = x.avg <= 2.6 ? 'aggro — cheap cards, attack early' : x.avg <= 3.6 ? 'midrange — solid creatures and answers' : 'control / big spells — slow it down and win late';
    const removal = x.cards.filter(({ c }) => isRemoval(c)).length;
    const tips = [`<b>Style:</b> ${style} (average cost ${x.avg}, ${x.cre} creatures).${x.themes.length ? ` Main themes: ${x.themes.slice(0, 3).map(t => t[0]).join(', ')}.` : ''}`];
    tips.push(`<b>To reach 60:</b> about 24 lands and ${Math.max(0, 36 - non.length)} more spells.`);
    if (cheap < 8) tips.push(`<b>Few cheap cards</b> (${cheap} at cost 1–2): aim for 10–14 so you can play something every turn.`);
    if (removal < 4) tips.push(`<b>Few answers</b> (${removal} removal spells): 4–8 help against your opponents' threats.`);
    if (f === 'pauper') tips.push('<b>Pauper:</b> only commons are legal — they usually cost a few cents.');
    return tips.map((t, i) => `<div class="tip">${['🧭', '🧱', '⚡', '🛡️', '💡'][i] || '•'}<span>${t}</span></div>`).join('');
  }
  function pairBox(f, x) {
    return `<div class="dbox"><div class="drow-h"><b>${pips(x.p)} ${x.p.map(c => COLOR_NAME[c]).join('-')} · ${x.n} cards</b><span>avg cost ${x.avg}</span></div>
      ${curveSVG(curveCounts(x.cards))}${advice(f, x)}</div>
      <div class="dacts"><button class="btn" data-cards="${x.p.join('')}">See the ${x.n} cards</button><button class="btn primary" data-start="${x.p.join('')}">＋ Start a ${x.p.join('')} deck</button></div>`;
  }
  function renderPair({ f, p }) {
    const x = pairsFor(f).find(y => y.p.join('') === p);
    $('#decks-title').textContent = `${x.p.map(c => COLOR_NAME[c]).join('-')} · ${FORMATS[f]}`;
    const groups = groupByType(x.cards);
    body().innerHTML = groups.map(([g, list]) => `<div class="dh3">${g} · ${list.reduce((s, y) => s + y.qty, 0)}</div><div class="dbox">${list.map(({ c, qty }) =>
      `<div class="crow"><img src="${esc(c.img)}" alt="" loading="lazy"><span class="t">${esc(c.name)}<small>${esc(c.type)}</small></span><span class="pr">×${qty}</span></div>`).join('')}</div>`).join('')
      + `<div class="dacts"><button class="btn primary" data-start="${p}">＋ Start a ${p} deck</button></div>`;
  }
  /* ---------- 🎨 Mazzo per colori (Casual 60): dalle tue carte, da tutto Magic o da set scelti ---------- */
  const WUBRG = 'WUBRG';
  const COMBO = { WU: ['Azorius', 'guild-azorius'], UB: ['Dimir', 'guild-dimir'], BR: ['Rakdos', 'guild-rakdos'], RG: ['Gruul', 'guild-gruul'], WG: ['Selesnya', 'guild-selesnya'],
    WB: ['Orzhov', 'guild-orzhov'], UR: ['Izzet', 'guild-izzet'], BG: ['Golgari', 'guild-golgari'], WR: ['Boros', 'guild-boros'], UG: ['Simic', 'guild-simic'],
    WUB: ['Esper'], UBR: ['Grixis'], BRG: ['Jund'], WRG: ['Naya'], WUG: ['Bant'],
    WBG: ['Abzan', 'clan-abzan'], WUR: ['Jeskai', 'clan-jeskai'], UBG: ['Sultai', 'clan-sultai'], WBR: ['Mardu', 'clan-mardu'], URG: ['Temur', 'clan-temur'] };
  const sortCols = cols => [...cols].sort((a, b) => WUBRG.indexOf(a) - WUBRG.indexOf(b));
  function comboName(cols) {
    const rc = sortCols(cols.filter(c => c !== 'C'));
    const k = rc.join('');
    if (!rc.length) return { name: 'Colourless', full: 'Colourless' };
    if (rc.length === 1) return { name: `Mono-${COLOR_NAME[k]}`, full: `Mono-${COLOR_NAME[k]}` };
    const full = rc.map(c => COLOR_NAME[c]).join('-');
    if (COMBO[k]) return { name: COMBO[k][0], icon: COMBO[k][1], full };
    return { name: rc.length === 4 ? 'Four-colour' : 'Five-colour', full };
  }
  let cb = (() => { try { return { cols: ['U', 'B'], exact: false, src: 'mine', sets: [], ...JSON.parse(localStorage.getItem('deckColors') || '{}') }; } catch { return { cols: ['U', 'B'], exact: false, src: 'mine', sets: [] }; } })();
  const saveCb = () => localStorage.setItem('deckColors', JSON.stringify(cb));
  const realCols = o => sortCols(o.cols.filter(c => c !== 'C'));
  function fitsPool(c, o) {
    if (isBasic(c)) return false;
    const rc = realCols(o);
    if (!c.ci.length) return isLand(c) || o.cols.includes('C') || !rc.length;
    if (o.exact) return c.ci.length === rc.length && inIdentity(c, rc);
    return inIdentity(c, rc);
  }
  const subtypes = c => (/Creature/.test(c.type) ? (c.type.split(' // ')[0].split('—')[1] || '').trim().split(/\s+/).filter(Boolean) : []);
  // frasi che parlano del cimitero (es. "exile target card from a graveyard") non sono rimozioni
  const isRemoval = c => String(c.text || '').replace(/\([^)]*\)/g, '').split(/[.\n]/).some(t => !/graveyard/i.test(t) && THEMES[5][1].test(t));
  const isCreature = c => /Creature/.test(c.type.split(' // ')[0]);

  // Carte disponibili per una scelta (con cache): ordinate per popolarità (EDHREC)
  const poolMem = new Map();
  async function poolFor(o) {
    if (o.src === 'mine') return [...mine.values()].map(m => m.c).filter(c => fitsPool(c, o)).sort((a, b) => (a.er ?? 1e6) - (b.er ?? 1e6));
    if (o.src === 'sets' && !o.sets.length) return [];
    const rc = realCols(o);
    const q = [rc.length ? `id<=${rc.join('')}` : 'id:c', '-t:basic', 'game:paper'];
    if (o.src === 'sets') q.push(`(${o.sets.map(s => `set:${s.code}`).join(' or ')})`);
    const key = q.join(' ');
    if (!poolMem.has(key)) poolMem.set(key, (async () => {
      const out = [];
      let url = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(key)}&order=edhrec&unique=cards`;
      for (let page = 0; url && page < (o.src === 'sets' ? 8 : 3); page++) {
        const r = await fetch(url, { headers: { Accept: 'application/json' } });
        if (r.status === 404) break;
        if (!r.ok) throw new Error(`Scryfall ${r.status}`);
        const j = await r.json();
        out.push(...j.data.map(slim));
        url = j.has_more ? j.next_page : null;
        if (url) await sleep(120);
      }
      out.forEach(c => { if (!byName.has(nkey(c.name))) byName.set(nkey(c.name), c); });
      return out;
    })().catch(e => { poolMem.delete(key); throw e; }));
    return (await poolMem.get(key)).filter(c => fitsPool(c, o));
  }
  const THEME_ICON = { Tokens: '🪙', '+1/+1 counters': '➕', Treasure: '💰', Artifacts: '🤖', 'Card draw': '🃏', Lifegain: '❤️', Flying: '🪽' };
  function poolThemes(pool) {
    const sub = new Map();
    pool.filter(isCreature).forEach(c => subtypes(c).forEach(t => sub.set(t, (sub.get(t) || 0) + 1)));
    const subs = [...sub].filter(([t, n]) => n >= 3 && t !== 'Human').sort((a, b) => b[1] - a[1]).slice(0, 2).map(([t]) => ({ t, ic: '🧬', sub: true }));
    const th = themesOf(pool).filter(([n, k]) => !['Removal', 'Card draw'].includes(n) && k >= 4).slice(0, 4 - subs.length).map(([t]) => ({ t, ic: THEME_ICON[t] || '🏷️' }));
    return [...subs, ...th];
  }

  // Costruisce 60 carte: prima le tue, poi le più giocate; curva bilanciata, 16 creature, ~20 magie, 24 terre
  async function buildColors(o, pool) {
    const theme = poolThemes(pool).find(t => t.sub)?.t;
    const ownQ = c => owned(c.name)?.qty || 0;
    const score = c => (ownQ(c) ? 0 : 1e6) + (c.er ?? 5e5) - (theme && subtypes(c).includes(theme) ? 4000 : 0);
    const cand = pool.filter(c => !isLand(c)).sort((a, b) => score(a) - score(b));
    const want = c => Math.max(/Legendary/.test(c.type) || c.rarity === 'mythic' ? 1 : c.rarity === 'rare' || c.rarity === 'uncommon' ? 2 : 3, Math.min(4, ownQ(c)));
    const curve = [4, 4, 10, 8, 6, 4, 4];   // per costo 0-1, 1, 2, 3, 4, 5, 6+ (0 e 1 insieme)
    const bucket = c => Math.max(1, Math.min(6, Math.round(c.cmc || 0)));
    const have = new Map(), used = [0, 0, 0, 0, 0, 0, 0];
    let cre = 0, oth = 0;
    const add = (c, n) => { have.set(nkey(c.name), { c, qty: n }); used[bucket(c)] += n; if (isCreature(c)) cre += n; else oth += n; };
    const room = c => (isCreature(c) ? 16 - cre : 20 - oth);
    // prima qualche rimozione, poi tutto il resto con la curva, infine senza curva
    for (const c of cand.filter(c => isRemoval(c) && !isCreature(c))) { if (oth >= 6) break; add(c, Math.min(want(c), 6 - oth)); }
    for (const strict of [true, false]) for (const c of cand) {
      if (have.has(nkey(c.name))) continue;
      let n = Math.min(want(c), room(c));
      if (strict) n = Math.min(n, curve[bucket(c)] + 1 - used[bucket(c)]);
      if (n > 0) add(c, n);
    }
    // se mancano creature o magie, l'altra parte riempie fino a 36
    for (const c of cand) { if (cre + oth >= 36) break; if (have.has(nkey(c.name))) continue; add(c, Math.min(want(c), 36 - cre - oth)); }
    // terre speciali dei colori scelti (al massimo 6), poi terre base fino a 24
    let lands = 0;
    for (const c of pool.filter(isLand).sort((a, b) => score(a) - score(b))) {
      if (lands >= 6) break;
      const n = Math.min(c.ci.length || /Legendary/.test(c.type) ? 1 : 2, 6 - lands);
      have.set(nkey(c.name), { c, qty: n }); lands += n;
    }
    const cn = comboName(o.cols);
    const short = o.src === 'sets' && o.sets.length ? ' · ' + (o.sets[0].name.length > 14 ? o.sets[0].code.toUpperCase() : o.sets[0].name) : '';
    const d = newDeck('casual', { name: `${cn.name}${theme ? ` ${theme}s` : ''}${short}`, colors: realCols(o), cards: [...have.values()],
      sets: o.src === 'sets' ? o.sets : [], pool: { cols: o.cols, exact: o.exact, src: o.src, sets: o.src === 'sets' ? o.sets : [] }, theme: theme || null });
    await addBasics(d, 24);
    saveDecks();
    return d;
  }

  // Elenco dei set Magic (Scryfall, in cache una settimana)
  async function magicSets() {
    const j = await SetsView.cj('https://api.scryfall.com/sets');
    const ok = ['expansion', 'core', 'masters', 'draft_innovation', 'commander', 'funny', 'starter', 'duel_deck', 'from_the_vault', 'spellbook', 'premium_deck', 'box', 'arsenal', 'planechase', 'archenemy'];
    return (j?.data || []).filter(s => !s.digital && ok.includes(s.set_type) && s.card_count > 0)
      .map(s => ({ code: s.code, name: s.name, parent: s.parent_set_code || null, icon: s.icon_svg_uri, date: s.released_at, type: s.set_type }));
  }
  const setChip = s => `<span class="chip2">${setSym(s, 'mythic')} ${esc(s.name)} <button class="x" data-cbunset="${esc(s.code)}" aria-label="Remove">✕</button></span>`;
  let setQuery = null, colorsTok = 0;
  async function renderColors() {
    $('#decks-title').textContent = 'Decks';
    const cn = comboName(cb.cols), rc = realCols(cb);
    const segB = (attr, val, on, label) => `<button class="${on ? 'on' : ''}" data-${attr}="${val}">${label}</button>`;
    body().innerHTML = segHTML() + `
      <div class="lbl">Colours</div>
      <div class="cpick">${[...WUBRG, 'C'].map(c => `<button class="${cb.cols.includes(c) ? 'on' : ''}" data-cbcol="${c}" aria-label="${COLOR_NAME[c] || 'Colourless'}">${ms(c.toLowerCase())}</button>`).join('')}</div>
      <div class="guild">${cn.icon ? `<i class="ms ms-${cn.icon}"></i> ` : ''}<b>${cn.name}</b>${cn.full !== cn.name ? ` · ${cn.full}` : ''}<small>Tap the colours: any combination, from one to five · ◇ adds colourless cards</small></div>
      <div class="seg full">${segB('cbexact', '0', !cb.exact, 'Within these colours')}${segB('cbexact', '1', cb.exact, 'Exactly these')}</div>
      <div class="lbl">Cards from</div>
      <div class="seg full">${segB('cbsrc', 'mine', cb.src === 'mine', '📦 My cards')}${segB('cbsrc', 'all', cb.src === 'all', '🌍 All cards')}${segB('cbsrc', 'sets', cb.src === 'sets', '🏷️ Sets')}</div>
      ${cb.src === 'sets' ? `<div class="chips">${cb.sets.map(setChip).join('')}<button class="chip2 add" data-cbaddset="1">＋ Add a set</button></div>
        <div id="cb-setfind"></div><div class="sugg" id="cb-sugg"></div>` : ''}
      <div class="lock">Format: <b>Casual · 60 cards</b> — no legality limits, perfect for theme decks</div>
      <div class="dbox" id="cb-preview"><p class="hint">${rc.length || cb.cols.includes('C') ? 'Looking for cards…' : 'Choose at least one colour.'}</p></div>
      <button class="btn primary big" data-cbbuild="1" disabled>✨ Build my deck</button>
      <p class="hint">Your cards first, then the most played cards${cb.src === 'sets' ? ' of the set' : ''}. You can change any card after with ⇄.</p>`;
    if (cb.src === 'sets') { renderSetFind(); suggestSets(); }
    if (!rc.length && !cb.cols.includes('C')) return;
    const tok = ++colorsTok;
    let pool;
    try { pool = await poolFor(cb); } catch (e) { if (tok === colorsTok) $('#cb-preview').innerHTML = `<p class="hint">⚠️ Scryfall is not reachable right now (${esc(e.message)}).</p>`; return; }
    if (tok !== colorsTok || !$('#cb-preview')) return;
    if (!pool.length) { $('#cb-preview').innerHTML = `<p class="hint">${cb.src === 'sets' && !cb.sets.length ? 'Add at least one set.' : 'No cards in these colours here.'}</p>`; return; }
    const own = pool.filter(c => owned(c.name)).length;
    const where = cb.src === 'mine' ? 'in your collection' : cb.src === 'all' ? 'most played' : 'in ' + (cb.sets.length === 1 ? cb.sets[0].name : `${cb.sets.length} sets`);
    $('#cb-preview').innerHTML = `<div class="drow-h"><b>${esc(cn.full)} ${esc(where)}</b><span>${pool.length}${cb.src === 'all' && pool.length >= 500 ? '+' : ''} cards</span></div>
      <div class="stats3"><div><b>${own}</b><small>you own</small></div><div><b>${pool.filter(isCreature).length}</b><small>creatures</small></div><div><b>${pool.filter(isRemoval).length}</b><small>removal</small></div></div>
      ${(() => { const t = poolThemes(pool); return t.length ? `<div class="hint" style="margin-top:8px">Themes found</div>${t.map(x => `<span class="tagc">${x.ic} ${esc(x.t)}</span>`).join('')}` : ''; })()}
      ${pool.filter(c => !isLand(c)).length < 20 ? '<p class="hint">⚠️ Few cards: the deck will be mostly basic lands. Add colours or sets.</p>' : ''}`;
    const b = body().querySelector('[data-cbbuild]');
    if (b) b.disabled = false;
  }
  function renderSetFind() {
    const box = $('#cb-setfind');
    if (!box) return;
    if (setQuery == null) { box.innerHTML = ''; return; }
    box.innerHTML = `<input type="search" id="cb-setq" placeholder="Search a set: name or code…" autocomplete="off" value="${esc(setQuery)}"><div class="setres" id="cb-setres"></div>`;
    const q = $('#cb-setq');
    q.focus();
    const run = async () => {
      setQuery = q.value;
      const v = q.value.trim().toLowerCase();
      const all = await magicSets().catch(() => []);
      const hits = (v ? all.filter(s => s.code === v || s.name.toLowerCase().includes(v)) : all).filter(s => !cb.sets.some(x => x.code === s.code)).slice(0, 8);
      const res = $('#cb-setres');
      if (res) res.innerHTML = hits.map(s => `<button class="setrow" data-cbset="${esc(s.code)}">${setSym(s)}<span>${esc(s.name)}<small>${s.code.toUpperCase()} · ${(s.date || '').slice(0, 4)}</small></span></button>`).join('') || '<p class="hint">No set found.</p>';
    };
    let t = null;
    q.oninput = () => { clearTimeout(t); t = setTimeout(run, 200); };
    run();
  }
  async function suggestSets() {
    const all = await magicSets().catch(() => []);
    const today = new Date().toISOString().slice(0, 10);
    const sug = all.filter(s => ['expansion', 'draft_innovation', 'commander', 'core'].includes(s.type) && s.date <= today && !cb.sets.some(x => x.code === s.code))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 5);
    const box = $('#cb-sugg');
    if (box) box.innerHTML = sug.length ? `<small>Add:</small>${sug.map(s => `<button class="sg" data-cbset="${esc(s.code)}">${setSym(s)}${esc(s.name)}</button>`).join('')}` : '';
  }
  async function colorsClick(ds, b) {
    if (ds.cbcol) {
      const c = ds.cbcol;
      cb.cols = cb.cols.includes(c) ? cb.cols.filter(x => x !== c) : [...cb.cols, c];
      saveCb(); renderColors(); return true;
    }
    if (ds.cbexact) { cb.exact = ds.cbexact === '1'; saveCb(); renderColors(); return true; }
    if (ds.cbsrc) { cb.src = ds.cbsrc; saveCb(); renderColors(); return true; }
    if (ds.cbaddset) { setQuery = setQuery == null ? '' : null; renderSetFind(); return true; }
    if (ds.cbset) {
      const s = (await magicSets()).find(x => x.code === ds.cbset);
      if (s && !cb.sets.some(x => x.code === s.code)) cb.sets.push({ code: s.code, name: s.name, parent: s.parent, icon: s.icon });
      setQuery = null; saveCb(); renderColors(); return true;
    }
    if (ds.cbunset) { cb.sets = cb.sets.filter(x => x.code !== ds.cbunset); saveCb(); renderColors(); return true; }
    if (ds.cbbuild) {
      b.disabled = true; b.textContent = 'Building…';
      try { const d = await buildColors(cb, await poolFor(cb)); go('deck', d.id); toast(`"${d.name}" saved in My decks`); }
      catch (e) { toast('⚠️ ' + e.message); b.disabled = false; b.textContent = '✨ Build my deck'; }
      return true;
    }
    return false;
  }

  /* ---------- ⇄ Sostituire una carta ---------- */
  let swapCtx = null;
  async function altsFor(d, c) {
    const cmc = Math.round(c.cmc || 0);
    const group = x => (isLand(x) ? 'land' : isCreature(x) ? 'cre' : 'oth');
    const inDeck = new Set(d.cards.map(x => nkey(x.c.name)));
    const okCard = x => !inDeck.has(nkey(x.name)) && !isBasic(x) && group(x) === group(c) && (isLand(c) || Math.abs(Math.round(x.cmc || 0) - cmc) <= 1)
      && legalIn(x, d.format) && (!d.colors.length || inIdentity(x, d.colors)) && (!d.sets?.length || d.sets.some(s => s.code === x.setc) || owned(x.name));
    const q = [d.colors.length ? `id<=${d.colors.join('')}` : 'id:c', '-t:basic', 'game:paper', d.format === 'casual' ? '' : `legal:${d.format}`,
      d.sets?.length ? `(${d.sets.map(s => `set:${s.code}`).join(' or ')})` : '',
      isLand(c) ? 't:land' : isCreature(c) ? 't:creature' : '-t:creature -t:land', isLand(c) ? '' : `cmc>=${Math.max(0, cmc - 1)} cmc<=${cmc + 1}`].filter(Boolean).join(' ');
    let web = [];
    try {
      const j = await SetsView.cj(`https://api.scryfall.com/cards/search?q=${encodeURIComponent(q)}&order=edhrec&unique=cards`);
      web = (j?.data || []).map(slim);
      web.forEach(x => { if (!byName.has(nkey(x.name))) byName.set(nkey(x.name), x); });
    } catch { /* nessun risultato o offline */ }
    const mineList = [...mine.values()].map(m => m.c);
    const seen = new Set(), out = [];
    for (const x of [...mineList, ...web]) { const k = nkey(x.name); if (seen.has(k) || !okCard(x)) continue; seen.add(k); out.push(x); }
    return out;
  }
  function swapRows() {
    const { d, c, alts, mode } = swapCtx;
    let list = alts || [];
    if (mode === 'mine') list = list.filter(x => owned(x.name));
    const near = x => Math.abs((x.cmc || 0) - (c.cmc || 0));
    list = [...list].sort(mode === 'cheap' ? (a, b) => (owned(a.name) ? 0 : a.eur ?? 99) - (owned(b.name) ? 0 : b.eur ?? 99) : (a, b) => near(a) - near(b) || (a.er ?? 1e6) - (b.er ?? 1e6)).slice(0, 15);
    const x = d.cards.find(y => nkey(y.c.name) === nkey(c.name));
    $('#swap-body').innerHTML = `
      <div class="curcard"><img src="${esc(c.img)}" alt=""><div><b>${esc(c.name)}</b> ×${x?.qty || 0}<div class="hint">Replace with a card of the same colours${d.sets?.length ? `, from ${esc(d.sets.map(s => s.name).join(' / '))}` : ''}${isLand(c) ? '' : ', close in cost'}</div></div></div>
      <div class="seg full">${[['similar', 'Similar'], ['mine', 'Yours only'], ['cheap', 'Cheapest']].map(([k, l]) => `<button class="${mode === k ? 'on' : ''}" data-swmode="${k}">${l}</button>`).join('')}</div>
      <div class="dbox">${alts == null ? '<p class="hint">Looking for alternatives…</p>' : list.map(a => `<div class="crow${owned(a.name) ? '' : ' miss'}"><img src="${esc(a.img)}" alt="" loading="lazy">
        <span class="t">${esc(a.name)} <span class="mc">${costHTML(a.mc)}</span><small>${esc(a.type)}${isLand(a) ? '' : ` · cost ${Math.round(a.cmc || 0)}`}</small></span>
        ${owned(a.name) ? '<span class="own">✓ yours</span>' : `<span class="need">${eur(a.eur)}</span>`}<button class="btn sm" data-swuse="${esc(a.name)}">Use</button></div>`).join('') || '<p class="hint">No alternatives found.</p>'}</div>
      <div class="dacts"><button class="btn" data-swdec="1"${x ? '' : ' disabled'}>− Remove 1</button><button class="btn" data-swinc="1"${x && x.qty < maxCopies(d, c) ? '' : ' disabled'}>＋ Add 1</button></div>
      <p class="hint">The curve and the "to buy" total update right away.</p>`;
  }
  async function openSwap(d, c) {
    swapCtx = { d, c, alts: null, mode: 'similar' };
    swapRows();
    $('#dlg-swap').showModal();
    const alts = await altsFor(d, c);
    if (swapCtx?.c === c) { swapCtx.alts = alts; swapRows(); }
  }
  function swapClick(e) {
    const b = e.target.closest('button');
    if (!b || !swapCtx) return;
    const { d, c } = swapCtx, ds = b.dataset;
    const x = d.cards.find(y => nkey(y.c.name) === nkey(c.name));
    if (ds.swmode) { swapCtx.mode = ds.swmode; swapRows(); return; }
    if (ds.swinc && x) { x.qty = Math.min(maxCopies(d, c), x.qty + 1); saveDecks(); swapRows(); rerender(); return; }
    if (ds.swdec && x) { x.qty--; if (x.qty <= 0) d.cards = d.cards.filter(y => y !== x); saveDecks(); swapRows(); rerender(); return; }
    if (ds.swuse) {
      const a = swapCtx.alts.find(y => y.name === ds.swuse);
      const qty = x?.qty || 1;
      if (x) d.cards = d.cards.filter(y => y !== x);
      addCard(d, a, qty); saveDecks();
      $('#dlg-swap').close(); rerender();
      toast(`${front(c.name)} → ${front(a.name)}`);
    }
  }

  // Le carte che mancano, come oggetti wishlist temporanei (per CardTrader)
  function missingItems(d) {
    return d.cards.filter(x => !isBasic(x.c) && (owned(x.c.name)?.qty || 0) < x.qty)
      .map(x => ({ ...wishItem(x.c), quantity: x.qty - (owned(x.c.name)?.qty || 0), _temp: true }));
  }

  const TYPE_ORDER = ['Creature', 'Removal', 'Planeswalker', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Battle', 'Land'];
  // le rimozioni (non creature) hanno una sezione loro: ogni carta compare una volta sola
  const typeOf = c => (!isLand(c) && !isCreature(c) && isRemoval(c)) ? 'Removal' : TYPE_ORDER.filter(t => t !== 'Removal').find(t => new RegExp(`\\b${t}\\b`).test(c.type.split(' // ')[0])) || 'Other';
  function groupByType(list) {
    const g = new Map();
    for (const x of [...list].sort((a, b) => a.c.cmc - b.c.cmc || a.c.name.localeCompare(b.c.name))) {
      const t = typeOf(x.c); if (!g.has(t)) g.set(t, []); g.get(t).push(x);
    }
    return [...g].sort((a, b) => TYPE_ORDER.indexOf(a[0]) - TYPE_ORDER.indexOf(b[0]));
  }

  /* ---------- I tuoi mazzi ---------- */
  const deckColors = d => d.colors || [];
  const deckCards = d => d.cards.map(x => ({ c: x.c, qty: x.qty }));
  const deckSize = d => d.cards.reduce((s, x) => s + x.qty, 0) + (d.commander ? 1 : 0);
  const target = d => (d.format === 'commander' ? 100 : 60);
  function renderMyDecks() {
    body().innerHTML = segHTML() + (decks.length ? decks.map(d => `<button class="cmdrow" data-deck="${d.id}">
        ${d.commander ? `<img src="${esc(d.commander.art || d.commander.img)}" alt="">` : `<span class="dk-ic">${pips(deckColors(d))}</span>`}
        <span class="t"><span class="n">${esc(d.name)}</span><span class="s">${FMT(d.format)} · ${deckSize(d)}/${target(d)} cards · ${pips(deckColors(d))}</span></span>
        <span class="chev">›</span></button>`).join('')
      : '<p class="hint">No decks yet. Start one from a commander (Commander tab) or from a colour pair (Standard / Pauper), or create an empty one.</p>')
      + `<div class="dacts"><button class="btn" data-newdeck="standard">＋ Empty Standard</button><button class="btn" data-newdeck="pauper">＋ Empty Pauper</button></div>`;
  }
  function newDeck(format, { name, colors, commander, cards = [], ...extra } = {}) {
    const d = { id: uid(), name: name || `New ${FMT(format)} deck`, format, colors: colors || [], commander: commander || null, cards: [], createdAt: Date.now(), ...extra };
    for (const { c, qty } of cards) addCard(d, c, qty);
    decks.unshift(d); saveDecks();
    return d;
  }
  const maxCopies = (d, c) => (isBasic(c) ? 99 : d.format === 'commander' ? 1 : 4);
  function addCard(d, c, qty = 1) {
    if (d.commander && nkey(d.commander.name) === nkey(c.name)) return;
    const x = d.cards.find(y => nkey(y.c.name) === nkey(c.name));
    if (x) x.qty = Math.min(maxCopies(d, c), x.qty + qty);
    else d.cards.push({ c, qty: Math.min(maxCopies(d, c), qty) });
  }
  async function addBasics(d, want) {
    const cols = deckColors(d).length ? deckColors(d) : d.format === 'casual' ? ['C'] : ['W'];
    const lands = d.cards.filter(x => isLand(x.c)).reduce((s, x) => s + x.qty, 0);
    let need = Math.max(0, want - lands);
    if (!need) return 0;
    // ripartisce le terre base in proporzione ai simboli di mana delle carte
    const w = Object.fromEntries(cols.map(c => [c, 0]));
    d.cards.forEach(x => cols.forEach(c => { if (x.c.ci.includes(c)) w[c] += x.qty; }));
    const tot = Object.values(w).reduce((a, b) => a + b, 0) || cols.length;
    const basics = await cardsByName(cols.map(c => BASIC[c]));
    let left = need;
    cols.forEach((col, i) => {
      const n = i === cols.length - 1 ? left : Math.round(need * ((w[col] || 1) / tot));
      const b = basics.find(x => x.name === BASIC[col]);
      if (b && n > 0) { addCard(d, b, n); left -= n; }
    });
    return need;
  }
  async function buildCommander(name) {
    const c = owned(name)?.c || (await cardsByName([name]))[0];
    const e = await edhrec(name);
    const mineIn = e.recs.filter(r => owned(r.name)).map(r => owned(r.name).c).filter(x => inIdentity(x, c.ci) && legalIn(x, 'commander'));
    const d = newDeck('commander', { name: front(c.name), colors: c.ci.length ? c.ci : [], commander: c, cards: mineIn.map(x => ({ c: x, qty: 1 })) });
    go('deck', d.id);
    toast(`Deck started with ${mineIn.length} of your cards`);
  }
  // Riempie il mazzo Commander con i consigli EDHREC (prima le tue carte, poi le più giocate) e terre base
  async function fillCommander(d) {
    const e = await edhrec(d.commander.name);
    const lands = () => d.cards.filter(x => isLand(x.c)).reduce((s, x) => s + x.qty, 0);
    const spells = () => d.cards.filter(x => !isLand(x.c)).reduce((s, x) => s + x.qty, 0);
    const ranked = [...e.recs].filter(r => !/^(Plains|Island|Swamp|Mountain|Forest)$/.test(r.name))
      .sort((a, b) => (owned(b.name) ? 1 : 0) - (owned(a.name) ? 1 : 0) || (b.n / (b.pot || 1)) - (a.n / (a.pot || 1)));
    const cards = await cardsByName(ranked.slice(0, 160).map(r => r.name));
    const by = new Map(cards.map(x => [nkey(x.name), x]));
    let added = 0;
    for (const r of ranked) {
      const x = by.get(nkey(r.name));
      if (!x || !legalIn(x, 'commander') || !inIdentity(x, d.colors) || d.cards.some(y => nkey(y.c.name) === nkey(x.name))) continue;
      if (isLand(x) ? lands() >= 12 : spells() >= 63) continue;
      addCard(d, x, 1); added++;
      if (spells() >= 63 && lands() >= 12) break;
    }
    added += await addBasics(d, 99 - spells());
    return added;
  }

  function legalityIssues(d) {
    const out = [];
    for (const x of d.cards) {
      if (!legalIn(x.c, d.format)) out.push(`${x.c.name} is not legal in ${FMT(d.format)}`);
      if (d.format === 'commander' && d.colors.length && !inIdentity(x.c, d.colors)) out.push(`${x.c.name} is outside the commander's colors`);
    }
    const n = deckSize(d), t = target(d);
    if (d.format === 'commander' ? n !== 100 : n < 60) out.push(`${n} cards: ${d.format === 'commander' ? 'a Commander deck has exactly 100' : 'at least 60 are needed'}`);
    return out;
  }
  function renderDeck(id) {
    const d = decks.find(x => x.id === id);
    if (!d) { back(); return; }
    $('#decks-title').textContent = d.name;
    const all = deckCards(d);
    const n = deckSize(d), t = target(d);
    const toBuy = d.cards.filter(x => (owned(x.c.name)?.qty || 0) < x.qty && !isBasic(x.c));
    const cost = toBuy.reduce((s, x) => s + (x.c.eur || 0) * (x.qty - (owned(x.c.name)?.qty || 0)), 0);
    const issues = legalityIssues(d);
    const lands = all.filter(x => isLand(x.c)).reduce((s, x) => s + x.qty, 0);
    const groups = groupByType(all);
    body().innerHTML = `
      ${d.commander ? `<div class="chero small"><img src="${esc(d.commander.art || d.commander.big)}" alt=""><div class="ov"><b>${esc(front(d.commander.name))}</b><span>${pips(d.colors)} Commander</span></div></div>` : ''}
      ${d.format === 'casual' ? casualHero(d, n, toBuy.length, cost) : ''}
      <div class="dbox"><div class="drow-h"><b>${d.format === 'casual' ? 'Mana curve' : `${FMT(d.format)} · ${n}/${t} cards`}</b><span>${d.format === 'casual' ? `${all.filter(x => isCreature(x.c)).reduce((s, x) => s + x.qty, 0)} creatures · ${n - lands - all.filter(x => isCreature(x.c)).reduce((s, x) => s + x.qty, 0)} other · ${lands} lands` : pips(deckColors(d))}</span></div>
        ${d.format === 'casual' ? '' : `
        <div class="bar"><i style="width:${Math.min(100, n / t * 100)}%"></i></div>
        <div class="flegal"><div><b>${lands}</b><small>Lands</small></div><div><b>${n - lands - (d.commander ? 1 : 0)}</b><small>Spells</small></div><div><b>${toBuy.length}</b><small>To buy · ${moneyText(cost)}</small></div></div>`}
        ${curveSVG(curveCounts(all))}
        ${issues.length ? `<div class="issues">${issues.slice(0, 5).map(i => `<div>⚠️ ${esc(i)}</div>`).join('')}${issues.length > 5 ? `<div>… and ${issues.length - 5} more</div>` : ''}</div>` : '<div class="ok">✓ Legal and complete</div>'}
      </div>
      ${toBuy.length ? `<div class="dacts"><button class="btn" data-wishdeck="${d.id}">⭐ Missing → wishlist</button><button class="btn primary" data-ctdeck="${d.id}">🛒 Buy on CardTrader</button></div>` : ''}
      <div class="dacts wrap">
        ${d.format === 'commander' && n < 100 ? `<button class="btn primary" data-fill="${d.id}">✨ Fill with EDHREC picks</button>` : ''}
        ${d.format !== 'commander' && lands < 24 ? `<button class="btn" data-lands="${d.id}">＋ Basic lands (to 24)</button>` : ''}
        <button class="btn" data-addcards="${d.id}">＋ Add cards</button>
        <button class="btn" data-export="${d.id}">⤴ Export list</button>
      </div>
      ${groups.map(([g, list]) => { const nq = list.reduce((s, y) => s + y.qty, 0); return `<div class="dh3">${g === 'Removal' ? '🗡️ Removal' : g} · ${nq}${g === 'Removal' ? `<span class="dh3n${nq < 4 ? ' low' : ''}">${nq < 4 ? 'few: aim for 4–8' : nq > 10 ? 'plenty' : 'good: 4–8 is ideal'}</span>` : ''}</div><div class="dbox">${list.map(({ c, qty }) => {
        const own = owned(c.name)?.qty || 0;
        return `<div class="crow${own >= qty || isBasic(c) ? '' : ' miss'}"><img src="${esc(c.img)}" alt="" loading="lazy" data-big="${esc(c.big)}">
          <span class="t">${esc(c.name)} <span class="mc">${costHTML(c.mc)}</span><small>${isCreature(c) && isRemoval(c) ? '🗡️ ' : ''}${esc(c.type)}</small></span>
          ${isBasic(c) ? '' : own >= qty ? '<span class="own">✓ yours</span>' : `<span class="need">${own ? `${own}/${qty} · ` : ''}${eur((c.eur || 0) * (qty - own))}</span>`}
          <span class="pr">×${qty}</span><button class="swap" data-swap="${esc(c.name)}" aria-label="Change">⇄</button></div>`; }).join('')}</div>`; }).join('')}
      <div class="dh3">Combos</div><div class="dbox" id="combo-box"><button class="btn" data-combos="${d.id}">🔎 Find combos in this deck</button></div>
      <div class="dacts"><button class="btn" data-rename="${d.id}">✎ Rename</button><button class="btn danger" data-deldeck="${d.id}">🗑 Delete deck</button></div>`;
  }

  function casualHero(d, n, nBuy, cost) {
    const nonland = d.cards.filter(x => !isLand(x.c) && x.c.img);
    const arts = [...nonland.filter(x => owned(x.c.name)), ...nonland].slice(0, 2);
    const own = d.cards.reduce((s, x) => s + (isBasic(x.c) ? x.qty : Math.min(x.qty, owned(x.c.name)?.qty || 0)), 0);
    const non = d.cards.filter(x => !isLand(x.c)), q = non.reduce((s, x) => s + x.qty, 0);
    const avg = q ? Math.round(non.reduce((s, x) => s + (x.c.cmc || 0) * x.qty, 0) / q * 10) / 10 : 0;
    const style = avg <= 2.6 ? 'Aggro' : avg <= 3.6 ? 'Midrange' : 'Control';
    return `<div class="hero8"><div class="arts">${arts.map((x, i) => `<img src="${esc(x.c.img)}" alt="" style="${i ? 'left:20px;top:0;transform:rotate(6deg)' : 'left:0;top:8px;transform:rotate(-8deg)'}">`).join('')}</div>
      <div class="hb"><h4>${pips(d.colors)} ${n} cards · Casual</h4><small>${style} · avg cost ${avg}${d.theme ? ` · ${esc(d.theme)}` : ''}${(d.sets || []).map(s => ` · ${setSym(s)} ${esc(s.code.toUpperCase())}`).join('')}</small>
      <div class="ownbar"><i style="width:${n ? Math.min(100, own / n * 100) : 0}%"></i></div>
      <div class="num"><b class="good">✅ You own ${own} of ${n}</b>${nBuy ? ` · ${n - own} to buy ≈ <b>${moneyText(cost)}</b>` : ' · complete!'}</div></div></div>`;
  }

  /* ---------- Aggiungere carte ---------- */
  async function openAdd(d) {
    $('#dlg-dadd').showModal();
    $('#dadd-q').value = '';
    const run = async () => {
      const q = $('#dadd-q').value.trim();
      const res = $('#dadd-res');
      const fits = c => legalIn(c, d.format) && (d.format !== 'commander' || inIdentity(c, d.colors)) && (!d.colors.length || d.format === 'commander' || inIdentity(c, d.colors) || $('#dadd-any').checked);
      const mineHits = [...mine.values()].map(m => m.c).filter(c => fits(c) && (!q || c.name.toLowerCase().includes(q.toLowerCase())) && !d.cards.some(x => nkey(x.c.name) === nkey(c.name)));
      let web = [];
      if (q.length >= 3) {
        const parts = [q, d.format === 'casual' ? 'game:paper' : `legal:${d.format}`];
        if (d.colors.length && (d.format === 'commander' || !$('#dadd-any').checked)) parts.push(`id<=${d.colors.join('')}`);
        const j = await fetch(`https://api.scryfall.com/cards/search?q=${encodeURIComponent(parts.join(' '))}&order=edhrec`).then(r => r.ok ? r.json() : null).catch(() => null);
        web = (j?.data || []).slice(0, 30).map(slim).filter(c => !owned(c.name));
        web.forEach(c => byName.set(nkey(c.name), c));
      }
      const row = (c, tag) => `<div class="crow"><img src="${esc(c.img)}" alt="" loading="lazy"><span class="t">${esc(c.name)}<small>${tag} · ${esc(c.type)}</small></span><button class="addb" data-addname="${esc(c.name)}">＋</button></div>`;
      res.innerHTML = (mineHits.length ? `<div class="dh3">Your cards · ${mineHits.length}</div><div class="dbox">${mineHits.slice(0, 60).map(c => row(c, 'owned')).join('')}</div>` : '')
        + (web.length ? `<div class="dh3">From Scryfall</div><div class="dbox">${web.map(c => row(c, eur(c.eur))).join('')}</div>` : q.length >= 3 ? '<p class="hint">No other cards found.</p>' : '<p class="hint">Type at least 3 letters to search all Magic cards.</p>');
      res.onclick = e => {
        const b = e.target.closest('[data-addname]');
        if (!b) return;
        const c = owned(b.dataset.addname)?.c || byName.get(nkey(b.dataset.addname));
        if (!c) return;
        addCard(d, c, 1); saveDecks();
        b.textContent = '✓'; b.disabled = true;
        toast(`${c.name} added`);
      };
    };
    let t = null;
    $('#dadd-q').oninput = () => { clearTimeout(t); t = setTimeout(run, 350); };
    $('#dadd-any').onchange = run;
    $('#dadd-anyw').hidden = d.format === 'commander' || !d.colors.length;
    run();
  }

  /* ---------- Esportazione ---------- */
  function exportText(d, arena) {
    const lines = d.cards.map(x => `${x.qty} ${x.c.name}`);
    if (arena) return (d.commander ? `Commander\n1 ${d.commander.name}\n\n` : '') + `Deck\n${lines.join('\n')}`;
    return (d.commander ? `1 ${d.commander.name} *CMDR*\n` : '') + lines.join('\n');
  }
  function openExport(d) {
    $('#dexp-arena').value = exportText(d, true);
    $('#dexp-plain').value = exportText(d, false);
    $('#dlg-dexp').showModal();
  }
  async function copyFrom(id) {
    const v = $(id).value;
    try { await navigator.clipboard.writeText(v); toast('List copied'); } catch { $(id).select(); document.execCommand('copy'); toast('List copied'); }
  }

  /* ---------- Combo (Commander Spellbook, tramite la funzione Supabase "spellbook") ---------- */
  const comboMem = new Map();
  async function findCombos(names, commanders = []) {
    const key = JSON.stringify([names.slice().sort(), commanders]);
    if (comboMem.has(key)) return comboMem.get(key);
    if (!Sync.user()) throw new Error('Sign in to Sync (menu) to look up combos');
    const r = await fetch(`${SUPA_URL}/functions/v1/spellbook`, { method: 'POST',
      headers: { Authorization: `Bearer ${await Sync.token()}`, apikey: SUPA_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ main: names.map(card => ({ card, quantity: 1 })), commanders: commanders.map(card => ({ card, quantity: 1 })) }) });
    if (r.status === 404) throw new Error('The "spellbook" function is not installed on Supabase yet');
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error(j?.error === 'forbidden' ? 'This MAGPIE account is not the one in MAGPIE_OWNER' : `${r.status} ${j?.error || ''}`);
    comboMem.set(key, j.results);
    return j.results;
  }
  function comboHTML(res, has) {
    const full = res.included || [];
    const near = (res.almostIncluded || []).sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    const one = v => {
      const cards = v.uses.map(u => u.card.name);
      const missing = cards.filter(n => !has(n));
      const prod = (v.produces || []).map(x => x.feature?.name).filter(Boolean).slice(0, 3);
      return `<details class="combo"><summary>
          <span class="cc">${cards.map(n => `<span class="${has(n) ? 'have' : 'need'}">${has(n) ? '✓' : '＋'} ${esc(n)}</span>`).join('')}</span>
          <span class="cp">${prod.map(esc).join(' · ')}</span></summary>
        ${missing.length ? `<div class="cneed">Missing: ${missing.map(n => `<button class="linkb" data-wishname="${esc(n)}">♡ ${esc(n)}</button>`).join(' ')}</div>` : ''}
        <pre>${esc(v.description || '')}</pre>${v.notablePrerequisites ? `<p class="hint">Needs: ${esc(v.notablePrerequisites)}</p>` : ''}</details>`;
    };
    return `<div class="drow-h"><b>${full.length} complete · ${near.length} one card away</b><span>Commander Spellbook</span></div>
      ${full.map(one).join('')}${near.slice(0, 25).map(one).join('')}
      ${!full.length && !near.length ? '<p class="hint">No known combos with these cards.</p>' : ''}
      ${near.length > 25 ? `<p class="hint">+ ${near.length - 25} more, less popular.</p>` : ''}
      <p class="hint">Tap a combo to read how it works. "＋" marks the card you need.</p>`;
  }
  async function showCombos(which, btn) {
    btn.disabled = true; btn.textContent = 'Looking up combos…';
    try {
      let names, cmds = [], has;
      if (which === 'mine') { names = [...mine.values()].map(m => front(m.c.name)); has = n => !!owned(n); }
      else {
        const d = decks.find(x => x.id === which);
        names = d.cards.filter(x => !isBasic(x.c)).map(x => front(x.c.name));
        if (d.commander) cmds = [front(d.commander.name)];
        const set = new Set([...names, ...cmds].map(n => n.toLowerCase()));
        has = n => set.has(nkey(n));
      }
      $('#combo-box').innerHTML = comboHTML(await findCombos(names, cmds), has);
    } catch (e) { btn.disabled = false; btn.textContent = '🔎 Try again'; toast('⚠️ ' + e.message, 5000); }
  }

  /* ---------- Wishlist ---------- */
  function wishItem(c) {
    const now = Date.now();
    return { id: uid(), createdAt: now, updatedAt: now, type: 'carte', title: front(c.name), quantity: 1, wishlist: true, sold: false, location: '', loanedTo: '', loanedDate: '',
      portfolio: currentPortfolio !== 'tutti' ? currentPortfolio : 'personale', condition: '',
      fields: { game: 'Magic', product: 'Single card', set: c.set || '', number: c.cn || '', language: 'EN', rarity: c.rarity ? c.rarity[0].toUpperCase() + c.rarity.slice(1) : '' },
      imageUrl: c.big, imageExact: true, value: c.eur, sref: { set: c.setc, cn: c.cn, id: c.id } };
  }
  const inWish = n => items.filter(i => i.wishlist && !gone(i) && nkey(i.title) === nkey(n));
  async function wishCards(list) {
    const add = list.filter(c => !inWish(c.name).length && !owned(c.name)).map(wishItem);
    if (!add.length) { toast('Already in the wishlist'); return 0; }
    items.push(...add); await DB.putMany(add); render();
    return add.length;
  }
  async function toggleWishName(name, redraw = true) {
    const have = inWish(name);
    if (have.length) {
      for (const i of have) { await DB.delete(i.id); Sync.markDeleted(i.id); }
      const ids = new Set(have.map(i => i.id)); items = items.filter(i => !ids.has(i.id)); render();
      toast(`${front(name)} removed from the wishlist`);
    } else {
      const [c] = await cardsByName([name]);
      if (c && await wishCards([c])) toast(`${front(name)} added to the wishlist`);
    }
    if (redraw) rerender();
  }

  /* ---------- Eventi ---------- */
  function bind() {
    $('#decks-back').addEventListener('click', back);
    $('#dlg-decks').addEventListener('click', e => { if (stack.length > 1 && e.target.closest('[data-close]')) { e.preventDefault(); e.stopImmediatePropagation(); back(); } }, true);
    $('#dlg-decks').addEventListener('cancel', e => { if (stack.length > 1) { e.preventDefault(); back(); } });
    $('#dadd-close').addEventListener('click', () => { $('#dlg-dadd').close(); rerender(); });
    $('#dlg-dadd').addEventListener('close', rerender);
    $('#swap-body').addEventListener('click', swapClick);
    $('#dexp-copy-arena').addEventListener('click', () => copyFrom('#dexp-arena'));
    $('#dexp-copy-plain').addEventListener('click', () => copyFrom('#dexp-plain'));
    body().addEventListener('click', async e => {
      const b = e.target.closest('button, img[data-big]');
      if (!b) return;
      const ds = b.dataset;
      const deck = id => decks.find(x => x.id === id);
      if (ds.big) { $('#viewer-img').src = ds.big; $('#dlg-viewer').showModal(); return; }
      if (await colorsClick(ds, b)) return;
      if (ds.swap) { const d = decks.find(x => x.id === stack[stack.length - 1].arg); const x = d?.cards.find(y => nkey(y.c.name) === nkey(ds.swap)); if (x) openSwap(d, x.c); return; }
      if (ds.ctdeck) { const list = missingItems(deck(ds.ctdeck)); if (list.length) Wish.openSend(list); return; }
      if (ds.tab) { tab = ds.tab; stack.length = 0; go('home'); return; }
      if (ds.cmd) { go('cmd', ds.cmd); return; }
      if (ds.pair) { pairSel[tab] = ds.pair; renderFormatHome(tab); return; }
      if (ds.cards) { go('pair', { f: tab, p: ds.cards }); return; }
      if (ds.deck) { go('deck', ds.deck); return; }
      if (ds.wishname) {
        if (b.closest('#combo-box')) { await toggleWishName(ds.wishname, false); b.textContent = (inWish(ds.wishname).length ? '♥ ' : '♡ ') + front(ds.wishname); return; }
        toggleWishName(ds.wishname); return;
      }
      if (ds.build) { b.disabled = true; b.textContent = 'Building…'; try { await buildCommander(ds.build); } catch (err) { toast('⚠️ ' + err.message); rerender(); } return; }
      if (ds.wishmiss) {
        const ee = await edhrec(ds.wishmiss);
        const miss = ee.recs.filter(r => !owned(r.name) && r.syn != null && !/^(Plains|Island|Swamp|Mountain|Forest)$/.test(r.name)).sort((a, c) => c.syn - a.syn).slice(0, 12);
        if (!confirm(`Add the ${miss.length} best missing picks to the wishlist?`)) return;
        const n = await wishCards(await cardsByName(miss.map(r => r.name)));
        if (n) toast(`${n} cards added to the wishlist`); rerender(); return;
      }
      if (ds.start) {
        const f = stack.find(s => s.screen === 'pair')?.arg.f || tab;
        const x = pairsFor(f).find(y => y.p.join('') === ds.start);
        const d = newDeck(f, { name: `${x.p.map(c => COLOR_NAME[c]).join('-')} ${FORMATS[f]}`, colors: x.p, cards: x.cards.filter(({ c }) => !isBasic(c)).map(({ c, qty }) => ({ c, qty: Math.min(4, qty) })) });
        go('deck', d.id); return;
      }
      if (ds.newdeck) { const d = newDeck(ds.newdeck); go('deck', d.id); openAdd(d); return; }
      if (ds.fill) { const d = deck(ds.fill); b.disabled = true; b.textContent = 'Filling…'; try { const n = await fillCommander(d); saveDecks(); toast(`${n} cards added`); } catch (err) { toast('⚠️ ' + err.message); } rerender(); return; }
      if (ds.lands) { const d = deck(ds.lands); const n = await addBasics(d, 24); saveDecks(); toast(`${n} basic lands added`); rerender(); return; }
      if (ds.addcards) { openAdd(deck(ds.addcards)); return; }
      if (ds.export) { openExport(deck(ds.export)); return; }
      if (ds.wishdeck) {
        const d = deck(ds.wishdeck);
        const miss = d.cards.filter(x => !owned(x.c.name) && !isBasic(x.c)).map(x => x.c);
        if (!confirm(`Add ${miss.length} cards you don't own to the wishlist?`)) return;
        const n = await wishCards(miss); if (n) toast(`${n} cards added to the wishlist`); rerender(); return;
      }
      if (ds.inc || ds.dec) {
        const d = decks.find(x => x.id === stack[stack.length - 1].arg);
        const x = d.cards.find(y => nkey(y.c.name) === nkey(ds.inc || ds.dec));
        if (ds.inc) x.qty = Math.min(maxCopies(d, x.c), x.qty + 1); else x.qty--;
        if (x.qty <= 0) d.cards = d.cards.filter(y => y !== x);
        saveDecks(); rerender(); return;
      }
      if (ds.rename) { const d = deck(ds.rename); const n = prompt('Deck name', d.name); if (n && n.trim()) { d.name = n.trim(); saveDecks(); rerender(); } return; }
      if (ds.combos) { showCombos(ds.combos, b); return; }
      if (ds.deldeck) { const d = deck(ds.deldeck); if (confirm(`Delete the deck "${d.name}"?`)) { decks = decks.filter(x => x !== d); saveDecks(); back(); } }
    });
  }

  return {
    open, bind,
    all: () => decks,
    setAll: list => { decks = Array.isArray(list) ? list : []; localStorage.setItem('decks', JSON.stringify(decks)); },
  };
})();
