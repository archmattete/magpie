'use strict';

/* ===================== 🔎 Ricerca online quando aggiungi un oggetto =====================
   Scrivi un nome (o ISBN / codice a barre), scegli il risultato e MAGPIE compila la scheda.
   - Carte:      Scryfall (Magic), TCGdex (Pokémon), YGOPRODeck (Yu-Gi-Oh!), OPTCG (One Piece) → poi la stampa esatta
   - Libri, fumetti, manga: Google Books (se la quota gratuita è finita: Open Library); manga anche AniList (la serie)
   - Musica:     MusicBrainz + copertine da Cover Art Archive
   - Film:       TMDB      ┐ tramite la funzione Supabase "lookup":
   - Giochi:     BoardGameGeek ┘ le chiavi restano nei segreti di Supabase
   Usa lo stato e le funzioni di app.js (form, showPhoto, pendingPhoto…). */

const BGG_BADGE = (href = 'https://boardgamegeek.com') => `<a class="bgg-badge" href="${href}" target="_blank" rel="noopener" title="BoardGameGeek"><img src="powered-by-bgg.svg" alt="Powered by BGG"></a>`;
const Lookup = (() => {
  const FN = `${SUPA_URL}/functions/v1/lookup`;
  const enc = encodeURIComponent;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const form = () => $('#item-form');
  const type = () => form().type.value;
  const GAMES = [['Magic', 'magic', 'Scryfall'], ['Pokémon', 'pokemon', 'TCGdex'], ['Yu-Gi-Oh!', 'yugioh', 'YGOPRODeck'], ['One Piece', 'onepiece', 'OPTCG']];
  const SRC = {
    libri: '<b>Google Books</b> + <b>Open Library</b> · 📷 cover, ▦ barcode, name, author or ISBN',
    fumetti: '<b>Google Books</b> + <b>Open Library</b> · 📷 cover, ▦ barcode, series, title or ISBN',
    manga: '<b>Google Books</b> (volumes) + <b>AniList</b> (series) · 📷 cover, ▦ barcode, name or ISBN',
    musica: '<b>MusicBrainz</b> · covers from <b>Cover Art Archive</b> · album, artist or barcode',
    film: '<b>TMDB</b> · 📷 cover, ▦ barcode or film title',
    giochi: `<b>BoardGameGeek</b> · 📷 box, ▦ barcode or game name ${BGG_BADGE()}`,
    videogiochi: '<b>IGDB</b> · 📷 cover, ▦ barcode or game name',
    riviste: '▦ barcode or ISSN → <b>your magazines</b> · ISBN → <b>Google Books</b> + <b>Open Library</b> · or the magazine name',
  };
  const LANG = { en: 'English', it: 'Italian', fr: 'French', de: 'German', es: 'Spanish', ja: 'Japanese', pt: 'Portuguese', nl: 'Dutch', zh: 'Chinese', ko: 'Korean',
    eng: 'English', ita: 'Italian', fre: 'French', fra: 'French', ger: 'German', deu: 'German', spa: 'Spanish', jpn: 'Japanese', por: 'Portuguese', dut: 'Dutch', chi: 'Chinese', kor: 'Korean' };
  let cv = null, prevImg = null, editMode = false;   // "Change cover"
  let edState = null, lastPhoto = '', typeTimer = null, gbKey = null, gbBusy = false, readBox = '', extra = null, tok = 0, results = [], cardState = null, filledFrom = '', game = 'magic', lastQ = '';

  /* ---------- Utilità ---------- */
  async function getJSON(url, opts) {
    const r = await fetch(url, { headers: { Accept: 'application/json' }, ...opts });
    if (r.status === 404) return null;
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
    return r.json();
  }
  async function proxy(src, path, params) {
    if (!Sync.user()) throw new Error('signin');
    const r = await fetch(`${FN}?${new URLSearchParams({ src, path, ...params })}`, { headers: { apikey: SUPA_KEY, Authorization: `Bearer ${await Sync.token()}` } });
    if (r.status === 404 && !r.headers.get('content-type')?.includes('xml')) { const t = await r.text(); if (/not found|NOT_FOUND|Requested function/i.test(t)) throw new Error('nofn'); return null; }
    if (r.status === 503) throw new Error('nokey');
    if (r.status === 403) throw new Error('forbidden');
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r;
  }
  const errText = (e, what) => ({
    signin: `Sign in to Sync (menu) first: ${what} search goes through your MAGPIE account.`,
    nofn: 'The "lookup" function is not on Supabase yet (setup steps in the chat).',
    nokey: `${what} need a free key saved in Supabase (setup steps in the chat).`,
    forbidden: 'This MAGPIE account is not the one in MAGPIE_OWNER.',
  }[e.message] || (/^MusicBrainz/.test(e.message) ? e.message : `Search failed (${e.message}).`));
  const yearOf = d => String(d || '').match(/\d{4}/)?.[0] || '';
  const country = c => { if (!c) return ''; if (c === 'XE') return 'Europe'; if (c === 'XW') return 'Worldwide'; try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(c); } catch { return c; } };
  // "One Piece. Vol. 100" → { series: "One Piece", issue: "100" }
  function splitIssue(t) {
    const s = String(t || '');
    let m = s.match(/^(.*?)[\s.,:\-–]*(?:vol(?:ume)?\.?|n\.|nr\.?|no\.|#|tomo|book)\s*(\d+)\b/i) || s.match(/^(.*\D)\s+(\d{1,4})$/);
    return m ? { series: m[1].trim().replace(/[.,:\-–]$/, '').trim(), issue: m[2] } : { series: s, issue: '' };
  }
  const placeholder = (t, sq) => `<div class="lk-ph${sq ? ' sq' : ''}">${esc(String(t || '').slice(0, 28))}</div>`;
  // copertina; se non si carica diventa un riquadro con il titolo
  const thumb = (src, t, sq) => src ? `<img class="lk-cv${sq ? ' sq' : ''}" src="${esc(src)}" alt="${esc(String(t || '').slice(0, 28))}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'lk-ph${sq ? ' sq' : ''}',textContent:this.alt}))">` : placeholder(t, sq);
  // l'immagine esiste davvero? (Cover Art Archive risponde 404 quando manca)
  const imgOK = src => new Promise(res => { if (!src) return res(false); const i = new Image(); i.onload = () => res(i.naturalWidth > 1); i.onerror = () => res(false); i.src = src; setTimeout(() => res(false), 8000); });

  /* ---------- Libri, fumetti, manga ---------- */
  function bookData(o, kind) {
    const f = {};
    if (kind === 'libri') Object.assign(f, { author: o.authors, publisher: o.publisher, year: o.year, isbn: o.isbn, language: o.lang, pages: o.pages });
    else {
      const si = splitIssue(o.title);
      Object.assign(f, { series: si.series, issue: si.issue, publisher: o.publisher, author: o.authors, year: o.year });
      if (kind === 'manga') Object.assign(f, { language: o.lang, isbn: o.isbn }); else f.barcode = o.isbn;
    }
    return { title: o.title, fields: f, img: o.big || o.img, src: o.src };
  }
  function fromGoogle(v) {
    const i = v.volumeInfo || {};
    const ids = i.industryIdentifiers || [];
    const isbn = (ids.find(x => x.type === 'ISBN_13') || ids.find(x => x.type === 'ISBN_10'))?.identifier || '';
    const img = i.imageLinks?.thumbnail?.replace(/^http:/, 'https:').replace('&edge=curl', '') || '';
    return { title: [i.title, i.subtitle && i.title.length < 30 ? i.subtitle : ''].filter(Boolean).join(': '), authors: (i.authors || []).join(', '), publisher: i.publisher || '',
      year: yearOf(i.publishedDate), lang: LANG[i.language] || i.language || '', pages: i.pageCount || '', isbn, img, big: img, src: 'Google Books',
      kind: i.printType === 'MAGAZINE' ? 'magazine' : '' };
  }
  async function googleBooks(q) {
    const digits = q.replace(/[-\s]/g, '');
    const query = /^(\d{9}[\dX]|\d{13})$/i.test(digits) ? `isbn:${digits}` : q;
    const params = { q: query, maxResults: '20', printType: 'books' };
    const direct = () => fetch(`https://www.googleapis.com/books/v1/volumes?${new URLSearchParams(params)}`).catch(() => null);
    const busy = r => !r || r.status === 429 || r.status === 403;
    // senza chiave Google Books ha un limite giornaliero condiviso da tutti, quasi sempre finito:
    // con l'account MAGPIE si usa la chiave salvata in Supabase (funzione "lookup"); se non c'è, si prova direttamente
    let r = null;
    if (Sync.user() && gbKey !== false) {
      r = await proxy('gbooks', 'volumes', params).catch(e => { if (['nofn', 'nokey', 'forbidden'].includes(e.message)) gbKey = false; return null; });
      if (r) gbKey = true;
    }
    if (!r || !r.ok) { r = await direct(); if (busy(r)) { await sleep(900); r = await direct(); } }
    if (busy(r)) gbBusy = true;
    if (!r || !r.ok) return null;
    const j = await r.json();
    return (j.items || []).map(fromGoogle);
  }
  async function olEdition(isbn) {
    const e = await getJSON(`https://openlibrary.org/isbn/${isbn}.json`).catch(() => null);
    if (!e?.title) return [];
    const authors = (await Promise.all((e.authors || []).slice(0, 3).map(a => getJSON(`https://openlibrary.org${a.key}.json`).then(x => x?.name).catch(() => null)))).filter(Boolean);
    const img = e.covers?.[0] > 0 ? `https://covers.openlibrary.org/b/id/${e.covers[0]}-M.jpg` : '';
    return [{ title: [e.title, e.subtitle].filter(Boolean).join(': '), authors: authors.join(', '), publisher: (e.publishers || [])[0] || '', year: yearOf(e.publish_date),
      lang: LANG[(e.languages?.[0]?.key || '').split('/').pop()] || '', pages: e.number_of_pages || '', isbn, img, big: img.replace('-M.jpg', '-L.jpg'), src: 'Open Library' }];
  }
  async function openLibrary(q) {
    const digits = q.replace(/[-\s]/g, '');
    const isIsbn = /^(\d{9}[\dX]|\d{13})$/i.test(digits);
    if (isIsbn) {
      const l = await openLibrarySearch(q, digits, true);
      return l.length ? l : olEdition(digits);
    }
    return openLibrarySearch(q, digits, false);
  }
  async function openLibrarySearch(q, digits, isIsbn) {
    const j = await getJSON(`https://openlibrary.org/search.json?${isIsbn ? `isbn=${digits}` : `q=${enc(q)}`}&limit=20&fields=key,title,author_name,first_publish_year,publisher,isbn,cover_i,language,number_of_pages_median`);
    return (j?.docs || []).map(d => {
      const isbn = isIsbn ? digits : (d.isbn || []).find(x => x.length === 13) || (d.isbn || [])[0] || '';
      const img = d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : '';
      return { title: d.title, authors: (d.author_name || []).slice(0, 3).join(', '), publisher: (d.publisher || [])[0] || '', year: d.first_publish_year || '',
        lang: LANG[(d.language || [])[0]] || '', pages: d.number_of_pages_median || '', isbn, img, big: img.replace('-M.jpg', '-L.jpg'), src: 'Open Library' };
    });
  }
  async function aniList(q) {
    const query = `query($s:String){Page(perPage:6){media(search:$s,type:MANGA,sort:SEARCH_MATCH){title{romaji english} startDate{year} volumes coverImage{large medium} staff(perPage:4,sort:RELEVANCE){edges{role node{name{full}}}}}}}`;
    const j = await fetch('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query, variables: { s: q } }) })
      .then(r => r.ok ? r.json() : null).catch(() => null);
    return (j?.data?.Page?.media || []).map(m => {
      const name = m.title.english || m.title.romaji;
      const staff = (m.staff?.edges || []).filter(e => /story|art|original/i.test(e.role)).map(e => e.node.name.full);
      return { row: { img: m.coverImage?.medium, title: name, sub: [m.title.english && m.title.romaji !== m.title.english ? m.title.romaji : '', [...new Set(staff)].join(', '), m.startDate?.year, m.volumes ? `${m.volumes} volumes` : ''].filter(Boolean).join(' · ') },
        data: { title: name, fields: { series: name, author: [...new Set(staff)].join(', '), year: m.startDate?.year || '' }, img: m.coverImage?.large, src: 'AniList', focus: 'f_issue' } };
    });
  }
  const bookRow = (o, kind) => ({ row: { img: o.img, title: o.title, sub: [[o.authors, o.publisher, o.year].filter(Boolean).join(' · '), [o.lang, o.pages ? `${o.pages} pages` : '', o.isbn ? `ISBN ${o.isbn}` : ''].filter(Boolean).join(' · ')].filter(Boolean).join('<br>') }, data: bookData(o, kind), book: o, kind });
  async function bookList(q) {
    gbBusy = false;
    let list = await googleBooks(q).catch(() => null);
    let src = 'Google Books';
    if (!list || !list.length) { list = await openLibrary(q).catch(() => []) || []; src = 'Open Library'; }
    return { list, src };
  }
  const busyNote = () => gbBusy ? (Sync.user() ? 'Google Books is busy (the free shared limit is used up): add your free Google Books key in Supabase to fix it.' : 'Google Books is busy right now: sign in to Sync to use your own key.') : '';
  async function searchBooks(q, kind) {
    const { list, src } = await bookList(q);
    const out = list.map(o => bookRow(o, kind));
    const digits = q.replace(/[-\s]/g, '');
    if (!list.length && isISBN(digits)) return { list: [], note: `ISBN ${digits} isn't in ${gbBusy ? 'Open Library (and Google Books is busy)' : 'Google Books or Open Library'}: it's saved in the card. Type the title to find the book and pick your edition.` };
    if (kind === 'manga') {
      const an = await aniList(q);
      if (an.length) out.push({ head: 'Series · AniList' }, ...an);
    }
    return { list: out, note: src === 'Open Library' && list.length && gbBusy ? `From Open Library. ${busyNote()}` : '' };
  }

  /* ---------- Musica: MusicBrainz ---------- */
  // MusicBrainz accetta circa una richiesta al secondo: le mette in fila e, se risponde 503 (occupato), riprova
  let mbLast = 0;
  async function mbJSON(url) {
    for (let k = 0; ; k++) {
      const wait = mbLast + 1100 - Date.now();
      mbLast = Math.max(Date.now(), mbLast + 1100);
      if (wait > 0) await sleep(wait);
      try { return await getJSON(url); }
      catch (e) { if (e.status !== 503 || k >= 3) throw e.status === 503 ? new Error('MusicBrainz is busy right now: try again in a few seconds') : e; await sleep(1200 * (k + 1)); }
    }
  }
  const luc = s => s.replace(/([+\-&|!(){}[\]^"~*?:\\/])/g, '\\$1');
  function mbFormat(media) {
    const f = (media || []).map(m => m.format || '');
    if (!f.length) return '';
    if (f.length > 2) return 'Box set';
    const a = f[0];
    if (/7"/.test(a)) return 'Vinyl 7" · 45';
    if (/vinyl|12"|10"/i.test(a)) return 'Vinyl LP · 33⅓';
    if (/cd/i.test(a)) return 'CD';
    if (/cassette/i.test(a)) return 'Cassette';
    if (/digital/i.test(a)) return 'Digital · other';
    return 'Other';
  }
  async function searchMusic(q) {
    const digits = q.replace(/\s/g, '');
    // ogni parola può essere nel titolo o nell'artista: "currents tame impala" trova Currents di Tame Impala
    const words = q.toLowerCase().split(/\s+/).map(w => w.replace(/[^\p{L}\p{N}'’]/gu, '')).filter(Boolean);
    const query = /^\d{8,14}$/.test(digits) ? `barcode:${digits}`
      : words.map(w => `(release:${luc(w)} OR artist:${luc(w)} OR releasegroup:${luc(w)})`).join(' AND ');
    const j = await mbJSON(`https://musicbrainz.org/ws/2/release/?query=${enc(query)}&fmt=json&limit=25`);
    return { list: (j?.releases || []).map(r => mbRelease(r)) };
  }
  function mbRelease(r, rgId) {
    const artist = (r['artist-credit'] || []).map(a => (a.name || a.artist?.name || '') + (a.joinphrase || '')).join('').trim();
    const li = (r['label-info'] || [])[0] || {};
    const fmt = mbFormat(r.media), yr = yearOf(r.date);
    const label = li.label?.name || '', cat = li['catalog-number'] && li['catalog-number'] !== '[none]' ? li['catalog-number'] : '';
    const rg = rgId || r['release-group']?.id;
    return { row: { img: `https://coverartarchive.org/release/${r.id}/front-250`, sq: true, title: `${r.title} · ${artist}`,
        sub: [(r.media || []).map(m => m.format).filter(Boolean).join(' + ') || fmt, yr, country(r.country), [label, cat].filter(Boolean).join(' '), r.disambiguation].filter(Boolean).join(' · ') },
      data: { title: r.title, fields: { artist, year: yr, format: fmt, label, catno: cat, pressing: country(r.country), barcode: r.barcode || '' }, src: 'MusicBrainz',
        imgCheck: [`https://coverartarchive.org/release/${r.id}/front-500`, rg ? `https://coverartarchive.org/release-group/${rg}/front-500` : ''] },
      rel: r, art: !!r['cover-art-archive']?.front, label, cat, yr };
  }

  /* ---------- Film: TMDB (tramite Supabase) ---------- */
  async function searchMovies(q) {
    const r = await proxy('tmdb', 'search/movie', { query: q, include_adult: 'false' });
    const j = r ? await r.json() : { results: [] };
    return { list: (j.results || []).slice(0, 20).map(m => ({
      row: { img: m.poster_path ? `https://image.tmdb.org/t/p/w154${m.poster_path}` : '', title: m.title, sub: [yearOf(m.release_date), m.original_title !== m.title ? m.original_title : ''].filter(Boolean).join(' · ') },
      data: { title: m.title, fields: { year: yearOf(m.release_date) }, img: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : '', src: 'TMDB',
        more: async () => {
          const d = await (await proxy('tmdb', `movie/${m.id}`, { append_to_response: 'credits' })).json();
          return { director: (d.credits?.crew || []).filter(c => c.job === 'Director').map(c => c.name).join(', '), duration: d.runtime || '' };
        } } })) };
  }

  /* ---------- Videogiochi: IGDB (tramite Supabase) ---------- */
  const IGDB_PLAT = { 'PC (Microsoft Windows)': 'PC', 'PlayStation Portable': 'PSP', 'PlayStation Vita': 'PS Vita', 'Nintendo GameCube': 'GameCube',
    'Super Nintendo Entertainment System': 'SNES', 'Nintendo Entertainment System': 'NES', 'Sega Mega Drive/Genesis': 'Mega Drive', 'Sega Saturn': 'Saturn', 'Sega Dreamcast': 'Dreamcast' };
  const vgPlat = n => { const v = IGDB_PLAT[n] || n; return TYPES.videogiochi.fields.find(f => f.key === 'platform').options.includes(v) ? v : ''; };
  const igdbImg = (id, sz) => id ? `https://images.igdb.com/igdb/image/upload/t_${sz}/${id}.jpg` : '';
  const yearOfTs = t => t ? String(new Date(t * 1000).getUTCFullYear()) : '';
  // regioni IGDB → campo Region di MAGPIE
  const IGDB_REGION = { europe: 'PAL', australia: 'PAL', new_zealand: 'PAL', north_america: 'NTSC-U (USA)', japan: 'NTSC-J (Japan)' };
  const IGDB_REGION_OLD = { 1: 'europe', 2: 'north_america', 3: 'australia', 4: 'new_zealand', 5: 'japan', 6: 'china', 7: 'asia', 8: 'worldwide', 9: 'korea', 10: 'brazil' };
  const REGION_NAME = { europe: 'Europe', north_america: 'North America', australia: 'Australia', new_zealand: 'New Zealand', japan: 'Japan', china: 'China', asia: 'Asia', worldwide: 'Worldwide', korea: 'Korea', brazil: 'Brazil' };
  const regKey = r => { const k = String(r || '').toLowerCase().replace(/[\s-]+/g, '_'); return REGION_NAME[k] ? k : ''; };
  const names = l => (l || []).map(x => x?.name).filter(Boolean);
  async function igdb(p) { const r = await proxy('igdb', 'games', p); const j = r ? await r.json() : []; return Array.isArray(j) ? j : []; }
  async function searchVideoGames(q) {
    const list = await igdb({ q });
    return { list: list.slice(0, 20).map(g => {
      const plats = (g.platforms || []).map(p => IGDB_PLAT[p.name] || p.name);
      const known = [...new Set((g.platforms || []).map(p => vgPlat(p.name)).filter(Boolean))];
      const cos = g.involved_companies || [];
      const dev = cos.filter(c => c.developer).map(c => c.company?.name).filter(Boolean).slice(0, 2).join(', ');
      const pub = cos.filter(c => c.publisher).map(c => c.company?.name).filter(Boolean)[0] || '';
      const yr = yearOfTs(g.first_release_date);
      const rating = g.total_rating && (g.total_rating_count || 0) >= 3 ? String(Math.round(g.total_rating)) : '';
      const fields = { developer: dev, publisher: pub, year: yr, kind: 'Game', rating,
        series: names(g.franchises)[0] || names(g.collections)[0] || '',
        modes: names(g.game_modes).join(', '), genres: [...new Set([...names(g.genres), ...names(g.themes)])].join(', '),
        description: String(g.summary || '').trim() };
      // una sola piattaforma: la mette; altrimenti tiene quella che hai già scelto se il gioco esiste anche lì
      const cur = form().elements.f_platform?.value;
      if (known.length === 1) fields.platform = known[0]; else if (cur && known.includes(cur)) fields.platform = cur;
      const url = /^https:\/\/www\.igdb\.com\//.test(g.url || '') ? g.url : undefined;
      return { row: { img: igdbImg(g.cover?.image_id, 'cover_small'), title: g.name, sub: [yr, plats.slice(0, 4).join(', ') + (plats.length > 4 ? '…' : ''), rating ? `★ ${rating}` : ''].filter(Boolean).join(' · ') },
        igdb: String(g.id || ''), cover: g.cover?.image_id || '',
        data: { title: g.name, fields, img: igdbImg(g.cover?.image_id, 'cover_big'), src: 'IGDB', extra: { igdbId: g.id ? String(g.id) : undefined, igdbUrl: url } } };
    }) };
  }
  // dettagli di un gioco: uscite (piattaforma, regione, data), copertine per regione, artwork, classificazione per età
  async function igdbGame(id) {
    const g = (await igdb({ id }))[0];
    if (!g) return null;
    const locCover = {};
    for (const l of g.game_localizations || []) { const k = regKey(l.region?.name); if (k && l.cover?.image_id && !locCover[k]) locCover[k] = l.cover.image_id; }
    const seen = new Set();
    const releases = (g.release_dates || []).map(r => {
      const reg = regKey(r.release_region?.region) || IGDB_REGION_OLD[r.region] || '';
      return { plat: r.platform?.name || '', reg, year: yearOfTs(r.date), date: r.date || 9e12 };
    }).filter(r => r.plat).sort((a, b) => a.date - b.date).filter(r => { const k = r.plat + '|' + r.reg; if (seen.has(k)) return false; seen.add(k); return true; });
    const ages = (g.age_ratings || []).map(a => ({ org: a.organization?.name || '', r: String(a.rating_category?.rating || '') })).filter(a => a.org && a.r);
    const pegi = ages.find(a => /pegi/i.test(a.org)) || ages.find(a => /esrb/i.test(a.org));
    const age = pegi ? (pegi.r.toUpperCase().startsWith(pegi.org.toUpperCase()) ? pegi.r : `${pegi.org} ${pegi.r}`) : '';
    return { releases, locCover, age, artworks: (g.artworks || []).map(a => a.image_id).filter(Boolean) };
  }
  let rState = null;
  async function openReleases(r) {
    const my = ++tok;
    rState = { r, list: null, sel: 'base', age: '' };
    renderReleases();
    const det = await igdbGame(r.igdb).catch(() => null);
    if (my !== tok || rState?.r !== r) return;
    if (!det?.releases.length) { rState = null; await fill(withAge(r.data, det?.age)); return; }
    const f = form().elements, curPlat = f.f_platform?.value, curReg = f.f_region?.value;
    const list = det.releases.map(x => ({ ...x, platform: vgPlat(x.plat) || IGDB_PLAT[x.plat] || x.plat, region: IGDB_REGION[x.reg] || '', cover: det.locCover[x.reg] || r.cover }));
    // prima la piattaforma che hai già scelto, poi l'Europa
    const rank = x => (curPlat && x.platform === curPlat ? 0 : 2) + (curReg ? (x.region === curReg ? 0 : 1) : x.reg === 'europe' ? 0 : 1);
    list.sort((a, b) => rank(a) - rank(b) || a.date - b.date);
    rState.list = list.slice(0, 30); rState.age = det.age;
    renderReleases();
  }
  const withAge = (d, age) => (age ? { ...d, fields: { ...d.fields, age } } : d);
  function renderReleases() {
    const s = rState, d = s.r.data;
    const res = $('#lk-res');
    const head = `<div class="lk-chosen">${s.r.row.img ? `<img src="${esc(s.r.row.img)}" alt="">` : placeholder(d.title)}<div><b>${esc(d.title)}</b><small>${esc([d.fields.year, s.list ? `${s.list.length} release${s.list.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · '))}</small></div><button type="button" class="btn sm" data-lk="rback">‹ Other games</button></div>`;
    if (!s.list) { res.innerHTML = readBox + head + '<p class="hint">Looking for the releases on IGDB…</p>'; return; }
    const tile = (k, img, t, sub) => `<button type="button" class="lk-pt lk-ed${s.sel === k ? ' on' : ''}" data-lkrel="${k}">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : placeholder(t)}<b>${esc(t)}</b><small>${esc(sub)}</small></button>`;
    res.innerHTML = readBox + head + `<div class="lbl">Which release do you have?</div>
      <div class="lk-prints">${tile('base', igdbImg(s.r.cover, 'cover_big'), 'Any release', 'game data only')}
      ${s.list.map((x, k) => tile(k, igdbImg(x.cover, 'cover_big'), x.platform, [REGION_NAME[x.reg], x.year].filter(Boolean).join(' · '))).join('')}</div>
      <button type="button" class="btn primary lk-use" data-lk="userel">✓ Use this ${s.sel === 'base' ? 'game' : 'release'}</button>
      <p class="hint">${s.sel === 'base' ? 'Fills the game data from IGDB (first release year).' : 'Also fills platform, region, year and the cover of that region.'}</p>`;
  }
  function releaseData(s) {
    const d = withAge(s.r.data, s.age), x = s.sel === 'base' ? null : s.list[s.sel];
    if (!x) return d;
    return { ...d, img: igdbImg(x.cover, 'cover_big') || d.img, fields: { ...d.fields, platform: x.platform, region: x.region, year: x.year || d.fields.year } };
  }
  // "Change cover" dei videogiochi: copertina principale, quelle delle altre regioni e gli artwork
  async function videoGameCovers(title, fields) {
    let id = (typeof editing !== 'undefined' && editing?.igdbId) || extra?.igdbId || '', main = '';
    if (!id) {
      const l = await igdb({ q: title });
      const plat = fields.platform;
      const g = l.find(x => norm(x.name) === norm(title) && (!plat || (x.platforms || []).some(p => vgPlat(p.name) === plat))) || l.find(x => norm(x.name) === norm(title)) || l[0];
      id = g?.id ? String(g.id) : ''; main = g?.cover?.image_id || '';
    }
    if (!id) return [];
    const det = await igdbGame(id);
    if (!main) main = (await igdb({ q: title }).catch(() => [])).find(x => String(x.id) === String(id))?.cover?.image_id || '';
    const out = [], seen = new Set();
    const add = (img, t, sub, f) => { if (!img || seen.has(img)) return; seen.add(img); out.push({ img: igdbImg(img, 'cover_small'), t, sub, data: { img: igdbImg(img, 'cover_big'), src: 'IGDB', extra: { igdbId: id }, fields: f || {} } }); };
    add(main, 'Main cover', 'IGDB');
    const regs = Object.keys(det?.locCover || {}).sort((a, b) => (IGDB_REGION[b] === fields.region) - (IGDB_REGION[a] === fields.region) || (b === 'europe') - (a === 'europe'));
    for (const k of regs) add(det.locCover[k], REGION_NAME[k], IGDB_REGION[k] || 'Regional cover', IGDB_REGION[k] ? { region: IGDB_REGION[k] } : {});
    (det?.artworks || []).slice(0, 12).forEach((a, k) => add(a, 'Artwork', `${k + 1}`));
    return out;
  }

  /* ---------- Riviste: le testate che hai già, ISSN dal codice a barre, ISBN dei numeri monografici ---------- */
  // EAN delle riviste: 977 + 7 cifre dell'ISSN + 2 cifre di prezzo/variante + controllo (più un eventuale codice aggiuntivo di 2 o 5 cifre)
  function issnOf(code) {
    const m = String(code).match(/^977(\d{7})\d{3}/);
    if (!m) return '';
    const d = m[1].split('').map(Number);
    const c = (11 - d.reduce((s, x, k) => s + x * (8 - k), 0) % 11) % 11;
    return `${m[1].slice(0, 4)}-${m[1].slice(4)}${c === 10 ? 'X' : c}`;
  }
  const issnNorm = v => String(v || '').toUpperCase().replace(/[^\dX]/g, '');
  // le testate della collezione (anche wishlist e "want"), con l'ultimo numero
  function myMagazines() {
    const m = new Map();
    for (const i of (typeof items !== 'undefined' ? items : [])) {
      if (i.type !== 'riviste' || i.deleted) continue;
      const f = i.fields || {}, name = String(f.magazine || '').trim();
      if (!name && !f.issn) continue;
      const k = issnNorm(f.issn) || norm(name);
      const g = m.get(k) || { name: '', publisher: '', language: '', issn: '', count: 0, last: 0, lastAt: 0, img: '' };
      g.count++;
      const at = i.updatedAt || i.createdAt || 0;
      if (at >= g.lastAt) { g.lastAt = at; g.name = name || g.name; g.publisher = f.publisher || g.publisher; g.language = f.language || g.language; g.issn = f.issn || g.issn; g.img = i.photo || i.imageUrl || g.img; }
      const n = Number(String(f.issue || '').match(/\d+/)?.[0]) || 0;
      if (n > g.last) g.last = n;
      m.set(k, g);
    }
    return [...m.values()].sort((a, b) => b.lastAt - a.lastAt);
  }
  const magRow = (g, issue) => ({ row: { img: g.img, title: g.name || `ISSN ${g.issn}`, sub: [`${g.count} issue${g.count === 1 ? '' : 's'}${g.last ? ` · last #${g.last}` : ''}`, issue ? `→ adds #${issue}` : '', g.publisher].filter(Boolean).join(' · ') },
    data: { title: [g.name, issue ? `#${issue}` : ''].filter(Boolean).join(' '), fields: { magazine: g.name, publisher: g.publisher, language: g.language, issn: g.issn, issue: issue ? String(issue) : '' }, src: 'your magazines' } });
  async function searchMagazines(q) {
    const digits = q.replace(/[\s-]/g, '');
    const mine = myMagazines();
    // codice a barre 977… (con o senza il codice aggiuntivo) oppure ISSN scritto a mano
    const code = digits.match(/^(977\d{10})(\d{2}|\d{5})?$/);
    const issn = code ? issnOf(code[1]) : /^\d{7}[\dX]$/i.test(digits) ? `${digits.slice(0, 4)}-${digits.slice(4).toUpperCase()}` : '';
    if (issn) {
      const el = form().elements;
      if (code && el.f_barcode && !el.f_barcode.value) { el.f_barcode.value = code[1]; el.f_barcode.classList.add('lk-f'); }
      if (el.f_issn && !el.f_issn.value) { el.f_issn.value = issn; el.f_issn.classList.add('lk-f'); }
      const g = mine.find(x => issnNorm(x.issn) === issnNorm(issn));
      const add = code?.[2] ? ` The small extra code reads ${code[2]}: it is often the issue number.` : '';
      if (!g) return { list: [], quiet: true, note: `New magazine: ISSN ${issn} is saved in the card. Type the magazine name below and save; next time this barcode fills it for you.${add}` };
      return { list: [magRow(g, g.last ? g.last + 1 : '')], note: `ISSN ${issn}: one of your magazines. Check the issue number.${add}` };
    }
    // ISBN: numero monografico venduto come libro
    if (isISBN(digits)) {
      const out = await searchBooks(q, 'libri');
      return { ...out, list: out.list.map(r => ({ row: r.row, data: { title: r.book.title, img: r.book.big || r.book.img, src: r.book.src,
        fields: { publisher: r.book.publisher, date: r.book.year, language: r.book.lang, featured: r.book.authors, barcode: r.book.isbn } } })) };
    }
    // nome: prima le tue testate, poi Google Books / Open Library (monografie, numeri speciali)
    const nq = norm(q);
    const own = mine.filter(g => norm(g.name).includes(nq) || nq.split(/\s+/).every(w => norm(g.name).includes(w)));
    let books = [];
    try { books = (await searchBooks(q, 'libri')).list.slice(0, 10); } catch {}
    const list = [];
    if (own.length) list.push({ head: 'Your magazines' }, ...own.map(g => magRow(g, g.last ? g.last + 1 : '')));
    if (books.length) list.push({ head: 'Google Books / Open Library' }, ...books.map(r => ({ row: r.row, data: { title: r.book.title, img: r.book.big || r.book.img, src: r.book.src,
      fields: { magazine: own.length === 1 ? own[0].name : '', publisher: r.book.publisher, date: r.book.year, language: r.book.lang, featured: r.book.authors, barcode: r.book.isbn } } })));
    if (!list.length) return { list: [], quiet: true, note: 'Not among your magazines and not online: fill the card by hand (the barcode or ISSN will recognise it next time).' };
    return { list };
  }

  /* ---------- Giochi da tavolo: BoardGameGeek (tramite Supabase) ---------- */
  const bggXml = async (path, p) => { const r = await proxy('bgg', path, p); return r ? new DOMParser().parseFromString(await r.text(), 'text/xml') : null; };
  // solo i figli diretti: dentro <versions> ci sono altri <link> e <name> che non vanno confusi con quelli del gioco
  const kids = (el, sel) => [...el.children].filter(c => c.matches(sel));
  const kid = (el, sel) => kids(el, sel)[0] || null;
  const kidVal = (el, sel) => kid(el, sel)?.getAttribute('value') || '';
  const kidLinks = (el, k) => kids(el, `link[type="${k}"]`).map(l => l.getAttribute('value')).filter(v => v && !/uncredited|\(Unknown\)/i.test(v));
  // BGG scrive la descrizione con entità HTML (&#10; &quot; …): si decodificano, il testo resta quello di BGG
  const unHtml = t => { const d = document.createElement('textarea'); d.innerHTML = String(t || ''); return d.value.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim(); };
  // "Best with" dal riepilogo del sondaggio, o calcolato dai voti
  function bestWith(it) {
    const sum = [...it.querySelectorAll('poll-summary result')].find(r => r.getAttribute('name') === 'bestwith')?.getAttribute('value') || '';
    const m = sum.match(/best with\s+(.+?)\s+players?/i);
    if (m) return m[1].replace(/–/g, '-');
    const poll = kids(it, 'poll').find(p => p.getAttribute('name') === 'suggested_numplayers');
    if (!poll || Number(poll.getAttribute('totalvotes')) < 5) return '';
    let top = null;
    for (const r of poll.querySelectorAll('results')) {
      const v = t => Number([...r.querySelectorAll('result')].find(x => x.getAttribute('value') === t)?.getAttribute('numvotes')) || 0;
      const best = v('Best'), all = best + v('Recommended') + v('Not Recommended');
      if (all && (!top || best > top.best)) top = { n: r.getAttribute('numplayers'), best };
    }
    return top?.best ? top.n : '';
  }
  function gameData(it) {
    const name = kid(it, 'name[type="primary"]')?.getAttribute('value') || '';
    const mn = kidVal(it, 'minplayers'), mx = kidVal(it, 'maxplayers'), yr = kidVal(it, 'yearpublished');
    const players = mn && mx && mn !== mx ? `${mn}-${mx}` : mn || '';
    const tmin = Number(kidVal(it, 'minplaytime')) || 0, tmax = Number(kidVal(it, 'maxplaytime')) || 0, tavg = Number(kidVal(it, 'playingtime')) || 0;
    const playtime = tmin && tmax && tmin !== tmax ? `${tmin}-${tmax}` : String(tmax || tmin || tavg || '');
    const exp = it.getAttribute('type') === 'boardgameexpansion';
    const st = kid(it, 'statistics');
    const w = Number(st?.querySelector('averageweight')?.getAttribute('value')) || 0;   // difficoltà BGG da 1 a 5 (0 = nessun voto)
    const avg = Number(st?.querySelector('average')?.getAttribute('value')) || 0;
    const rank = [...(st?.querySelectorAll('rank') || [])].find(r => r.getAttribute('name') === 'boardgame')?.getAttribute('value') || '';
    const age = kidVal(it, 'minage');
    const fields = { publisher: kidLinks(it, 'boardgamepublisher')[0] || '', designer: kidLinks(it, 'boardgamedesigner').slice(0, 2).join(', '),
      artist: kidLinks(it, 'boardgameartist').slice(0, 3).join(', '), year: yr === '0' ? '' : yr,
      kind: exp ? 'Expansion' : 'Base game', players, bestplayers: bestWith(it), playtime: playtime === '0' ? '' : playtime, age: age === '0' ? '' : age,
      weight: w ? w.toFixed(2) : '', rating: avg ? avg.toFixed(1) : '', rank: /^\d+$/.test(rank) ? rank : '',
      categories: kidLinks(it, 'boardgamecategory').join(', '), mechanics: kidLinks(it, 'boardgamemechanic').join(', '),
      description: unHtml(kid(it, 'description')?.textContent) };
    return { name, yr, exp, w, avg, players, fields, thumb: kid(it, 'thumbnail')?.textContent.trim(), img: kid(it, 'image')?.textContent.trim() };
  }
  async function searchGames(q) {
    const s = await bggXml('search', { query: q, type: 'boardgame,boardgameexpansion' });
    const ids = [...new Set([...(s?.querySelectorAll('item') || [])].map(i => i.getAttribute('id')))].slice(0, 20);
    if (!ids.length) return { list: [] };
    const t = await bggXml('thing', { id: ids.join(','), stats: 1 });
    const items = [...(t?.querySelectorAll('items > item') || [])];
    items.sort((a, b) => ids.indexOf(a.getAttribute('id')) - ids.indexOf(b.getAttribute('id')));
    return { list: items.map(it => {
      const g = gameData(it), id = it.getAttribute('id');
      return { row: { img: g.thumb, sq: true, title: g.name, sub: [g.yr, g.fields.publisher, g.players ? `${g.players} players` : '', g.w ? `Weight ${g.w.toFixed(1)}/5` : '', g.avg ? `★ ${g.avg.toFixed(1)}` : '', g.exp ? 'Expansion' : ''].filter(Boolean).join(' · ') },
        bgg: id, data: { title: g.name, fields: g.fields, img: g.img, src: 'BoardGameGeek', extra: { bggId: id } } };
    }) };
  }
  // le edizioni (versioni) del gioco: lingua, editore, anno e codice a barre di quella che hai
  async function bggVersions(id) {
    const t = await bggXml('thing', { id, versions: 1 });
    const it = t?.querySelector('items > item');
    const list = [...(it ? kid(it, 'versions')?.children || [] : [])].map(v => {
      const year = kidVal(v, 'yearpublished'), code = kidVal(v, 'productcode').replace(/[\s-]/g, '');
      return { id: v.getAttribute('id'), name: kid(v, 'name[type="primary"]')?.getAttribute('value') || kidVal(v, 'name') || '',
        publisher: kidLinks(v, 'boardgamepublisher').join(', '), lang: kidLinks(v, 'language').join(', '), year: year === '0' ? '' : year,
        barcode: /^\d{8,14}$/.test(code) ? code : '', thumb: kid(v, 'thumbnail')?.textContent.trim(), img: kid(v, 'image')?.textContent.trim() };
    });
    // anche la scatola principale del gioco (serve a "Change cover")
    return Object.assign(list, { base: it ? { thumb: kid(it, 'thumbnail')?.textContent.trim(), img: kid(it, 'image')?.textContent.trim(), year: kidVal(it, 'yearpublished') } : null });
  }
  // "Change cover" dei giochi da tavolo: la scatola originale e quelle delle edizioni su BGG
  async function gameCovers(title, fields) {
    let id = (typeof editing !== 'undefined' && editing?.bggId) || extra?.bggId || '';
    if (!id) {
      const s = await bggXml('search', { query: title, type: 'boardgame,boardgameexpansion', exact: 1 });
      let ids = [...(s?.querySelectorAll('item') || [])].map(i => i.getAttribute('id'));
      if (!ids.length) { const s2 = await bggXml('search', { query: title, type: 'boardgame,boardgameexpansion' }); ids = [...(s2?.querySelectorAll('item') || [])].map(i => i.getAttribute('id')); }
      id = ids[0] || '';
    }
    if (!id) return [];
    const vs = await bggVersions(id);
    const code = String(fields.barcode || '').replace(/[\s-]/g, '');
    const lang = String(fields.language || '');
    const rank = v => (code && v.barcode === code ? 0 : lang && v.lang === lang ? 1 : /italian/i.test(v.lang) ? 2 : /english/i.test(v.lang) ? 3 : 4);
    const list = vs.filter(v => v.img || v.thumb).sort((a, b) => rank(a) - rank(b) || (Number(b.year) || 0) - (Number(a.year) || 0)).map(v => ({
      img: v.thumb || v.img, t: v.lang || v.name || 'Edition', sub: [v.publisher, v.year].filter(Boolean).join(' · '),
      data: { img: v.img || v.thumb, src: 'BoardGameGeek', extra: { bggId: id, bggVersion: v.id }, fields: { publisher: v.publisher, year: v.year, edition: v.name, language: v.lang, barcode: v.barcode } } }));
    const b = vs.base;
    if (b?.img || b?.thumb) list.unshift({ img: b.thumb || b.img, t: 'Original box', sub: b.year && b.year !== '0' ? b.year : 'BoardGameGeek', data: { img: b.img || b.thumb, src: 'BoardGameGeek', extra: { bggId: id }, fields: {} } });
    return list;
  }
  let vState = null;
  async function openVersions(r) {
    const my = ++tok;
    vState = { r, list: null, sel: 'base' };
    renderVersions();
    const list = await bggVersions(r.bgg).catch(() => []);
    if (my !== tok || vState?.r !== r) return;
    if (!list.length) { vState = null; await fill(r.data); return; }
    // prima quella con il codice a barre che hai scansionato, poi italiano, poi inglese
    const code = form().elements.f_barcode?.value.replace(/[\s-]/g, '');
    const rank = v => (code && v.barcode === code ? 0 : /italian/i.test(v.lang) ? 1 : /english/i.test(v.lang) ? 2 : 3);
    list.sort((a, b) => rank(a) - rank(b) || (Number(b.year) || 0) - (Number(a.year) || 0));
    vState.list = list;
    if (code && list[0].barcode === code) vState.sel = 0;
    renderVersions();
  }
  function renderVersions() {
    const s = vState, d = s.r.data;
    const res = $('#lk-res');
    const head = `<div class="lk-chosen">${s.r.row.img ? `<img src="${esc(s.r.row.img)}" alt="">` : placeholder(d.title)}<div><b>${esc(d.title)}</b><small>${esc([d.fields.year, s.list ? `${s.list.length} edition${s.list.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · '))}</small></div><button type="button" class="btn sm" data-lk="vback">‹ Other games</button></div>`;
    if (!s.list) { res.innerHTML = readBox + head + '<p class="hint">Looking for the editions on BoardGameGeek…</p>'; return; }
    const tile = (k, img, t, sub) => `<button type="button" class="lk-pt lk-ed sq${s.sel === k ? ' on' : ''}" data-lkv="${k}">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : placeholder(t)}<b>${esc(t)}</b><small>${esc(sub)}</small></button>`;
    res.innerHTML = readBox + head + `<div class="lbl">Which edition do you have?</div>
      <div class="lk-prints">${tile('base', s.r.row.img, 'Any edition', 'game data only')}
      ${s.list.map((v, k) => tile(k, v.thumb, v.lang || v.name || 'Edition', [v.publisher, v.year, v.barcode && '▦'].filter(Boolean).join(' · '))).join('')}</div>
      <button type="button" class="btn primary lk-use" data-lk="usev">✓ Use this ${s.sel === 'base' ? 'game' : 'edition'}</button>
      <p class="hint">${s.sel === 'base' ? 'Fills the game data from BoardGameGeek (original publisher and year).' : 'Also fills publisher, year, language, barcode and box image of this edition.'}</p>`;
  }
  function versionData(s) {
    const d = s.r.data, v = s.sel === 'base' ? null : s.list[s.sel];
    if (!v) return d;
    return { ...d, img: v.img || d.img, extra: { ...d.extra, bggVersion: v.id },
      fields: { ...d.fields, publisher: v.publisher || d.fields.publisher, year: v.year || d.fields.year, edition: v.name, language: v.lang, barcode: v.barcode } };
  }

  /* ---------- Carte: prima la carta, poi la stampa ---------- */
  let tcgSetsP = null;
  const tcgSets = () => tcgSetsP || (tcgSetsP = getJSON('https://api.tcgdex.net/v2/en/sets').then(l => l || []).catch(() => { tcgSetsP = null; return []; }));
  // Pokémon giapponesi: stessa carta riconosciuta dal numero del Pokédex e dal suffisso (EX, ex, GX, V…)
  let jaSetsP = null;
  const jaSets = () => jaSetsP || (jaSetsP = getJSON('https://api.tcgdex.net/v2/ja/sets').then(l => l || []).catch(() => { jaSetsP = null; return []; }));
  const pocketId = id => /^(A\d|P-A|B\d)/.test(id);
  const SUFX = /[\s-]*(ex|EX|GX|VMAX|VSTAR|V-UNION|V|BREAK|LEGEND|LV\.X|δ|☆|◇|Prime)$/;
  function nameParts(n) {
    n = String(n || '').replace(/\s+/g, ' ').trim();
    const m = n.match(SUFX);
    return { base: m ? n.slice(0, m.index).trim() : n, suf: m ? (m[1] === 'ex' ? 'ex' : m[1].toUpperCase()) : '' };
  }
  const commonBase = list => { const c = new Map(); for (const x of list) { const b = nameParts(x.name).base; c.set(b, (c.get(b) || 0) + 1); } return [...c].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  async function dexOf(pick) {
    if (pick.dex) return pick.dex;
    for (const c of (pick.list || []).slice(0, 3)) {
      const d = await getJSON(`https://api.tcgdex.net/v2/en/cards/${enc(c.id)}`).catch(() => null);
      if (d?.dexId?.length) return (pick.dex = d.dexId);
    }
    return null;
  }
  // il nome inglese di una carta giapponese (per la foto di una carta JP)
  async function enNameOfJa(d) {
    if (d?.dexId?.length !== 1) return null;
    const { base, suf } = nameParts(d.name);
    const ja = await getJSON(`https://api.tcgdex.net/v2/ja/cards?dexId=${d.dexId[0]}`).catch(() => null) || [];
    if (base !== commonBase(ja)) return null;
    const en = (await getJSON(`https://api.tcgdex.net/v2/en/cards?dexId=${d.dexId[0]}`).catch(() => null) || []).filter(c => !pocketId(c.id.slice(0, c.id.lastIndexOf('-'))));
    const plain = commonBase(en);
    return en.find(c => { const x = nameParts(c.name); return x.base === plain && x.suf === suf; })?.name || null;
  }
  const rarityCap = r => String(r || '').replace(/\b\w/g, c => c.toUpperCase());
  const VARIANT = c => {
    const v = [];
    if ((c.promo_types || []).includes('serialized')) v.push('Serialized');
    if (c.border_color === 'borderless') v.push('Borderless');
    if ((c.frame_effects || []).includes('showcase')) v.push('Showcase');
    if ((c.frame_effects || []).includes('extendedart')) v.push('Extended art');
    if (c.full_art && !v.length) v.push('Full art');
    if (c.promo && !v.length) v.push('Promo');
    return v.join(' · ');
  };
  const CARD = {
    magic: {
      finishes: ['Normal', 'Foil'],
      async names(q) {
        let j = await getJSON(`https://api.scryfall.com/cards/search?q=${enc(q)}&unique=cards&order=edhrec`).catch(() => null);
        if (!j?.data?.length) { const one = await getJSON(`https://api.scryfall.com/cards/named?fuzzy=${enc(q)}`).catch(() => null); j = { data: one ? [one] : [] }; }
        return j.data.slice(0, 20).map(c => ({ name: c.name, img: (c.image_uris || c.card_faces?.[0]?.image_uris)?.small, sub: `Magic · ${(c.type_line || '').split(' // ')[0]}` }));
      },
      async prints(name) {
        const j = await getJSON(`https://api.scryfall.com/cards/search?q=${enc(`!"${name}" include:extras`)}&unique=prints&order=released&dir=desc`);
        return (j?.data || []).filter(c => (c.games || []).includes('paper') && c.layout !== 'art_series' && !['token', 'memorabilia', 'minigame'].includes(c.set_type)).map(c => {
          const im = c.image_uris || c.card_faces?.[0]?.image_uris || {};
          const fin = c.finishes || ['nonfoil'];
          return { key: `${c.set}:${c.collector_number}`, img: im.small, big: im.normal, set: { code: c.set, name: c.set_name }, label: `${c.set.toUpperCase()} #${c.collector_number}`, var: VARIANT(c) || rarityCap(c.rarity),
            has: { Normal: fin.includes('nonfoil'), Foil: fin.includes('foil') || fin.includes('etched') },
            price: { Normal: Number(c.prices?.eur) || null, Foil: Number(c.prices?.eur_foil) || Number(c.prices?.eur_etched) || null }, cur: '€',
            fill: fin => ({ title: name, fields: { game: 'Magic', product: 'Single card', set: c.set_name, number: c.collector_number, rarity: rarityCap(c.rarity), finish: fin === 'Foil' ? 'Foil / Holo' : 'Normal', language: 'EN' },
              img: im.normal, extra: { sref: { set: c.set, cn: c.collector_number, id: c.id } } }) };
        });
      },
    },
    pokemon: {
      finishes: ['Normal', 'Holo', 'Reverse'],
      async names(q) {
        // senza Pokémon TCG Pocket (gioco solo digitale)
        const sets = await tcgSets();
        const pocket = new Set(sets.filter(s => /^(A\d|P-A|B\d)/.test(s.id)).map(s => s.id));
        const l = (await getJSON(`https://api.tcgdex.net/v2/en/cards?name=${enc(q)}`) || [])
          .filter(c => !String(c.image || '').includes('/tcgp/') && !pocket.has(c.id.slice(0, c.id.lastIndexOf('-'))));
        const by = new Map();
        for (const c of l) { if (!by.has(c.name)) by.set(c.name, { name: c.name, img: c.image ? c.image + '/low.webp' : '', n: 0 }); by.get(c.name).n++; }
        return [...by.values()].sort((a, b) => (a.name.toLowerCase() === q.toLowerCase() ? -1 : 0) - (b.name.toLowerCase() === q.toLowerCase() ? -1 : 0) || a.name.length - b.name.length)
          .slice(0, 20).map(x => ({ ...x, sub: `Pokémon · ${x.n} print${x.n === 1 ? '' : 's'}`, list: l.filter(c => c.name === x.name) }));
      },
      async prints(name, pick) {
        const sets = await tcgSets();
        const order = new Map(sets.map((s, i) => [s.id, i]));
        const setOf = id => id.slice(0, id.lastIndexOf('-'));
        const list = [...pick.list].sort((a, b) => (order.get(setOf(b.id)) ?? -1) - (order.get(setOf(a.id)) ?? -1)).slice(0, 24);
        const out = [];
        for (const c of list) {
          const d = await getJSON(`https://api.tcgdex.net/v2/en/cards/${enc(c.id)}`).catch(() => null);
          const set = d?.set || sets.find(s => s.id === setOf(c.id)) || { id: setOf(c.id), name: setOf(c.id) };
          const off = d?.set?.cardCount?.official || set.cardCount?.official;
          const cm = d?.pricing?.cardmarket || {};
          const v = d?.variants || {};
          const num = /^\d+$/.test(c.localId) && off ? `${c.localId}/${off}` : c.localId;
          out.push({ key: c.id, img: c.image ? c.image + '/low.webp' : '', big: c.image ? c.image + '/high.webp' : '', set: { name: set.name }, label: `${set.name} · ${num}`, var: d?.rarity || '',
            has: d ? { Normal: v.normal !== false, Holo: !!v.holo, Reverse: !!v.reverse } : { Normal: true, Holo: true, Reverse: true },
            price: { Normal: Number(cm.trend) || Number(cm['trend-holo']) || null, Holo: Number(cm['trend-holo']) || Number(cm.trend) || null, Reverse: Number(cm['trend-holo']) || null }, cur: '€',
            fill: fin => ({ title: name, fields: { game: 'Pokémon', product: 'Single card', set: set.name, number: num, rarity: d?.rarity || '', finish: { Normal: 'Normal', Holo: 'Foil / Holo', Reverse: 'Reverse holo' }[fin], language: 'EN' },
              img: c.image ? c.image + '/high.webp' : '', extra: { pref: { set: set.id, n: c.localId } } }) });
          if (d?.dexId?.length && !pick.dex) pick.dex = d.dexId;
          await sleep(40);
        }
        return out;
      },
      // le stesse carte stampate in Giappone (TCGdex giapponese: spesso senza immagine, con il prezzo Cardmarket JP)
      async jpPrints(name, pick) {
        const dex = await dexOf(pick);
        if (dex?.length !== 1) return [];
        const want = nameParts(name);
        const en = await getJSON(`https://api.tcgdex.net/v2/en/cards?dexId=${dex[0]}`).catch(() => null) || [];
        if (want.base !== commonBase(en.filter(c => !pocketId(c.id.slice(0, c.id.lastIndexOf('-')))))) return [];   // Shining, Alolan, Mega…: nomi non confrontabili
        const ja = (await getJSON(`https://api.tcgdex.net/v2/ja/cards?dexId=${dex[0]}`).catch(() => null) || [])
          .filter(c => !pocketId(c.id.slice(0, c.id.lastIndexOf('-'))) && !String(c.image || '').includes('/tcgp/'));
        const plain = commonBase(ja);
        const same = ja.filter(c => { const x = nameParts(c.name); return x.base === plain && x.suf === want.suf; });
        const sets = await jaSets();
        const order = new Map(sets.map((s, i) => [s.id, i]));
        const setOf = id => id.slice(0, id.lastIndexOf('-'));
        same.sort((a, b) => (order.get(setOf(b.id)) ?? -1) - (order.get(setOf(a.id)) ?? -1));
        const out = [];
        for (const c of same.slice(0, 24)) {
          const d = await getJSON(`https://api.tcgdex.net/v2/ja/cards/${enc(c.id)}`).catch(() => null);
          const set = d?.set || sets.find(s => s.id === setOf(c.id)) || { id: setOf(c.id), name: setOf(c.id) };
          const off = set.cardCount?.official;
          const cm = d?.pricing?.cardmarket || {};
          const v = d?.variants || {};
          const num = /^\d+$/.test(c.localId) && off ? `${c.localId}/${off}` : c.localId;
          const tp = c.image ? null : await CardImages.jpCard(set.id, c.localId).catch(() => null);   // immagine TCGplayer se TCGdex non ce l'ha
          const img = c.image ? c.image + '/high.webp' : tp?.big || '';
          out.push({ key: 'ja:' + c.id, jp: true, img: c.image ? c.image + '/low.webp' : tp?.img || '', big: img, set: { name: set.name }, label: `${set.name} · ${num}`, var: d?.rarity || '',
            has: jpAllHolo(set.id) ? { Normal: false, Holo: true, Reverse: false } : d ? { Normal: v.normal !== false, Holo: !!v.holo, Reverse: !!v.reverse } : { Normal: true, Holo: true, Reverse: true },
            price: { Normal: Number(cm.trend) || Number(cm['trend-holo']) || null, Holo: Number(cm['trend-holo']) || Number(cm.trend) || null, Reverse: Number(cm['trend-holo']) || null }, cur: '€',
            fill: fin => ({ title: name, fields: { game: 'Pokémon', product: 'Single card', set: `${set.id}: ${set.name}`, number: num, rarity: d?.rarity || '', finish: { Normal: 'Normal', Holo: 'Foil / Holo', Reverse: 'Reverse holo' }[fin], language: 'JP' },
              img, extra: { pref: { set: set.id, n: c.localId, lang: 'ja' } } }) });
          await sleep(40);
        }
        return out;
      },
    },
    yugioh: {
      finishes: ['1st Edition', 'Unlimited'],
      async names(q) {
        const j = await getJSON(`https://db.ygoprodeck.com/api/v7/cardinfo.php?fname=${enc(q)}&num=20&offset=0`).catch(e => (e.status === 400 ? null : Promise.reject(e)));
        return (j?.data || []).map(c => ({ name: c.name, img: c.card_images?.[0]?.image_url_small, sub: `Yu-Gi-Oh! · ${c.type}`, card: c }));
      },
      async prints(name, pick) {
        const c = pick.card;
        return (c.card_sets || []).map(s => ({ key: s.set_code, img: c.card_images?.[0]?.image_url_small, set: { name: s.set_name }, label: s.set_code, var: s.set_rarity,
          has: { '1st Edition': true, Unlimited: true }, price: { '1st Edition': Number(s.set_price) || null, Unlimited: Number(s.set_price) || null }, cur: '$',
          fill: fin => ({ title: name, fields: { game: 'Yu-Gi-Oh!', product: 'Single card', set: s.set_name, number: s.set_code, rarity: s.set_rarity, edition: fin, language: 'EN' },
            img: c.card_images?.[0]?.image_url, extra: {} }) }));
      },
    },
    onepiece: {
      finishes: [],
      async names(q) {
        const [a, b] = await Promise.all(['sets', 'decks'].map(k => getJSON(`https://optcgapi.com/api/${k}/filtered/?card_name=${enc(q)}`).catch(() => [])));
        const l = [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])];
        const clean = n => String(n || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
        const by = new Map();
        for (const c of l) { const n = clean(c.card_name); if (!by.has(n)) by.set(n, { name: n, img: c.card_image, list: [] }); by.get(n).list.push(c); }
        return [...by.values()].slice(0, 20).map(x => ({ ...x, sub: `One Piece · ${x.list.length} print${x.list.length === 1 ? '' : 's'}` }));
      },
      async prints(name, pick) {
        return pick.list.map(c => ({ key: c.card_set_id, img: c.card_image, set: { name: c.set_name }, label: c.card_image_id || c.card_set_id, var: [c.rarity, /_p\d/.test(c.card_image_id || '') ? 'Alt art' : ''].filter(Boolean).join(' · '),
          has: { '': true }, price: { '': Number(c.market_price) || null }, cur: '$',
          fill: () => ({ title: name, fields: { game: 'One Piece', product: 'Single card', set: c.set_name, number: c.card_set_id, rarity: c.rarity, language: 'EN' }, img: c.card_image, extra: {} }) }));
      },
    },
  };
  async function searchCards(q) {
    const names = await CARD[game].names(q);
    return { list: names.map(n => ({ row: { img: n.img, title: n.name, sub: n.sub }, cardPick: n })) };
  }
  function renderPrints() {
    const s = cardState, src = CARD[game];
    const fins = src.finishes;
    const res = $('#lk-res');
    if (!s.prints) { res.innerHTML = readBox + `<div class="lk-chosen"><img src="${esc(s.pick.img || '')}" alt=""><div><b>${esc(s.pick.name)}</b><small>Looking for prints…</small></div></div>`; return; }
    const jp = s.view === 'ja';
    const shown = s.prints.map((p, k) => [p, k]).filter(([p]) => !!p.jp === jp);
    const langSeg = src.jpPrints ? `<div class="seg full lk-lang"><button type="button" class="${jp ? '' : 'on'}" data-lkview="en">🇬🇧 English</button><button type="button" class="${jp ? 'on' : ''}" data-lkview="ja">🇯🇵 Japanese</button></div>` : '';
    const jpWait = jp && s.jpState === 'loading';
    res.innerHTML = readBox + `<div class="lk-chosen"><img src="${esc(s.pick.img || '')}" alt=""><div><b>${esc(s.pick.name)}</b><small>${esc(String(s.pick.sub || '').replace(/ · \d+ prints?$/, ''))} · ${shown.length} print${shown.length === 1 ? '' : 's'}</small></div><button type="button" class="btn sm" data-lk="back">‹ Other cards</button></div>
      <div class="lbl">Which print do you have?</div>
      ${langSeg}
      ${fins.length ? `<div class="seg full">${fins.map(f => `<button type="button" class="${s.fin === f ? 'on' : ''}" data-lkfin="${esc(f)}">${esc(f)}</button>`).join('')}</div>` : ''}
      ${jpWait ? '<p class="hint">Looking for Japanese prints…</p>' : `<div class="lk-prints">${shown.map(([p, k]) => {
        const has = p.has[s.fin] !== false, price = p.price[s.fin];
        const sym = p.set.code && typeof KEYRUNE !== 'undefined' && KEYRUNE[p.set.code] ? `<i class="ss">&#${KEYRUNE[p.set.code]};</i> ` : '';
        return `<button type="button" class="lk-pt${k === s.sel ? ' on' : ''}${has ? '' : ' off'}" data-lkpt="${k}">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : placeholder(p.label)}
          <b>${sym}${esc(p.label)}</b><small>${esc(p.var || '')}</small><span class="p">${has ? (price != null ? `${p.cur}${price >= 100 ? Math.round(price) : price.toFixed(2)}` : '—') : `${esc(s.fin)}: no`}</span></button>`;
      }).join('') || `<p class="hint">${jp ? (s.jpState === 'error' ? 'Japanese prints could not be loaded: try again in a moment.' : 'No Japanese prints found for this card.') : 'No prints found.'}</p>`}</div>`}
      ${jp && shown.length > 0 && shown.every(([p]) => !p.img) ? '<p class="hint">Japanese cards often have no picture yet: take a photo of yours after saving.</p>' : ''}
      ${shown.length ? `<button type="button" class="btn primary lk-use" data-lk="use"${s.sel == null ? ' disabled' : ''}>Use this print</button>` : ''}
      <p class="hint">Fills game, set, number, rarity, ${fins.length ? 'finish, ' : ''}image and today's price.</p>`;
  }
  async function openCard(pick, want) {
    const toJa = !!CARD[game].jpPrints && (/^(ja|jp)/i.test(want?.lang || '') || String(want?.key || '').startsWith('ja:'));
    cardState = { pick, prints: null, fin: CARD[game].finishes[0] || '', sel: null, lang: want?.lang || '', view: toJa ? 'ja' : 'en', jpState: '' };
    renderPrints();
    try {
      const st = cardState;
      const [en, ja] = await Promise.all([CARD[game].prints(pick.name, pick), toJa ? CARD[game].jpPrints(pick.name, pick).catch(() => null) : []]);
      st.prints = [...en, ...(ja || [])];
      if (toJa) st.jpState = ja ? 'done' : 'error';
    }
    catch (e) { $('#lk-res').innerHTML = `<p class="hint">⚠️ ${esc(errText(e, 'Cards'))}</p>`; return; }
    if (cardState?.pick !== pick) return;
    if (cardState.prints.filter(p => !!p.jp === (cardState.view === 'ja')).length === 1) cardState.sel = cardState.prints.findIndex(p => !!p.jp === (cardState.view === 'ja'));
    // la finitura più comune tra le stampe (es. le carte "ex" esistono solo holo)
    const fins = CARD[game].finishes;
    if (fins.length) cardState.fin = [...fins].sort((a, b) => cardState.prints.filter(p => p.has[b] !== false).length - cardState.prints.filter(p => p.has[a] !== false).length)[0];
    // dalla foto: la stampa letta (numero e set) va per prima, già scelta
    if (want) {
      const P = cardState.prints;
      let k = want.key ? P.findIndex(p => String(p.key).toLowerCase() === String(want.key).toLowerCase()) : -1;
      if (k < 0 && want.set) k = P.findIndex(p => String(p.set.code || p.key || '').toLowerCase().startsWith(want.set.toLowerCase()));
      if (k >= 0) {
        P.unshift(...P.splice(k, 1)); cardState.sel = 0;
        // dalla foto non si vede se è foil: si parte da Normal, se esiste per questa stampa
        cardState.fin = fins.find(f => P[0].has[f] !== false) || cardState.fin;
        readBox = readBox.replace('<!--st-->', `<div class="lk-st ok">✓ ${want.key ? 'Found this exact print' : 'Set found: check the print'}</div>`);
      } else readBox = readBox.replace('<!--st-->', '<div class="lk-st">Name found: pick your print</div>');
    }
    renderPrints();
  }

  /* ---------- Libri: quale edizione (e copertina) hai ---------- */
  const mainTitle = t => norm(String(t || '').split(/[:.(]/)[0]).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const lastNames = a => norm(a).split(/[,&]/).map(x => x.trim().split(' ').pop()).filter(x => x && x.length > 1);
  async function bookEditions(base, known = []) {
    const t = mainTitle(base.title), au = lastNames(base.authors)[0] || '';
    const same = o => sim(mainTitle(o.title), t) >= 0.8 && (!au || !o.authors || lastNames(o.authors).some(x => sim(x, au) >= 0.8));
    const found = [base, ...known.filter(same)];
    try {
      const q = `intitle:${String(base.title).split(/[:(]/)[0].trim()}${au ? ` inauthor:${au}` : ''}`;
      const { list } = await bookList(q);
      found.push(...list.filter(same));
    } catch { /* restano quelle già trovate */ }
    const seen = new Set(), eds = [];
    for (const o of found) {
      const k = o.isbn || norm([o.publisher, o.year, o.title].join('|'));
      if (seen.has(k)) continue;
      seen.add(k); eds.push(o);
    }
    return [eds[0], ...eds.slice(1).sort((a, b) => !!b.img - !!a.img || Number(b.year || 0) - Number(a.year || 0))].slice(0, 24);
  }
  async function openEditions(r) {
    const base = r.book, kind = r.kind, my = ++tok;
    edState = { base, kind, list: null, sel: lastPhoto ? 'mine' : 0 };
    renderEditions();
    const list = await bookEditions(base, results.filter(x => x.book && x.book !== base).map(x => x.book));
    if (my !== tok || edState?.base !== base) return;
    edState.list = list;
    // una sola edizione e nessuna foto: niente da scegliere
    if (edState.list.length === 1 && !lastPhoto) { const d = bookData(base, kind); edState = null; await fill(d); return; }
    renderEditions();
  }
  function renderEditions() {
    const s = edState, b = s.base;
    const res = $('#lk-res');
    const head = `<div class="lk-chosen">${b.img ? `<img src="${esc(b.img)}" alt="">` : placeholder(b.title)}<div><b>${esc(b.title)}</b><small>${esc([b.authors, s.list ? `${s.list.length} edition${s.list.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · '))}</small></div><button type="button" class="btn sm" data-lk="back">‹ Other books</button></div>`;
    if (!s.list) { res.innerHTML = readBox + head + '<p class="hint">Looking for other editions…</p>'; return; }
    const tile = (k, img, t, sub, extra = '') => `<button type="button" class="lk-pt lk-ed${s.sel === k ? ' on' : ''}${k === 'mine' ? ' mine' : ''}" data-lked="${k}">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : placeholder(t)}<b>${esc(t)}</b><small>${esc(sub)}</small>${extra}</button>`;
    res.innerHTML = readBox + head + `<div class="lbl">Which cover do you have?</div>
      <div class="lk-prints">${lastPhoto ? tile('mine', lastPhoto, '📷 My photo', 'the cover you shot', '<span class="p">exact</span>') : ''}
      ${s.list.map((o, k) => tile(k, o.img, o.publisher || o.title, [o.year, o.lang !== 'Italian' && o.lang !== 'English' ? o.lang : '', o.isbn].filter(Boolean).join(' · '))).join('')}</div>
      <button type="button" class="btn primary lk-use" data-lk="useed">✓ Use this ${s.sel === 'mine' ? 'photo' : 'edition'}</button>
      <p class="hint">${s.sel === 'mine' ? 'Your photo becomes the cover; title, author and the rest come from the first edition: check them below.' : 'Fills publisher, year, ISBN and the cover of this edition.'}</p>`;
  }

  /* ---------- Compilare la scheda ---------- */
  async function fill(d) {
    const f = form();
    const done = [];
    const set = (el, v) => {
      if (!el || v == null || v === '') return;
      v = String(v);
      if (!('lkOld' in el.dataset)) el.dataset.lkOld = el.value;
      if (el.tagName === 'SELECT' && ![...el.options].some(o => o.value === v || o.text === v)) el.insertAdjacentHTML('beforeend', `<option>${esc(v)}</option>`);
      el.value = v; el.classList.add('lk-f'); done.push(el);
    };
    f.querySelectorAll('.lk-f').forEach(el => el.classList.remove('lk-f'));
    if (prevImg == null) prevImg = $('#photo-preview').hidden ? '' : $('#photo-preview').src;
    set(f.title, d.title);
    for (const [k, v] of Object.entries(d.fields || {})) set(f.elements[`f_${k}`], v);
    let img = d.img || '';
    if (d.imgCheck) { img = ''; for (const u of d.imgCheck.filter(Boolean)) if (await imgOK(u)) { img = u; break; } }
    extra = { ...(d.extra || {}) };
    if (img) { pendingPhoto = undefined; showPhoto(img); extra.imageUrl = img; extra.imageExact = true; extra.noAutoImage = undefined; }
    if (d.value != null) { set(f.value, d.value); extra._autoValue = d.value; updateProfit(); }
    filledFrom = d.src || '';
    showFoil();
    renderDone();
    if (d.more) d.more().then(m => { for (const [k, v] of Object.entries(m || {})) set(f.elements[`f_${k}`], v); }).catch(() => {});
    if (d.focus) f.elements[d.focus]?.focus();
  }
  function renderDone() {
    $('#lookup').innerHTML = `<div class="lk-done">✨ ${filledFrom === 'cover' ? 'New cover chosen' : `Filled from <b>${esc(filledFrom)}</b>`}: check the details and save.${filledFrom === 'BoardGameGeek' && extra?.bggId ? ' ' + BGG_BADGE(`https://boardgamegeek.com/boardgame/${encodeURIComponent(extra.bggId)}`) : ''} <button type="button" class="linkb" data-lk="undo">Undo</button>${editMode ? '' : ' · <button type="button" class="linkb" data-lk="again">Search again</button>'}</div>`;
  }

  /* ---------- 🔄 Change cover: le edizioni dello stesso titolo, o una tua foto ---------- */
  const COVER_TYPES = ['libri', 'fumetti', 'manga', 'film', 'musica', 'giochi', 'videogiochi'];
  async function coverList(t, f, fields) {
    const title = f.title.value.trim();
    if (BOOKISH.includes(t)) {
      const base = { title, authors: fields.author || '', publisher: fields.publisher || '', year: fields.year || '', isbn: fields.isbn || '', lang: fields.language || '', img: extra?.imageUrl || '', src: '' };
      const eds = await bookEditions(base);
      return { list: eds.slice(1).map(o => ({ img: o.img, t: o.publisher || o.title, sub: [o.year, o.lang !== 'Italian' && o.lang !== 'English' ? o.lang : '', o.isbn].filter(Boolean).join(' · '), data: bookData(o, t) })), data: true };
    }
    if (t === 'giochi') return { list: await gameCovers(title, fields), data: true };
    if (t === 'videogiochi') return { list: await videoGameCovers(title, fields), data: true };
    if (t === 'film') {
      const r = await proxy('tmdb', 'search/movie', { query: title, include_adult: 'false', ...(fields.year ? { year: fields.year } : {}) });
      let m = r ? (await r.json()).results?.[0] : null;
      if (!m && fields.year) { const r2 = await proxy('tmdb', 'search/movie', { query: title, include_adult: 'false' }); m = r2 ? (await r2.json()).results?.[0] : null; }
      if (!m) return { list: [] };
      const d = await (await proxy('tmdb', `movie/${m.id}`, { append_to_response: 'images', include_image_language: 'it,en,null' })).json();
      const lang = { it: 'Italian', en: 'English' };
      const posters = (d.images?.posters || []).sort((a, b) => (b.iso_639_1 === 'it') - (a.iso_639_1 === 'it') || b.vote_average - a.vote_average).slice(0, 24);
      return { list: posters.map((p, k) => ({ img: `https://image.tmdb.org/t/p/w154${p.file_path}`, t: lang[p.iso_639_1] || (p.iso_639_1 ? p.iso_639_1.toUpperCase() : 'No text'), sub: `Poster ${k + 1}`, data: { img: `https://image.tmdb.org/t/p/w500${p.file_path}`, src: 'TMDB' } })), data: false };
    }
    // musica: tutte le uscite dello stesso album (release group) su MusicBrainz
    let rg = '';
    const code = String(fields.barcode || '').replace(/\D/g, '');
    if (code.length >= 8) rg = (await mbJSON(`https://musicbrainz.org/ws/2/release/?query=${enc(`barcode:${code}`)}&fmt=json&limit=1`).catch(() => null))?.releases?.[0]?.['release-group']?.id || '';
    if (!rg) {
      const q = `releasegroup:(${luc(title)})${fields.artist ? ` AND artist:(${luc(fields.artist)})` : ''}`;
      const g = (await mbJSON(`https://musicbrainz.org/ws/2/release-group/?query=${enc(q)}&fmt=json&limit=5`))?.['release-groups'] || [];
      rg = (g.find(x => sim(norm(x.title), norm(title)) >= 0.8) || g[0])?.id || '';
    }
    if (!rg) return { list: [] };
    const j = await mbJSON(`https://musicbrainz.org/ws/2/release?release-group=${rg}&inc=artist-credits+labels+media&fmt=json&limit=100`);
    const rels = (j?.releases || []).map(r => mbRelease(r, rg)).sort((a, b) => b.art - a.art || String(a.rel.date || '9').localeCompare(String(b.rel.date || '9')));
    return { list: rels.slice(0, 30).map(x => ({ img: x.art ? x.row.img : '', t: [x.label, x.yr].filter(Boolean).join(' · ') || x.rel.title, sub: [country(x.rel.country), x.data.fields.format || (x.rel.media || []).map(m => m.format).join(' + '), x.cat].filter(Boolean).join(' · '), data: x.data })), data: true };
  }
  async function openCover() {
    const t = type(), f = form();
    if (!f.title.value.trim()) { toast('Type the title first'); f.title.focus(); return; }
    const fields = readForm().fields || {};
    const box = $('#lookup');
    box.hidden = false;
    cv = { list: null, sel: 0, upd: t !== 'film', t };
    const my = ++tok;
    renderCover();
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try {
      const out = await coverList(t, f, fields);
      if (my !== tok || !cv) return;
      cv.list = out.list; cv.data = out.data;
    } catch (e) {
      if (my !== tok || !cv) return;
      cv.list = []; cv.err = errText(e, t === 'film' ? 'Films' : t === 'musica' ? 'Music' : t === 'giochi' ? 'Board games' : t === 'videogiochi' ? 'Video games' : 'Books');
    }
    renderCover();
  }
  function renderCover() {
    const s = cv, f = form();
    const cur = $('#photo-preview').hidden ? '' : $('#photo-preview').src;
    const src = { film: 'TMDB', musica: 'MusicBrainz', giochi: 'BoardGameGeek', videogiochi: 'IGDB' }[s.t] || 'Google Books';
    const sq = ['musica', 'giochi'].includes(s.t) ? ' sq' : '';
    const head = `<div class="lk-chosen">${cur ? `<img src="${esc(cur)}" alt="">` : placeholder(f.title.value)}<div><b>${esc(f.title.value)}</b><small>${s.list ? `${s.list.length} other cover${s.list.length === 1 ? '' : 's'} · ${src}` : 'Looking for other editions…'}</small></div><button type="button" class="btn sm" data-lk="cvclose">✕ Close</button></div>`;
    const tile = (k, img, t, sub) => `<button type="button" class="lk-pt lk-ed${sq}${s.sel === k ? ' on' : ''}" data-lkcv="${k}">${img ? `<img src="${esc(img)}" alt="${esc(t)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'lk-ph',textContent:'No image'}))">` : '<div class="lk-ph">No image</div>'}<b>${esc(t)}</b><small>${esc(sub)}</small></button>`;
    const mine = `<button type="button" class="lk-pt lk-ed mine${sq}" data-lk="cvcam"><div class="lk-ph cam">📷</div><b>Take a photo</b><small>of your copy</small></button>
      <button type="button" class="lk-pt lk-ed mine${sq}" data-lk="cvgal"><div class="lk-ph cam">🖼️</div><b>From gallery</b><small>a photo you have</small></button>`;
    const body = !s.list ? '<p class="hint">Searching…</p>' : `
      ${s.err ? `<p class="hint">⚠️ ${esc(s.err)}</p>` : !s.list.length ? `<p class="hint">No other editions found online for this title. You can use a photo of your copy.</p>` : ''}
      <div class="lbl">Which cover do you have?</div>
      <div class="lk-prints">${s.list.map((o, k) => tile(k, o.img, o.t, o.sub)).join('')}${mine}</div>
      ${s.list.length ? `${s.data ? `<label class="check lk-upd"><input type="checkbox" id="lk-upd"${s.upd ? ' checked' : ''}> Also update ${s.t === 'musica' ? 'label, year, country and catalog no.' : s.t === 'giochi' ? 'publisher, year, language and barcode' : s.t === 'videogiochi' ? 'the region' : 'publisher, year and ISBN'}</label>` : ''}
      <button type="button" class="btn primary lk-use" data-lk="cvuse">✓ Use this cover</button>` : ''}
      <p class="hint">${s.t === 'musica' ? 'All the releases of this album on MusicBrainz, the ones with a cover first. ▦ The barcode finds the exact one.' : s.t === 'film' ? 'The posters of this film on TMDB, Italian first.' : s.t === 'giochi' ? `The box of each edition on BoardGameGeek, Italian first. ${BGG_BADGE()}` : s.t === 'videogiochi' ? 'The main cover, the covers of each region and the artworks on IGDB.' : 'Other editions of this book.'}</p>`;
    $('#lookup').innerHTML = `<div class="lk-head">🔄 Change cover</div><div class="lk-res" id="lk-res">${head}${body}</div>`;
  }
  function closeCover() {
    if (!cv) return;
    cv = null;
    if (editMode) { $('#lookup').hidden = true; $('#lookup').innerHTML = ''; } else render();
  }
  function undo() {
    const f = form();
    f.querySelectorAll('[data-lk-old]').forEach(el => { el.value = el.dataset.lkOld; delete el.dataset.lkOld; el.classList.remove('lk-f'); });
    if (extra?.imageUrl) showPhoto(prevImg || '');
    extra = null; filledFrom = ''; prevImg = null;
    if (editMode) { $('#lookup').hidden = true; $('#lookup').innerHTML = ''; return; }
    render();
  }

  /* ---------- Codici a barre ---------- */
  const isISBN = d => /^97[89]\d{10}$/.test(d) || /^\d{9}[\dX]$/i.test(d);
  // il codice letto va nel campo ISBN / Barcode della collezione
  function setCode(digits) {
    const f = TYPES[type()].fields.find(x => x.code);
    const el = f && form().elements[`f_${f.key}`];
    if (el && !el.value) { el.value = digits; el.classList.add('lk-f'); }
  }
  // nome del prodotto da un codice EAN/UPC (database gratuito UPCitemdb, poche ricerche al giorno)
  async function upcTitle(code) {
    const j = await getJSON(`https://api.upcitemdb.com/prod/trial/lookup?upc=${code}`).catch(() => null);
    const t = j?.items?.[0]?.title;
    if (!t) return null;
    return t.replace(/\s*[\[(][^\])]*[\])]/g, ' ').replace(/\b(DVD|Blu-?ray|4K|Ultra HD|UHD|Digital|Widescreen|Board Game|Card Game|Game)\b.*$/i, '').replace(/[\s,:\-–]+$/, '').trim() || t;
  }

  /* ---------- 📷 Da una foto: carta o copertina ---------- */
  const PHOTO_TYPES = ['carte', 'libri', 'fumetti', 'manga', 'film', 'giochi', 'videogiochi'];
  const BOOKISH = ['libri', 'fumetti', 'manga'];
  // somiglianza tra due nomi (0…1), per perdonare gli errori di lettura
  function sim(a, b) {
    a = String(a || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); b = String(b || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    if (!a || !b) return 0;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return 1 - prev[b.length] / Math.max(a.length, b.length);
  }
  // un nome letto con qualche errore: prima intero, poi le parole più lunghe
  async function namesLike(q) {
    const words = q.split(' ').filter(w => w.length >= 4).sort((a, b) => b.length - a.length);
    for (const t of [q, ...words.slice(0, 2)]) {
      if (!t || t.length < 3) continue;
      const l = await CARD[game].names(t).catch(() => []);
      if (l?.length) return l.sort((a, b) => sim(b.name, q) - sim(a.name, q));
    }
    return [];
  }
  const exactPick = async name => (await CARD[game].names(name).catch(() => [])).find(n => n.name.toLowerCase() === name.toLowerCase());
  const scryPick = c => { const im = c.image_uris || c.card_faces?.[0]?.image_uris || {}; return { name: c.name, img: im.small, sub: `Magic · ${(c.type_line || '').split(' // ')[0]}` }; };
  // dai dati letti alla carta (e alla stampa) giusta
  async function cardFromRead(r) {
    if (game === 'magic' && r.set && r.number) {
      const c = await getJSON(`https://api.scryfall.com/cards/${enc(r.set.toLowerCase())}/${enc(r.number)}`).catch(() => null);
      if (c && (!r.name || r.nameConf < 75 || sim(c.name.split(' // ')[0], r.name) > 0.35)) return { pick: scryPick(c), want: { key: `${c.set}:${c.collector_number}` } };
    }
    if (game === 'pokemon' && r.number && r.total) {
      const total = Number(String(r.total).replace(/\D/g, ''));
      const sets = (await tcgSets()).filter(s => s.cardCount?.official === total && !/^(A\d|P-A|B\d)/.test(s.id)).slice(-10);
      const found = [];
      await Promise.all(sets.map(async s => {
        for (const n of [...new Set([r.number, String(Number(r.number) || r.number)])]) {
          const c = await getJSON(`https://api.tcgdex.net/v2/en/sets/${enc(s.id)}/${enc(n)}`).catch(() => null);
          if (c?.name) { found.push(c); break; }
        }
      }));
      found.sort((a, b) => sim(b.name, r.name) - sim(a.name, r.name));
      const best = found[0];
      if (best && sim(best.name, r.name) >= 0.45) {
        const pick = await exactPick(best.name);
        if (pick) return { pick, want: { key: best.id } };
      }
      // nome non letto: le carte con quel numero diventano la lista da cui scegliere
      if (found.length && (!r.name || r.name.length < 3)) {
        const list = (await Promise.all([...new Set(found.map(c => c.name))].slice(0, 6).map(exactPick))).filter(Boolean);
        if (list.length) return { list };
      }
      // carta giapponese: numero e totale dei set giapponesi (es. 155/103 di 30th CELEBRATION)
      const jsets = (await jaSets()).filter(s => s.cardCount?.official === total && !pocketId(s.id)).slice(-6);
      for (const s of jsets.reverse()) {
        const c = await getJSON(`https://api.tcgdex.net/v2/ja/sets/${enc(s.id)}/${enc(r.number)}`).catch(() => null)
          || (String(Number(r.number)) !== String(r.number) ? await getJSON(`https://api.tcgdex.net/v2/ja/sets/${enc(s.id)}/${enc(String(Number(r.number)))}`).catch(() => null) : null)
          || await getJSON(`https://api.tcgdex.net/v2/ja/sets/${enc(s.id)}/${enc(String(r.number).padStart(3, '0'))}`).catch(() => null);
        if (!c?.name) continue;
        const enName = await enNameOfJa(c);
        const pick = enName && await exactPick(enName);
        if (pick) return { pick, want: { key: 'ja:' + c.id, lang: 'JA' } };
      }
    }
    if (game === 'yugioh' && r.code) {
      const info = await getJSON(`https://db.ygoprodeck.com/api/v7/cardsetsinfo.php?setcode=${enc(r.code)}`).catch(() => null);
      const pick = info?.name && await exactPick(info.name);
      if (pick) return { pick, want: { key: r.code } };
    }
    if (game === 'onepiece' && r.code) {
      const l = await getJSON(`https://optcgapi.com/api/sets/card/${enc(r.code)}/`).catch(() => null) || await getJSON(`https://optcgapi.com/api/decks/card/${enc(r.code)}/`).catch(() => null);
      const name = Array.isArray(l) && String(l[0]?.card_name || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
      const pick = name && await exactPick(name);
      if (pick) return { pick, want: { key: r.code } };
    }
    if (!r.name || r.name.length < 3) return {};
    if (game === 'magic') {
      const c = await getJSON(`https://api.scryfall.com/cards/named?fuzzy=${enc(r.name)}`).catch(() => null);
      if (c) return { pick: scryPick(c), want: { set: r.set } };
    }
    const list = await namesLike(r.name);
    if (list[0] && sim(list[0].name, r.name) >= 0.8) return { pick: list[0], want: { set: r.set } };
    return { list };
  }
  const norm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  async function searchCover(r, kind) {
    if (!BOOKISH.includes(kind)) return searchCoverOther(r, kind);
    const words = [...new Set(norm(r.lines.join(' ')).split(/[^a-z0-9]+/).filter(w => w.length >= 3))];
    const score = o => {
      const hay = norm([o.title, o.authors, o.publisher].join(' ')).split(/[^a-z0-9]+/).filter(Boolean);
      return words.filter(w => hay.some(h => h === w || (w.length >= 5 && sim(h, w) >= 0.8))).length / Math.max(1, words.length);
    };
    const tries = [...new Set([r.lines.join(' '), ...r.bySize, r.bySize.slice(0, 2).join(' ')].map(t => t.trim()).filter(t => t.replace(/[^\p{L}]/gu, '').length >= 4))].slice(0, 5);
    const seen = new Map();
    let used = '';
    for (const q of tries) {
      const { list } = await bookList(q.toLowerCase());
      for (const o of list) { const k = o.isbn || norm(o.title + o.authors); if (!seen.has(k)) seen.set(k, { o, s: score(o) }); }
      if (!used && list.length) used = q;
      if ([...seen.values()].some(x => x.s >= 0.5) && seen.size >= 3) break;
    }
    const ranked = [...seen.values()].filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 20);
    return { used: used || tries[0] || '', list: ranked.map(x => bookRow(x.o, kind)), note: busyNote() };
  }
  // film e giochi da tavolo: stessa idea dei libri, con TMDB o BoardGameGeek
  async function searchCoverOther(r, kind) {
    const words = [...new Set(norm(r.lines.join(' ')).split(/[^a-z0-9]+/).filter(w => w.length >= 3))];
    const plain = h => String(h || '').replace(/<[^>]+>/g, ' ');
    const score = row => {
      const hay = norm(row.title + ' ' + plain(row.sub)).split(/[^a-z0-9]+/).filter(Boolean);
      return words.filter(w => hay.some(h => h === w || (w.length >= 5 && sim(h, w) >= 0.8))).length / Math.max(1, words.length);
    };
    const find = kind === 'film' ? searchMovies : kind === 'videogiochi' ? searchVideoGames : searchGames;
    // prima la scritta più grande da sola (di solito il titolo), poi le altre combinazioni
    const tries = [...new Set([r.bySize[0], r.lines.join(' '), ...r.bySize.slice(1), r.bySize.slice(0, 2).join(' ')].filter(Boolean).map(t => t.trim()).filter(t => t.replace(/[^\p{L}]/gu, '').length >= 3))].slice(0, 5);
    const seen = new Map();
    let used = '';
    for (const q of tries) {
      const { list } = await find(q.toLowerCase());   // senza chiave o senza funzione: l'errore arriva al riquadro
      for (const x of list) { const k = norm(x.row.title + plain(x.row.sub)); if (!seen.has(k)) seen.set(k, { x, s: score(x.row) }); }
      if (!used && list.length) used = q;
      if ([...seen.values()].some(v => v.s >= 0.5) && seen.size >= 3) break;
    }
    const ranked = [...seen.values()].filter(v => v.s > 0).sort((a, b) => b.s - a.s).slice(0, 20);
    return { used: used || tries[0] || '', list: ranked.map(v => v.x) };
  }
  const chip = (t, x) => t ? `<span${x ? ' class="x"' : ''}>${esc(t)}</span>` : '';
  const readHTML = (img, title, chips, foot) =>
    `<div class="lk-read"><img src="${img}" alt=""><div class="r"><b class="h">${title}</b>${chips ? `<div class="lk-chips">${chips}</div>` : ''}<!--st-->${foot}</div></div>`;
  const altLinks = () => `<div class="lk-alt">Not right? <button type="button" class="linkb" data-lk="photo">📷 Retake</button>${type() !== 'carte' ? ' · <button type="button" class="linkb" data-lk="scan">▦ Barcode</button>' : ''} · or edit the search above</div>`;
  async function fromPhoto() {
    const t0 = type();
    const shot = await PhotoID.capture(t0 === 'carte' ? 'card' : 'cover', game, t0 === 'giochi' ? 'box' : t0 === 'film' || t0 === 'videogiochi' ? 'case' : 'book');
    if (!shot) return;
    // nella fotocamera hai cambiato tra carta e copertina: cambia anche la collezione
    if (shot.mode === 'card' && t0 !== 'carte') { form().type.value = 'carte'; form().type.dispatchEvent(new Event('change')); }
    if (shot.mode === 'cover' && t0 === 'carte') { form().type.value = 'libri'; form().type.dispatchEvent(new Event('change')); }
    render();
    const my = ++tok;
    results = []; cardState = null; readBox = '';
    const sm = document.createElement('canvas');
    sm.width = 120; sm.height = Math.round(120 * shot.canvas.height / shot.canvas.width);
    sm.getContext('2d').drawImage(shot.canvas, 0, 0, sm.width, sm.height);
    const img = sm.toDataURL('image/jpeg', 0.8);
    if (shot.mode === 'cover') {
      const k = Math.min(1, 800 / Math.max(shot.canvas.width, shot.canvas.height)), big = document.createElement('canvas');
      big.width = Math.round(shot.canvas.width * k); big.height = Math.round(shot.canvas.height * k);
      big.getContext('2d').drawImage(shot.canvas, 0, 0, big.width, big.height);
      lastPhoto = big.toDataURL('image/jpeg', 0.82);
    }
    const card = shot.mode === 'card';
    const res = $('#lk-res');
    const first = PhotoID.firstTime(card ? 'eng' : 'ita+eng');
    res.innerHTML = readHTML(img, card ? 'Reading the card…' : 'Reading the cover…', '', `<div class="lk-st" id="lk-prog">${first ? `Downloading the text reader (about ${card ? 7 : 9} MB, only the first time)…` : 'Reading the text…'}</div>`);
    const progress = m => {
      const el = $('#lk-prog');
      if (!el || my !== tok) return;
      if (/loading/.test(m.status) && first) el.textContent = `Downloading the text reader… ${Math.round((m.progress || 0) * 100)}%`;
      else if (/recognizing/.test(m.status)) el.textContent = 'Reading the text…';
    };
    let r;
    try { r = card ? await PhotoID.readCard(shot.canvas, game, shot.framed, progress) : await PhotoID.readCover(shot.canvas, progress); }
    catch (e) { if (my === tok) res.innerHTML = `<p class="hint">⚠️ ${esc(e.message || 'The text could not be read.')}</p>`; return; }
    if (my !== tok) return;
    if (card) {
      const num = r.code || [r.number, r.total].filter(Boolean).join('/');
      if (!r.name && !num) {
        res.innerHTML = readHTML(img, 'Read on the card', '', `<div class="lk-st bad">⚠️ No text found. Fit the card in the frame, with good light and no reflections.</div>${altLinks()}`);
        return;
      }
      readBox = readHTML(img, 'Read on the card', [chip(r.name), chip(num && `# ${num}`), chip(!r.code && r.set), chip(r.lang)].join(''), altLinks());
      res.innerHTML = readBox.replace('<!--st-->', '<div class="lk-st">Looking for the card…</div>');
      let found;
      try { found = await cardFromRead(r); } catch { found = {}; }
      if (my !== tok) return;
      if (found.pick) {
        lastQ = found.pick.name; $('#lk-q').value = lastQ;
        openCard(found.pick, { ...found.want, lang: r.lang || found.want?.lang });
        return;
      }
      lastQ = r.name || ''; $('#lk-q').value = lastQ;
      readBox = readBox.replace('<!--st-->', `<div class="lk-st">${found.list?.length ? 'Not sure about the name: pick the card' : 'No card with this name: fix the spelling above'}</div>`);
      showResults({ list: (found.list || []).map(n => ({ row: { img: n.img, title: n.name, sub: n.sub }, cardPick: n })) });
      return;
    }
    // copertina
    if (!r.query || r.query.replace(/[^\p{L}]/gu, '').length < 3) {
      res.innerHTML = readHTML(img, 'Read on the cover', r.dropped.map(x => chip(x, true)).join(''), `<div class="lk-st bad">⚠️ Not enough text on this cover (only artwork or a stylised logo).</div>
        <div class="lk-fb"><button type="button" class="btn" data-lk="scan">▦ Scan the barcode</button><button type="button" class="btn" data-lk="typeit">⌨️ Type the title</button></div>`);
      return;
    }
    readBox = readHTML(img, 'Read on the cover', r.lines.map(x => chip(x)).join('') + r.dropped.map(x => chip(x, true)).join(''), altLinks());
    res.innerHTML = readBox.replace('<!--st-->', `<div class="lk-st">Looking for the ${type() === 'film' ? 'film' : ['giochi', 'videogiochi'].includes(type()) ? 'game' : 'book'}…</div>`);
    let out;
    try { out = await searchCover(r, type()); }
    catch (e) {
      if (my !== tok) return;
      if (['signin', 'nofn', 'nokey', 'forbidden'].includes(e.message)) { readBox = readBox.replace('<!--st-->', ''); showResults({ list: [] }, [`⚠️ ${errText(e, { film: 'Films', videogiochi: 'Video games' }[type()] || 'Board games')}`]); return; }
      out = { list: [], used: r.query };
    }
    if (my !== tok) return;
    lastQ = out.used.toLowerCase(); $('#lk-q').value = lastQ;
    readBox = readBox.replace('<!--st-->', out.list.length ? `<div class="lk-st">Best matches first: pick your ${type() === 'film' ? 'film' : ['giochi', 'videogiochi'].includes(type()) ? 'game' : 'book'}</div>` : `<div class="lk-st bad">Nothing matches this text. Try ▦ the barcode, or type the title above.</div>`);
    showResults(out, [out.note]);
  }

  /* ---------- Il riquadro di ricerca ---------- */
  function render() {
    const t = type();
    const box = $('#lookup');
    box.hidden = false;
    if (t === 'carte') { const g = GAMES.find(x => x[0] === form().elements.f_game?.value); if (g) game = g[1]; }
    const gameRow = t === 'carte' ? `<div class="lk-games">${GAMES.map(([l, k]) => `<button type="button" class="${game === k ? 'on' : ''}" data-lkgame="${k}">${esc(l)}</button>`).join('')}</div>` : '';
    const src = t === 'carte' ? `${esc(GAMES.find(x => x[1] === game)[0])} → <b>${GAMES.find(x => x[1] === game)[2]}</b> · 📷 photo or card name` : SRC[t] || '';
    box.innerHTML = `<div class="lk-head">🔎 Search online <span>${TYPES[t].icon} ${esc(TYPES[t].label)}</span></div>
      ${gameRow}
      <div class="lk-row"><input type="search" id="lk-q" placeholder="${t === 'carte' ? 'Card name…' : t === 'musica' ? 'Album, artist or barcode…' : t === 'riviste' ? 'Magazine, ISSN or ISBN…' : ['libri', 'fumetti', 'manga'].includes(t) ? 'Title, author or ISBN…' : 'Name…'}" autocomplete="off" enterkeyhint="search" value="${esc(lastQ)}">${PHOTO_TYPES.includes(t) ? '<button type="button" class="btn bcb" data-lk="photo" aria-label="Recognise from a photo" title="Recognise from a photo">📷</button>' : ''}${t !== 'carte' ? '<button type="button" class="btn bcb" data-lk="scan" aria-label="Scan a barcode" title="Scan a barcode">▦</button>' : ''}<button type="button" class="btn" data-lk="go">Search</button></div>
      <div class="lk-src">${src}</div>
      <div class="lk-res" id="lk-res"></div>`;
    const q = $('#lk-q');
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); readBox = ''; clearTimeout(typeTimer); run(); } });
    q.addEventListener('input', () => { readBox = ''; clearTimeout(typeTimer); typeTimer = setTimeout(() => { if (q.value.trim().length >= 3) run(); }, 600); });
  }
  let lastRun = { q: '', t: 0 };
  async function run(force) {
    const q = $('#lk-q')?.value.trim();
    if (!q || q.length < 2) return;
    if (!force && q === lastRun.q && type() === lastRun.type && Date.now() - lastRun.t < 1500) return;
    lastRun = { q, type: type(), t: Date.now() };
    lastQ = q;
    const t = type(), my = ++tok;
    cardState = null;
    const res = $('#lk-res');
    res.innerHTML = '<p class="hint">Searching…</p>';
    let out;
    const what = { riviste: 'Magazines', film: 'Films', giochi: 'Board games', videogiochi: 'Video games', carte: 'Cards', musica: 'Music' }[t] || 'Books';
    // un codice a barre che non è un ISBN (film, giochi, fumetti americani): prima il nome del prodotto
    let sq = q, codeNote = '';
    const digits = q.replace(/[\s-]/g, '');
    if (/^\d{8,14}$/.test(digits) && !isISBN(digits) && t !== 'musica' && t !== 'carte' && t !== 'riviste') {
      setCode(digits);
      const name = await upcTitle(digits);
      if (my !== tok) return;
      if (!name) { res.innerHTML = `<p class="hint">Barcode <b>${esc(digits)}</b> is saved in the card, but it isn't in the free barcode database: type the title to search.</p>`; return; }
      sq = name; codeNote = `Barcode ${digits}: “${name}”`;
    }
    try {
      out = t === 'carte' ? await searchCards(sq) : await search(t, sq);
    } catch (e) { if (my === tok) res.innerHTML = `<p class="hint">⚠️ ${esc(errText(e, what))}</p>`; return; }
    if (my !== tok) return;
    results = out.list;
    showResults(out, [codeNote, out.note]);
  }
  function showResults(out, notes = []) {
    results = out.list;
    $('#lk-res').innerHTML = readBox + notes.filter(Boolean).map(n => `<p class="hint">${esc(n)}</p>`).join('') + (results.map((r, k) => r.head ? `<div class="lbl">${esc(r.head)}</div>` :
      `<button type="button" class="lk-rrow" data-lkr="${k}">${thumb(r.row.img, r.row.title, r.row.sq)}<span class="t"><b>${esc(r.row.title)}</b><small>${r.row.sub || ''}</small></span><span class="go">›</span></button>`).join('')
      || (out.quiet ? '' : '<p class="hint">Nothing found. Try other words, or fill the card by hand.</p>'));
  }
  async function click(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const ds = b.dataset;
    if (ds.lkgame) { game = ds.lkgame; const g = GAMES.find(x => x[1] === game); const sel = form().elements.f_game; if (sel) sel.value = g[0]; render(); if (lastQ) run(true); return; }
    if (ds.lk === 'go') { readBox = ''; clearTimeout(typeTimer); run(); return; }
    if (ds.lk === 'photo') { fromPhoto(); return; }
    if (ds.lk === 'typeit') { readBox = ''; $('#lk-res').innerHTML = ''; $('#lk-q').value = ''; $('#lk-q').focus(); return; }
    if (ds.lk === 'scan') {
      const code = await Barcode.scan();
      if (!code) return;
      readBox = '';
      const digits = code.replace(/[\s-]/g, '');
      // un ISBN porta ai libri (se non sei già in fumetti o manga)
      if (isISBN(digits) && !['libri', 'fumetti', 'manga', 'riviste'].includes(type())) { form().type.value = 'libri'; form().type.dispatchEvent(new Event('change')); }
      setCode(digits);
      $('#lk-q').value = digits;
      toast(`▦ ${digits}`);
      run();
      return;
    }
    if (ds.lkcv != null && cv) { cv.sel = Number(ds.lkcv); renderCover(); return; }
    if (ds.lk === 'cvclose') { closeCover(); return; }
    if (ds.lk === 'cvcam') { $('#photo-input').click(); return; }
    if (ds.lk === 'cvgal') { $('#photo-gal').click(); return; }
    if (ds.lk === 'cvuse' && cv?.list?.[cv.sel]) {
      const o = cv.list[cv.sel], upd = !!$('#lk-upd')?.checked && cv.data;
      cv = null;
      // solo la copertina, oppure anche i dati di quell'edizione (il titolo resta il tuo)
      const d = upd ? { ...o.data, title: undefined } : { img: o.data.img, imgCheck: o.data.imgCheck };
      if (!d.img && !d.imgCheck) { toast('This edition has no cover image'); return; }
      await fill({ ...d, src: 'cover' });
      if (!extra?.imageUrl) { toast('The cover image could not be loaded'); }
      return;
    }
    if (ds.lk === 'undo') { undo(); return; }
    if (ds.lk === 'again') { render(); if (lastQ) run(true); return; }
    if (ds.lk === 'back') { const cardStateWasCard = !!cardState; cardState = null; edState = null; if (results.length && !cardStateWasCard) showResults({ list: results }); else run(true); return; }
    if (ds.lked != null && edState) { edState.sel = ds.lked === 'mine' ? 'mine' : Number(ds.lked); renderEditions(); return; }
    if (b.id === 'lk-upd') return;
    if (ds.lk === 'useed' && edState?.list) {
      const s = edState;
      edState = null;
      if (s.sel === 'mine') {
        const d = bookData(s.base, s.kind); d.img = '';
        await fill(d);
        pendingPhoto = lastPhoto; showPhoto(lastPhoto);
      } else await fill(bookData(s.list[s.sel], s.kind));
      return;
    }
    if (ds.lkv != null && vState?.list) { vState.sel = ds.lkv === 'base' ? 'base' : Number(ds.lkv); renderVersions(); return; }
    if (ds.lk === 'vback') { vState = null; tok++; showResults({ list: results }); return; }
    if (ds.lkrel != null && rState?.list) { rState.sel = ds.lkrel === 'base' ? 'base' : Number(ds.lkrel); renderReleases(); return; }
    if (ds.lk === 'rback') { rState = null; tok++; showResults({ list: results }); return; }
    if (ds.lk === 'userel' && rState?.list) { const d = releaseData(rState); rState = null; await fill(d); return; }
    if (ds.lk === 'usev' && vState?.list) { const d = versionData(vState); vState = null; await fill(d); return; }
    if (ds.lkr != null) {
      const r = results[Number(ds.lkr)];
      if (r.data) b.classList.add('on');
      await choose(r);
      return;
    }
    if (ds.lkfin != null) { cardState.fin = ds.lkfin; renderPrints(); return; }
    if (ds.lkview && cardState?.prints) {
      const st = cardState;
      st.view = ds.lkview;
      if (st.sel != null && !!st.prints[st.sel]?.jp !== (st.view === 'ja')) st.sel = null;
      if (st.view === 'ja' && (!st.jpState || st.jpState === 'error')) {
        st.jpState = 'loading'; renderPrints();
        const ja = await CARD[game].jpPrints(st.pick.name, st.pick).catch(() => null);
        if (cardState !== st) return;
        st.jpState = ja ? 'done' : 'error';
        if (ja) st.prints.push(...ja);
        const mine = st.prints.filter(p => p.jp);
        if (mine.length === 1 && st.view === 'ja') st.sel = st.prints.indexOf(mine[0]);
      }
      // la finitura più comune tra le stampe di questa lingua
      const here = st.prints.filter(p => !!p.jp === (st.view === 'ja'));
      const fins = CARD[game].finishes;
      if (here.length && fins.length) st.fin = [...fins].sort((a, b) => here.filter(p => p.has[b] !== false).length - here.filter(p => p.has[a] !== false).length)[0];
      renderPrints(); return;
    }
    if (ds.lkpt != null) {
      cardState.sel = Number(ds.lkpt);
      const p = cardState.prints[cardState.sel];
      if (p.has[cardState.fin] === false) cardState.fin = CARD[game].finishes.find(f => p.has[f] !== false) || cardState.fin;
      renderPrints(); return;
    }
    if (ds.lk === 'use' && cardState?.sel != null) {
      const p = cardState.prints[cardState.sel];
      const d = p.fill(cardState.fin);
      if (cardState.lang && !p.jp) d.fields = { ...d.fields, language: cardState.lang === 'JA' ? 'JP' : cardState.lang };
      const price = p.cur === '€' ? p.price[cardState.fin] : null;
      await fill({ ...d, value: price ?? undefined, src: GAMES.find(x => x[1] === game)[2] });
    }
  }

  // un risultato scelto: apre le stampe, le edizioni… oppure compila subito
  async function choose(r) {
    if (r.bgg) return openVersions(r);
    if (r.igdb) return openReleases(r);
    if (r.cardPick) return openCard(r.cardPick);
    if (r.book) return openEditions(r);
    return fill(r.data);
  }
  const search = (t, q) => t === 'riviste' ? searchMagazines(q) : t === 'musica' ? searchMusic(q) : t === 'film' ? searchMovies(q) : t === 'giochi' ? searchGames(q) : t === 'videogiochi' ? searchVideoGames(q) : searchBooks(q, t);
  return {
    // per la ricerca dalla barra in alto (explore.js)
    sim, search, use: fill,
    pick(r, list, q) { results = list; lastQ = q; $('#lk-q').value = q; showResults({ list }); return choose(r); },
    // nuova scheda: mostra la ricerca; modifica: nascosta
    show(isNew) {
      extra = null; filledFrom = ''; results = []; cardState = null; edState = null; vState = null; rState = null; lastPhoto = ''; lastQ = ''; tok++;
      cv = null; prevImg = null; editMode = !isNew;
      form().querySelectorAll('.lk-f').forEach(el => el.classList.remove('lk-f'));
      form().querySelectorAll('[data-lk-old]').forEach(el => { delete el.dataset.lkOld; });
      const box = $('#lookup');
      if (!isNew) { box.hidden = true; box.innerHTML = ''; return; }
      render();
    },
    typeChanged() { if (!$('#lookup').hidden && !filledFrom) { results = []; cardState = null; render(); } },
    extra: () => extra,
    coverTypes: COVER_TYPES,
    cover: openCover,
    coverClosed: closeCover,
    bind() { $('#lookup').addEventListener('click', click); },
  };
})();
