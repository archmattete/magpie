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
    // immagine di un'altra fonte (es. set giapponesi, da TCGplayer): set e numero salvati sulla carta
    if (!m && item?.pref?.set && item.pref.n) m = [0, item.pref.lang || 'en', item.pref.set, item.pref.n];
    if (m) return { g: 'pkm', key: `${m[1]}:${m[2]}-${m[3]}`, url: `https://api.tcgdex.net/v2/${m[1]}/cards/${m[2]}-${m[3]}` };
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
    if (g === 'pkm') return { g, cat: j.category === 'Pokémon' ? 'Pokemon' : j.category, hp: j.hp, types: j.types || [], stage: j.stage, from: j.evolveFrom, trainer: j.trainerType, energy: j.energyType,
      abilities: (j.abilities || []).map(a => ({ name: a.name, text: a.effect })), attacks: (j.attacks || []).map(a => ({ name: a.name, cost: a.cost || [], dmg: a.damage ?? '', text: a.effect || '' })),
      weak: (j.weaknesses || []).map(w => [w.type, w.value]), res: (j.resistances || []).map(w => [w.type, w.value]), retreat: j.retreat ?? null, reg: j.regulationMark, artist: j.illustrator || '', text: j.effect || '' };
    const c = j.data?.[0] || {};
    return { g, type: c.type, frame: c.frameType, race: c.race, attr: c.attribute, level: c.level, link: c.linkval, scale: c.scale, atk: c.atk, def: c.def, arch: c.archetype, text: c.desc || '' };
  }

  async function get(src) {
    if (mem.has(src.key)) return mem.get(src.key);
    try { const c = JSON.parse(localStorage.getItem('attrs:' + src.key) || 'null'); if (c) { mem.set(src.key, c); return c; } } catch { }
    const r = await fetch(src.url, { headers: { Accept: 'application/json' } });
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
  const foot = artist => artist ? `<div class="ca-foot">🖌 ${esc(artist)}</div>` : '';

  // Ogni gioco: head (segno + tipo), line (statistiche brevi, sempre visibili), more (il resto, chiuso)
  const line = parts => `<div class="ca-line">${parts.filter(Boolean).join('<i>·</i>')}</div>`;
  const text = t => t ? `<p class="ca-text">${esc(t).replace(/\n/g, '<br>')}</p>` : '';
  function mtg(d) {
    const legal = MTG_FMT.filter(([k]) => d.leg[k]).map(([k, l]) => `<span class="ca-fmt ${d.leg[k] === 'legal' ? 'ok' : 'no'}">${d.leg[k] === 'legal' ? '✓' : '✗'} ${l}</span>`).join('');
    return {
      head: `<span class="ca-mana">${mana(d.mana) || ms('c')}</span><span class="ca-type">${esc(d.type)}</span>`,
      line: line([d.loyalty != null ? `Loyalty <b>${esc(d.loyalty)}</b>` : d.pt ? `<b>${esc(d.pt)}</b>` : '', `MV <b>${d.cmc}</b>`, d.leg.commander ? `${d.leg.commander === 'legal' ? '✓' : '✗'} Commander` : '']),
      more: `${d.kw.length ? `<div class="ca-kw">${d.kw.map(k => `<span>${esc(k)}</span>`).join('')}</div>` : ''}${text(d.text)}
        <div class="ca-row"><small>Colour identity</small><span class="ca-mana">${(d.ci.length ? d.ci : ['C']).map(c => ms(c.toLowerCase())).join('')}</span></div>
        ${legal ? `<div class="ca-fmts">${legal}</div>` : ''}${foot(d.artist)}`,
    };
  }
  function pkm(d) {
    const stage = { Basic: 'Basic', Stage1: 'Stage 1', Stage2: 'Stage 2' }[d.stage] || d.stage;
    const isMon = d.cat === 'Pokemon';
    const vs = l => l.length ? l.map(([t, v]) => `${pt(t)}${esc(v || '')}`).join(' ') : '';
    return {
      head: (isMon ? d.types.map(t => sign(PKM_TYPE[t] || ['•', '#888'], t)).join('') : `<span class="ca-sign" style="--c:#8b92a6">${esc(d.cat === 'Trainer' ? 'Trainer' : 'Energy')}</span>`)
        + `<span class="ca-type">${esc(isMon ? stage + (d.from ? ` · from ${d.from}` : '') : [d.trainer, d.energy].filter(Boolean).join(' · ') || d.cat)}</span>`,
      line: isMon ? line([d.hp ? `HP <b>${d.hp}</b>` : '', d.weak.length ? `Weak ${vs(d.weak)}` : '', d.retreat ? `Retreat ${'⭐'.repeat(d.retreat)}` : '']) : '',
      more: `${d.abilities.map(a => `<div class="ca-atk"><span class="ca-abil">Ability</span><b>${esc(a.name)}</b><p>${esc(a.text)}</p></div>`).join('')}
        ${d.attacks.map(a => `<div class="ca-atk"><span class="ca-cost">${a.cost.map(pt).join('') || '—'}</span><b>${esc(a.name)}</b><span class="ca-dmg">${esc(String(a.dmg))}</span>${a.text ? `<p>${esc(a.text)}</p>` : ''}</div>`).join('')}
        ${isMon && d.res.length ? `<div class="ca-row"><small>Resistance</small><span>${vs(d.res)}</span></div>` : ''}${isMon ? '' : text(d.text)}
        <div class="ca-foot">${d.reg ? `<span class="ca-reg">${esc(d.reg)}</span> Regulation · ` : ''}${d.artist ? '🖌 ' + esc(d.artist) : ''}</div>`,
    };
  }
  function ygo(d) {
    const monster = /Monster/.test(d.type || '');
    const kind = monster ? d.type.replace(/ Monster$/, '') : (d.type || '').replace(/ Card$/, '');
    const lvl = d.link ? `Link <b>${d.link}</b>` : d.level ? (d.frame === 'xyz' ? `Rank <b>${d.level}</b>` : `<b>${d.level}</b> ★`) : '';
    return {
      head: (monster ? sign(YGO_ATTR[d.attr] || ['•', '#888'], d.attr || '') : `<span class="ca-sign" style="--c:${d.frame === 'trap' ? '#b0457f' : '#1d9a8a'}">${esc(kind)}</span>`)
        + `<span class="ca-type">${esc(monster ? `${d.race} · ${kind}` : `${d.race} ${kind}`)}</span>`,
      line: monster ? line([lvl, d.atk != null ? `ATK <b>${d.atk}</b>` : '', !d.link && d.def != null ? `DEF <b>${d.def}</b>` : '', d.scale != null ? `Scale <b>${d.scale}</b>` : '']) : '',
      more: `${d.arch ? `<div class="ca-kw"><span>${esc(d.arch)}</span></div>` : ''}${text(d.text)}`,
    };
  }

  let token = 0;
  async function render(item) {
    const box = $('#item-attrs'), src = item?.type === 'carte' && source(item);
    const my = ++token;
    if (!src) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = '<p class="hint">Loading card details…</p>';
    try {
      const d = await get(src);
      if (my !== token) return;
      const v = ({ mtg, pkm, ygo })[src.g](d);
      box.innerHTML = `<div class="ca-head">${v.head}</div>${v.line}<details class="ca-more"><summary>More details</summary><div class="ca-body">${v.more}</div></details>`;
    } catch {
      if (my === token) box.innerHTML = '<p class="hint">Card details: not available offline yet, open the card again with a connection.</p>';
    }
  }
  return { render, source };
})();
