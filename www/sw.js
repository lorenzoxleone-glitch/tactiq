/* TACTIQ: permette alla web app (iPhone e browser) di aprirsi anche senza connessione.
   Regola semplice: prima si prova sempre la rete, così con internet si ha subito l'ultima versione;
   solo se la rete non risponde si usa l'ultima copia salvata dei file dell'app.
   Qui passano solo i file dell'app (stesso indirizzo del sito): i dati su Supabase non vengono toccati. */
const CACHE = 'tactiq-app-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('tactiq-app-')) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    /* Le pagine si salvano senza la parte dopo il "?", così si ritrovano sempre. */
    const key = req.mode === 'navigate' ? url.origin + url.pathname : req;
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res && res.ok && res.type === 'basic') cache.put(key, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(key, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
