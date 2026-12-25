'use strict';

/* ===================== Attributi di gioco nella scheda della carta =====================
   Magic (Scryfall), Pokémon (TCGdex), Yu-Gi-Oh! (YGOPRODeck): colore/tipo/attributo, statistiche,
   attacchi o abilità, testo, formati, illustratore. L'id della carta si ricava dall'indirizzo
   dell'immagine automatica. I dati scaricati restano sul telefono (localStorage 'attrs:…'),
   fuori da backup e sincronizzazione: si possono sempre riscaricare. */

const CardAttrs = (() => {
  const mem = new Map();
  // Simboli dei tipi Pokémon: disegni originali (tondo colorato + figura), stesso colore e soggetto della carta. [lettera nei testi, colore, figura]
  const PKM_TYPE = {
    Grass: ['G', '#5cb646', '<path d="M18.6 5.2C11 4.8 5.7 7.9 5.9 13.2c0 1.3.4 2.4 1 3.3L5 19.2l1.5 1 1.9-2.5c5 2 9.8-2.6 10.2-12.5z"/><path d="M8.2 16.3 14.8 9.2" fill="none" stroke="var(--c)" stroke-width="1.2" stroke-linecap="round"/>'],
    Fire: ['R', '#ee5a34', '<path fill-rule="evenodd" d="M12.2 3c.8 3.2-3.7 5.1-5 8.5C5.7 15.7 8.1 20.3 12 20.3s6.8-3.7 5.5-7.8c-.5-1.7-1.6-2.7-1.9-4.3-1 .6-1.7 1.7-1.7 3C12.6 9 13.9 5.7 12.2 3zM12 18.5c-1.7 0-2.6-1.1-2.4-2.6.2-1.3 1.5-2 1.9-3.5 1.6 1 2.9 2.3 2.9 3.7s-1 2.4-2.4 2.4z"/>'],
    Water: ['W', '#4aa8e8', '<path fill-rule="evenodd" d="M12 3.4c2.7 4 5.6 7 5.6 10.7a5.6 5.6 0 0 1-11.2 0C6.4 10.4 9.3 7.4 12 3.4zM8.5 13.8c0 2.3 1.4 3.7 3.3 3.9v-1.3c-1.2-.2-2-1.1-2-2.6z"/>'],
    Lightning: ['L', '#f7cf2e', '<path d="M14.2 3 6 13.3h4.6L9 21l9-11.3h-4.9z"/>'],
    Psychic: ['P', '#b070cf', '<path fill-rule="evenodd" d="M3 12c2.4-4 5.5-5.9 9-5.9s6.6 1.9 9 5.9c-2.4 4-5.5 5.9-9 5.9S5.4 16 3 12zm9-4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/><circle cx="12" cy="12" r="2.2"/>'],
    Fighting: ['F', '#d0753c', '<rect x="5.6" y="6.3" width="2.8" height="6.4" rx="1.3"/><rect x="8.9" y="5.6" width="2.8" height="7" rx="1.3"/><rect x="12.2" y="5.6" width="2.8" height="7" rx="1.3"/><rect x="15.5" y="6.3" width="2.8" height="6.4" rx="1.3"/><path d="M5.6 13.4h7.3c1.6 0 1.6 2.2 0 2.2H9.8v.9h3.3c2.3 0 3-1.9 2.2-3.1h3v1.7c0 2.7-1.9 4.3-4.3 4.3h-4c-2.7 0-4.4-1.7-4.4-4.3z"/>'],
    Darkness: ['D', '#6493a1', '<path transform="translate(0 -1) rotate(90 12 13)" d="M5 5.5C1.5 11.2 4.3 20.6 12 20.6S22.5 11.2 19 5.5C18.7 9.7 16 12.2 12 12.2S5.3 9.7 5 5.5z"/>'],
    Metal: ['M', '#a3b1bb', '<path fill-rule="evenodd" d="m12 3.5 7.4 4.25v8.5L12 20.5l-7.4-4.25v-8.5zm0 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/>'],
    Fairy: ['Y', '#e87fb4', '<path d="M10.6 4c1 4.8 2.4 6.2 7.2 7.2-4.8 1-6.2 2.4-7.2 7.2-1-4.8-2.4-6.2-7.2-7.2 4.8-1 6.2-2.4 7.2-7.2zM17.5 14.2c.5 2.1 1.1 2.7 3.2 3.2-2.1.5-2.7 1.1-3.2 3.2-.5-2.1-1.1-2.7-3.2-3.2 2.1-.5 2.7-1.1 3.2-3.2z"/>'],
    Dragon: ['N', '#b9a13c', '<path fill-rule="evenodd" d="M18.8 4.2C13.5 1.7 3.6 4.2 3.6 12.3 3.6 18 8.3 21 13.2 20.6 15.5 20.4 17.5 19.6 19 18.5L20.8 16.8 17.8 13.6 14.3 12.2 15.2 8.3 11.7 11.3 9.3 10 9.9 12.8C8.7 12.6 8 11.7 8 10.3 8 6.5 13 4 18.8 4.2zM13.7 14.7 16.5 16.3 13.4 16.6z"/>'],
    Colorless: ['C', '#dcd9d2', '<path d="M12.0 2.2 13.8 8.8 20.5 7.1 15.7 12.0 20.5 16.9 13.8 15.2 12.0 21.8 10.2 15.2 3.5 16.9 8.3 12.0 3.5 7.1 10.1 8.8z"/>'],
  };
  const PKM_LETTER = Object.fromEntries(Object.entries(PKM_TYPE).map(([t, [l]]) => [l, t]));
  // Attributi Yu-Gi-Oh!: come sulla carta, il carattere giapponese nel tondo del suo colore
  const YGO_ATTR = { DARK: ['闇', '#7d4fb8'], LIGHT: ['光', '#b8961f'], FIRE: ['炎', '#d8442b'], WATER: ['水', '#2f86d0'], EARTH: ['地', '#6f5a45'], WIND: ['風', '#3b9a55'], DIVINE: ['神', '#b58a1c'], SPELL: ['魔', '#1d9a8a'], TRAP: ['罠', '#b0457f'] };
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
  // Magic: il font Mana (vendor/mana). Simbolo sconosciuto (carte-scherzo): resta scritto tra graffe
  const MS = { T: 'tap', Q: 'untap', E: 'energy', A: 'acorn', PW: 'planeswalker', CHAOS: 'chaos', TK: 'tk', '∞': 'infinity', '½': '1-2', P: 'p' };
  const MS_NAME = { T: 'Tap', Q: 'Untap', E: 'Energy', W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green', C: 'Colorless', S: 'Snow', P: 'Phyrexian' };
  const NO_DISC = new Set(['E', 'A', 'PW', 'CHAOS', 'TK', 'P']), NO_MS = new Set(['HW', 'HR', 'C/P']);
  const ms = s => { s = String(s).toUpperCase(); return NO_MS.has(s) ? `{${s}}` : `<i class="ms ms-${MS[s] || s.toLowerCase().replace(/\//g, '')}${NO_DISC.has(s) ? '' : ' ms-cost'}" role="img" aria-label="${MS_NAME[s] || s}"></i>`; };
  const mana = cost => String(cost || '').replace(/\{([^}]{1,6})\}/g, (_, s) => ms(s));
  // abilità dei planeswalker: "+1:", "−2:", "0:" a inizio riga diventano lo scudo con la fedeltà
  const loyal = t => t.replace(/^([+\u2212-]?)(\d+|X):/gm, (m, g, n) => `<i class="ms ms-loyalty-${g === '+' ? 'up' : g ? 'down' : 'zero'} ms-loyalty-${n.toLowerCase()}" role="img" aria-label="${g}${n}"></i>:`);
  const ic = t => { const p = PKM_TYPE[t]; return p ? `<svg class="ca-ic" viewBox="0 0 24 24" style="--c:${p[1]}" role="img" aria-label="${t}"><circle cx="12" cy="12" r="12" fill="var(--c)"/><g transform="translate(12 12) scale(.86) translate(-12 -12)">${p[2]}</g></svg>` : esc(t || '•'); };
  const energy = t => t.replace(/\{([A-Z])\}/g, (m, l) => PKM_LETTER[l] ? ic(PKM_LETTER[l]) : m);
  const attr = a => `<span class="ca-kan" lang="ja" style="--c:${YGO_ATTR[a][1]}" role="img" aria-label="${a}">${YGO_ATTR[a][0]}</span>`;
  const STAR5 = '<path d="m12 3.5 2.5 5.6 6.1.6-4.6 4.1 1.3 6L12 16.7l-5.3 3.1 1.3-6-4.6-4.1 6.1-.6z"/>';   // livelli e ranghi Yu-Gi-Oh!
  const star = xyz => `<svg class="ca-ic star" viewBox="0 0 24 24" style="--c:${xyz ? '#2b2b33' : '#d8442b'}" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="var(--c)"/>${STAR5}</svg>`;
  const sign = (icon, col, label) => `<span class="ca-sign" style="--c:${col}">${icon}${esc(label)}</span>`;
  const foot = artist => artist ? `<div class="ca-foot">🖌 ${esc(artist)}</div>` : '';

  // Ogni gioco: head (segno + tipo), line (statistiche brevi, sempre visibili), more (il resto, chiuso)
  const line = parts => `<div class="ca-line">${parts.filter(Boolean).map(p => `<span>${p}</span>`).join('<i>·</i>')}</div>`;
  const text = (t, symbols = x => x) => t ? `<p class="ca-text">${symbols(esc(t)).replace(/\n/g, '<br>')}</p>` : '';
  function mtg(d) {
    const legal = MTG_FMT.filter(([k]) => d.leg[k]).map(([k, l]) => `<span class="ca-fmt ${d.leg[k] === 'legal' ? 'ok' : 'no'}">${d.leg[k] === 'legal' ? '✓' : '✗'} ${l}</span>`).join('');
    return {
      head: `${d.mana ? `<span class="ca-mana">${mana(d.mana)}</span>` : ''}<span class="ca-type">${esc(d.type)}</span>`,
      line: line([d.loyalty != null ? `Loyalty <b>${esc(d.loyalty)}</b>` : d.pt ? `<b>${esc(d.pt)}</b>` : '', `MV <b>${d.cmc}</b>`, d.leg.commander ? `${d.leg.commander === 'legal' ? '✓' : '✗'} Commander` : '']),
      more: `${d.kw.length ? `<div class="ca-kw">${d.kw.map(k => `<span>${esc(k)}</span>`).join('')}</div>` : ''}${text(d.text, t => mana(loyal(t)))}
        <div class="ca-row"><small>Colour identity</small><span class="ca-mana">${(d.ci.length ? d.ci : ['C']).map(c => ms(c)).join('')}</span></div>
        ${legal ? `<div class="ca-fmts">${legal}</div>` : ''}${foot(d.artist)}`,
    };
  }
  function pkm(d) {
    const stage = { Basic: 'Basic', Stage1: 'Stage 1', Stage2: 'Stage 2' }[d.stage] || d.stage;
    const isMon = d.cat === 'Pokemon';
    const vs = l => l.length ? l.map(([t, v]) => `${ic(t)}${esc(v || '')}`).join(' ') : '';
    return {
      head: (isMon ? d.types.map(t => sign(ic(t), PKM_TYPE[t]?.[1] || '#888', t)).join('') : `<span class="ca-sign" style="--c:#8b92a6">${esc(d.cat === 'Trainer' ? 'Trainer' : 'Energy')}</span>`)
        + `<span class="ca-type">${esc(isMon ? stage + (d.from ? ` · from ${d.from}` : '') : [d.trainer, d.energy].filter(Boolean).join(' · ') || d.cat)}</span>`,
      line: isMon ? line([d.hp ? `HP <b>${d.hp}</b>` : '', d.weak.length ? `Weak ${vs(d.weak)}` : '', d.retreat ? `Retreat ${ic('Colorless').repeat(d.retreat)}` : '']) : '',
      more: `${d.abilities.map(a => `<div class="ca-atk"><span class="ca-abil">Ability</span><b>${esc(a.name)}</b><p>${energy(esc(a.text || ''))}</p></div>`).join('')}
        ${d.attacks.map(a => `<div class="ca-atk"><span class="ca-cost">${a.cost.map(ic).join('') || '—'}</span><b>${esc(a.name)}</b><span class="ca-dmg">${esc(String(a.dmg))}</span>${a.text ? `<p>${energy(esc(a.text || ''))}</p>` : ''}</div>`).join('')}
        ${isMon && d.res.length ? `<div class="ca-row"><small>Resistance</small><span>${vs(d.res)}</span></div>` : ''}${isMon ? '' : text(d.text, energy)}
        <div class="ca-foot">${d.reg ? `<span class="ca-reg">${esc(d.reg)}</span> Regulation · ` : ''}${d.artist ? '🖌 ' + esc(d.artist) : ''}</div>`,
    };
  }
  function ygo(d) {
    const monster = /Monster/.test(d.type || '');
    const kind = monster ? d.type.replace(/ Monster$/, '') : (d.type || '').replace(/ Card$/, '');
    const lvl = d.link ? `Link <b>${d.link}</b>` : d.level ? (d.frame === 'xyz' ? `${star(true)}Rank <b>${d.level}</b>` : `${star()}<b>${d.level}</b>`) : '';
    return {
      head: (monster ? YGO_ATTR[d.attr] ? sign(attr(d.attr), YGO_ATTR[d.attr][1], d.attr) : sign('', '#888', d.attr || '') : ['SPELL', 'TRAP'].filter(k => k === String(d.frame).toUpperCase()).map(k => sign(attr(k), YGO_ATTR[k][1], kind)).join('') || sign('', '#888', kind))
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
