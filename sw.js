const CACHE_NAME = 'kv-tizim-v4';
const ASSETS = [
  '/', '/index.html', '/index.css', '/index.js',
  '/ijarachi.html', '/ijarachi.css', '/ijarachi.js',
  '/xarajat.html', '/xarajat.css', '/xarajat.js',
  '/hisobot.html', '/hisobot.css', '/hisobot.js', '/xlsx.full.min.js',
  '/navbatchi.html', '/navbatchi.css', '/navbatchi.js',
  '/config.js', '/supabase.js', '/manifest.json',
  '/icon-192.png', '/icon-512.png'
];

// Redirect belgisi bor javobni oddiy javobga aylantiradi
async function clean(res) {
  if (!res.redirected) return res;
  return new Response(await res.blob(), {
    status: res.status,
    statusText: res.statusText,
    headers: res.headers
  });
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(ASSETS.map(async url => {
      const res = await fetch(url, { cache: 'reload' });
      if (!res.ok) throw new Error('Topilmadi: ' + url);
      await cache.put(url, await clean(res));
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Avval internetdan, internet bo'lmasa keshdan
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.hostname.includes('supabase.co')) return;
  if (e.request.method !== 'GET') return;

  e.respondWith((async () => {
    try {
      const res = await fetch(e.request);
      if (res.status === 200) {
        const copy = await clean(res.clone());
        const cache = await caches.open(CACHE_NAME);
        await cache.put(e.request, copy);
      }
      return res;
    } catch {
      const cached = await caches.match(e.request);
      if (cached) return cached;
      if (e.request.mode === 'navigate') {
        const home = await caches.match('/');
        if (home) return home;
      }
      return Response.error();
    }
  })());
});
