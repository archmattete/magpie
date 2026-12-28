'use strict';

/* ===================== Immagini automatiche delle carte =====================
   Per ogni carta cerca l'immagine ufficiale in un servizio pubblico gratuito:
   - Magic:     Scryfall (stampa esatta per set e numero)
   - Pokémon:   TCGdex (le carte giapponesi M6a usano la versione inglese "30th Celebration")
   - Yu-Gi-Oh!: YGOPRODeck (completa anche i numeri troncati, es. "SP14-EN…")
   - One Piece: OPTCG API (per codice carta, es. OP15-046)
   Restituisce { url, number?, exact } oppure null se non trova nulla.
   Funziona sia nel browser sia in Node (per le prove). */

const CardImages = (() => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const nrm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
  // Parole troppo generiche per distinguere un set ("Base Set", "Promos"…); plurali ridotti al singolare
  const STOP = ['the', 'of', 'and', 'set', 'base', 'collection', 'expansion'];
  const words = s => new Set(nrm(s).split(' ').map(w => w.replace(/s$/, '')).filter(w => w.length > 1 && !STOP.includes(w)));
  const overlap = (a, b) => { const A = words(a), B = words(b); let n = 0; A.forEach(w => B.has(w) && n++); return n; };

  // Un intervallo minimo tra le richieste allo stesso servizio, come chiedono le loro regole
  const last = {};
  async function getJSON(url, gap) {
    const host = new URL(url).host;
    const wait = (last[host] || 0) + gap - Date.now();
    if (wait > 0) await sleep(wait);
    last[host] = Date.now();
    // Se il servizio rallenta (troppe richieste, errore temporaneo) riprova con pause crescenti
    for (let attempt = 0; ; attempt++) {
      try {
        const r = await fetch(url, { headers: { Accept: 'application/json' } });
        if (r.status === 404) return null;
        if (r.ok) return r.json();
        if (r.status !== 429 && r.status < 500) throw Object.assign(new Error(`${host}: HTTP ${r.status}`), { final: true });
        throw new Error(`${host}: HTTP ${r.status}`);
      } catch (e) {
        if (e.final || attempt >= 3) throw e;
        await sleep([1500, 4000, 8000][attempt]);
        last[host] = Date.now();
      }
    }
  }
  const cache = new Map();
  const cached = (key, fn) => { if (!cache.has(key)) cache.set(key, fn().catch(e => { cache.delete(key); throw e; })); return cache.get(key); };

  // "Doctor Doom (Borderless) (365)" → "Doctor Doom"; "Misty (138/103)" → "Misty"
  const cleanName = t => String(t || '').replace(/\s*\([^)]*\)/g, '').replace(/\s*\[[^\]]*\]/g, '').trim();
  const baseNumber = n => String(n || '').split('/')[0].replace(/[^0-9a-z★]/gi, '').replace(/^0+(?=\d)/, '').toLowerCase();

  /* ---------- Magic: Scryfall ---------- */
  async function magic(item) {
    const f = item.fields || {};
    const name = cleanName(item.title);
    if (!name) return null;
    const q = `https://api.scryfall.com/cards/search?unique=prints&include_extras=true&include_variations=true&q=${encodeURIComponent(`!"${name}"`)}`;
    let res = await getJSON(q, 550);
    let prints = res?.data || [];
    if (!prints.length) {                                   // nome non esatto: ricerca "fuzzy"
      const one = await getJSON(`https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(name)}`, 550);
      if (!one) return null;
      res = await getJSON(one.prints_search_uri.replace('unique=prints', 'unique=prints&include_extras=true&include_variations=true'), 550);
      prints = res?.data || [one];
    }
    const num = baseNumber(f.number);
    let best = null, bestScore = -1;
    for (const c of prints) {
      let s = 0;
      if (num && baseNumber(c.collector_number) === num) s += 4;
      if (f.set) { if (nrm(c.set_name) === nrm(f.set)) s += 3; else s += Math.min(2, overlap(c.set_name, f.set)); }
      if (s > bestScore) { best = c; bestScore = s; }
    }
    const img = best.image_uris?.normal || best.card_faces?.[0]?.image_uris?.normal;
    return img ? { url: img, exact: bestScore >= 4 } : null;
  }

  /* ---------- Pokémon: TCGdex ---------- */
  const tcgSets = lang => cached('tcg-sets-' + lang, () => getJSON(`https://api.tcgdex.net/v2/${lang}/sets`, 60));
  const tcgSet = (lang, id) => cached(`tcg-set-${lang}-${id}`, () => getJSON(`https://api.tcgdex.net/v2/${lang}/sets/${encodeURIComponent(id)}`, 60));

  /* Carte giapponesi: immagine e nome inglese da TCGplayer (file preparati ogni notte da tools/build_jp_cards.py) */
  const JP_URL = 'https://raw.githubusercontent.com/archmattete/magpie/hist-data/jp/';
  const jpSets = new Map();
  function jpSet(setId) {
    const k = String(setId || '').toLowerCase();
    if (!jpSets.has(k)) jpSets.set(k, fetch(JP_URL + encodeURIComponent(k) + '.json').then(r => (r.ok ? r.json() : {})).catch(() => { jpSets.delete(k); return {}; }));
    return jpSets.get(k);
  }
  async function jpCard(setId, n) {
    const m = await jpSet(setId);
    const num = /^\d+$/.test(String(n)) ? String(Number(n)) : String(n || '');
    const e = m[num] || m[String(n)];
    return e ? { id: e[0], name: e[1], img: `https://tcgplayer-cdn.tcgplayer.com/product/${e[0]}_400w.jpg`, big: `https://tcgplayer-cdn.tcgplayer.com/product/${e[0]}_in_1000x1000.jpg` } : null;
  }

  async function pokemon(item) {
    // stampa giapponese scelta dalla ricerca: la sua immagine (TCGdex giapponese, altrimenti TCGplayer), mai quella di un'altra stampa
    if (item.pref?.lang === 'ja') {
      const c = await getJSON(`https://api.tcgdex.net/v2/ja/cards/${encodeURIComponent(`${item.pref.set}-${item.pref.n}`)}`, 60).catch(() => null);
      if (c?.image) return { url: c.image + '/high.webp', exact: true };
      const t = await jpCard(item.pref.set, item.pref.n);
      return t ? { url: t.big, exact: true } : null;
    }
    const f = item.fields || {};
    const name = cleanName(item.title);
    const num = baseNumber(f.number);
    const setName = String(f.set || '').replace(/^[A-Za-z0-9-]+:\s*/, '');   // "M6a: 30th Celebration" → "30th Celebration"
    const jpNum = Number(String(f.number || '').split('/')[0]);
    const jpOfficial = Number(String(f.number || '').split('/')[1]);
    const sets = await tcgSets('en') || [];
    // Nomi usati da Collectr diversi da quelli di TCGdex
    const ALIAS = { 'scarlet and violet base set': 'sv01', 'scarlet and violet promo': 'svp', 'sword and shield promo': 'swshp',
      'sun and moon promo': 'smp', 'mega evolution promo': 'mep', 'xy promo': 'xyp', 'black and white promo': 'bwp' };
    const alias = ALIAS[nrm(setName)] || ALIAS[nrm(setName).replace(/s$/, '')];
    const want = words(setName).size || 1;
    const set = (alias && sets.find(s => s.id === alias)) || sets.find(s => nrm(s.name) === nrm(setName)) ||
      sets.map(s => ({ s, o: overlap(s.name, setName), extra: words(s.name).size }))
        .filter(x => x.o >= Math.min(2, want)).sort((a, b) => b.o - a.o || a.extra - b.extra)[0]?.s;
    if (set) {
      const full = await tcgSet('en', set.id);
      const cards = full?.cards || [];
      const official = full?.cardCount?.official || 0;
      const isJP = /jp|ja/i.test(f.language || '') || /^[A-Za-z0-9-]+:/.test(f.set || '');
      let card;
      if (num) card = cards.find(c => baseNumber(c.localId) === num && nrm(c.name) === nrm(name));   // numero e nome uguali: è lei, anche giapponese
      if (!card && !isJP && num) card = cards.find(c => baseNumber(c.localId) === num);
      if (!card) {
        const same = cards.filter(c => nrm(c.name) === nrm(name));
        // Giapponese: i numeri sono diversi dall'inglese; se il numero JP supera i "normali" è una rara speciale
        const wantSpecial = isJP && jpNum && jpOfficial && jpNum > jpOfficial;
        card = (isJP ? same.find(c => (Number(c.localId) > official) === !!wantSpecial) : null) || same[0];
      }
      if (card?.image) return { url: card.image + '/high.webp', exact: !!num && baseNumber(card.localId) === num };
    }
    // Ultima possibilità: stessa carta in un altro set (immagine indicativa)
    const any = await getJSON(`https://api.tcgdex.net/v2/en/cards?name=eq:${encodeURIComponent(name)}`, 60);
    const c = (any || []).find(x => x.image);
    return c ? { url: c.image + '/high.webp', exact: false } : null;
  }

  /* ---------- Yu-Gi-Oh!: YGOPRODeck ---------- */
  async function yugioh(item) {
    const f = item.fields || {};
    const name = cleanName(item.title);
    let res = await getJSON(`https://db.ygoprodeck.com/api/v7/cardinfo.php?name=${encodeURIComponent(name)}`, 100).catch(() => null);
    if (!res?.data?.length) res = await getJSON(`https://db.ygoprodeck.com/api/v7/cardinfo.php?fname=${encodeURIComponent(name)}`, 100).catch(() => null);
    const card = res?.data?.[0];
    if (!card) return null;
    const out = { url: card.card_images?.[0]?.image_url, exact: true };
    // Completa il numero se è troncato ("SP14-EN…"): stessa espansione e stesso prefisso
    const raw = String(f.number || '');
    if (/…|\.\.\.$/.test(raw) || raw.length < 8) {
      const prefix = raw.replace(/…|\.\.\./g, '').toUpperCase();
      const opts = (card.card_sets || []).filter(s => s.set_code.toUpperCase().startsWith(prefix) &&
        (!f.set || nrm(s.set_name) === nrm(f.set) || overlap(s.set_name, f.set) >= 2));
      const codes = [...new Set(opts.map(s => s.set_code))];
      if (codes.length === 1 && codes[0] !== raw) out.number = codes[0];
    }
    return out.url ? out : null;
  }

  /* ---------- One Piece: OPTCG API ---------- */
  async function onepiece(item) {
    const code = String(item.fields?.number || '').toUpperCase().match(/[A-Z]{2,4}\d{2}-\d{3}/)?.[0];
    if (!code) return null;
    const kind = code.startsWith('ST') ? 'decks' : 'sets';
    const list = await getJSON(`https://optcgapi.com/api/${kind}/card/${code}/`, 200).catch(() => null);
    const arr = Array.isArray(list) ? list : [];
    const c = arr.find(x => x.card_image_id === code) || arr[0];
    return c?.card_image ? { url: c.card_image, exact: c.card_image_id === code } : null;
  }

  function sourceFor(item) {
    if (item.type !== 'carte') return null;
    const g = nrm(item.fields?.game);
    if (g.includes('magic')) return magic;
    if (g.includes('pokemon')) return pokemon;
    if (g.includes('yu gi') || g.includes('yugi')) return yugioh;
    if (g.includes('one piece')) return onepiece;
    return null;
  }

  /* ---------- Prezzi di mercato ----------
     Il riferimento della carta si ricava dall'immagine già trovata (contiene l'id del servizio).
     market = { at, cm: { trend, avg30, avg7, low } (EUR, Cardmarket), us: { price, label } (USD), auto } */
  function refOf(item) {
    const u = item.imageUrl || '';
    let m;
    if (item.pref?.lang === 'ja' && item.pref?.set && item.pref?.n) return { src: 'tcgdex', id: `${item.pref.set}-${item.pref.n}`, lang: 'ja' };   // carta giapponese
    if ((m = u.match(/cards\.scryfall\.io\/[^/]+\/[^/]+\/[0-9a-f]\/[0-9a-f]\/([0-9a-f-]{36})/))) return { src: 'scryfall', id: m[1] };
    if ((m = u.match(/assets\.tcgdex\.net\/en\/[^/]+\/([^/]+)\/([^/]+)\//))) return { src: 'tcgdex', id: `${m[1]}-${m[2]}` };
    if ((m = u.match(/images\.ygoprodeck\.com\/images\/cards(?:_small)?\/(\d+)\./))) return { src: 'ygo', id: m[1] };
    if ((m = u.match(/optcgapi\.com\/.*\/([A-Z]{2,4}\d{2}-\d{3}[^/.]*)\.\w+$/))) return { src: 'optcg', id: m[1] };
    // carte giapponesi vecchie (senza numero): la stampa è quella dell'immagine TCGplayer
    if (isJP(item) && (m = u.match(/tcgplayer-cdn\.tcgplayer\.com\/product\/(\d+)_/))) return { src: 'tcgjp', id: m[1] };
    // carte Pokémon con un'immagine propria ma riconosciute su TCGdex
    if (item.pref?.set && item.pref?.n) return { src: 'tcgdex', id: `${item.pref.set}-${item.pref.n}` };
    return null;
  }
  const USD_EUR = 0.86;   // cambio indicativo dollaro → euro
  // i link di Scryfall portano parametri (referrer, utm_*) che il firewall di Cardmarket blocca
  const cleanCm = u => {
    if (!u) return undefined;
    try { const x = new URL(u); for (const k of [...x.searchParams.keys()]) if (/^(utm_|referrer$)/.test(k)) x.searchParams.delete(k); return x.toString(); }
    catch { return undefined; }
  };
  const num = v => (v === null || v === undefined || v === '' || isNaN(Number(v)) ? null : Number(v));
  const isFoil = item => /foil|holo/i.test(item.fields?.finish || '');
  const isJP = item => /^(jp|ja|japanese|giapponese)/i.test(item.fields?.language || '');

  // Pokémon: il trend Cardmarket a volte è rotto (€0,02 per una carta da €400) o è quello di un'altra carta
  // (molte comuni Gym e Neo sono collegate al prodotto sbagliato). Si confronta con l'annuncio più basso, le medie e TCGplayer.
  // wasOdd: soglia più bassa se era già segnata, così il valore non va avanti e indietro
  function checkCm(m, wasOdd) {
    const us = m.us?.price > 0 ? Math.round(m.us.price * USD_EUR * 100) / 100 : null, t = m.cm?.trend, low = m.cm?.low || 0;
    if (!t) return us ? { auto: us, autoUs: true } : {};
    const over = v => us != null && v >= 5 && v > us * (wasOdd ? 2 : 3), under = v => v < low * 0.5 || (us != null && us >= 43 && v * 10 < us);
    if (over(t)) return { auto: us, autoUs: true, cmOdd: true };
    if (!under(t)) return {};
    const avg = [m.cm.avg30, m.cm.avg7].find(v => v > 0 && !over(v) && !under(v));
    return avg ? { auto: avg, cmOdd: 'avg' } : us ? { auto: us, autoUs: true, cmOdd: true } : {};
  }

  let pricedAt = 0;
  async function prices(list, onProgress = () => {}) {
    // app lasciata aperta per giorni: le risposte tenute in memoria hanno i prezzi vecchi
    if (Date.now() - pricedAt > 36e5) { for (const k of [...cache.keys()]) if (/^(pc|op):/.test(k)) cache.delete(k); pricedAt = Date.now(); }
    const out = new Map();
    const withRef = list.map(i => ({ i, r: refOf(i) })).filter(x => x.r);
    let done = 0;
    const tick = () => onProgress(++done, withRef.length);
    const at = Date.now();

    // Magic: Scryfall, fino a 75 carte per richiesta
    const mg = withRef.filter(x => x.r.src === 'scryfall');
    for (let k = 0; k < mg.length; k += 75) {
      const part = mg.slice(k, k + 75);
      const ids = [...new Set(part.map(x => x.r.id))];
      const res = await fetch('https://api.scryfall.com/cards/collection', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ identifiers: ids.map(id => ({ id })) }) }).then(r => r.ok ? r.json() : null).catch(() => null);
      await sleep(150);
      const byId = new Map((res?.data || []).map(c => [c.id, c]));
      for (const { i, r } of part) {
        const c = byId.get(r.id); tick();
        if (!c) continue;
        const p = c.prices || {}, foil = isFoil(i);
        const eur = foil ? num(p.eur_foil) ?? num(p.eur) : num(p.eur) ?? num(p.eur_foil);
        const usd = foil ? num(p.usd_foil) ?? num(p.usd) : num(p.usd) ?? num(p.usd_foil);
        // carte rarissime (es. le serializzate o le "gleaming gold"): su Cardmarket il trend può essere
        // del tutto sballato (pochissime vendite). Se è 10 volte sotto TCGplayer, il valore segue TCGplayer
        const odd = eur != null && usd != null && usd >= 50 && eur * 10 < usd * USD_EUR;
        const auto = odd ? Math.round(usd * USD_EUR * 100) / 100 : eur;
        out.set(i.id, { at, cm: eur != null ? { trend: eur } : null, us: usd != null ? { price: usd, label: 'TCGplayer market' } : null, cmOdd: odd || undefined,
          auto: i.imageExact !== false && auto != null ? auto : null, cmUrl: cleanCm(c.purchase_uris?.cardmarket), tpId: c.tcgplayer_id || undefined });
      }
    }

    // Pokémon: TCGdex (prezzi Cardmarket completi: trend, medie, minimo)
    for (const { i, r } of withRef.filter(x => x.r.src === 'tcgdex')) {
      const c = await cached(`pc:${r.lang === 'ja' ? 'ja:' : ''}${r.id}`, () => getJSON(`https://api.tcgdex.net/v2/${r.lang || 'en'}/cards/${r.id}`, 60)).catch(() => null);
      tick();
      const first = /1st/i.test(i.fields?.edition || ''), tp = c?.pricing?.tcgplayer;
      // Gym Heroes e Gym Challenge: TCGdex mette il prezzo Cardmarket solo dentro la versione "1st edition"
      // (su Cardmarket la pagina è una sola per le due edizioni). Le altre versioni con timbro (promo) non contano
      const cm = c?.pricing?.cardmarket || (c?.variants_detailed || []).filter(v => !v.subtype && (v.stamp || []).every(x => x === '1st-edition'))
        .map(v => v.pricing?.cardmarket).find(x => num(x?.trend) > 0) || null;
      if (!cm && !tp) continue;
      // 0 vuol dire "nessun prezzo" (es. trend-holo delle carte che esistono solo holo)
      const pos = v => (num(v) > 0 ? num(v) : null);
      // carte che esistono solo holo: su Cardmarket il loro prezzo è quello base; "-holo" è un'altra cosa (la reverse, o annunci segnati foil)
      const holoOnly = isFoil(i) && !/reverse/i.test(i.fields?.finish || '') && r.lang !== 'ja' && !isJP(i) && c?.variants?.normal === false && c.variants.holo;
      const foil = isFoil(i), h = k => foil && !holoOnly ? pos(cm?.[k + '-holo']) ?? pos(cm?.[k]) : pos(cm?.[k]) ?? pos(cm?.[k + '-holo']);
      // set vecchi: TCGplayer divide per edizione invece che per finitura
      const ed = e => tp?.[e] || tp?.[e + '-holofoil'], tpEd = first ? ed('1st-edition') || ed('unlimited') : ed('unlimited') || ed('1st-edition');
      const tpv = tp && (foil ? (/reverse/i.test(i.fields?.finish || '') ? tp['reverse-holofoil'] || tp.holofoil || tp.normal : tp.holofoil || tp['reverse-holofoil'] || tp.normal) : (tp.normal || tp.holofoil || tp['reverse-holofoil'])) || tpEd;
      const m = { at, cm: cm ? { trend: h('trend'), avg30: h('avg30'), avg7: h('avg7'), low: h('low') } : null,
        us: num(tpv?.marketPrice) != null ? { price: num(tpv.marketPrice), label: 'TCGplayer market' } : null,
        // per aprire la pagina della carta su TCGplayer
        tpId: (c.variants_detailed || []).map(v => v.thirdParty?.tcgplayer).find(Boolean) || (r.lang === 'ja' ? (await jpCard(r.id.slice(0, r.id.lastIndexOf('-')), r.id.slice(r.id.lastIndexOf('-') + 1)).catch(() => null))?.id : undefined) || undefined };
      // Le carte giapponesi hanno prezzi diversi dalla versione inglese: non si aggiornano da sole
      // (tranne quelle trovate sul TCGdex giapponese: lì il prezzo è proprio quello della carta JP)
      if (holoOnly && pos(cm?.['trend-holo']) && pos(cm?.trend)) m.wasHolo = pos(cm['trend-holo']);   // il prezzo usato prima per sbaglio: serve a correggere valore e storico una volta
      m.auto = r.lang === 'ja' || (!isJP(i) && i.imageExact !== false) ? m.cm?.trend ?? null : null;
      if (r.lang !== 'ja' && !isJP(i) && i.imageExact !== false) Object.assign(m, checkCm(m, !!i.market?.cmOdd));
      out.set(i.id, m);
    }

    // Giapponesi vecchie: prezzo TCGplayer della stampa giapponese (file preparati ogni notte da tools/build_history.py)
    const jpPacks = new Map();
    for (const { i, r } of withRef.filter(x => x.r.src === 'tcgjp')) {
      const n = `jp-${Math.floor(r.id / 1000)}`;
      if (!jpPacks.has(n)) jpPacks.set(n, await fetch(HIST_URL + n + '.json').then(x => (x.ok ? x.json() : null)).catch(() => null));
      tick();
      const pack = jpPacks.get(n), ser = pack && histSeries(i, pack, pack.cards[r.id]), usd = num(ser?.[ser.length - 1]);
      if (!(usd > 0)) continue;
      out.set(i.id, { at, cm: null, us: { price: usd, label: 'TCGplayer · Japanese print' }, auto: Math.round(usd * USD_EUR * 100) / 100, autoUs: true, jpPrint: true, tpId: Number(r.id) });
    }

    // Yu-Gi-Oh!: YGOPRODeck, più carte per richiesta
    const yg = withRef.filter(x => x.r.src === 'ygo');
    for (let k = 0; k < yg.length; k += 40) {
      const part = yg.slice(k, k + 40);
      const res = await getJSON(`https://db.ygoprodeck.com/api/v7/cardinfo.php?id=${[...new Set(part.map(x => x.r.id))].join(',')}`, 300).catch(() => null);
      const byId = new Map((res?.data || []).map(c => [String(c.id), c]));
      for (const { i, r } of part) {
        const c = byId.get(r.id); tick();
        if (!c) continue;
        const code = String(i.fields?.number || '').toUpperCase();
        const set = (c.card_sets || []).filter(s => s.set_code.toUpperCase() === code);
        const rar = nrm(i.fields?.rarity);
        const exact = set.find(s => rar && nrm(s.set_rarity) === rar), pick = exact || set[0];
        // Il prezzo in euro della singola stampa non c'è: il valore è quello TCGplayer convertito. Se lo stesso
        // codice ha più rarità e non si sa quale sia questa, meglio nessun valore che uno sbagliato
        const sure = exact || new Set(set.map(s => s.set_rarity)).size === 1, usd = num(pick?.set_price);
        const auto = sure && usd > 0 && !isJP(i) ? Math.round(usd * USD_EUR * 100) / 100 : null;
        out.set(i.id, { at, cm: num(c.card_prices?.[0]?.cardmarket_price) != null ? { anyPrint: num(c.card_prices[0].cardmarket_price) } : null,
          us: num(pick?.set_price) ? { price: num(pick.set_price), label: `TCGplayer · ${pick.set_code}` } : null, auto, autoUs: auto != null || undefined });
      }
    }

    // One Piece: OPTCG API (prezzo di mercato TCGplayer)
    for (const { i, r } of withRef.filter(x => x.r.src === 'optcg')) {
      const code = r.id.slice(0, r.id.indexOf('-') + 4);
      const list = await cached('op:' + code, () => getJSON(`https://optcgapi.com/api/${code.startsWith('ST') ? 'decks' : 'sets'}/card/${code}/`, 200)).catch(() => null);
      tick();
      const arr = Array.isArray(list) ? list : [];
      const c = arr.find(x => x.card_image === i.imageUrl) || arr.find(x => x.card_image_id === r.id) || arr.find(x => x.card_image_id === code);
      if (num(c?.market_price) != null) out.set(i.id, { at, cm: null, us: { price: num(c.market_price), label: 'TCGplayer market' }, auto: null });
    }
    return out;
  }

  return {
    prices,
    USD_EUR,
    refOf,
    jpSet,
    jpCard,
    supported: item => !!sourceFor(item),
    async find(item) { const fn = sourceFor(item); return fn ? fn(item) : null; },
    hosts: ['cards.scryfall.io', 'assets.tcgdex.net', 'images.ygoprodeck.com', 'optcgapi.com', 'tcgplayer-cdn.tcgplayer.com'],
  };
})();

if (typeof module !== 'undefined') module.exports = CardImages;
