const CACHE_NAME = 'kv-tizim-v3';
const ASSETS = [
  '/', '/index.html', '/index.css', '/index.js',
  '/ijarachi.html', '/ijarachi.css', '/ijarachi.js',
  '/xarajat.html', '/xarajat.css', '/xarajat.js',
  '/hisobot.html', '/hisobot.css', '/hisobot.js', '/xlsx.min.js',
  '/navbatchi.html', '/navbatchi.css', '/navbatchi.js',
  '/config.js', '/supabase.js', '/manifest.json',
  '/icon-192.png', '/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.hostname.includes('supabase.co')) return;
  if (e.request.method !== 'GET') return;

  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        if (res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(e.request, clone));
        }
        return res;
      });
    }).catch(() => {
      if (e.request.headers.get('accept')?.includes('text/html')) {
        return caches.match('/index.html');
      }
    })
  );
});