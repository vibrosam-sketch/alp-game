// کش آفلاین بازی
const CACHE = 'alp-game-v2';
const FILES = ['./', 'index.html', 'game.js', 'manifest.webmanifest',
  'assets/alp.png', 'assets/aysel.png', 'assets/boss.png', 'assets/blob1.png', 'assets/blob2.png',
  'assets/drawing.jpg', 'assets/giant.png', 'assets/ball.png', 'assets/dollb.png', 'assets/dollo.png', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/Vazirmatn-Bold.woff2'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => { e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(cc => cc.put(e.request, c)); return r; }).catch(() => caches.match(e.request))); });
