'use strict';

/* ===================== Attributi di gioco nella scheda della carta =====================
   Magic (Scryfall), Pokémon (TCGdex), Yu-Gi-Oh! (YGOPRODeck): colore/tipo/attributo, statistiche,
   attacchi o abilità, testo, formati, illustratore. L'id della carta si ricava dall'indirizzo
   dell'immagine automatica. I dati scaricati restano sul telefono (localStorage 'attrs:…'),
   fuori da backup e sincronizzazione: si possono sempre riscaricare. */

const CardAttrs = (() => {
  const mem = new Map();
  const PKM_TYPE = { Grass: ['🌿', '#4caf50'], Fire: ['🔥', '#f0642d'], Water: ['💧', '#2f8de4'], Lightning: ['⚡', '#f2c418'], Psychic: ['🔮', '#a25ec9'],
    Fighting: ['👊', '#c0703a'], Darkness: ['🌑', '#4b5a6b'], Metal: ['⚙️', '#8f9aa6'], Fairy: ['✨', '#e07ab4'], Dragon: ['🐉', '#b39a32'], Colorless: ['⭐', '#b8b8b0'] };
  const YGO_ATTR = { DARK: ['🌑', '#7d4fb8'], LIGHT: ['☀️', '#d9b638'], FIRE: ['🔥', '#e0532f'], WATER: ['💧', '#2f8de4'], EARTH: ['⛰️', '#9a6a3a'], WIND: ['🌪️', '#3fae6a'], DIVINE: ['✴️', '#c9a227'] };
  const MTG_FMT = [['commander', 'Commander'], ['standard', 'Standard'], ['modern', 'Modern'], ['pioneer', 'Pioneer'], ['legacy', 'Legacy'], ['pauper', 'Pauper']];

  // Da quale servizio e con quale id: dall'immagine automatica della carta
  function source(item) {
    const u = String(item?.imageUrl || '');
    let m = u.match(/cards\.scryfall\.io\/[^?]*\/([0-9a-f-]{36})\./i);
    if (m) return { g: 'mtg', key: m[1], url: `https://api.scryfall.com/cards/${m[1]}` };
    m = u.match(/assets\.tcgdex\.net\/(\w+)\/[^/]+\/([^/]+)\/([^/]+)\//i);
    if (m) return { g: 'pkm', key: `${m[1]}:${m[2]}-${m[3]}`, url: `https://api.tcgdex.net/v2/${m[1] === 'ja' ? 'en' : m[1]}/cards/${m[2]}-${m[3]}`, alt: m[1] === 'ja' ? `https://api.tcgdex.net/v2/ja/cards/${m[2]}-${m[3]}` : null };
    m = u.match(/images\.ygoprodeck\.com\/images\/cards(?:_small|_cropped)?\/(\d+)\./i);
    if (m) return { g: 'ygo', key: m[1], url: `https://db.ygoprodeck.com/api/v7/cardinfo.php?id=${m[1]}` };
    return null;
  }

  // Solo i campi che servono, così sul telefono restano pochi byte per carta
  function slim(g, j) {
    if (g === 'mtg') {
      const f = j.card_faces?.[0] || {};
      return { g, mana: j.mana_cost ?? f.mana_cost ?? '', cmc: j.cmc, type: j.type_line || f.type_line || '', pt: (j.power ?? f.power) != null ? `${j.power ?? f.power}/${j.toughness ?? f.toughness}` : null,
        loyalty: j.loyalty ?? f.loyalty ?? null, ci: j.color_identity || [], kw: j.keywords || [], text: j.oracle_text ?? (j.card_faces || []).map(x => x.oracle_text).join('\n—\n'),
        leg: Object.fromEntries(MTG_FMT.map(([k]) => [k, j.legalities?.[k]])), artist: j.artist || '' };
    }
    if (g === 'pkm') return { g, cat: j.category, hp: j.hp, types: j.types || [], stage: j.stage, from: j.evolveFrom, trainer: j.trainerType, energy: j.energyType,
      abilities: (j.abilities || []).map(a => ({ name: a.name, text: a.effect })), attacks: (j.attacks || []).map(a => ({ name: a.name, cost: a.cost || [], dmg: a.damage ?? '', text: a.effect || '' })),
      weak: (j.weaknesses || []).map(w => [w.type, w.value]), res: (j.resistances || []).map(w => [w.type, w.value]), retreat: j.retreat ?? null, reg: j.regulationMark, artist: j.illustrator || '', text: j.effect || '' };
    const c = j.data?.[0] || {};
    return { g, type: c.type, frame: c.frameType, race: c.race, attr: c.attribute, level: c.level, link: c.linkval, scale: c.scale, atk: c.atk, def: c.def, arch: c.archetype, text: c.desc || '' };
  }

  async function get(src) {
    if (mem.has(src.key)) return mem.get(src.key);
    try { const c = JSON.parse(localStorage.getItem('attrs:' + src.key) || 'null'); if (c) { mem.set(src.key, c); return c; } } catch { }
    let r = await fetch(src.url, { headers: { Accept: 'application/json' } });
    if (!r.ok && src.alt) r = await fetch(src.alt, { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = slim(src.g, await r.json());
    mem.set(src.key, d);
    try { localStorage.setItem('attrs:' + src.key, JSON.stringify(d)); } catch { }
    return d;
  }

  /* ---------- Disegno ---------- */
  const ms = s => `<i class="ms ms-${s} ms-cost"></i>`;
  const mana = cost => String(cost || '').replace(/\{([^}]+)\}/g, (_, s) => ms(s.toLowerCase().replace('/', ''))) || '';
  const sign = ([ic, col], label) => `<span class="ca-sign" style="--c:${col}"><span>${ic}</span>${esc(label)}</span>`;
  const pt = t => (PKM_TYPE[t] || ['•'])[0];
  const tile = (k, v) => v == null || v === '' ? '' : `<span class="ca-tile"><small>${esc(k)}</small><b>${esc(String(v))}</b></span>`;
  const tileH = (k, html) => `<span class="ca-tile"><small>${esc(k)}</small><b class="ca-mana">${html}</b></span>`;
  const more = text => text ? `<details class="ca-more"${text.length < 180 ? ' open' : ''}><summary>Card text</summary><p>${esc(text).replace(/\n/g, '<br>')}</p></details>` : '';
  const foot = artist => artist ? `<div class="ca-foot">🖌 ${esc(artist)}</div>` : '';

  function mtg(d) {
    const legal = MTG_FMT.filter(([k]) => d.leg[k]).map(([k, l]) => `<span class="ca-fmt ${d.leg[k] === 'legal' ? 'ok' : 'no'}">${d.leg[k] === 'legal' ? '✓' : '✗'} ${l}</span>`).join('');
    return `<div class="ca-head"><span class="ca-mana">${mana(d.mana) || ms('c')}</span><span class="ca-type">${esc(d.type)}</span></div>
      <div class="ca-tiles">${tile(d.loyalty != null ? 'Loyalty' : 'P/T', d.loyalty ?? d.pt)}${tile('Mana value', d.cmc)}${tileH('Colour identity', (d.ci.length ? d.ci : ['C']).map(c => ms(c.toLowerCase())).join(''))}</div>
      ${d.kw.length ? `<div class="ca-kw">${d.kw.map(k => `<span>${esc(k)}</span>`).join('')}</div>` : ''}
      ${more(d.text)}${legal ? `<div class="ca-fmts">${legal}</div>` : ''}${foot(d.artist)}`;
  }
  function pkm(d) {
    const stage = { Basic: 'Basic', Stage1: 'Stage 1', Stage2: 'Stage 2' }[d.stage] || d.stage;
    const isMon = d.cat === 'Pokemon';
    const head = isMon ? d.types.map(t => sign(PKM_TYPE[t] || ['•', '#888'], t)).join('') : `<span class="ca-sign" style="--c:#8b92a6">${esc(d.cat === 'Trainer' ? 'Trainer' : 'Energy')}</span>`;
    const typeLine = isMon ? [stage, d.from ? `evolves from ${d.from}` : ''].filter(Boolean).join(' · ') : [d.trainer, d.energy].filter(Boolean).join(' · ') || d.cat;
    const vs = l => l.length ? l.map(([t, v]) => `${pt(t)} ${esc(v || '')}`).join(' ') : '—';
    return `<div class="ca-head">${head}<span class="ca-type">${esc(typeLine)}</span>${isMon && d.hp ? `<span class="ca-hp">HP <b>${d.hp}</b></span>` : ''}</div>
      ${d.abilities.map(a => `<div class="ca-atk"><span class="ca-abil">Ability</span><b>${esc(a.name)}</b><p>${esc(a.text)}</p></div>`).join('')}
      ${d.attacks.map(a => `<div class="ca-atk"><span class="ca-cost">${a.cost.map(pt).join('') || '—'}</span><b>${esc(a.name)}</b><span class="ca-dmg">${esc(String(a.dmg))}</span>${a.text ? `<p>${esc(a.text)}</p>` : ''}</div>`).join('')}
      ${isMon ? `<div class="ca-tiles">${tile('Weakness', vs(d.weak))}${tile('Resistance', vs(d.res))}${tile('Retreat', d.retreat ? '⭐'.repeat(d.retreat) : '—')}</div>` : more(d.text)}
      <div class="ca-foot">${d.reg ? `<span class="ca-reg">${esc(d.reg)}</span> Regulation · ` : ''}${d.artist ? '🖌 ' + esc(d.artist) : ''}</div>`;
  }
  function ygo(d) {
    const monster = /Monster/.test(d.type || '');
    const kind = monster ? d.type.replace(/ Monster$/, '') : (d.type || '').replace(/ Card$/, '');
    const head = monster ? sign(YGO_ATTR[d.attr] || ['•', '#888'], d.attr || '') : `<span class="ca-sign" style="--c:${d.frame === 'trap' ? '#b0457f' : '#1d9a8a'}">${esc(kind)}</span>`;
    const typeLine = monster ? `${d.race} · ${kind}` : `${d.race} ${kind}`;
    const lvl = d.link ? ['Link', d.link] : d.frame === 'xyz' ? ['Rank', d.level] : ['Level', d.level ? d.level + ' ★' : null];
    return `<div class="ca-head">${head}<span class="ca-type">${esc(typeLine)}</span></div>
      ${monster ? `<div class="ca-tiles">${tile(lvl[0], lvl[1])}${tile('ATK', d.atk)}${d.link ? '' : tile('DEF', d.def)}${tile('Scale', d.scale)}</div>` : ''}
      ${d.arch ? `<div class="ca-kw"><span>${esc(d.arch)}</span></div>` : ''}${more(d.text)}`;
  }

  let token = 0;
  async function render(item) {
    const box = $('#item-attrs'), src = item?.type === 'carte' && source(item);
    const my = ++token;
    if (!src) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = '<div class="ca-title">Card details</div><p class="hint">Loading…</p>';
    try {
      const d = await get(src);
      if (my !== token) return;
      box.innerHTML = `<div class="ca-title">Card details</div>${({ mtg, pkm, ygo })[src.g](d)}`;
    } catch {
      if (my === token) box.innerHTML = '<div class="ca-title">Card details</div><p class="hint">Not available offline yet: open the card again with a connection.</p>';
    }
  }
  return { render, source };
})();
