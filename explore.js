'use strict';

/* ===================== 🌐 Ricerca online dalla barra in alto =====================
   Sotto i risultati della collezione mostra anche ciò che non hai, diviso per categoria.
   - Carte: tutte le stampe col nome cercato (Pokémon da TCGdex, Magic da Scryfall, Yu-Gi-Oh! da YGOPRODeck, One Piece da OPTCG).
     Toccando una carta si apre il visore dei set (sets.js) su quella carta: ♡ Wishlist, ＋ I own it, e scorrendo il resto del set.
   - Altre categorie: le stesse ricerche della nuova scheda (lookup.js); il tocco apre la scheda già compilata, in wishlist.
   🎤 La voce usa il riconoscimento del browser (Chrome): se non c'è, il microfono resta nascosto. */
const Explore = (() => {
  const GAME = { pokemon: [ico('pokemon'), 'Pokémon'], magic: [ico('magic'), 'Magic'], yugioh: [ico('yugioh'), 'Yu-Gi-Oh!'], onepiece: [ico('onepiece'), 'One Piece'] };
  const PAGE = 24, enc = encodeURIComponent, cj = u => SetsView.cj(u);
  const none = e => { if (/HTTP 40[04]/.test(e.message)) return null; throw e; };   // "nessun risultato", non un guasto
  let cat = localStorage.getItem('explore:cat') || 'carte', q = '', key = '', tok = 0, timer = 0, state = '', cards = [], rows = [], failed = [], note = '', game = '', shown = PAGE, alts = [];
  const box = () => $('#online');
  const catNow = () => TYPES[currentTab] ? currentTab : (TYPES[cat] ? cat : 'carte');

  /* ---------- Carte ---------- */
  const setOf = id => id.slice(0, id.lastIndexOf('-'));
  async function pokemon(text) {
    const sets = await cj('https://api.tcgdex.net/v2/en/sets');
    const at = new Map(sets.map((s, i) => [s.id, i]));
    const find = async name => (await cj(`https://api.tcgdex.net/v2/en/cards?name=${enc(name)}`).catch(none) || [])
      .filter(c => at.has(setOf(c.id)) && !/^(A\d|P-A|B\d)/.test(setOf(c.id)) && !String(c.image || '').includes('/tcgp/'))   // senza Pokémon TCG Pocket (solo digitale)
      .map(c => ({ g: 'pokemon', set: setOf(c.id), k: c.localId, name: c.name, img: c.image ? c.image + '/low.webp' : '', setName: sets[at.get(setOf(c.id))].name, num: c.localId, o: at.get(setOf(c.id)) }))
      .sort((a, b) => b.o - a.o);
    let l = await find(text);
    const w = text.split(' ');
    // "gengar fossil", "gengar 94": le ultime parole possono essere il set o il numero
    for (let n = w.length - 1; n > 0 && !l.length; n--) { const rest = w.slice(n).map(norm); l = (await find(w.slice(0, n).join(' '))).filter(c => rest.every(r => norm(c.setName).includes(r) || String(c.num) === r)); }
    // scritto (o sentito) male: cerca con l'inizio e la fine della parola e tiene il nome più simile
    if (!l.length && w.length === 1 && text.length >= 5) {
      const near = [...await find(text.slice(0, 3)), ...await find(text.slice(-3))];
      const best = near.map(c => [Lookup.sim(c.name, text), c.name]).sort((a, b) => b[0] - a[0])[0];
      if (best?.[0] >= .6) { l = near.filter(c => c.name.toLowerCase().includes(best[1].toLowerCase())); l = [...new Map(l.map(c => [c.set + c.k, c])).values()]; note = `Showing results for “${best[1]}”`; }
    }
    return l;
  }
  async function magic(text) {
    const find = s => cj(`https://api.scryfall.com/cards/search?q=${enc(s)}&unique=prints&order=released&dir=desc`).catch(none);
    const words = text.replace(/["():]/g, ' ').split(/\s+/).filter(Boolean);
    let j = await find(words.map(w => `name:"${w}"`).join(' ') + ' game:paper');
    if (!j?.data?.length && text.length >= 5) { const one = await cj(`https://api.scryfall.com/cards/named?fuzzy=${enc(text)}`).catch(none); if (one?.name && Lookup.sim(one.name, text) >= .6) j = await find(`!"${one.name}" game:paper`); }
    return (j?.data || []).map(c => { const im = c.image_uris || c.card_faces?.[0]?.image_uris || {};
      return { g: 'magic', set: c.set, k: c.id, cn: c.collector_number, name: c.name, img: im.small, setName: c.set_name, num: c.collector_number, price: Number(c.prices?.eur || c.prices?.eur_foil) || null, cur: '€' }; });
  }
  async function yugioh(text) {
    const j = await cj(`https://db.ygoprodeck.com/api/v7/cardinfo.php?fname=${enc(text)}&num=30&offset=0`).catch(none), by = new Map();
    for (const c of j?.data || []) for (const s of c.card_sets || []) { const k = s.set_code.toUpperCase();
      if (!by.has(k + s.set_name)) by.set(k + s.set_name, { g: 'yugioh', set: s.set_name, k, name: c.name, img: c.card_images?.[0]?.image_url_small, setName: s.set_name, num: s.set_code, price: Number(s.set_price) || null, cur: '$' }); }
    return [...by.values()];
  }
  async function onepiece(text) {   // quando non trova niente OPTCG risponde senza CORS: per il browser è un errore di rete
    const l = (await Promise.all(['sets', 'decks'].map(k => cj(`https://optcgapi.com/api/${k}/filtered/?card_name=${enc(text)}`).catch(e => { if (navigator.onLine) return null; throw e; })))).flatMap(x => Array.isArray(x) ? x : []);
    return l.map(c => { const name = String(c.card_name || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
      return { g: 'onepiece', k: c.card_image_id || c.card_set_id, name, img: c.card_image, setName: c.set_name, num: c.card_set_id, price: Number(c.market_price) || null, cur: '$',
        data: { title: name, fields: { game: 'One Piece', product: 'Single card', set: c.set_name, number: c.card_set_id, rarity: c.rarity, language: 'EN' }, img: c.card_image, extra: {}, src: 'OPTCG' } }; });
  }
  const FIND = { pokemon, magic, yugioh, onepiece };

  /* ---------- Ricerca ---------- */
  function update(text) {   // chiamata a ogni render() dell'elenco
    q = text.trim().replace(/\s+/g, ' ');
    const c = catNow(), k = `${c}|${currentGame || ''}|${norm(q)}`;
    if (q.length < 3) { key = ''; tok++; clearTimeout(timer); box().hidden = true; $('#online-jump').hidden = true; return; }
    if (k !== key) { key = k; tok++; state = 'wait'; cards = []; rows = []; failed = []; note = ''; game = ''; shown = PAGE; clearTimeout(timer); timer = setTimeout(run, c === 'carte' ? 500 : 800); }
    draw();
  }
  // prima i nomi che contengono la parola intera (Zoro prima di Zoroark), poi le carte con l'immagine
  const rank = c => (` ${norm(c.name).replace(/[^\p{L}\p{N}]+/gu, ' ')} `.includes(` ${norm(q)} `) ? 0 : 2) + (c.img ? 0 : 1);
  async function run() {
    clearTimeout(timer);
    if (state !== 'wait') return;
    const my = ++tok, c = catNow(), text = q;
    state = 'busy'; draw();
    if (c !== 'carte') {
      let out = null; try { out = await Lookup.search(c, text); } catch { /* sotto */ }
      if (my !== tok) return;
      rows = (out?.list || []).filter(r => r.row); state = out ? 'done' : 'error';
    } else {
      // ogni gioco compare appena risponde, senza aspettare gli altri
      const only = Object.keys(GAME).filter(g => !currentGame || GAME[g][1] === currentGame), got = {};
      await Promise.all(only.map(async g => {
        const l = await FIND[g](text).catch(() => { if (my === tok) failed.push(GAME[g][1]); return []; });
        if (my !== tok) return;
        got[g] = l; cards = only.flatMap(x => got[x] || []).sort((a, b) => rank(a) - rank(b)); draw();
      }));
      if (my !== tok) return;
      state = failed.length === only.length ? 'error' : 'done';
    }
    // dalla voce: se la prima interpretazione non trova niente, prova le altre
    if (state === 'done' && !cards.length && !rows.length && alts.length) { const next = alts.shift(); $('#search').value = next; render(); run(); return; }
    alts = []; draw();
  }

  /* ---------- Disegno ---------- */
  const num = n => { const s = String(n ?? ''); return /^\d+$/.test(s) ? String(Number(s)) : s.toUpperCase(); };
  function mine() {   // cosa hai già (✓) o segui (♥)
    const own = new Set(), wish = new Set();
    for (const i of items) { if (gone(i) || i.type !== 'carte') continue; const r = SetsView.refFor(i), to = i.wishlist ? wish : own;
      if (!r) { if (i.fields?.game === 'One Piece') to.add('onepiece||' + num(i.fields.number)); continue; }
      to.add(`${r.g}|${r.g === 'yugioh' ? '' : r.key}|${num(r.k)}`); if (r.g === 'magic') to.add(`magic|${r.key}|${num(r.cn)}`); }
    const has = (s, c) => s.has(`${c.g}|${c.g === 'yugioh' ? '' : c.set || ''}|${num(c.g === 'onepiece' ? c.num : c.k)}`) || (c.g === 'magic' && s.has(`magic|${c.set}|${num(c.cn)}`));
    return { own: c => has(own, c), wish: c => has(wish, c) };
  }
  const price = c => c.price == null ? '' : `<span class="p">${c.cur}${c.price >= 100 ? Math.round(c.price) : c.price.toFixed(2)}</span>`;
  function draw() {
    const el = box(), c = catNow(), T = TYPES[c]; el.hidden = false;
    const wait = state === 'wait' || state === 'busy', list = game ? cards.filter(x => x.g === game) : cards, total = c === 'carte' ? cards.length : rows.length;
    const chips = TYPES[currentTab] ? '' : `<div class="fchips">${Object.entries(TYPES).sort((a, b) => (b[0] === c) - (a[0] === c)).map(([k, t]) => `<button type="button" class="fchip${k === c ? ' on' : ''}" data-xcat="${k}">${t.icon} ${esc(t.label)}</button>`).join('')}</div>`;
    let body = '';
    if (c === 'carte') {
      const m = mine(), n = g => cards.filter(x => x.g === g).length, gs = Object.keys(GAME).filter(n);
      if (gs.length > 1) body += `<div class="fchips"><button type="button" class="fchip${game ? '' : ' on'}" data-xgame="">All ${cards.length}</button>${gs.map(g => `<button type="button" class="fchip${game === g ? ' on' : ''}" data-xgame="${g}">${GAME[g][0]} ${GAME[g][1]} ${n(g)}</button>`).join('')}</div>`;
      body += `<div class="lk-prints">${list.slice(0, shown).map(x => { const o = m.own(x), w = m.wish(x);
        return `<div class="lk-pt xc" data-xk="${cards.indexOf(x)}" role="button" tabindex="0" aria-label="${esc(`${x.name}, ${x.setName}`)}">${x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy">` : `<div class="lk-ph">${esc(x.name)}</div>`}
          ${o ? '<span class="xown">✓</span>' : x.set ? `<button type="button" class="xh${w ? ' on' : ''}" data-xwish aria-label="Wishlist">${w ? '♥' : '♡'}</button>` : ''}
          <b>${esc(x.name)}</b><small>${esc(x.setName)}</small><small>#${esc(x.num)}</small>${price(x)}</div>`; }).join('')}</div>`;
      if (list.length > shown) body += `<button type="button" class="btn xmore" data-xmore>Show more · ${list.length - shown} left</button>`;
    } else body = rows.slice(0, 20).map((r, k) => `<button type="button" class="lk-rrow" data-xr="${k}">${r.row.img ? `<img src="${esc(r.row.img)}" alt="" loading="lazy" onerror="this.nextElementSibling.hidden=false;this.remove()"><span class="xic" hidden>${T.icon}</span>` : `<span class="xic">${T.icon}</span>`}<span class="t"><b>${esc(r.row.title)}</b><small>${r.row.sub || ''}</small></span><span class="go">›</span></button>`).join('');
    const msg = wait && !total ? 'Searching online…' : state === 'error' ? '⚠️ The online search did not answer. Check the connection and try again.' : !total ? `Nothing found online for “${esc(q)}”.` : [note, failed.length ? `${failed.join(', ')}: no answer, try again later.` : ''].filter(Boolean).map(esc).join(' ');
    el.innerHTML = `<div class="xhead"><b>🌐 Online</b><small>${total ? `${total} ${c === 'carte' ? (total === 1 ? 'card' : 'cards') : (total === 1 ? 'result' : 'results')}` : esc(T.label)}</small></div>${chips}${msg ? `<p class="hint">${msg}</p>` : ''}${body}`;
    // se la collezione ha molti risultati, un pulsante porta subito a quelli online
    const j = $('#online-jump'); j.hidden = !(total && $('#list').childElementCount > 4); j.textContent = `🌐 ${total} online ↓`;
    if (!$('#list').childElementCount) $('#empty').hidden = true;
  }

  /* ---------- Tocchi ---------- */
  function newEntry(type) {
    openItem(null);
    const f = $('#item-form');
    if (f.type.value !== type) { f.type.value = type; f.type.dispatchEvent(new Event('change', { bubbles: true })); }
    f.wishlist.checked = true; listVal = 'wish'; listUI();
  }
  async function click(e) {
    const b = e.target.closest('[data-xcat],[data-xgame],[data-xmore],[data-xwish],[data-xk],[data-xr]'); if (!b) return;
    const d = b.dataset;
    if (d.xcat) { cat = d.xcat; localStorage.setItem('explore:cat', cat); update($('#search').value); return; }
    if (d.xgame != null) { game = d.xgame; shown = PAGE; draw(); return; }
    if ('xmore' in d) { shown += PAGE * 2; draw(); return; }
    if (d.xr) { const r = rows[d.xr]; newEntry(catNow()); Lookup.pick(r, rows, q); return; }
    const c = cards[b.closest('[data-xk]').dataset.xk];
    if (!c.set) { newEntry('carte'); Lookup.use(c.data); return; }   // One Piece: niente elenco dei set, si apre la scheda compilata
    if (b.classList.contains('busy')) return;
    b.classList.add('busy');
    try { if ('xwish' in d) await SetsView.wish(c.g, c.set, c.k); else await SetsView.show(c.g, c.set, c.k); }
    catch { toast('Could not open this set. Check the connection and try again.'); }
    b.classList.remove('busy');
    if (q.length >= 3) draw();
  }

  /* ---------- 🎤 Voce ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  // i nomi delle carte sono in inglese; per il resto si parte dall'italiano. La scelta resta salvata, una per tipo
  const langKey = () => 'voice:' + (catNow() === 'carte' ? 'cards' : 'other'), lang = () => localStorage.getItem(langKey()) || (catNow() === 'carte' ? 'en-US' : 'it-IT');
  const tidy = s => s.replace(/[.,;!?]+$/g, '').replace(/^(cerca(mi)?|search( for)?|find)\s+/i, '').trim();
  // "Ciao Maggie": non è una ricerca, è un saluto. In inglese e in italiano il riconoscimento scrive il nome in tanti modi: valgono quelli che suonano uguale
  const HELLO = /^(?:(?:ciao+|chow|chao|cao|jao|hi|hey|hello|ehi|ei|hei|hola|salve|buongiorno)[\s,!]+)+(?:maggie|maggi|maggy|magie|magi|meggie|meggi|meggy|megghi|meghi|meghy|megi|megy|maghi|mackie|mag[gh]?y)$/i;
  const isHello = t => HELLO.test(norm(t).replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim());
  function stopVoice() { const r = rec; rec = null; try { r?.abort(); } catch { } $('#btn-mic').classList.remove('on'); $('#voice').hidden = true; }
  function voice() {
    if (rec) { stopVoice(); return; }
    const r = rec = new SR(); r.lang = lang(); r.interimResults = true; r.maxAlternatives = 5; r.continuous = false;
    $('#btn-mic').classList.add('on'); $('#voice').hidden = false;
    const say = t => { $('#voice-t').textContent = t; }; say('Listening… say a name');
    document.querySelectorAll('#voice [data-vl]').forEach(b => b.classList.toggle('on', b.dataset.vl === r.lang));
    let done = false;
    r.onresult = ev => {
      if (rec !== r) return;
      const res = ev.results[ev.results.length - 1], l = [...res].map(a => tidy(a.transcript)).filter(Boolean);
      if (!l.length) return; say(l[0]);
      if (typeof Magpie !== 'undefined' && l.some(isHello)) { done = true; stopVoice(); setTimeout(() => Magpie.call(), 150); return; }
      if (!res.isFinal) return;
      done = true;
      const own = l.find(t => items.some(i => norm(t).split(/\s+/).every(w => searchText(i).includes(w)))), first = own || l[0];   // tra le interpretazioni, prima quella che hai già
      alts = [...new Set(l)].filter(t => t !== first);
      stopVoice(); $('#search').value = first; render(); run();
    };
    r.onerror = ev => { if (rec !== r || ev.error === 'aborted') return; done = true; stopVoice();
      toast(ev.error === 'not-allowed' || ev.error === 'service-not-allowed' ? 'Microphone blocked: allow it in the browser settings for this site' : ev.error === 'network' ? 'Voice search needs a connection' : "I didn't catch that: tap the microphone and try again", 4500); };
    r.onend = () => { if (rec !== r) return; stopVoice(); if (!done) toast("I didn't catch that: tap the microphone and try again"); };
    try { r.start(); } catch { stopVoice(); }
  }

  function bind() {
    box().addEventListener('click', click);
    box().addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-xk]')) { e.preventDefault(); e.target.click(); } });
    $('#search').addEventListener('input', () => { alts = []; });
    $('#search').addEventListener('keydown', e => { if (e.key === 'Enter') { e.target.blur(); run(); } });
    $('#online-jump').addEventListener('click', () => box().scrollIntoView({ behavior: 'smooth', block: 'start' }));
    $('#btn-mic').hidden = !SR;
    if (SR) $('#btn-mic').addEventListener('click', voice);
    $('#voice').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; stopVoice(); if (b.dataset.vl) { localStorage.setItem(langKey(), b.dataset.vl); voice(); } });
  }
  return { update, bind, isHello };
})();
