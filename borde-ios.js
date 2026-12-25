// La hoja del sistema puede volver a la misma página sin recargarla.
// Renovar únicamente la capa vacía, sin mover el documento ni el foco.
function protegerBorde() {
  const borde = document.getElementById('color-estado');
  if (!borde || getComputedStyle(borde).position !== 'fixed') return;

  let pendiente = false;
  function renovar() {
    if (pendiente || document.hidden) return;
    pendiente = true;
    requestAnimationFrame(() => {
      // Un diálogo modal está por encima de cualquier z-index del documento.
      const capas = [borde, ...document.querySelectorAll('dialog[open] > .color-estado-dialogo')];
      for (const capa of capas) capa.style.height = '13px';
      requestAnimationFrame(() => {
        for (const capa of capas) capa.style.removeProperty('height');
        pendiente = false;
      });
    });
  }

  window.addEventListener('focus', renovar);
  window.addEventListener('pageshow', renovar);
  window.visualViewport?.addEventListener('resize', renovar);
  document.addEventListener('visibilitychange', renovar);
  document.addEventListener('close', renovar, true);
  function volverDeArchivo(evento) {
    if (evento.target.matches?.('input[type="file"]')) renovar();
  }
  document.addEventListener('change', volverDeArchivo, true);
  document.addEventListener('cancel', volverDeArchivo, true);

  // Un enlace download no tiene evento de cierre. Si iPadOS mantiene la
  // ventana activa, renovar también al primer toque tras guardar o cancelar.
  document.addEventListener('click', (evento) => {
    if (!evento.target.closest?.('a[download], input[type="file"]')) return;
    renovar();
    window.addEventListener('pointerdown', renovar, { capture: true, once: true, passive: true });
  }, true);
}

protegerBorde();
