// Offline-Unterstützung: Die App-Dateien werden auf dem Handy zwischengespeichert.
// Bei jeder Änderung an den App-Dateien die Versionsnummer erhöhen.
const CACHE = 'stunden-v2';
const FILES = ['./', './index.html', './styles.css', './app.js', './manifest.webmanifest',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  // Schlägt das Vorladen fehl, trotzdem installieren: Die Dateien kommen dann beim Öffnen aus dem Netz.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // Nur eigene alte Versionen löschen: Auf derselben Adresse (github.io) liegen auch andere Apps.
    const old = (await caches.keys()).filter((k) => k.startsWith('stunden-') && k !== CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// Safari lehnt Seiten ab, die der Service Worker nach einer Weiterleitung ausliefert: neu verpacken.
async function clean(res) {
  if (!res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}

// Zuerst aus dem Netz (damit Updates ankommen), ohne Internet aus dem Zwischenspeicher.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.searchParams.has('versionscheck')) return; // Versionsabfrage: immer direkt vom Server
  const isPage = req.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await clean(await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }));
      if (res.ok) cache.put(isPage ? './' : req, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      return await cache.match(isPage ? './' : req, { ignoreSearch: true })
        || (isPage && await cache.match('./index.html'))
        || Response.error();
    }
  })());
});
