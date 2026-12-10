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

  async function pokemon(item) {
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
      if (!isJP && num) card = cards.find(c => baseNumber(c.localId) === num && nrm(c.name) === nrm(name)) || cards.find(c => baseNumber(c.localId) === num);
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

  return {
    supported: item => !!sourceFor(item),
    async find(item) { const fn = sourceFor(item); return fn ? fn(item) : null; },
    hosts: ['cards.scryfall.io', 'assets.tcgdex.net', 'images.ygoprodeck.com', 'optcgapi.com'],
  };
})();

if (typeof module !== 'undefined') module.exports = CardImages;
