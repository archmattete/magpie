'use strict';

/* ===================== Backup settimanale nel cloud =====================
   Una volta a settimana (al primo avvio con l'account collegato) l'app salva tutto
   (carte, foto, storico, portfolio, mazzi) in un file compresso nello spazio privato
   dell'account su Supabase. Si tengono gli ultimi 8 backup. Il ripristino aggiunge o
   aggiorna le carte, non cancella nulla. */
const Backup = (() => {
  const BUCKET = 'backups', KEEP = 8, EVERY = 7 * 864e5;
  const st = { list: null, err: null, busy: false };
  const base = `${SUPA_URL}/storage/v1/object`;
  const uid = () => Sync.user()?.id;
  async function headers(extra = {}) { return { apikey: SUPA_KEY, Authorization: `Bearer ${await Sync.token()}`, ...extra }; }
  async function call(url, opt = {}) {
    const r = await fetch(url, { ...opt, headers: await headers(opt.headers) });
    if (!r.ok) {
      const t = await r.text().catch(() => '');
      const e = new Error(`${r.status} ${t.slice(0, 160)}`);
      e.setup = /bucket not found|row-level security|policy|unauthorized/i.test(t) || r.status === 403 || (r.status === 400 && /not found/i.test(t));
      throw e;
    }
    return r;
  }
  const gz = async text => new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
  const gunzip = async blob => new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text();

  async function list() {
    const r = await call(`${base}/list/${BUCKET}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix: `${uid()}/`, limit: 100, sortBy: { column: 'name', order: 'desc' } }) });
    st.list = (await r.json()).filter(f => /\.json\.gz$/.test(f.name));
    st.err = null;
    return st.list;
  }
  function snapshot() {
    let decks = [];
    try { decks = typeof Decks !== 'undefined' ? Decks.all() : JSON.parse(localStorage.getItem('decks') || '[]'); } catch { }
    return JSON.stringify({ app: 'collezioni', version: 3, exportedAt: new Date().toISOString(), portfolios, items, history, decks, maggie: typeof Magpie !== 'undefined' ? Magpie.share() : undefined });
  }
  async function make() {
    const name = `magpie-${today()}.json.gz`;
    await call(`${base}/${BUCKET}/${uid()}/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/gzip', 'x-upsert': 'true' }, body: await gz(snapshot()) });
    const all = await list();
    const old = all.slice(KEEP).map(f => `${uid()}/${f.name}`);
    if (old.length) await call(`${base}/${BUCKET}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: old }) }).catch(() => {});
    if (old.length) await list();
    localStorage.setItem('backupAt', String(Date.now()));
    return name;
  }
  const dateOf = f => f.name.match(/(\d{4}-\d{2}-\d{2})/)?.[1] || '';

  // Dopo una sincronizzazione riuscita: se l'ultimo backup ha più di 7 giorni, ne fa uno nuovo
  async function maybeWeekly() {
    if (!uid() || st.busy || navigator.onLine === false) return;
    if (Date.now() - (Number(localStorage.getItem('backupAt')) || 0) < 864e5) return;   // al massimo un controllo al giorno
    st.busy = true;
    try {
      const all = await list();
      const last = all[0] ? new Date(dateOf(all[0]) + 'T12:00:00').getTime() : 0;
      if (Date.now() - last >= EVERY) await make();
      else localStorage.setItem('backupAt', String(Date.now()));
    } catch (e) { st.err = e; localStorage.setItem('backupAt', String(Date.now())); console.warn('backup', e); }   // riprova domani
    finally { st.busy = false; render(); }
  }

  async function restore(f) {
    if (!confirm(`Restore the backup of ${longDay(dateOf(f))}? Cards are added or updated; nothing you have now is deleted.`)) return;
    try {
      const r = await call(`${base}/authenticated/${BUCKET}/${uid()}/${f.name}`);
      const text = await gunzip(await r.blob());
      await importJSON({ text: async () => text });
    } catch (e) { toast('Restore failed: ' + e.message, 5000); }
  }

  function render() {
    const box = $('#backup-box');
    if (!box) return;
    if (!uid()) { box.innerHTML = '<p class="hint">Sign in (Sync, above) to keep a weekly backup of everything in your account.</p>'; return; }
    if (st.err?.setup) {
      box.innerHTML = `<p class="hint">⚠️ Cloud backups need a one-time setup in Supabase (a private "backups" storage). Until then, use "Export backup" in Import, export & storage.</p>
        <button type="button" class="btn" id="bk-retry">↻ Try again</button>`;
      $('#bk-retry').onclick = () => { localStorage.removeItem('backupAt'); st.err = null; refresh(); };
      return;
    }
    const L = st.list;
    const size = f => f.metadata?.size ? fmtMB(f.metadata.size) : '';
    box.innerHTML = `
      <p class="hint">${L == null ? 'Checking…' : L.length ? `Last backup <b>${esc(longDay(dateOf(L[0])))}</b> · a new one every week · ${L.length} kept (max ${KEEP})` : 'No backup yet: the first one is made now.'}</p>
      ${L?.length ? `<div class="bk-list">${L.map((f, i) => `<button type="button" class="bk-row" data-bk="${i}"><span>📦 ${esc(longDay(dateOf(f)))}</span><small>${size(f)}</small><span class="bk-go">Restore ›</span></button>`).join('')}</div>` : ''}
      <button type="button" class="btn" id="bk-now"${st.busy ? ' disabled' : ''}>${st.busy ? 'Saving…' : '☁️ Back up now'}</button>`;
    $('#bk-now').onclick = async () => {
      st.busy = true; render();
      try { await make(); toast('Backup saved in your account'); }
      catch (e) { st.err = e; toast(e.setup ? 'Cloud backups need a one-time setup in Supabase' : 'Backup failed: ' + e.message, 5000); }
      finally { st.busy = false; render(); }
    };
    box.querySelectorAll('[data-bk]').forEach(b => { b.onclick = () => restore(L[Number(b.dataset.bk)]); });
  }
  async function refresh() {
    if (!uid()) return render();
    render();
    try { await list(); } catch (e) { st.err = e; }
    render();
    maybeWeekly();
  }
  return { maybeWeekly, refresh, render };
})();
