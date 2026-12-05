// Service Worker: hält die App-Hülle offline bereit. Enthält KEINE Lerninhalte und keinen Lernstand
// (die liegen in IndexedDB). Bei neuer App-Version VERSION erhöhen – der Lernstand bleibt davon unberührt.
const VERSION = 'pfa-huelle-0.1.6';
const DATEIEN = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'vendor/ts-fsrs-6.0.1.umd.js',
  'js/texte.js', 'js/kern/konfig.js', 'js/kern/fsrs-adapter.js', 'js/kern/paket.js', 'js/kern/fortschritt.js',
  'js/kern/lernstand.js', 'js/kern/meilensteine.js', 'js/kern/sitzung.js', 'js/kern/bearbeitung.js', 'js/speicher.js', 'js/sicherung.js',
  'js/baer.js', 'js/app.js', 'platzhalter/platzhalter-inhalt.js', 'bilder/symbol.svg', 'bilder/symbol-192.png', 'bilder/symbol-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(DATEIEN.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
