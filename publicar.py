#!/usr/bin/env python3
"""Genera sw.js con la lista de archivos y una versión nueva. Ejecutar después de cualquier cambio."""
import hashlib, json, pathlib
R = pathlib.Path(__file__).parent
FUERA = {'sw.js', 'publicar.py', 'README.md', 'licencias.txt', '.nojekyll', 'LICENSE', 'libro.json'}
# Las rutas de la antigua muestra siguen disponibles para las instalaciones anteriores.
DIRECTORIOS_FUERA = {'.git', 'pruebas', 'paginas'}
todos = sorted(p for p in R.rglob('*') if p.is_file() and p.name not in FUERA
               and DIRECTORIOS_FUERA.isdisjoint(p.relative_to(R).parts))
h = hashlib.sha256()
for p in todos: h.update(p.relative_to(R).as_posix().encode() + p.read_bytes())
fijos = ['./'] + [p.relative_to(R).as_posix() for p in todos if p.name != 'index.html']
(R / 'sw.js').write_text("""// Generado por publicar.py. No editar.
const CACHE = 'visor:%s';
const ARCHIVOS = %s;
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((r) => new Request(new URL(r, self.registration.scope), { cache: 'reload' }))))));
self.addEventListener('message', (e) => { if (e.data?.type === 'INSTALAR_VISOR') e.waitUntil(self.skipWaiting()); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => (n.startsWith('visor:') || n.startsWith('visor-laminas:')) && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE)
    .then((c) => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true }))
    .then((r) => r || fetch(e.request)));
});
""" % (h.hexdigest()[:12], json.dumps(fijos, ensure_ascii=False)))
print('sw.js', h.hexdigest()[:12], len(fijos), 'archivos')
