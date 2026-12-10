const CACHE = 'magpie-v37';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'magpie-wordmark.svg', 'cardimages.js', 'charts.js', 'sync.js', 'cardtrader.js', 'sets.js', 'decks.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
// Le immagini delle carte vengono scaricate una volta sola e poi tenute sul telefono
// (YGOPRODeck chiede espressamente di non riscaricarle ogni volta)
const IMG_CACHE = 'magpie-card-images';
const IMG_HOSTS = ['cards.scryfall.io', 'assets.tcgdex.net', 'images.ygoprodeck.com', 'optcgapi.com'];
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== IMG_CACHE && k !== 'magpie-sets').map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method === 'GET' && IMG_HOSTS.includes(url.host)) {
    e.respondWith(caches.open(IMG_CACHE).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok || r.type === 'opaque') c.put(e.request, r.clone());
      return r;
    }));
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Rete prima, cache se offline: così gli aggiornamenti arrivano subito
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })   // chiede sempre al server se c'è una versione nuova
      .then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request))
  );
});
