// Desplazamiento con el teclado o una ventana abiertos, igual en todas las apps.

/* ---------- Arrastrar cierra el teclado del buscador ---------- */

const esBuscador = (campo) => campo.matches('input[type=search], [role=search] textarea');
let conTeclado = null;

addEventListener('touchstart', (e) => {
  const campo = document.activeElement;
  conTeclado = e.touches.length === 1 && esBuscador(campo)
    ? { campo, x: e.touches[0].clientX, y: e.touches[0].clientY, hora: e.timeStamp } : null;
}, { passive: true });

addEventListener('touchmove', (e) => {
  if (!conTeclado) return;
  const { campo, x, y, hora } = conTeclado;
  const dx = Math.abs(e.touches[0].clientX - x), dy = Math.abs(e.touches[0].clientY - y);
  if (Math.max(dx, dy) < 9) return;
  conTeclado = null;
  // Dentro del campo, un gesto lento o de lado mueve el cursor.
  const mueveCursor = e.target === campo && e.timeStamp - hora > 350;
  if (dy > dx && !mueveCursor) campo.blur();
}, { passive: true });

/* ---------- La página de detrás no se mueve ---------- */

// Cuando una ventana no puede desplazarse más, el iPhone le pasa el gesto a la página.
const VENTANAS = 'dialog[open], [data-buscador][popover]';
let enVentana = null;

function puedeDesplazarse(elemento, ventana, dx, dy) {
  const vertical = Math.abs(dy) >= Math.abs(dx), avance = vertical ? dy : dx;
  for (let n = elemento; n && ventana.contains(n); n = n.parentElement) {
    const estilo = getComputedStyle(n);
    if (!/auto|scroll/.test(vertical ? estilo.overflowY : estilo.overflowX)) continue;
    const punto = vertical ? n.scrollTop : n.scrollLeft;
    const final = vertical ? n.scrollHeight - n.clientHeight : n.scrollWidth - n.clientWidth;
    if (avance > 0 ? punto > 0 : punto < final - 1) return true;
  }
  return false;
}

addEventListener('touchstart', (e) => {
  const ventana = [...document.querySelectorAll(VENTANAS)].at(-1);
  enVentana = ventana && e.touches.length === 1 && !e.target.matches('input[type=range]')
    ? { ventana, x: e.touches[0].clientX, y: e.touches[0].clientY, hora: e.timeStamp } : null;
}, { passive: true });

addEventListener('touchmove', (e) => {
  if (!enVentana) return;
  const { ventana, x, y, hora } = enVentana;
  const dx = e.touches[0].clientX - x, dy = e.touches[0].clientY - y;
  if (!dx && !dy) return;
  const mueveCursor = e.target === document.activeElement && e.timeStamp - hora > 350;
  if (mueveCursor || puedeDesplazarse(e.target, ventana, dx, dy)) enVentana = null;
  else if (e.cancelable) e.preventDefault();
}, { passive: false });
