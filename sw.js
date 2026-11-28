/* 진정뷰티 JINJEONG BEAUTY — 서비스워커 (앱 설치 + 오프라인 실행)
   앱 화면은 index.html 한 파일이라 캐시할 것도 적습니다.
   캐시 버전을 올리면(예: v3 → v4) 예전 캐시는 activate에서 지워집니다. */
const CACHE = 'jjbeauty-v3';

/* 앱을 여는 데 필요한 파일만 미리 저장 */
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  /* 앱 서체(카페24 써라운드 · 써라운드 에어) — 없으면 기기 기본 서체로 보입니다 */
  './fonts/Cafe24Ssurround.woff2',
  './fonts/Cafe24SsurroundAir.woff2',
];

/* 설치: 앱 껍데기를 캐시에 넣고 바로 활성화 */
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    /* 한 파일이 실패해도 나머지는 저장되도록 개별로 담습니다 */
    await Promise.all(ASSETS.map((url) =>
      cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
    ));
    await self.skipWaiting();
  })());
});

/* 활성화: 이전 버전 캐시 정리 + 열려 있는 화면에 바로 적용 */
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((k) => k.startsWith('jjbeauty-') && k !== CACHE).map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

/* 요청 가로채기: 화면 이동은 네트워크 우선(없으면 캐시), 나머지는 캐시 우선 */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* 외부 요청은 그대로 둡니다 */

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        /* 리디렉션 등 캐시에 담을 수 없는 응답은 그대로 보여 주기만 합니다 */
        if (fresh && fresh.ok && fresh.type === 'basic') {
          const cache = await caches.open(CACHE);
          cache.put('./index.html', fresh.clone());
        }
        return fresh;
      } catch (err) {
        return (await caches.match('./index.html')) ||
               (await caches.match('./')) ||
               new Response('오프라인 상태예요.', {
                 status: 503,
                 headers: { 'Content-Type': 'text/plain; charset=utf-8' },
               });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') {
        const cache = await caches.open(CACHE);
        cache.put(req, res.clone());
      }
      return res;
    } catch (err) {
      return new Response('', { status: 504, statusText: 'offline' });
    }
  })());
});
