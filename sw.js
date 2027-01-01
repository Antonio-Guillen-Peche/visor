// Generado por publicar.py. No editar.
const CACHE = 'visor:ac115e45b268';
const ARCHIVOS = ["./", "app.js", "borde-ios.js", "buscador.css", "buscador.js", "cristal.js", "desplazamiento.js", "estilo.css", "extraer.js", "icon-180.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "letra/garamond-cursiva.woff2", "letra/garamond.woff2", "letra/literata-cursiva.woff2", "letra/literata.woff2", "letra/manrope.woff2", "letra/signos.woff", "manifest.webmanifest", "pdf/pdf.min.js", "pdf/pdf.worker.min.js"];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((r) => new Request(new URL(r, self.registration.scope), { cache: 'reload' }))))));
self.addEventListener('message', (e) => { if (e.data?.type === 'INSTALAR_VISOR') e.waitUntil(self.skipWaiting()); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => (n.startsWith('visor:') || n.startsWith('visor-laminas:')) && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE)
    .then((c) => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }))
    .then((r) => r || fetch(e.request)));
});
