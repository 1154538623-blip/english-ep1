/* Service worker v16: network-first for app shell (always newest code), cache-first for media; never cache API. */
const CACHE = 'ys-ep1-v16';
const ASSETS = [
  './',
  './index.html',
  './frames.js',
  './sentences.js',
  './words.js','./samples.js','./ask.js','./practice.js','./study-time.js',
  './manifest.webmanifest',
  './version.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(ASSETS.map((u) => c.add(new Request(u, {cache: 'reload'})).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.indexOf('ys-ep1-') === 0).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.indexOf('/api/') >= 0) return;

  // 音频 / 图标：缓存优先（大文件、不常变），没命中再走网络并回填
  if (url.pathname.indexOf('/audio/') >= 0 || url.pathname.indexOf('/icons/') >= 0) {
    e.respondWith(
      caches.match(req, {ignoreSearch: true}).then((hit) => hit || fetch(req).then((resp) => {
        if (resp && resp.ok) {
          const cp = resp.clone();
          caches.open(CACHE).then((c) => c.put(req, cp));
        }
        return resp;
      }).catch(() => hit))
    );
    return;
  }

  // 应用壳 / 数据 js / html：网络优先，失败才用缓存（保证每次打开都是最新版）
  e.respondWith(
    fetch(req).then((resp) => {
      if (resp && resp.ok) {
        const cp = resp.clone();
        caches.open(CACHE).then((c) => c.put(req, cp));
      }
      return resp;
    }).catch(() => caches.match(req, {ignoreSearch: true}).then((hit) => hit || caches.match('./index.html')))
  );
});
