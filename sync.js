'use strict';

/* ===================== Sincronizzazione tra dispositivi (Supabase) =====================
   Ogni carta è una riga { id, data, deleted, updated_at } visibile solo al proprio account.
   Vince la modifica più recente (updatedAt). Le cancellazioni viaggiano come "lapidi".
   Lo storico dei valori si unisce giorno per giorno. Usa lo stato e le funzioni di app.js. */

const SUPA_URL = 'https://rbvwojywfqdywjgislwf.supabase.co';
const SUPA_KEY = 'sb_publishable_Lo4cmbarSTsUrByIH8qrWQ_tc4lib5D';   // chiave pubblica: protetta dalle regole del database

const Sync = (() => {
  const LS = {
    get: (k, d = null) => { try { return JSON.parse(localStorage.getItem('sync:' + k)) ?? d; } catch { return d; } },
    set: (k, v) => localStorage.setItem('sync:' + k, JSON.stringify(v)),
    del: k => localStorage.removeItem('sync:' + k),
  };
  let running = null, timer = null, again = false;

  /* ---------- Accesso ---------- */
  const session = () => LS.get('session');
  const user = () => session()?.user || null;

  async function auth(path, body) {
    const r = await fetch(`${SUPA_URL}/auth/v1/${path}`, {
      method: 'POST', headers: { apikey: SUPA_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.msg || j.error_description || j.message || `HTTP ${r.status}`);
    return j;
  }
  function keep(j) {
    LS.set('session', { access_token: j.access_token, refresh_token: j.refresh_token,
      expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: { id: j.user?.id, email: j.user?.email } });
  }
  async function token() {
    const s = session();
    if (!s) throw new Error('Not signed in');
    if (s.expires_at - 60 > Date.now() / 1000) return s.access_token;
    // un solo rinnovo alla volta: due richieste insieme con lo stesso refresh token fanno invalidare la sessione
    if (!refreshing) refreshing = auth('token?grant_type=refresh_token', { refresh_token: s.refresh_token }).then(keep).finally(() => { refreshing = null; });
    try { await refreshing; }
    catch (e) {
      // sessione scaduta del tutto ("Refresh token is not valid", "Invalid Refresh Token"…): serve rientrare
      if (/invalid|not valid|not found|revoked|already used/i.test(e.message) && session()) { LS.del('session'); renderSync(); if (typeof toast === 'function') toast('Your Sync session expired: sign in again from the menu', 5000); }
      throw e;
    }
    return session().access_token;
  }
  let refreshing = null;

  async function signIn(email, password) {
    keep(await auth('token?grant_type=password', { email, password }));
    resetMarks();
    renderSync();
    return syncNow(true);
  }
  async function signUp(email, password) {
    const j = await auth(`signup?redirect_to=${encodeURIComponent(location.origin + location.pathname)}`, { email, password });
    if (j.access_token) { keep(j); resetMarks(); renderSync(); return syncNow(true); }
    return 'confirm';   // serve confermare l'email
  }
  function signOut() {
    LS.del('session'); resetMarks();
    renderSync();
  }
  function resetMarks() { ['pulledAt', 'histPulledAt', 'pushedAt', 'histPushed', 'lastSync', 'checkedAt'].forEach(LS.del); }

  /* ---------- REST ---------- */
  async function rest(path, { method = 'GET', body, prefer } = {}) {
    const headers = { apikey: SUPA_KEY, Authorization: `Bearer ${await token()}` };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (prefer) headers.Prefer = prefer;
    const r = await fetch(`${SUPA_URL}/rest/v1/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!r.ok) { const t = await r.text(); throw new Error(`${r.status} ${t.slice(0, 160)}`); }
    return r.status === 204 ? null : r.json().catch(() => null);
  }
  async function pullAll(table, since, select) {
    // Le righe caricate insieme hanno lo stesso synced_at: si va avanti per posizione, non per data,
    // altrimenti a cavallo di due pagine se ne perde qualcuna
    const out = [], key = select.split(',')[0], from = encodeURIComponent(since || '1970-01-01T00:00:00Z');
    for (;;) {
      const rows = await rest(`${table}?select=${select}&synced_at=gt.${from}&order=synced_at.asc,${key}.asc&limit=200&offset=${out.length}`);
      out.push(...rows);
      if (rows.length < 200) break;
    }
    return out;
  }
  const upsert = (table, rows, conflict) => rest(`${table}?on_conflict=${conflict}`, { method: 'POST', body: rows, prefer: 'resolution=merge-duplicates,return=minimal' });

  /* ---------- Lapidi delle cancellazioni ---------- */
  function markDeleted(id) {
    const t = LS.get('deleted', []);
    t.push({ id, at: Date.now() });
    LS.set('deleted', t);
    schedule();
  }

  // confronto che non dipende dall'ordine delle chiavi (il database le riordina)
  const stable = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a < b ? -1 : 1)) : x);

  // I prezzi del giorno non cambiano la data della carta, quindi sul server il valore può essere vecchio:
  // scaricando una carta si tiene il prezzo di mercato più recente dei due (mai al posto di un valore messo a mano)
  function freshPrice(r, l) {
    if (l && r.type === 'carte' && !r.valueManual && !l.valueManual && (l.market?.at || 0) > (r.market?.at || 0) && r.imageUrl === l.imageUrl
      && r.fields?.finish === l.fields?.finish && r.fields?.edition === l.fields?.edition) { r.market = l.market; r.value = l.value; }
    return r;
  }

  /* ---------- Sincronizzazione ---------- */
  async function run(full = false) {
    const startedAt = Date.now();
    let pulled = 0, pushed = 0;

    // una volta sola: riscarica tutto, per recuperare le modifiche coperte dal vecchio aggiornamento prezzi
    if (!LS.get('repull1')) { LS.del('pulledAt'); LS.set('repull1', true); }

    // 1) scarica le modifiche degli altri dispositivi
    const rows = await pullAll('items', LS.get('pulledAt'), 'id,data,deleted,updated_at,synced_at');
    if (rows.length) {
      const byId = new Map(items.map(i => [i.id, i]));
      const put = [], del = [];
      for (const r of rows) {
        const local = byId.get(r.id);
        const localAt = local?.updatedAt || 0;
        if (r.deleted) { if (local && r.updated_at >= localAt) del.push(r.id); }
        else if (r.data && (!local || r.updated_at > localAt)) put.push(freshPrice(r.data, local));
      }
      if (put.length) await DB.putMany(put);
      for (const id of del) await DB.delete(id);
      pulled = put.length + del.length;
      LS.set('pulledAt', rows[rows.length - 1].synced_at);
      if (pulled) items = await DB.all();
    }

    // Controllo completo (con "Sync now" e una volta al giorno): confronta l'elenco del server con le carte di qui
    // e recupera quelle rimaste indietro, in un senso o nell'altro
    const missed = [];
    if (full || Date.now() - LS.get('checkedAt', 0) > 864e5) {
      const list = [];
      for (;;) {
        const l = await rest(`items?select=id,updated_at,deleted&order=id.asc&limit=1000&offset=${list.length}`);
        list.push(...l);
        if (l.length < 1000) break;
      }
      const remote = new Map(list.map(r => [r.id, r])), local = new Map(items.map(i => [i.id, i])), tombs = new Set(LS.get('deleted', []).map(t => t.id));
      const want = list.filter(r => !r.deleted && !tombs.has(r.id) && (!local.has(r.id) || r.updated_at > (local.get(r.id).updatedAt || 0))).map(r => r.id);
      let got = 0;
      for (let k = 0; k < want.length; k += 50) {
        const l = await rest(`items?select=id,data&id=in.(${want.slice(k, k + 50).map(x => encodeURIComponent(`"${x}"`)).join(',')})`);
        const put = l.filter(r => r.data).map(r => freshPrice(r.data, local.get(r.id)));
        if (put.length) { await DB.putMany(put); got += put.length; }
      }
      const gone = items.filter(i => { const r = remote.get(i.id); return r?.deleted && r.updated_at >= (i.updatedAt || 0); });
      for (const i of gone) await DB.delete(i.id);
      if (got || gone.length) { pulled += got + gone.length; items = await DB.all(); }
      for (const i of items) { const r = remote.get(i.id); if (!r || (i.updatedAt || 0) > r.updated_at) missed.push(i.id); }
      LS.set('checkedAt', Date.now());
    }

    // storico: unisce i giorni. Per ogni giorno valgono i prezzi aggiornati più di recente (p); a parità quelli
    // già sul server, così i dispositivi mostrano la stessa curva. Le carte che mancano da una parte si aggiungono.
    if (!LS.get('histRepull1')) { LS.del('histPulledAt'); LS.set('histRepull1', true); }   // una volta: allinea i giorni passati
    const hrows = await pullAll('history', LS.get('histPulledAt'), 'day,data,synced_at');
    if (hrows.length) {
      const have = new Map(history.map(e => [e.day, e])), td = today();
      const merged = [], back = [];
      for (const r of hrows) {
        const mine = have.get(r.day), rv = r.data.v || {}, rp = r.data.p || 0;
        const theirs = !mine || (r.day !== td && rp >= (mine.p || 0));
        const e = { day: r.day, v: !mine ? rv : theirs ? { ...mine.v, ...rv } : { ...rv, ...mine.v }, est: mine ? mine.est : r.data.est, p: (theirs ? rp : mine.p) || undefined };
        if (!mine || stable(e.v) !== stable(mine.v)) merged.push(e);
        if (mine && r.day !== td && stable(e.v) !== stable(rv)) back.push(r.day);
      }
      if (merged.length) { await DB.putDays(merged); await loadHistory(); pulled ||= 1; }
      if (back.length) histDirty(back);
      // prezzi di oggi: se un altro dispositivo li ha aggiornati dopo di questo, si usano i suoi
      const best = hrows.reduce((a, r) => (r.data.p || 0) > (a?.data.p || 0) ? r : a, null);
      if (best && best.data.p > valuesAt()) {
        const put = [];
        for (const i of items) {
          const v = best.data.v[i.id]?.[0];
          if (v == null || i.type !== 'carte' || i.valueManual || (i.updatedAt || 0) > (best.data.t || best.data.p) || Number(i.value) === v) continue;
          i.value = v; put.push(i);
        }
        if (put.length) { await DB.putMany(put); pulled += put.length; }
        localStorage.setItem('valuesAt', String(best.data.p));
      }
      LS.set('histPulledAt', hrows[hrows.length - 1].synced_at);
    }

    // portfolio: vince la versione salvata più di recente
    const srows = await rest('settings?select=data,updated_at');
    const localPfAt = Number(localStorage.getItem('pfAt')) || 0;
    if (srows?.[0] && srows[0].updated_at > localPfAt && Array.isArray(srows[0].data?.portfolios)) {
      portfolios = srows[0].data.portfolios;
      localStorage.setItem('portfolios', JSON.stringify(portfolios));
      localStorage.setItem('pfAt', String(srows[0].updated_at));
      renderPortfolioSelect();
      if (Array.isArray(srows[0].data?.decks) && typeof Decks !== 'undefined') Decks.setAll(srows[0].data.decks);
      if (srows[0].data?.magTrack && typeof srows[0].data.magTrack === 'object') localStorage.setItem('magTrack', JSON.stringify(srows[0].data.magTrack));   // riviste: numeri mancanti seguiti
    } else if (!srows?.[0] || localPfAt > srows[0].updated_at) {
      await upsert('settings', [{ data: { ...(srows?.[0]?.data || {}), portfolios, decks: typeof Decks !== 'undefined' ? Decks.all() : JSON.parse(localStorage.getItem('decks') || '[]'), magTrack: typeof magTrack === 'function' ? magTrack() : {} }, updated_at: localPfAt || Date.now() }], 'user_id');
    }

    // nido di Maggie (tesori e piume): i conteggi dei dispositivi si uniscono, vedi share/absorb in magpie.js.
    // Si riscrive solo se qui c'è qualcosa in più, e solo se nel frattempo un altro dispositivo non ha cambiato la riga
    // (portfolio e mazzi restano com'erano, con la loro data); altrimenti ci pensa la prossima sincronizzazione.
    if (typeof Magpie !== 'undefined') {
      const row = (await rest('settings?select=data,updated_at'))?.[0];
      if (row) {
        Magpie.absorb(row.data?.maggie);
        const mine = Magpie.share();
        if (stable(mine) !== stable(row.data?.maggie)) await rest(`settings?updated_at=eq.${encodeURIComponent(row.updated_at)}`, { method: 'PATCH', body: { data: { ...row.data, maggie: mine } }, prefer: 'return=minimal' });
      }
    }

    // 2) carica le modifiche di questo dispositivo
    const pushedAt = LS.get('pushedAt', 0);
    const mine = items.filter(i => (i.updatedAt || 0) > pushedAt || !pushedAt || missed.includes(i.id));
    for (let k = 0; k < mine.length; k += 40) {
      await upsert('items', mine.slice(k, k + 40).map(i => ({ id: i.id, data: i, deleted: false, updated_at: i.updatedAt || Date.now() })), 'user_id,id');
    }
    pushed += mine.length;
    const tombs = LS.get('deleted', []);
    if (tombs.length) {
      await upsert('items', tombs.map(t => ({ id: t.id, data: null, deleted: true, updated_at: t.at })), 'user_id,id');
      LS.set('deleted', LS.get('deleted', []).filter(t => !tombs.some(x => x.id === t.id && x.at === t.at)));
      pushed += tombs.length;
    }
    LS.set('pushedAt', startedAt - 1000);

    // storico: tutti i giorni la prima volta, poi solo da ieri in avanti
    const histPushed = LS.get('histPushed');
    const from = histPushed ? new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10) : '';
    const dirty = LS.get('histDirty', []);
    const days = history.filter(e => e.day >= from || dirty.includes(e.day));
    for (let k = 0; k < days.length; k += 30) {
      await upsert('history', days.slice(k, k + 30).map(e => ({ day: e.day, data: { v: e.v, est: e.est || undefined, p: e.p || undefined, t: e.t || undefined } })), 'user_id,day');
    }
    LS.set('histPushed', true);
    if (dirty.length) LS.set('histDirty', LS.get('histDirty', []).filter(d => !dirty.includes(d)));

    LS.set('lastSync', Date.now());
    LS.del('lastError');
    return { pulled, pushed };
  }

  async function syncNow(manual = false) {
    if (!user()) { if (manual) toast('Sign in to sync'); return; }
    if (navigator.onLine === false) { if (manual) toast('Offline: changes will sync later'); return; }
    if (running) { again = true; if (!manual) return running; await running; clearTimeout(timer); }
    renderSync('busy');
    running = (async () => {
      try {
        const r = await run(manual);
        if (r.pulled) render();
        if (typeof Backup !== 'undefined') Backup.maybeWeekly();   // backup settimanale, dopo una sincronizzazione riuscita
        if (manual || r.pulled) toast(r.pulled ? `Synced: ${r.pulled} changes from your other devices` : 'Everything is in sync');
        return r;
      } catch (e) {
        if (manual) toast('Sync failed: ' + e.message);
        LS.set('lastError', { at: Date.now(), msg: String(e.message || e).slice(0, 200) });
        console.warn('sync', e);
      } finally {
        running = null;
        renderSync();
        if (again) { again = false; schedule(); }
      }
    })();
    return running;
  }
  function schedule(ms = 2500) {
    if (!user()) return;
    clearTimeout(timer);
    timer = setTimeout(() => syncNow(false), ms);
  }

  /* ---------- Interfaccia nel menu ---------- */
  function renderSync(state) {
    if (typeof Backup !== 'undefined') Backup.render();
    if (typeof renderMenuHome === 'function' && $('#dlg-menu')?.open) renderMenuHome();
    const box = $('#sync-box');
    if (!box) return;
    const u = user();
    if (!u) {
      box.innerHTML = `
        <p class="hint">Sign in with the same account on your phone and your PC to keep the collection in sync.</p>
        <input type="email" id="sync-email" placeholder="Email" autocomplete="email">
        <input type="password" id="sync-pass" placeholder="Password (at least 6 characters)" autocomplete="current-password">
        <div class="row2">
          <button type="button" class="btn primary" id="sync-in">Sign in</button>
          <button type="button" class="btn" id="sync-up">Create account</button>
        </div>`;
      const go = async fn => {
        const email = $('#sync-email').value.trim(), pass = $('#sync-pass').value;
        if (!email || pass.length < 6) return toast('Enter your email and a password of at least 6 characters');
        try {
          const r = await fn(email, pass);
          if (r === 'confirm') toast('Check your email and tap the confirmation link, then sign in here', 7000);
        } catch (e) { toast(e.message, 5000); }
      };
      $('#sync-in').onclick = () => go(signIn);
      $('#sync-up').onclick = () => go(signUp);
      return;
    }
    const last = LS.get('lastSync');
    const fmtWhen = t => new Date(t).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const when = last ? fmtWhen(last) : 'never';
    const err = state !== 'busy' && LS.get('lastError');
    box.innerHTML = `
      <p class="hint">Signed in as <b>${esc(u.email)}</b> · last sync ${state === 'busy' ? 'in progress…' : esc(when)}</p>
      ${err ? `<p class="hint sync-err">⚠️ Last attempt failed (${esc(fmtWhen(err.at))}): ${esc(err.msg)}</p>` : ''}
      <div class="row2">
        <button type="button" class="btn" id="sync-now"${state === 'busy' ? ' disabled' : ''}>🔄 Sync now</button>
        <button type="button" class="btn ghost" id="sync-out">Sign out</button>
      </div>`;
    $('#sync-now').onclick = () => syncNow(true);
    $('#sync-out').onclick = () => { if (confirm('Sign out? Your cards stay on this device.')) signOut(); };
  }

  function init() {
    // Conferma email: Supabase torna all'app con i token nell'indirizzo
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.get('access_token') && h.get('refresh_token')) {
      fetch(`${SUPA_URL}/auth/v1/user`, { headers: { apikey: SUPA_KEY, Authorization: `Bearer ${h.get('access_token')}` } })
        .then(r => r.json()).then(u => {
          keep({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_in: Number(h.get('expires_in')) || 3600, user: u });
          window.history.replaceState(null, '', location.pathname);
          toast('Email confirmed: you are signed in');
          renderSync(); syncNow(true);
        }).catch(() => {});
    }
    renderSync();
    syncNow(false);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) syncNow(false); });
    window.addEventListener('online', () => syncNow(false));
    setInterval(() => { if (!document.hidden) syncNow(false); }, 5 * 60e3);
  }

  return { init, syncNow, schedule, markDeleted, renderSync, user, token, rest };
})();
