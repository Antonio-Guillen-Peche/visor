// Generado por publicar.py. No editar.
const CACHE = 'visor:08b654de7c25', LAMINAS = 'visor-laminas:c57cc090';
const ARCHIVOS = ["./", "app.js", "base.css", "borde-ios.js", "estilo.css", "extraer.js", "f/garamond-i.woff2", "f/garamond.woff2", "f/literata-i.woff2", "f/literata.woff2", "f/manrope.woff2", "f/signos.woff2", "icon-180.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "icono-180.png", "icono-192.png", "icono-512.png", "icono-maskable.png", "letra/garamond-cursiva.woff2", "letra/garamond.woff2", "letra/literata-cursiva.woff2", "letra/literata.woff2", "letra/manrope.woff2", "letra/signos.woff", "libro.json", "manifest.webmanifest", "paginas/portada.webp", "pdf/pdf.min.js", "pdf/pdf.worker.min.js", "portada.webp"];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((r) => new Request(new URL(r, self.registration.scope), { cache: 'reload' }))))));
self.addEventListener('message', (e) => { if (e.data?.type === 'INSTALAR_VISOR') e.waitUntil(self.skipWaiting()); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('visor') && n !== CACHE && n !== LAMINAS).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const r = await (await caches.open(CACHE)).match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }); if (r) return r;
    if (!/\/paginas\/\d+\.webp$/.test(new URL(e.request.url).pathname)) return fetch(e.request);
    const c = await caches.open(LAMINAS), g = await c.match(e.request); if (g) return g;
    const n = await fetch(e.request); if (n.ok) await c.put(e.request, n.clone()); return n;
  })());
});
