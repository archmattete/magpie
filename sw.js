const CACHE = 'magpie-v185';
const FILES = ['./', 'index.html', 'style.css', 'icons.js', 'grade.js', 'app.js', 'manifest.webmanifest', 'icon.svg', 'icon-ink.svg', 'icon-192.png', 'icon-512.png', 'magpie-wordmark.svg', 'magpie-sprites.png', 'magpie-feathers.png', 'magpie.js', 'powered-by-bgg.svg', 'cardimages.js', 'charts.js', 'sync.js', 'cardtrader.js', 'sets.js', 'decks.js', 'scan.js', 'backup.js', 'wish.js', 'where.js', 'notify.js', 'barcode.js', 'photoid.js', 'lookup.js', 'cardattrs.js', 'explore.js', 'import.js', 'sounds/magpie-treasure.mp3', 'sounds/magpie-star.mp3', 'sounds/magpie-soft.mp3', 'sounds/magpie-pet.mp3', 'sounds/magpie-ding.mp3', 'sounds/magpie-foil.mp3', 'sounds/magpie-reverse.mp3', 'sounds/magpie-tin.mp3', 'vendor/mana/mana.css', 'vendor/mana/mana.woff2', 'vendor/keyrune/keyrune-map.js', 'vendor/keyrune/keyrune.woff2'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
// Le immagini delle carte vengono scaricate una volta sola e poi tenute sul telefono
// (YGOPRODeck chiede espressamente di non riscaricarle ogni volta)
const IMG_CACHE = 'magpie-card-images';
const IMG_HOSTS = ['cards.scryfall.io', 'assets.tcgdex.net', 'images.ygoprodeck.com', 'optcgapi.com', 'tcgplayer-cdn.tcgplayer.com'];
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== IMG_CACHE && k !== 'magpie-sets').map(k => caches.delete(k)))));
  self.clients.claim();
});
/* ---------- Cache immagini con limite di spazio ----------
   Ogni immagine salvata porta con sé peso (x-size) e data (x-at): oltre il limite
   si cancellano le più vecchie. Gli host senza CORS danno risposte "opache" di peso
   sconosciuto: si conta una stima. */
const IMG_LIMIT = 150 * 1024 * 1024, IMG_TARGET = 120 * 1024 * 1024, OPAQUE_GUESS = 80 * 1024;
const CORS_HOSTS = ['cards.scryfall.io', 'assets.tcgdex.net'];
let trimTimer = null;
async function storeImage(c, req, r) {
  if (r.type === 'opaque') { await c.put(req, r); return; }
  const blob = await r.blob();
  const h = new Headers({ 'Content-Type': r.headers.get('Content-Type') || 'image/jpeg', 'x-size': String(blob.size), 'x-at': String(Date.now()) });
  await c.put(req, new Response(blob, { status: 200, headers: h }));
}
async function imageCacheInfo() {
  const c = await caches.open(IMG_CACHE);
  const keys = await c.keys();
  const list = [];
  for (const k of keys) {
    const r = await c.match(k);
    const opaque = !r || r.type === 'opaque';
    list.push({ k, size: opaque ? OPAQUE_GUESS : Number(r.headers.get('x-size')) || OPAQUE_GUESS, at: Number(r?.headers.get('x-at')) || 0 });
  }
  return { c, list, total: list.reduce((t, x) => t + x.size, 0) };
}
async function trimImages() {
  const { c, list, total } = await imageCacheInfo();
  if (total <= IMG_LIMIT) return { total, removed: 0 };
  list.sort((a, b) => a.at - b.at);           // le più vecchie per prime (keys() è già in ordine di inserimento)
  let t = total, removed = 0;
  for (const x of list) { if (t <= IMG_TARGET) break; await c.delete(x.k); t -= x.size; removed++; }
  return { total: t, removed };
}
const scheduleTrim = () => { clearTimeout(trimTimer); trimTimer = setTimeout(() => trimImages().catch(() => {}), 8000); };

self.addEventListener('message', e => {
  const port = e.ports?.[0];
  if (!port) return;
  if (e.data === 'img-info') imageCacheInfo().then(({ list, total }) => port.postMessage({ total, count: list.length, limit: IMG_LIMIT })).catch(() => port.postMessage(null));
  if (e.data === 'img-clear') caches.delete(IMG_CACHE).then(() => port.postMessage({ ok: true }));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method === 'GET' && IMG_HOSTS.includes(url.host)) {
    e.respondWith(caches.open(IMG_CACHE).then(async c => {
      const hit = await c.match(e.request.url);
      if (hit && !(hit.type === 'opaque' && e.request.mode === 'cors')) return hit;   // la scansione deve poter leggere i pixel
      // con CORS la risposta è leggibile: si può pesare
      const r = await (CORS_HOSTS.includes(url.host) ? fetch(e.request.url, { mode: 'cors', credentials: 'omit' }).catch(() => fetch(e.request)) : fetch(e.request));
      if (r.ok || r.type === 'opaque') { const copy = r.clone(); e.waitUntil(storeImage(c, e.request.url, copy).then(scheduleTrim).catch(() => {})); }
      return r;
    }));
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Rete prima, cache se offline: così gli aggiornamenti arrivano subito
  // Se la rete è lenta (oltre 6 s) o il server risponde con un errore, usa la copia salvata:
  // così una connessione debole non lascia l'app a metà
  e.respondWith((async () => {
    const cached = () => caches.match(e.request);
    try {
      const r = await Promise.race([
        fetch(e.request, { cache: 'no-cache' }),   // chiede sempre al server se c'è una versione nuova
        new Promise((_, no) => setTimeout(() => no(new Error('slow')), 6000)),
      ]);
      if (!r.ok) return (await cached()) || r;
      const copy = r.clone();
      e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)));
      return r;
    } catch {
      return (await cached()) || fetch(e.request);
    }
  })());
});

/* ---------- Notifiche push ---------- */
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch { m = { title: 'MAGPIE', body: e.data?.text() || '' }; }
  e.waitUntil(self.registration.showNotification(m.title || 'MAGPIE', {
    body: m.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: m.tag || undefined,
    data: { url: m.url || './' }, actions: (m.actions || []).slice(0, 2),
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  let url = new URL(e.notification.data?.url || './', self.registration.scope);
  if (e.action) url = new URL('./?open=' + e.action, self.registration.scope);
  const open = url.searchParams.get('open');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list.find(w => w.url.startsWith(self.registration.scope));
    if (c) { if (open) c.postMessage({ open }); return c.focus(); }
    return self.clients.openWindow(url.href);
  }));
});
