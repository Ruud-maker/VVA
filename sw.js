/* VVA Check service worker.
   Verhoog VERSION bij elke wijziging aan index.html, app.js, styles.css, consent.js of pwa.js,
   zodat gebruikers de nieuwe versie krijgen. */
const VERSION = 'v95';
const CACHE = 'vva-check-' + VERSION;

// Moet allemaal bestaan, anders mislukt de installatie.
const CORE = [
  './', 'index.html', 'styles.css', 'app.js', 'consent.js', 'pwa.js', 'evnieuws.js','samenvatting.js','stroomprijs.js','export-excel.js','evtools.js',
  'volvo-ex30.webp', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png', 'icons/favicon-64.png'
];
// Optioneel: wordt meegenomen als het bestaat.
const OPTIONAL = ['ev-data/open-ev-data.json', 'open-ev-data.json', 'ev-vergelijken.html', 'evvergelijken.js', 'site.css', 'apk-uitleg.html', 'terugroepacties.html', 'ev-batterij-check.html', 'over-ons.html', 'contact.html', 'privacy.html', 'occasion-controleren.html', 'laadkosten-uitleg.html', 'wegenbelasting-uitleg.html', 'uitleg.html', 'thuis-of-openbaar-laden.html', 'elektrische-occasion-kopen.html', 'nieuw.html', 'ev-nieuws.html', 'winterrijden-elektrische-auto.html', 'laadpassen-en-abonnementen.html', 'parkeren-bij-een-laadpaal.html'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE);
    await Promise.allSettled(OPTIONAL.map(u => cache.add(u)));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('vva-check-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  // Alleen GET van dezelfde herkomst. API's (RDW, Worker, OSM, ...) en advertenties gaan altijd rechtstreeks naar het netwerk.
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Pagina's: netwerk eerst (nieuwe versie direct zichtbaar), cache als terugval bij offline.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(CACHE);
        const p = url.pathname; cache.put((p.endsWith('/') || p.endsWith('/index.html')) ? 'index.html' : req, fresh.clone());
        return fresh;
      } catch (e) {
        const cache = await caches.open(CACHE);
        return (await cache.match(req)) || (await cache.match('index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }

  // Overige eigen bestanden: uit cache, op de achtergrond verversen.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req);
    const refresh = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    return cached || (await refresh) || Response.error();
  })());
});
