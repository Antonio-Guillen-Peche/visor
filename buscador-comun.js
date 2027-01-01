// El campo que se pasa al componente sigue siendo un control de texto del navegador.
const plantilla = document.createElement('template');
plantilla.innerHTML = `
  <style>
    :host { display: block; flex: 1; min-inline-size: 0; color: var(--buscador-tinta); }
    .campo {
      display: flex; align-items: center; min-block-size: 46px; border-radius: 24px;
      border: 1px solid var(--buscador-borde);
      background: linear-gradient(160deg, var(--buscador-luz), transparent 78%), var(--buscador-cristal);
      -webkit-backdrop-filter: blur(18px) saturate(135%);
      backdrop-filter: blur(18px) saturate(135%);
    }
    :host(:focus-within) .campo { border-color: var(--buscador-foco); }
    .lupa {
      flex: none; inline-size: 18px; block-size: 18px; margin-inline: 14px 9px;
      fill: none; stroke: var(--buscador-suave); stroke-width: 1.8;
    }
    button {
      display: grid; place-items: center; flex: none; inline-size: 44px; block-size: 44px;
      background: transparent; color: var(--buscador-suave); border: 0; border-radius: 50%;
      padding: 0; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent;
    }
    button:disabled { visibility: hidden; }
    button:focus-visible { outline: 2px solid var(--buscador-foco); outline-offset: -4px; }
    button:active { opacity: .6; }
    button svg { inline-size: 20px; block-size: 20px; fill: currentColor; }
  </style>
  <div class="campo" part="campo">
    <svg aria-hidden="true" class="lupa" viewBox="0 0 24 24" stroke-linecap="round">
      <circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.4 15.4 4.1 4.1"/>
    </svg>
    <slot></slot>
    <button type="button" aria-label="Borrar búsqueda" disabled>
      <svg aria-hidden="true" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 1.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM7.3 6.2l2.7 2.7 2.7-2.7 1.1 1.1-2.7 2.7 2.7 2.7-1.1 1.1-2.7-2.7-2.7 2.7-1.1-1.1 2.7-2.7-2.7-2.7 1.1-1.1Z"/></svg>
    </button>
  </div>`;

class CampoBuscador extends HTMLElement {
  #campo;
  #borrar;
  #eventos;
  #observador;
  #cuadro = 0;

  constructor() {
    super();
    const raiz = this.attachShadow({ mode: 'open' });
    raiz.append(plantilla.content.cloneNode(true));
    this.#borrar = raiz.querySelector('button');
    this.#borrar.addEventListener('pointerdown', (e) => {
      if (document.activeElement === this.#campo) e.preventDefault();
    });
    this.#borrar.addEventListener('click', () => this.#limpiar());
    raiz.querySelector('slot').addEventListener('slotchange', () => this.#conectarCampo());
    this.addEventListener('focusin', this.#actualizar);
    this.addEventListener('input', (e) => {
      if (e.target !== this.#campo) return;
      const lista = this.#lista();
      if (lista) lista.scrollTop = 0;
      this.#actualizar();
    });
  }

  connectedCallback() {
    this.#eventos = new AbortController();
    const opciones = { passive: true, signal: this.#eventos.signal };
    window.addEventListener('resize', this.#medir, opciones);
    window.visualViewport?.addEventListener('resize', this.#medir, opciones);
    window.visualViewport?.addEventListener('scroll', this.#medir, opciones);
    this.#conectarCampo();
  }

  disconnectedCallback() {
    this.#eventos?.abort();
    this.#observador?.disconnect();
    cancelAnimationFrame(this.#cuadro);
    this.#cuadro = 0;
  }

  #conectarCampo() {
    if (!this.isConnected) return;
    this.#observador?.disconnect();
    this.#campo = this.querySelector(':scope > input[type="search"], :scope > textarea');
    if (this.#campo) {
      this.#observador = new MutationObserver(this.#actualizar);
      this.#observador.observe(this.#campo, { attributes: true, attributeFilter: ['value', 'disabled', 'readonly'] });
    }
    this.#actualizar();
  }

  #lista() {
    return this.closest('[data-buscador]')?.querySelector(':scope > [data-buscador-resultados]');
  }

  #actualizar = () => {
    const campo = this.#campo;
    this.#borrar.disabled = !campo?.value || campo.disabled || campo.readOnly;
    this.#medir();
  };

  #medir = () => {
    if (this.#cuadro) return;
    this.#cuadro = requestAnimationFrame(() => {
      this.#cuadro = 0;
      const lista = this.#lista();
      if (!lista || !lista.getClientRects().length) return;
      const ventana = window.visualViewport;
      if (ventana && Math.abs(ventana.scale - 1) > 0.01) return;
      const borde = ventana ? ventana.height + ventana.offsetTop : window.innerHeight;
      const teclado = !!ventana && window.innerHeight - ventana.height > 100;
      lista.toggleAttribute('data-buscador-teclado', teclado);
      const alto = Math.floor(borde - lista.getBoundingClientRect().top);
      lista.style.setProperty('--buscador-alto', `${alto}px`);
    });
  };

  #limpiar() {
    const campo = this.#campo;
    if (!campo?.value || campo.disabled || campo.readOnly) return;
    // El setter nativo también activa el onChange de las entradas controladas por React.
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(campo), 'value').set.call(campo, '');
    campo.focus({ preventScroll: true });
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

if (!customElements.get('campo-buscador')) customElements.define('campo-buscador', CampoBuscador);
