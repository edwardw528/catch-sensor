// Catch service worker: lets the app open with no signal (e.g. at the club) and install to the home screen.
// - The app page itself: open the saved copy instantly, and quietly fetch the latest in the background
//   (so a new version shows up the next time you open Catch).
// - Libraries and fonts (fixed versions): use the saved copy, fetch once.
// - Your account, Strava, OpenStreetMap and map tiles: always live, never stored here.
const VERSION = 'catch-v2';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './favicon-32.png'];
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
  // the app page: saved copy straight away, refresh it in the background
  if (req.mode === 'navigate' || (url.origin === location.origin && (url.pathname.endsWith('/') || url.pathname.endsWith('index.html')))) {
    const fresh = fetch(req, { cache: 'no-cache' }).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)); } return res; });
    e.respondWith(caches.match('./index.html').then(hit => hit || fresh).catch(() => fresh));
    e.waitUntil(fresh.catch(() => { }));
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
