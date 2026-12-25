#!/usr/bin/env python3
"""Genera sw.js con la lista de archivos y una versión nueva. Ejecutar después de cualquier cambio."""
import hashlib, json, pathlib
R = pathlib.Path(__file__).parent
FUERA = {'sw.js', 'publicar.py', 'README.md', 'licencias.txt', '.nojekyll', 'LICENSE'}
todos = sorted(p for p in R.rglob('*') if p.is_file() and '.git' not in p.parts and p.name not in FUERA and 'pruebas' not in p.parts)
h = hashlib.sha256()
for p in todos: h.update(p.relative_to(R).as_posix().encode() + p.read_bytes())
# Las láminas de la página original pesan mucho: se guardan al verlas.
fijos = ['./'] + [p.relative_to(R).as_posix() for p in todos if p.name != 'index.html' and not (p.parent.name == 'paginas' and p.stem.isdigit())]
(R / 'sw.js').write_text("""// Generado por publicar.py. No editar.
const CACHE = 'visor:%s', LAMINAS = 'visor-laminas:%s';
const ARCHIVOS = %s;
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((r) => new Request(new URL(r, self.registration.scope), { cache: 'reload' }))))));
self.addEventListener('message', (e) => { if (e.data?.type === 'INSTALAR_VISOR') e.waitUntil(self.skipWaiting()); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('visor') && n !== CACHE && n !== LAMINAS).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const r = await (await caches.open(CACHE)).match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }); if (r) return r;
    if (!/\\/paginas\\/\\d+\\.webp$/.test(new URL(e.request.url).pathname)) return fetch(e.request);
    const c = await caches.open(LAMINAS), g = await c.match(e.request); if (g) return g;
    const n = await fetch(e.request); if (n.ok) await c.put(e.request, n.clone()); return n;
  })());
});
""" % (h.hexdigest()[:12], hashlib.sha256(b''.join(p.read_bytes() for p in todos if p.parent.name == 'paginas')).hexdigest()[:8], json.dumps(fijos, ensure_ascii=False)))
print('sw.js', h.hexdigest()[:12], len(fijos), 'archivos')
