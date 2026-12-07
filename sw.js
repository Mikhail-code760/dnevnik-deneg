// Service worker «Дневника денег»: кладёт все файлы приложения в кэш и отдаёт их без интернета.
// В сеть он не ходит ни за чем, кроме своих файлов. При изменении любого файла увеличь CACHE_VERSION
// (и APP_VERSION в js/strings.js) — приложение предложит «Обновить».
const CACHE_VERSION = '0.1.4';
const CACHE = `dengi-${CACHE_VERSION}`;

const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/tokens.css',
  './css/app.css',
  './fonts/manrope-latin.woff2',
  './fonts/manrope-cyrillic.woff2',
  './fonts/manrope-ruble.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon-180.png',
  './js/app.js',
  './js/shell.js',
  './js/store.js',
  './js/db.js',
  './js/ui.js',
  './js/strings.js',
  './js/money.js',
  './js/dates.js',
  './js/goals.js',
  './js/limits.js',
  './js/report.js',
  './js/recurring.js',
  './js/ics.js',
  './js/backup.js',
  './js/storage.js',
  './js/categories.js',
  './js/cat-label.js',
  './js/screens/common.js',
  './js/screens/home.js',
  './js/screens/add.js',
  './js/screens/goals.js',
  './js/screens/report.js',
  './js/screens/settings.js',
  './js/screens/categories.js',
  './js/screens/limits.js',
  './js/screens/recurring.js',
  './js/screens/onboarding.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('dengi-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (req.mode === 'navigate') return (await cache.match('./index.html')) || fetch(req);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(req); } catch { return new Response('', { status: 504, statusText: 'offline' }); }
  })());
});
