// Barra de cristal: la gota se mueve como un muelle, se estira con la velocidad y se puede arrastrar con el dedo.
const Cristal = (() => {
  const nav = document.querySelector('.tabs'), quieto = matchMedia('(prefers-reduced-motion: reduce)');
  let gota, L = [], idx = 0, x = 0, w = 0, v = 0, meta = 0, alza = 0, metaAlza = 0, cuadro = 0, t0 = 0, dedo = null, alElegir = () => {};
  const mitad = (a) => a.offsetLeft + a.offsetWidth / 2;
  function pinta() {
    const e = Math.min(0.3, Math.abs(v) / 4800), k = 1 + alza * 0.13;
    gota.style.width = w + 'px';
    gota.style.transform = `translate3d(${x - w / 2}px,0,0) scale(${(k + e).toFixed(4)},${(k + alza * 0.05 - e * 0.55).toFixed(4)})`;
    gota.style.setProperty('--alza', alza.toFixed(3));
    const c = L.reduce((m, a, i) => (Math.abs(mitad(a) - x) < Math.abs(mitad(L[m]) - x) ? i : m), 0);
    L.forEach((a, i) => a.classList.toggle('bajo', i === c));
  }
  function paso(t) {
    // Pasos cortos y fijos: el muelle se porta igual a 60 que a 120 imágenes por segundo.
    let dt = Math.min(0.05, (t - t0) / 1000 || 0.016); t0 = t;
    for (; dt > 0; dt -= 0.004) { const h = Math.min(dt, 0.004), K = dedo?.arrastra ? 900 : 330, D = dedo?.arrastra ? 48 : 25; v += (K * (meta - x) - D * v) * h; x += v * h; alza += (metaAlza - alza) * Math.min(1, h * 17); }
    if (!dedo && Math.abs(meta - x) < 0.2 && Math.abs(v) < 4 && Math.abs(metaAlza - alza) < 0.01) { x = meta; v = 0; alza = metaAlza; cuadro = 0; pinta(); return; }
    pinta(); cuadro = requestAnimationFrame(paso);
  }
  const anda = () => { if (!cuadro) { t0 = performance.now(); cuadro = requestAnimationFrame(paso); } };
  function coloca() { if (!L.length || !nav.offsetWidth) return; w = L[0].offsetWidth; x = meta = mitad(L[idx]); v = 0; alza = metaAlza = 0; pinta(); }
  function a(i, seco) { L.forEach((b, j) => { b.classList.toggle('on', j === i); if (j === i) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); idx = i; if (seco || quieto.matches || !w || !nav.offsetWidth) return coloca(); meta = mitad(L[i]); anda(); }
  const donde = (e) => { const r = nav.getBoundingClientRect(); return (e.clientX - r.left) * nav.offsetWidth / r.width; };
  const cerca = (q) => L.reduce((m, b, i) => (Math.abs(mitad(b) - q) < Math.abs(mitad(L[m]) - q) ? i : m), 0);
  nav.addEventListener('pointerdown', (e) => { if (e.button || dedo) return; nav.setPointerCapture(e.pointerId); dedo = { id: e.pointerId, x0: donde(e), arrastra: false }; metaAlza = 1; nav.classList.add('tocada'); meta = mitad(L[cerca(dedo.x0)]); if (quieto.matches) return; anda(); });
  nav.addEventListener('pointermove', (e) => { if (e.pointerId !== dedo?.id) return; const q = donde(e); if (Math.abs(q - dedo.x0) > 7) dedo.arrastra = true; if (dedo.arrastra) meta = Math.max(mitad(L[0]) - 7, Math.min(mitad(L.at(-1)) + 7, q)); });
  const suelta = (e, vale) => { if (e.pointerId !== dedo?.id) return; const i = vale ? cerca(dedo.arrastra ? meta : dedo.x0) : idx; dedo = null; metaAlza = 0; nav.classList.remove('tocada'); a(i); if (vale) alElegir(i); };
  nav.addEventListener('pointerup', (e) => suelta(e, true)); nav.addEventListener('pointercancel', (e) => suelta(e, false));
  nav.addEventListener('click', (e) => { if (e.detail) e.preventDefault(); }); // con el teclado, el enlace funciona solo
  nav.addEventListener('dragstart', (e) => e.preventDefault()); nav.addEventListener('contextmenu', (e) => e.preventDefault());
  new ResizeObserver(() => { if (nav.offsetWidth && !dedo) coloca(); }).observe(nav);
  // Al bajar por una lista la barra se encoge; al subir, vuelve.
  let y0 = 0; addEventListener('scroll', () => { const y = Math.max(0, scrollY), fin = document.documentElement.scrollHeight - innerHeight; if (y < 24 || y < y0 - 5) nav.classList.remove('chica'); else if (y > y0 + 5 && y < fin + 2 && !dedo) nav.classList.add('chica'); y0 = y; }, { passive: true });
  document.addEventListener('touchstart', () => {}, { passive: true }); // Safari solo marca los botones pulsados si alguien escucha
  return {
    monta(enlaces, f) { nav.innerHTML = '<span class="gota" aria-hidden="true"></span>' + enlaces; gota = nav.firstChild; L = [...nav.querySelectorAll('a')]; alElegir = f; },
    a, grande() { nav.classList.remove('chica'); y0 = 0; },
  };
})();
