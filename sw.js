// Catch service worker: lets the app open with no signal (e.g. at the club) and install to the home screen.
// - The app page itself: try the network first so updates arrive straight away; use the saved copy if offline.
// - Libraries and fonts (fixed versions): use the saved copy, fetch once.
// - Your account, Strava, OpenStreetMap and map tiles: always live, never stored here.
const VERSION = 'catch-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png'];
const STATIC_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // the app page: network first, saved copy when offline
  if (req.mode === 'navigate' || (url.origin === location.origin && (url.pathname.endsWith('/') || url.pathname.endsWith('index.html')))) {
    e.respondWith(fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)); } return res; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  // our own small files (icons, manifest): saved copy first
  if (url.origin === location.origin) { e.respondWith(caches.match(req).then(hit => hit || fetch(req))); return; }
  // pinned libraries and fonts: saved copy first, stored on first use
  if (STATIC_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    })));
  }
  // everything else (Supabase, Strava, OpenStreetMap, map tiles) goes straight to the network
});
