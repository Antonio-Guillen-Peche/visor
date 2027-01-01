// Buscador a pantalla completa, igual en todas las apps.
//
// Cada pantalla marca el suyo en el HTML:
//
//   <div data-buscador>
//     <form data-buscador-campo> … el campo de texto … </form>
//     <div data-buscador-resultados> … la lista … </div>
//   </div>
//
// Al tocar el campo, ese bloque pasa a ocupar toda la pantalla, con el campo arriba. Se hace antes de
// que salga el teclado: el iPhone ya ve el campo y no empuja la página ni el menú.
//
// Qué hace «Cancelar», según el valor de data-buscador:
//   (vacío)      borra lo escrito
//   "conserva"   deja el texto que había al abrir
//   "ventana"    cierra la ventana <dialog> que contiene el buscador

const ABIERTO = '[data-buscador][popover]';
const tactil = matchMedia('(pointer: coarse)');

export const buscadorAbierto = () => document.querySelector(ABIERTO);
const campoDe = (buscador) => buscador.querySelector('[data-buscador-campo] :is(input, textarea)');
const listaDe = (buscador) => buscador.querySelector('[data-buscador-resultados]');

function abrirBuscador(buscador) {
  if (!tactil.matches || buscador.matches(ABIERTO)) return;
  cerrarBuscador();
  buscador.append(botonCancelar(buscador, campoDe(buscador).value));
  // Como «popover» queda por encima de todo, también de la barra y de las ventanas.
  // Los iPhone anteriores a iOS 17 no lo tienen: allí basta con los estilos de buscador.css.
  buscador.setAttribute('popover', 'manual');
  buscador.showPopover?.();
}

export function cerrarBuscador() {
  const buscador = buscadorAbierto();
  if (!buscador) return;
  campoDe(buscador).blur();
  buscador.querySelector('.buscador-cancelar').remove();
  buscador.removeAttribute('popover');
}

function botonCancelar(buscador, textoInicial) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'buscador-cancelar';
  boton.textContent = 'Cancelar';
  boton.onclick = () => {
    const modo = buscador.dataset.buscador;
    cerrarBuscador();
    if (modo === 'ventana') buscador.closest('dialog').dispatchEvent(new Event('cancel', { cancelable: true }));
    else escribir(campoDe(buscador), modo === 'conserva' ? textoInicial : '');
  };
  return boton;
}

// React solo se entera del cambio si se usa el «value» original del navegador.
function escribir(campo, texto) {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(campo), 'value').set.call(campo, texto);
  campo.dispatchEvent(new Event('input', { bubbles: true }));
}

/* ---------- Abrir al tocar el campo ---------- */

let toque = null;

addEventListener('touchstart', (e) => {
  const buscador = e.target.closest('[data-buscador]');
  const enCampo = e.target.closest('[data-buscador-campo]') && !e.target.closest('button');
  toque = buscador && enCampo && !buscador.matches(ABIERTO) && e.touches.length === 1
    ? { buscador, x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
}, { passive: true });

addEventListener('touchend', (e) => {
  if (!toque || !tactil.matches) return;
  const { buscador, x, y } = toque, dedo = e.changedTouches[0];
  const desplazando = Math.hypot(dedo.clientX - x, dedo.clientY - y) > 9;
  if (desplazando) return;
  e.preventDefault();
  abrirBuscador(buscador);
  const campo = campoDe(buscador);
  campo.focus({ preventScroll: true });
  campo.setSelectionRange(campo.value.length, campo.value.length);
}, { passive: false });

// Cuando el foco llega sin tocar, por ejemplo al abrir una ventana de búsqueda.
addEventListener('focusin', (e) => {
  const buscador = e.target.closest('[data-buscador-campo]')?.closest('[data-buscador]');
  if (buscador) abrirBuscador(buscador);
});

addEventListener('keydown', (e) => {
  const buscador = buscadorAbierto();
  if (!buscador) return;
  if (e.key === 'Escape') buscador.querySelector('.buscador-cancelar').click();
  // «Buscar» en el teclado lo cierra y deja ver la lista. Después del envío del formulario.
  if (e.key === 'Enter') setTimeout(() => campoDe(buscador).blur());
});

// Cada búsqueda empieza por el primer resultado.
addEventListener('input', (e) => {
  const buscador = buscadorAbierto();
  if (buscador?.contains(e.target)) listaDe(buscador).scrollTop = 0;
});

/* ---------- Ir a un resultado y volver ---------- */

let busqueda = null; // La última, con el punto de la lista en que se dejó.

addEventListener('click', (e) => {
  const buscador = buscadorAbierto();
  const texto = buscador && campoDe(buscador).value;
  if (texto && listaDe(buscador).contains(e.target))
    busqueda = { pagina: location.hash, texto, punto: listaDe(buscador).scrollTop };
}, true);

addEventListener('hashchange', () => {
  const buscador = buscadorAbierto();
  // Casi siempre desaparece con su página. Si el resultado está en la misma, hay que cerrarlo.
  if (buscador) setTimeout(() => { if (buscadorAbierto() === buscador) cerrarBuscador(); }, 400);
  else if (busqueda?.pagina === location.hash) recuperar(busqueda);
});

// La página tarda unos instantes en volver a pintar su lista.
function recuperar({ texto, punto }, intentos = 60) {
  const buscador = document.querySelector('[data-buscador]');
  if (buscador && campoDe(buscador).value === texto) {
    abrirBuscador(buscador);
    listaDe(buscador).scrollTop = punto;
    if (Math.abs(listaDe(buscador).scrollTop - punto) < 2) return;
  }
  if (intentos) requestAnimationFrame(() => recuperar({ texto, punto }, intentos - 1));
}
