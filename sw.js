const CACHE_NAME = 'psychrevision-offline-v6';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './data/manifest.json',
  './data/cross_chapter_compare.json',
  './data/questions/cross_chapter.json',
  './src/main.js',
  './src/App.js',
  './src/html.js',
  './src/utils/storage.js',
  './src/utils/scoring.js',
  './src/components/QuestionCard.js',
  './src/components/ConceptMap.js',
  './src/components/GlobalSearchModal.js',
  './src/components/SettingsModal.js',
  './src/pages/Dashboard.js',
  './src/pages/StudyGuide.js',
  './src/pages/ExamDrill.js',
  './src/pages/TrapDetector.js',
  './src/pages/CrossCompare.js',
  './src/pages/MockExam.js',
  './src/pages/MistakeNotebook.js',
];

for (let i = 1; i <= 16; i += 1) {
  const num = String(i).padStart(2, '0');
  CORE_ASSETS.push(`./data/study_guides/ch${num}.json`);
  CORE_ASSETS.push(`./data/questions/ch${num}.json`);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          CORE_ASSETS.map((url) =>
            fetch(url, { cache: 'no-cache' })
              .then((res) => {
                if (res && res.ok) return cache.put(url, res);
              })
              .catch(() => {})
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

// Network-first with automatic cache update & offline fallback (also caches CDN deps like esm.sh & Tailwind)
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isCacheableCdn =
    url.hostname.includes('esm.sh') ||
    url.hostname.includes('cdn.tailwindcss.com') ||
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com');

  if (!isSameOrigin && !isCacheableCdn) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => {
          if (cached) return cached;
          if (req.mode === 'navigate') return caches.match('./index.html');
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        })
      )
  );
});
