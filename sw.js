/* Drache 3D – spielt auch ohne Netz weiter.
   Programm und Seite: erst das Netz (damit Updates sofort ankommen), sonst der Speicher.
   Modelle und Bibliotheken: erst der Speicher, im Hintergrund auffrischen, wenn es eine neue Fassung gibt. */
const CACHE = 'drache3d-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('drache3d-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
const keep = async (req, res) => { if (res && res.ok && res.status === 200 && res.type === 'basic') { const c = await caches.open(CACHE); await c.put(req, res.clone()); } return res; };
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || req.headers.has('range')) return;
  const dir = new URL(self.registration.scope).pathname, path = url.pathname.slice(dir.length);
  if (/^(assets|lib)\//.test(path)) {
    e.respondWith((async () => {
      const old = await caches.match(req);
      const fresh = fetch(req.url, { cache: 'no-cache' }).then(async r => { const t = r.headers.get('etag'); if (r.ok && (!old || !t || t !== old.headers.get('etag'))) await keep(req, r.clone()); return r; });
      if (!old) return fresh;
      e.waitUntil(fresh.catch(() => {})); return old;
    })());
  } else if (req.mode === 'navigate') {
    if (path && path !== 'index.html') return;
    e.respondWith(fetch(req).then(r => keep(dir, r)).catch(async () => (await caches.match(dir)) || Response.error()));
  } else e.respondWith(fetch(req).then(r => keep(req, r)).catch(async () => (await caches.match(req)) || Response.error()));
});
