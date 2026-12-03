/* MetroSearch 1.3.5 — офлайн-оболочка */

const VERSION = '1.3.5';
const CACHE = 'metrosearch-v13-6';
const SHELL = [
  './',
  './index.html',
  './app.js',
  './manifest.webmanifest',
  './opensearch.xml',
  './version.json',
  './favicon.svg',
  './css/base.css',
  './css/themes.css',
  './css/chrome.css',
  './css/results.css',
  './css/ai.css',
  './css/video.css',
  './css/media.css',
  './css/dash.css',
  './css/ui.css',
  './css/patch.css',
  './css/patch2.css',
  './css/patch3.css',
  './css/patch4.css',
  './js/state.js',
  './js/util.js',
  './js/profanity.js',
  './js/themes.js',
  './js/sources.js',
  './js/sources-media.js',
  './js/feeds.js',
  './js/sports.js',
  './js/videos.js',
  './js/history.js',
  './js/pwa.js',
  './js/share.js',
  './js/ai.js',
  './js/extras.js',
  './js/eggs.js',
  './js/searchbar.js',
  './js/view-common.js',
  './js/view-web.js',
  './js/view-images.js',
  './js/view-video.js',
  './js/view-news.js',
  './js/view-maps.js',
  './js/view-wiki.js',
  './js/dash.js',
  './js/suggest.js',
  './js/router.js',
  './js/updates.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  // Центр обновлений просит нового воркера сразу занять место старого.
  if (data.type === 'SKIP_WAITING') self.skipWaiting();
  // Страница спрашивает, какая версия реально работает в браузере.
  if (data.type === 'GET_BUILD') {
    const port = event.ports && event.ports[0];
    if (port) port.postMessage({ type: 'BUILD', version: VERSION, cache: CACHE });
  }
});

// Сеть, но не дольше таймаута: на медленном соединении страница
// открывается из кэша, а не висит пустой.
const NET_TIMEOUT = 6000;

function fromNetwork(request) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('slow')), NET_TIMEOUT);
    fetch(request).then(
      (response) => {
        clearTimeout(timer);
        resolve(response);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;

  // Страницы — сначала из сети: после обновления сайта правки видны сразу.
  if (request.mode === 'navigate') {
    event.respondWith(
      fromNetwork(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match('./index.html'))),
    );
    return;
  }

  // Картинки и шрифты — из кэша (они не меняются), остальное (скрипты, стили,
  // данные) — сначала из сети: иначе после обновления сайта браузер продолжает
  // отдавать старые файлы, и правки «не загружаются».
  const fromCacheFirst = /\.(png|jpe?g|webp|gif|svg|ico|woff2?)$/i.test(url.pathname);

  if (fromCacheFirst) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request)
            .then((response) => {
              if (response && response.ok) {
                const copy = response.clone();
                caches.open(CACHE).then((cache) => cache.put(request, copy));
              }
              return response;
            })
            .catch(() => caches.match('./index.html')),
      ),
    );
    return;
  }

  event.respondWith(
    fromNetwork(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((hit) => hit || caches.match('./index.html')),
      ),
  );
});
