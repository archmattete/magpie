'use strict';

/* ===================== Notifiche sul telefono =====================
   Il telefono si iscrive (Web Push) e salva l'iscrizione in Supabase (push_subs).
   Le preferenze (notify_prefs) valgono per l'account; il server (funzione "notify")
   controlla ogni mattina e manda gli avvisi. Toccando una notifica MAGPIE si apre
   al posto giusto: ?open=tobuy | send | value | menu */

const Notify = (() => {
  const FN = `${SUPA_URL}/functions/v1/notify`;
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DEF = { alerts: true, weekly: true, wday: 0, hour: 9, moves: true, movePct: 20, problems: true };
  let prefs = null, sub = null, busy = false, msg = '';

  const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, c => c.charCodeAt(0)); };
  const device = () => {
    const ua = navigator.userAgent;
    const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Linux';
    const br = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox/.test(ua) ? 'Firefox' : /Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Browser';
    return `${os} · ${br}`;
  };

  async function call(body) {
    const r = await fetch(FN, { method: 'POST', headers: { apikey: SUPA_KEY, Authorization: `Bearer ${await Sync.token()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 404) throw new Error('The "notify" function is not on Supabase yet');
    if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
    return j;
  }
  async function swReg() { return navigator.serviceWorker.ready; }

  async function load() {
    if (!Sync.user()) return;
    try {
      const rows = await Sync.rest('notify_prefs?select=prefs');
      prefs = { ...DEF, ...(rows?.[0]?.prefs || {}) };
    } catch (e) { prefs = { ...DEF }; msg = /notify_prefs|404|PGRST/.test(e.message) ? 'Notifications are not set up on Supabase yet (run notify.sql).' : ''; }
    if (supported()) sub = await (await swReg()).pushManager.getSubscription().catch(() => null);
  }
  async function savePrefs(change) {
    prefs = { ...prefs, ...change, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Rome' };
    render();
    try { await Sync.rest('notify_prefs?on_conflict=user_id', { method: 'POST', body: { prefs, updated_at: new Date().toISOString() }, prefer: 'resolution=merge-duplicates,return=minimal' }); }
    catch (e) { toast('Not saved: ' + e.message); }
  }

  async function turnOn() {
    if (Notification.permission === 'denied') { toast('Notifications are blocked: allow them in the browser settings for this site'); return; }
    if (await Notification.requestPermission() !== 'granted') { toast('Notifications not allowed'); return; }
    const r = await fetch(`${FN}?key`, { headers: { apikey: SUPA_KEY } });
    const { publicKey } = await r.json().catch(() => ({}));
    if (!publicKey) throw new Error(r.status === 404 ? 'The "notify" function is not on Supabase yet' : 'No key from the server');
    const reg = await swReg();
    let s = await reg.pushManager.getSubscription();
    // iscrizione fatta con un'altra chiave: si rifà
    const k = s?.options?.applicationServerKey;
    if (s && k && btoa(String.fromCharCode(...new Uint8Array(k))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') !== publicKey) { await s.unsubscribe(); s = null; }
    s = s || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(publicKey) });
    const j = s.toJSON();
    await Sync.rest('push_subs?on_conflict=endpoint', { method: 'POST', body: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, device: device() }, prefer: 'resolution=merge-duplicates,return=minimal' });
    sub = s;
    if (!prefs.tz) await savePrefs({});
    toast('🔔 Notifications on for this device');
  }
  async function turnOff() {
    if (sub) {
      await Sync.rest(`push_subs?endpoint=eq.${encodeURIComponent(sub.endpoint)}`, { method: 'DELETE' }).catch(() => {});
      await sub.unsubscribe().catch(() => {});
    }
    sub = null;
    toast('Notifications off for this device');
  }
  async function test(btn) {
    btn.disabled = true; btn.textContent = 'Sending…';
    try {
      const j = await call({ run: 'test' });
      toast(j.devices ? `📨 Sent to ${j.devices} ${j.devices === 1 ? 'device' : 'devices'}` : 'No device with notifications on');
    } catch (e) { toast('Test failed: ' + e.message); }
    btn.disabled = false; btn.textContent = '📨 Send a test notification';
  }

  const sw = (key, on, dis = false) => `<label class="switch"><input type="checkbox" data-nt="${key}"${on ? ' checked' : ''}${dis ? ' disabled' : ''}><i></i></label>`;
  const row = (title, text, key) => `<div class="nrow"><div><b>${title}</b><small>${text}</small></div>${sw(key, prefs[key])}</div>`;
  function render() {
    const box = $('#notify-box');
    if (!box) return;
    if (!Sync.user()) { box.innerHTML = '<p class="hint">Sign in (Menu › Account & backup) to get notifications on this device.</p>'; return; }
    if (!supported()) { box.innerHTML = '<p class="hint">This browser can\'t receive notifications. On iPhone, add MAGPIE to the home screen first.</p>'; return; }
    if (!prefs) { box.innerHTML = '<p class="hint">Loading…</p>'; return; }
    const on = !!sub && Notification.permission === 'granted';
    const state = Notification.permission === 'denied' ? 'blocked in the browser settings' : on ? 'notifications allowed' : 'off';
    const sel = (key, opts) => `<select data-nt="${key}">${opts.map(([v, t]) => `<option value="${v}"${String(prefs[key]) === String(v) ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
    box.innerHTML = `
      ${msg ? `<p class="hint warn">${msg}</p>` : ''}
      <div class="ncard${on ? ' on' : ''}"><div class="nrow"><div><b>This device</b><small>${device()} · ${state}</small></div>${sw('device', on, busy)}</div></div>
      <div class="ncard${on ? '' : ' off'}">
        ${row('🔔 Price alerts', 'A wishlist card reached your price or dropped by your %', 'alerts')}
        <div class="nrow"><div><b>📊 Weekly summary</b><small>Collection and wishlist, every ${sel('wday', DAYS.map((d, i) => [i, d]))} at ${sel('hour', Array.from({ length: 17 }, (_, h) => [h + 6, `${h + 6}:00`]))}</small></div>${sw('weekly', prefs.weekly)}</div>
        <div class="nrow"><div><b>📈 Big moves</b><small>A card you own goes up or down more than ${sel('movePct', [10, 15, 20, 30, 50].map(p => [p, p + '%']))} in a week</small></div>${sw('moves', prefs.moves)}</div>
        ${row('⚠️ Problems', 'The weekly backup failed or is missing', 'problems')}
      </div>
      <button class="btn" id="nt-test"${on ? '' : ' disabled'}>📨 Send a test notification</button>
      <div class="ncard nsound"><div class="nrow"><div><b>🔊 MAGPIE sound</b><small>When you add something: Treasure for the collection, Star for the wishlist, Soft for Want to watch / read / play</small></div><label class="switch"><input type="checkbox" id="nt-sound"${localStorage.getItem('sound:add') === '0' ? '' : ' checked'}><i></i></label></div>
        <div class="nsound-acts"><button type="button" class="btn sm" data-play="treasure">▶ Treasure</button><button type="button" class="btn sm" data-play="star">▶ Star</button><button type="button" class="btn sm" data-play="soft">▶ Soft</button><a class="btn sm" href="sounds/magpie-treasure.mp3" download="MAGPIE notification.mp3">⬇️ Download for notifications</a></div>
        <p class="hint">To hear it for MAGPIE notifications on Android: save the file, then Settings → Apps → MAGPIE (or Chrome → this site) → Notifications → Sound → pick “MAGPIE notification”. On Windows notifications always use the system sound.</p></div>
      <div class="ncard"><div class="nrow"><div><b>🐦 Idle Maggie</b><small>After 30 seconds without touching the screen Maggie, a pixel magpie, comes out to play (tap the logo to call her any time); touch anywhere and she flies away</small></div><label class="switch"><input type="checkbox" id="nt-magpie"${localStorage.getItem('magpie:idle') === '0' ? '' : ' checked'}><i></i></label></div></div>
      <p class="hint">Checked every morning after the nightly prices, around 7:45. Price alerts and big moves work for the cards in the nightly price history (Magic, Pokémon and Yu-Gi-Oh! sets MAGPIE follows); for the others you see them when you open MAGPIE.</p>`;
  }

  function bind() {
    $('#notify-box').addEventListener('change', async e => {
      if (e.target.id === 'nt-magpie') { if (typeof Magpie !== 'undefined') Magpie.setEnabled(e.target.checked); else localStorage.setItem('magpie:idle', e.target.checked ? '1' : '0'); return; }
      if (e.target.id === 'nt-sound') { localStorage.setItem('sound:add', e.target.checked ? '1' : '0'); if (e.target.checked) playTreasure(true); return; }
      const k = e.target.dataset.nt;
      if (!k) return;
      if (k === 'device') {
        busy = true; render();
        try { e.target.checked ? await turnOn() : await turnOff(); } catch (err) { toast('Notifications: ' + err.message); }
        busy = false; render();
        return;
      }
      savePrefs({ [k]: e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value) });
    });
    $('#notify-box').addEventListener('click', e => { if (e.target.id === 'nt-test') test(e.target); if (e.target.dataset.play) playTreasure(true, e.target.dataset.play); });
    $('#btn-menu').addEventListener('click', () => { render(); load().then(render).catch(() => {}); });
  }

  // Aperta da una notifica: va al posto giusto
  function deepLink(open = new URLSearchParams(location.search).get('open')) {
    if (!open) return;
    if (location.search) window.history.replaceState(null, '', location.pathname);
    if (open === 'tobuy') Wish.goBuy();
    else if (open === 'send') { Wish.goBuy(); Wish.sendToBuy(); }
    else if (open === 'value') { showWish = false; if (currentTab === 'sold') currentTab = 'all'; render(); if (!valuesHidden()) openValue(); }
    else if (open === 'menu') $('#btn-menu').click();
  }
  function listen() {
    navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.open) deepLink(e.data.open); });
  }

  return { bind, render, deepLink, listen };
})();
