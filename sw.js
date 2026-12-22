// NOT BLACK — keeps the app itself on the device so it opens without internet.
// Data is not handled here: the app keeps its own copy and sends changes when the internet is back.
const CACHE = 'notblack-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('notblack-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return; // never touch the Google Sheet calls
  if (r.mode === 'navigate') {
    // newest version when online, saved copy when offline (or very slow)
    e.respondWith(new Promise(res => {
      let done = false;
      const fallback = () => caches.match('./').then(m => m || caches.match('./index.html')).then(m => { if (!done && m) { done = true; res(m); } });
      const t = setTimeout(fallback, 6000);
      fetch(r).then(n => {
        clearTimeout(t);
        if (n.ok) { const cp = n.clone(); caches.open(CACHE).then(c => c.put('./', cp)); }
        if (!done) { done = true; res(n); }
      }).catch(() => { clearTimeout(t); fallback().then(() => { if (!done) { done = true; res(new Response('Offline', { status: 503 })); } }); });
    }));
    return;
  }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(m => {
    const net = fetch(r).then(n => { if (n.ok) { const cp = n.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return n; }).catch(() => m);
    return m || net;
  }));
});
