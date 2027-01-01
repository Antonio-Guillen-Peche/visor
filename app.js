// Visor de libros. Lee un PDF, recoloca su texto a la medida de la pantalla y lo enseña página a página.
{
const VERSION = '1.1.4';
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const lee = (k, d) => { try { return JSON.parse(localStorage.getItem('visor:' + k)) ?? d; } catch { return d; } };
const guarda = (k, v) => { try { localStorage.setItem('visor:' + k, JSON.stringify(v)); } catch {} };
const quita = (k) => { try { localStorage.removeItem('visor:' + k); } catch {} };
const raiz = document.documentElement, marco = $('#marco'), main = $('main');
const T = { // los mismos trazos que en las demás apps
  libro: 'M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z',
  inicio: 'M3 10 12 2l9 8v11h-6v-8H9v8H3Z', tomo: 'M5 19a2 2 0 0 1 2-2h12V3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12M18 17v4', flecha: 'M4 12h16m-7-7 7 7-7 7',
  rueda: 'M9 4l1-2h4l1 2 2 1 2-.7 2 2.8-.9 2 1 2 1.4.7v3l-2 .7-1 2 .3 2-3 1.7L15 20l-2 .8-.8 1.2H9l-1-2-2-1-1.6.1L2 16l1-2-1-2V9l2-.7 1-2-.2-2L7 3z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3', marca: 'M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z', atras: 'M15 18l-6-6 6-6', der: 'M9 18l6-6-6-6', cerrar: 'M6 6l12 12M6 18L18 6', visto: 'M4 13l5 5L20 6',
  indice: 'M4 6h1M9 6h11M4 12h1M9 12h11M4 18h1M9 18h11', mas: 'M12 5v14M5 12h14', ajustes: 'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm8 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  actualizar: 'M3 11a9 9 0 0 1 16-5l2 3m0-6v6h-6m6 4a9 9 0 0 1-16 5l-2-3m0 6v-6h6', instalar: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4', papelera: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6',
};
const ico = (n, lleno) => `<svg viewBox="0 0 24 24" aria-hidden="true" class="ico${lleno ? ' lleno' : ''}"><path d="${T[n]}"/></svg>`;
const emi = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true" class="em-icono"><path d="${T[n]}"/></svg>`;
const SIMBOLO = '<svg class="simbolo" viewBox="-62 -50 124 100" aria-hidden="true"><path d="M-34-42H34V42H-34ZM-15 4H15M-15 22H4" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M4-38H19V-6L11.500-13 4-6Z" fill="var(--gold)"/></svg>';

const LETRAS = { lit: "Literata,Signos,Georgia,serif", gar: "Garamond,Signos,Georgia,serif", man: "'Manrope Variable',Signos,system-ui,sans-serif" }, FAM = { lit: 'Literata', gar: 'Garamond', man: '"Manrope Variable"' };
// Cada tipografía se ve de un tamaño: se igualan, y se sabe cuántas letras caben en una línea.
const AJUSTE = { lit: 0.93, gar: 1.06, man: 0.9 }, ANCHO = { lit: 0.5, gar: 0.42, man: 0.54 };
let aj = { modo: 'texto', tam: 20, letra: 'gar', mg: 24, inter: 1.4, just: 'justify', crop: '1', fondo: 'auto', desenfoque: true, ...lee('ajustes', {}) };
let libro = null, id = '', pdf = null, dims = [], marcas = [], atras = [];
let caps = [], capDe = [], cache = new Map(), W = 0, H = 0, dos = false, ancho = 0;
let cap = 0, num = 0, pos = { b: 0, k: 0, p: 1 }; // capítulo, página dentro de él y sitio exacto (bloque, línea, página del PDF)
let suyos = lee('libros', []);
const ficha = (k) => suyos.find((l) => l.id === k);
const libroElegido = () => ficha(lee('ultimo', '')) ?? suyos[0];

/* ---------- el libro en bloques ---------- */
function afina(d) {
  const B = [], todo = (x) => x.r && x.r.every((q) => q[1].includes('s'));
  for (const b of structuredClone(d.bl)) { // rótulos que el PDF partía en varias líneas
    const a = B.at(-1);
    if (a && a.p === b.p && todo(a) && todo(b) && ![a, b].some((x) => x.h || x.c || x.m || x.n) && /,$/.test(a.r.at(-1)[0])) { a.r.at(-1)[0] += ' ' + b.r[0][0]; a.r.push(...b.r.slice(1)); a.t = 1; } else B.push(b);
  }
  B.forEach((b, i) => {
    const a = B[i - 1]; if (b.n && !b.l) b.l = +b.n; if (b.h && !b.c) { b.c = 1; delete b.x; }
    if (a?.r && a.r[0][0].includes('✠') && b.r?.every((q) => q[1] === 'b')) { b.c = 1; delete b.x; delete b.j; }
    const fila = b.u || (b.x > 2.4 && B.slice(Math.max(0, i - 3), i).some((q) => q.n && q.p === b.p));
    if (b.x && !b.m && !b.n && !b.o && !fila) { b.x = b.ic || (b.x <= 2.15 && b.x >= 1.35) ? 0 : b.x > 2.15 ? b.x - 1.7 : b.x; if (b.x < 0.35) delete b.x; }
    if (b.r) b.r = b.r.map(([t, f, c]) => [t.replace(/—(?=[,.;:)])/g, '\u2060—\u2060'), f, c]);
  });
  return { ...d, bl: B };
}
function htmlBloque(b, i) {
  const at = `data-b="${i}"` + (b.l ? ` data-l="${b.l}"` : '');
  if (b.lam) return `<div class="lam" ${at}><div class="folio" data-pag="${b.p}"></div></div>`;
  if (b.i != null) return `<img ${at} alt="" src="${esc(libro.im[b.i])}" style="width:${Math.min(ancho, Math.round(ancho * b.w * 1.9), Math.round(H * .6 * dims[b.i]))}px;aspect-ratio:${dims[b.i]}">`;
  const soloIt = b.c && b.r.every((r) => r[1].includes('i'));
  let r = b.r.map(([t, f, c]) => { let h = esc(t); if (f.includes('b') && !b.h) h = `<b>${h}</b>`; if (f.includes('i')) h = `<i>${h}</i>`; const cl = [f.includes('s') && 'sc', c === 'g' && 'g', c.startsWith('#') && 'k'].filter(Boolean); return cl.length ? `<span class="${cl.join(' ')}"${c.startsWith('#') ? ` style="--k:${esc(c)}"` : ''}>${h}</span>` : h; }).join('');
  const a = libro.bl[i - 1], autor = b.t && a?.r && a.c && !a.h && a.r.every((r) => r[1].includes('i')) && b.r.every((r) => r[1].includes('s')), pie = a?.i != null && b.t;
  const cl = [autor && 'fu', (b.c || autor || pie) && 'c', b.t && 't', b.a && 'cl', (b.m || b.o) && 'm', b.n && 'n', b.j && 'j', b.j && b.x > 1 && 'js', b.d && 'd', b.u && 'u', soloIt && !b.h && 'q'].filter(Boolean).join(' '), e = b.h ? 'h' + b.h : 'p';
  if (b.n) r = `<span class="tx">${r}</span><i class="guia"></i><span class="num">${esc(b.n)}</span>`;
  if (b.ic) { const u = `url(${esc(libro.im[b.ic[0]])})`; r = `<i class="ic" style="width:calc(var(--tam)*${b.ic[1]});height:calc(var(--tam)*${b.ic[2]});-webkit-mask-image:${u};mask-image:${u};--k:${esc(b.r.find((q) => q[2].startsWith('#'))?.[2] || '#7a4a26')}"></i>` + r; }
  const sg = b.c || b.d || pie ? 0 : Math.max(b.x || 0, b.m ? Math.min(b.mx, 1) + b.m.length * 0.62 + 0.35 : 0, b.o ? 1.25 : 0);
  if (b.m) r = `<span class="s" style="left:calc(var(--tam)*${Math.min(b.mx, sg)})${b.mb ? ';font-weight:700' : ''}${b.mc && b.mc !== 'g' ? `;--k:${esc(b.mc)}` : ''}"${''}>${esc(b.m)}</span>` + r;
  if (b.o) r = `<i class="pt" style="left:calc(var(--tam)*${(sg - 1.1).toFixed(2)});background:${esc(b.o)}"></i>` + r;
  const st = [b.s && `font-size:${b.s}em`, typeof b.a === 'string' && b.a !== 'g' && `--ka:${esc(b.a)}`, sg && `padding-left:calc(var(--tam)*${sg.toFixed(2)})`].filter(Boolean).join(';');
  return `<${e} ${at}${cl ? ` class="${cl}"` : ''}${st ? ` style="${st}"` : ''}>${r}</${e}>`;
}
const italica = (q) => q?.r && q.c && !q.h && q.r.every((z) => z[1].includes('i')), fuente = (q) => q?.r && q.t && !q.h && q.r.every((z) => z[1].includes('s'));
function htmlCap(c) {
  return caps[c].map((i) => {
    const b = libro.bl[i], a = libro.bl[i - 1], s = libro.bl[i + 1]; let x = htmlBloque(b, i);
    if (b.h === 2 && s?.h === 3 && s.r.every((r) => r[1].includes('i'))) x = x.replace('class="', 'class="sub ');
    if (italica(b) && fuente(s) && capDe[i + 1] === c) x = '<div class="cita">' + x; if (fuente(b) && italica(a) && capDe[i - 1] === c) x += '</div>';
    return x;
  }).join('');
}
function parte() { // capítulos: donde el libro pone un título grande o una lámina
  caps = []; capDe = [];
  libro.bl.forEach((b, i) => {
    const s = libro.bl[i + 1], a = libro.bl[i - 1];
    const abre = b.lam || (b.h === 2 && !(a?.p === b.p && (a.t || a.h === 2))) || (b.t && s?.h === 2 && s.p === b.p) || a?.lam;
    if (abre || !caps.length) caps.push([]); caps.at(-1).push(i); capDe[i] = caps.length - 1;
  });
}

/* ---------- cortar un capítulo en páginas ----------
   El capítulo se compone en una sola columna, como una página web normal. Se apunta a qué altura
   empieza y acaba cada línea, y cada página es una ventana que enseña líneas enteras. */
function compone(c, donde) {
  donde.innerHTML = htmlCap(c);
  donde.querySelectorAll('.lam').forEach((x) => { x.style.height = H + 'px'; });
  donde.querySelectorAll('.folio').forEach((x) => pintaFolio(x, +x.dataset.pag, ajuste(ancho, H, false), false));
}
// Altura real a la que empieza cada línea (un signo raro puede hacer una línea algo más alta que las demás).
function lineas(x, y, lh, m) {
  const r = document.createRange(), v = []; r.selectNodeContents(x);
  for (const q of r.getClientRects()) { if (!q.width || q.height > lh * 1.9) continue; const c = (q.top + q.bottom) / 2 - y; if (!v.some((z) => Math.abs(z - c) < lh * 0.45)) v.push(c); }
  v.sort((a, b) => a - b); const t = x.getBoundingClientRect().top - y, h = x.offsetHeight;
  return Array.from({ length: m }, (_, i) => v.length === m && i ? (v[i - 1] + v[i]) / 2 : t + h * i / m);
}
function mide(c, el) {
  const y = el.getBoundingClientRect().top, U = [];
  let pega = false; // lo anterior era un título: no se separa de lo que sigue
  for (const x of el.children) {
    const r = x.getBoundingClientRect(), t = r.top - y, h = r.height, e = x.matches('[data-b]') ? x : x.querySelector('[data-b]'), b = +e.dataset.b, B = libro.bl[b];
    const lh = parseFloat(getComputedStyle(x).lineHeight), n = x.matches('p') && !B.n && lh ? Math.round(h / lh) : 1;
    const suelto = n > 3 && (!B.c || h > H * 0.8) && (!B.m || n > 6);
    if (!suelto && h <= H) U.push({ t, f: t + h, b, k: 0, nb: pega });
    else { const m = Math.max(1, n), C = lineas(x, y, lh, m); for (let i = 0; i < m; i++) U.push({ t: i ? C[i] : t, f: i < m - 1 ? C[i + 1] : t + h, b, k: i, nb: i === 0 ? pega : B.a && i < 3 ? 2 : i === 1 || i === m - 1 }); }
    pega = x.matches('h2,h3') || (B.t && !B.l && !x.matches('.cita')) || (B.r && (B.r[0][0].trim() === '✠' || (h < lh * 2.4 && !B.m && !B.n && /:$/.test(B.r.at(-1)[0]) && B.r[0][1].includes('i'))));
    if (B.t && B.l) U.at(-1).nb = true; // «Continuar ›» va con su texto
    if (B.u) U.at(-1).nb = true;
  }
  const P = []; let i = 0;
  while (i < U.length) {
    const y0 = U[i].t; let j = i + 1; while (j < U.length && U[j].f - y0 <= H + 0.5) j++;
    if (j < U.length) { let q = j; while (q > i + 1 && U[q].nb) q--; if (U[q].nb) { q = j; while (q > i + 1 && U[q].nb === 2) q--; } if (U[q].nb !== 2) j = q; } // 2: la letra capital no se parte nunca
    P.push({ y0, y1: U[j - 1].f, b: U[i].b, k: U[i].k, p: U[i].k && libro.bl[U[i].b].q || libro.bl[U[i].b].p, ub: U[j - 1].b }); i = j;
  }
  P.alto = el.scrollHeight; return P;
}
const banco = document.createElement('div'); // donde se compone para medir, fuera de la vista
banco.className = 'lib'; banco.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;pointer-events:none';
function paginas(c) { if (!cache.has(c)) { marco.append(banco); banco.style.width = ancho + 'px'; compone(c, banco); cache.set(c, mide(c, banco)); banco.remove(); } return cache.get(c); }

/* ---------- enseñar ---------- */
function medidas() {
  W = marco.clientWidth; H = marco.clientHeight - 26; dos = W >= 900 && W > marco.clientHeight; if (!W || H < 60) return false;
  const a = dos ? W / 2 : W, mg = Math.max(+aj.mg, (a - 640) / 2), cuerpo = aj.tam * AJUSTE[aj.letra], st = raiz.style; ancho = Math.floor(a - 2 * mg);
  const letras = ancho / (cuerpo * ANCHO[aj.letra]);
  st.setProperty('--letra', LETRAS[aj.letra]); st.setProperty('--tam', cuerpo + 'px'); st.setProperty('--inter', aj.inter); st.setProperty('--just', letras < 32 ? 'left' : aj.just); st.setProperty('--justs', letras < 36 ? 'left' : aj.just);
  cache.clear(); return true;
}
let zoom = 1, zx = 0, zy = 0;
function enseña(lado) {
  zoom = 1; zx = zy = 0;
  if (aj.modo === 'orig') {
    const n = pos.p, v = document.createElement('div'); v.className = 'ampliable';
    const L = dos ? (n === 1 ? [1] : [n - n % 2, n - n % 2 + 1].filter((q) => q <= libro.n)) : [n], a = dos ? W / 2 : W, alto = marco.clientHeight;
    L.forEach((q, i) => { const cr = entera(q), h = document.createElement('div'); h.className = 'folio'; const w = Math.floor(ajuste(a - 8, alto - 8, cr)); pintaFolio(h, q, w, cr); h.style.top = Math.round((alto - parseFloat(h.style.height)) / 2) + 'px'; h.style.left = Math.round(L.length === 1 ? (W - w) / 2 : i ? W / 2 + 4 : W / 2 - w - 4) + 'px'; v.append(h); });
    marco.replaceChildren(v);
  } else {
    const P = paginas(cap); num = Math.max(0, Math.min(P.length - 1, num)); if (dos) num -= num % 2; const a = dos ? W / 2 : W, F = [];
    for (let i = 0; i < (dos ? 2 : 1); i++) {
      const g = P[num + i]; if (!g) break; const c = document.createElement('div'), t = document.createElement('div');
      c.className = 'caja'; t.className = 'lib'; c.style.cssText = `left:${Math.round(a * i + (a - ancho) / 2)}px;top:14px;width:${ancho}px;height:${Math.ceil(g.y1 - g.y0)}px`; t.style.width = ancho + 'px'; t.style.top = -g.y0 + 'px'; c.append(t); F.push(c);
    }
    marco.replaceChildren(...F); F.forEach((c) => compone(cap, c.firstChild));
    // Si algo ha cambiado de tamaño desde que se midió (una letra que llega tarde), se vuelve a cortar.
    if (Math.abs(F[0].firstChild.scrollHeight - P.alto) > 2 && !enseña.otra) { enseña.otra = true; cache.clear(); const q = { ...pos }; busca(q); enseña(); enseña.otra = false; return; }
    const g = P[num]; if (!(lado == null && capDe[pos.b] === cap && dentro(P, num, pos))) pos = { b: g.b, k: g.k, p: g.p };
  }
  if (lado && !matchMedia('(prefers-reduced-motion:reduce)').matches) for (const x of marco.children) x.animate([{ opacity: 0.15, translate: lado * 22 + 'px 0' }, { opacity: 1, translate: '0 0' }], { duration: 170, easing: 'ease-out' });
  guarda('pos:' + id, pos); estado();
}
const antes = (a, b) => a.b < b.b || (a.b === b.b && a.k <= b.k);
const dentro = (P, i, q) => { const f = P[i + (dos ? 2 : 1)]; return antes(P[i], q) && !(f && antes(f, q)); };
function busca(q) { cap = capDe[q.b]; const P = paginas(cap); num = 0; while (num + 1 < P.length && antes(P[num + 1], q)) num++; }
function mueve(d) {
  if (!libro) return;
  if (aj.modo === 'orig') { let n = pos.p + d; if (dos) n = d > 0 ? (pos.p === 1 ? 2 : pos.p - pos.p % 2 + 2) : Math.max(1, pos.p - pos.p % 2 - 2 || 1); if (n < 1 || n > libro.n) return; pos = sitio(n); return enseña(d); }
  const paso = dos ? 2 : 1; let n = num + d * paso;
  if (n >= paginas(cap).length) { if (cap + 1 >= caps.length) return; cap++; n = 0; } else if (n < 0) { if (!cap) return; cap--; n = paginas(cap).length - 1; }
  num = n; pos = { b: -1 }; enseña(d);
}
const sitio = (p) => { let b = libro.bl.findIndex((x) => x.p >= p); if (b < 0) b = libro.bl.length - 1; return { b, k: 0, p }; };
function va(q, vuelve = true) { if (vuelve) atras.push({ ...pos }); $('#bVolver').hidden = !atras.length; pos = { b: q.b, k: q.k || 0, p: q.p }; if (aj.modo === 'texto') busca(pos); enseña(); }
function rehaz() { if (!libro || !medidas()) return; if (aj.modo === 'texto') busca(pos); enseña(); }
const tocEn = () => { let k = -1; libro.toc.forEach((t, i) => { if (t.p <= pos.p) k = i; }); return k; };
const marcada = () => marcas.findIndex((m) => aj.modo === 'orig' ? m.p === pos.p : capDe[m.b] === cap && dentro(paginas(cap), num, m));

/* ---------- página original ---------- */
function pintaFolio(folio, n, w, crop) {
  const [cx, cy, cw, ch] = crop ? libro.crop : [0, 0, 1, 1], aw = w / cw, ah = aw * libro.h / libro.w;
  folio.style.width = w + 'px'; folio.style.height = ah * ch + 'px';
  const d = document.createElement('canvas');
  dibuja(d, n);
  d.setAttribute('role', 'img'); d.setAttribute('aria-label', 'Página ' + n); Object.assign(d.style, { width: aw + 'px', height: ah + 'px', left: -cx * aw + 'px', top: -cy * ah + 'px' }); folio.replaceChildren(d);
}
async function dibuja(cv, n) { try { const pg = await pdf.getPage(n), v = pg.getViewport({ scale: 1 }), e = Math.min(1600 / v.width, 2200 / v.height), vp = pg.getViewport({ scale: e }); cv.width = vp.width; cv.height = vp.height; await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; } catch {} }
const ajuste = (w, h, crop) => { const [, , cw, ch] = crop ? libro.crop : [0, 0, 1, 1]; return Math.min(w, h * (cw * libro.w) / (ch * libro.h)); };
const entera = (n) => aj.crop === '1' && !libro.bl.some((b) => b.lam && b.p === n);
function amplia(z, x, y) { const v = marco.querySelector('.ampliable'); if (!v) return; z = Math.max(1, Math.min(4, z)); zx = x - (x - zx) * z / zoom; zy = y - (y - zy) * z / zoom; zoom = z < 1.03 ? 1 : z; corre(0, 0); }
function corre(dx, dy) { const v = marco.querySelector('.ampliable'); if (!v) return; const A = marco.clientHeight; zx = Math.min(0, Math.max(W - W * zoom, zx + dx)); zy = Math.min(0, Math.max(A - A * zoom, zy + dy)); v.style.transform = zoom > 1 ? `translate(${zx}px,${zy}px) scale(${zoom})` : ''; }

function estado() {
  const t = libro.toc[tocEn()], fin = aj.modo === 'orig' ? pos.p + (dos ? 1 : 0) >= libro.n : cap === caps.length - 1 && num + (dos ? 2 : 1) >= paginas(cap).length, nom = t ? t.t.replace(/^\d\d · /, '') : '';
  $('#donde').textContent = nom; $('#donde').hidden = atras.length > 0; $('#bVolver').hidden = !atras.length; $('#cuenta').textContent = `Página ${pos.p} de ${libro.n}`;
  $('#ant').disabled = aj.modo === 'orig' ? pos.p <= 1 : !cap && !num; $('#sig').disabled = fin;
  let i = pos.b; while (i < libro.bl.length && !(libro.bl[i].r && !libro.bl[i].h && !libro.bl[i].t && !libro.bl[i].n && textoDe(libro.bl[i]).length > 40)) i++;
  guarda('ult:' + id, { p: pos.p, cap: nom, x: libro.bl[i] ? textoDe(libro.bl[i]).slice(0, 150) : '' });
  const on = marcada() >= 0, m = $('#bMarca'); if (m) { m.innerHTML = ico('marca', on); m.setAttribute('aria-pressed', on); m.setAttribute('aria-label', on ? 'Quitar de Guardados' : 'Guardar esta página'); }
}
const textoDe = (b) => b.r ? b.r.map((r) => r[0]).join('') : '';

/* ---------- dedos y teclas ---------- */
let g = null, arrastre = false; const local = (t) => { const r = marco.getBoundingClientRect(); return [t.clientX - r.left, t.clientY - r.top]; }, sep = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
marco.addEventListener('touchstart', (e) => { const [x, y] = local(e.touches[0]); if (e.touches.length === 2) { g = { d: sep(e), z: zoom }; arrastre = true; } else { g = { x, y, x0: x, y0: y }; arrastre = false; } }, { passive: true });
marco.addEventListener('touchmove', (e) => {
  if (!g) return;
  if (g.d) { if (e.touches.length < 2 || aj.modo !== 'orig') return; if (e.cancelable) e.preventDefault(); const [a, b] = local(e.touches[0]), [c, d] = local(e.touches[1]); amplia(g.z * sep(e) / g.d, (a + c) / 2, (b + d) / 2); }
  else if (zoom > 1) { if (e.cancelable) e.preventDefault(); const [x, y] = local(e.touches[0]); corre(x - g.x, y - g.y); g.x = x; g.y = y; arrastre = true; }
}, { passive: false });
marco.addEventListener('touchend', (e) => { if (g && !g.d && zoom === 1 && e.changedTouches.length) { const [x, y] = local(e.changedTouches[0]), dx = x - g.x0; if (Math.abs(dx) > 45 && Math.abs(dx) > 1.6 * Math.abs(y - g.y0) && !String(getSelection())) { arrastre = true; mueve(dx < 0 ? 1 : -1); } } if (!e.touches.length) g = null; });
let ult = 0;
marco.addEventListener('click', (e) => {
  if (arrastre) { arrastre = false; return; } if (!libro || String(getSelection())) return;
  const l = e.target.closest('[data-l]'); if (l) return va(sitio(+l.dataset.l));
  if (aj.modo === 'orig') { if (e.timeStamp - ult < 320) { ult = 0; const [x, y] = local(e); return amplia(zoom > 1 ? 1 : 2.2, x, y); } ult = e.timeStamp; }
});
addEventListener('keydown', (e) => { if (vista !== 'leer' || $('dialog[open]')) return; const d = { ArrowRight: 1, ArrowLeft: -1, PageDown: 1, PageUp: -1 }[e.key]; if (d) { e.preventDefault(); mueve(d); } });
$('#ant').onclick = () => mueve(-1); $('#sig').onclick = () => mueve(1); $('#bIndice').onclick = () => abreIndice('i');
$('#bVolver').onclick = () => { const q = atras.pop(); if (q) va(q, false); };
let tm = 0; const ro = new ResizeObserver(() => { if (vista === 'leer' && marco.clientWidth && (marco.clientWidth !== W || marco.clientHeight - 26 !== H)) { clearTimeout(tm); tm = setTimeout(rehaz, 120); } }); ro.observe(marco);

/* ---------- ventanas ---------- */
function hoja(titulo, html, monta) {
  const d = document.createElement('dialog'); d.className = 'em-menu em-hoja'; d.setAttribute('aria-labelledby', 'th');
  d.innerHTML = `<span class="color-estado-dialogo" aria-hidden="true"></span><div class="em-superficie"><div class="em-titulo"><h2 id="th" tabindex="-1">${titulo}</h2><button type="button" aria-label="Cerrar ventana" data-cierra>${emi('cerrar')}</button></div><div class="em-contenido">${html}</div></div>`;
  document.body.append(d); d.addEventListener('close', () => { d.remove(); raiz.style.overflow = ''; }); d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-cierra]')) d.close(); });
  d.showModal(); d.querySelector('h2').focus({ preventScroll: true }); raiz.style.overflow = 'hidden'; monta?.(d, (s) => d.querySelector(s)); return d;
}
const selector = (n, tit, v, L) => `<div class="em-selector" role="group" aria-label="${tit}" data-s="${n}">${L.map(([x, t]) => `<button type="button" data-v="${x}" aria-pressed="${String(x) === String(v)}">${t}</button>`).join('')}</div>`;
const pulsa = (gr, b) => [...gr.children].forEach((x) => x.setAttribute('aria-pressed', x === b));
const enlace = (n, t) => `<button type="button" class="em-enlace" data-ir="${n}">${t}${emi('der')}</button>`;
function abreAa() {
  const v = { tam: aj.tam, fondo: aj.fondo, just: aj.just }, min = 16, max = 34;
  hoja('Opciones de lectura', `<div class="em-medida"><label for="rt">Tamaño de letra</label><output for="rt"></output></div>
    <div class="em-letra"><button type="button" data-d="-1" aria-label="Reducir letra">A</button><input id="rt" type="range" min="${min}" max="${max}" step="1"><button type="button" data-d="1" aria-label="Aumentar letra">A</button></div>
    <h3>Fondo</h3><div class="em-fondos" role="group" aria-label="Fondo">${[['auto', 'Auto'], ['blanco', 'Blanco'], ['claro', 'Claro'], ['noche', 'Noche']].map(([f, t]) => `<button type="button" data-f="${f}"><span aria-hidden="true" data-muestra="${f}"></span>${t}</button>`).join('')}</div>
    ${selector('just', 'Alineación', v.just, [['left', 'Izquierda'], ['justify', 'Justificado']])}${enlace('mas', 'Tipo de letra y márgenes')}<button type="button" class="em-principal" data-ok>Aplicar</button>`, (d, q) => {
    const r = q('#rt'), pinta = () => { r.value = v.tam; q('output').textContent = v.tam; r.style.backgroundSize = (v.tam - min) / (max - min) * 100 + '% 4px,100% 4px'; d.querySelectorAll('[data-f]').forEach((b) => { const s = b.dataset.f === v.fondo; b.setAttribute('aria-pressed', s); b.firstChild.innerHTML = s ? emi('visto') : 'Aa'; }); };
    r.oninput = () => { v.tam = +r.value; pinta(); }; pinta();
    const pon = () => cambia(v);
    d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.d) { v.tam = Math.max(min, Math.min(max, v.tam + +b.dataset.d)); pinta(); } else if (b.dataset.f) { v.fondo = b.dataset.f; pinta(); } else if (b.dataset.v) { v.just = b.dataset.v; pulsa(b.parentNode, b); } else if (b.dataset.ir) { pon(); d.close(); abreTipo(); } else if ('ok' in b.dataset) { d.close(); pon(); } });
  });
}
function abreTipo() {
  hoja('Tipo de letra y márgenes', `<h3>Tipo de letra</h3>${selector('letra', 'Tipo de letra', aj.letra, [['gar', '<span style="font:600 17px Garamond">Garamond</span>'], ['lit', '<span style="font:600 15px Literata">Literata</span>'], ['man', 'Manrope']])}
    <h3>Interlineado</h3>${selector('inter', 'Interlineado', aj.inter, [[1.28, 'Compacto'], [1.4, 'Normal'], [1.6, 'Amplio']])}<h3>Márgenes</h3>${selector('mg', 'Márgenes', aj.mg, [[16, 'Estrechos'], [24, 'Normales'], [38, 'Anchos']])}
    <h3>Página</h3>${selector('modo', 'Página', aj.modo, [['texto', 'Lectura'], ['orig', 'Original']])}<p class="em-nota">«Original» enseña la página del PDF tal como se diseñó. Se amplía pellizcando o con dos toques.</p><button type="button" class="em-principal" data-cierra>Listo</button>`, (d) => {
    d.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; const k = b.parentNode.dataset.s, n = +b.dataset.v; pulsa(b.parentNode, b); cambia({ [k]: k === 'inter' || k === 'mg' ? n : b.dataset.v }); });
  });
}
async function cambia(v) { const antes = aj; aj = { ...aj, ...v }; guarda('ajustes', aj); ponFondo(); if (!libro || vista !== 'leer') { W = 0; return; } if (['tam', 'letra', 'mg', 'inter', 'just', 'modo'].some((k) => antes[k] !== aj[k])) { await fuentes(); rehaz(); } }
function abreIndice(v) {
  if (!libro) return; const aqui = tocEn();
  hoja('Índice', `${selector('v', 'Ver', v, [['i', 'Capítulos'], ['m', 'Guardados']])}<button type="button" class="em-enlace" data-lupa style="margin-block:6px 4px">Buscar en el libro${emi('buscar')}</button><div class="em-lista" data-l></div>`, (d, q) => {
    const pinta = () => { const L = q('[data-l]'); L.innerHTML = v === 'i' ? libro.toc.map((t, i) => `<button type="button" class="em-fila" data-p="${t.p}" ${i === aqui ? 'aria-current="true"' : ''}><span style="padding-left:${t.k * 14}px;${t.k ? 'font-weight:600' : ''}${i === aqui ? ';color:var(--app)' : ''}">${esc(t.t)}</span><small style="color:var(--soft);font:600 14px var(--fu)">${t.p}</small></button>`).join('') : marcas.map((m, i) => `<button type="button" class="em-fila" data-m="${i}"><span>${esc(m.t)}<small>Página ${m.p}</small></span>${emi('der')}</button>`).join(''); L.hidden = !L.innerHTML; let n = d.querySelector('.em-nota'); n?.remove(); if (L.hidden) L.insertAdjacentHTML('afterend', '<p class="em-nota">Aún no has guardado ninguna página de este libro. Toca la cinta de arriba mientras lees.</p>'); q('[aria-current]')?.scrollIntoView({ block: 'center' }); };
    pinta(); d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if ('lupa' in b.dataset) { d.close(); ve('buscar'); } else if (b.dataset.v) { v = b.dataset.v; pulsa(b.parentNode, b); pinta(); } else if (b.dataset.p) { d.close(); va(sitio(+b.dataset.p)); } else if (b.dataset.m) { d.close(); va(marcas[b.dataset.m]); } });
  });
}

/* ---------- pantallas ---------- */
let vista = '', previa = 'inicio';
const PEST = [['inicio', 'inicio', 'Inicio'], ['libros', 'tomo', 'Libros'], ['guardados', 'marca', 'Guardados'], ['ajustes', 'rueda', 'Ajustes']];
const ruta = () => { const h = location.hash.slice(1); return ['libros', 'guardados', 'ajustes', 'buscar', 'leer'].includes(h) ? h : 'inicio'; };
const ve = (v) => { if (ruta() !== v) location.hash = v === 'inicio' ? '' : v; else pinta(); };
const resumen = (l) => { const u = lee('ult:' + l.id, null); return u ? `Página ${u.p} de ${l.n}` : `${l.n} páginas`; };
const aa = `<button class="aa" data-aa aria-label="Tamaño de letra y fondo" aria-haspopup="dialog">Aa</button>`, lupa = `<button data-ir="buscar" aria-label="Buscar en el libro">${ico('buscar')}</button>`;
const recorta = (t, n) => t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t;
const botonPdf = `<label class="negro">${ico('mas')}Añadir un PDF<input type="file" accept="application/pdf,.pdf" data-pdf aria-label="Añadir un PDF"></label>`;
const bibliotecaVacia = `<div class="vacio">${ico('tomo')}<p>Todavía no hay libros.</p></div>${botonPdf}`;
const V = {
  inicio() {
    const l = libroElegido();
    if (!l) return bibliotecaVacia;
    const u = lee('ult:' + l.id, null), otros = suyos.filter((x) => x.id !== l.id).slice(0, 3);
    return `<section class="lectura-portada"><div class="rotulo-lectura">${u ? 'Última lectura' : 'Lectura sugerida'}</div><div class="titulo-lectura"><h1>${esc(l.t.split(' · ')[0])}</h1></div>
      <div class="referencia-lectura">${esc([u?.cap, resumen(l)].filter(Boolean).join(' · '))}</div>${u?.x ? `<p>${esc(recorta(u.x, 105))}</p>` : ''}
      <div class="continuar"><a href="#leer" data-abre="${esc(l.id)}">${ico('libro')}${u ? 'Continuar leyendo' : 'Empezar a leer'}${ico('flecha')}</a><button data-abre="${esc(l.id)}" data-ind aria-label="Abrir el índice">${ico('indice')}</button></div></section>
      <div class="titulo-explorar"><h2>Mis libros</h2><a href="#libros">Ver todos</a></div>
      ${otros.map((o) => `<button class="acceso" data-abre="${esc(o.id)}">${ico('tomo')}<span><strong>${esc(o.t)}</strong><small>${resumen(o)}</small></span>${ico('der')}</button>`).join('')}
      <label class="acceso" style="cursor:pointer">${ico('mas')}<span><strong>Añadir un PDF</strong><small>Se lee aquí y no sale de tu dispositivo</small></span>${ico('der')}<input type="file" accept="application/pdf,.pdf" data-pdf aria-label="Añadir un PDF" style="position:absolute;inset:0;opacity:0;font-size:60px;overflow:hidden;width:100%"></label>
      <a class="acceso" href="#guardados">${ico('marca')}<span><strong>Guardados</strong><small>Tus páginas marcadas</small></span>${ico('der')}</a>`;
  },
  libros() {
    if (!suyos.length) return bibliotecaVacia;
    return `<div class="lh">Mis libros</div><div class="list">${suyos.map((l) => {
      const u = lee('ult:' + l.id, null);
      return `<div class="row"><button class="libro" data-abre="${esc(l.id)}">${l.c ? `<img class="tapa" src="${esc(l.c)}" alt="">` : '<span class="tapa"></span>'}<span class="t"><strong>${esc(l.t)}</strong><small>${resumen(l)}</small>${u ? `<span class="avance"><i style="width:${Math.max(2, u.p / l.n * 100)}%"></i></span>` : ''}</span></button><button class="borrar" data-borra="${esc(l.id)}" aria-label="Quitar ${esc(l.t)}">${ico('papelera')}</button></div>`;
    }).join('')}</div>${botonPdf}<p class="pie-ajustes">Los PDF se guardan solo en este dispositivo.</p>`;
  },
  guardados() {
    const L = suyos.flatMap((l) => lee('marcas:' + l.id, []).map((m, i) => [l, m, i]));
    return L.length ? suyos.map((l) => { const M = L.filter((x) => x[0].id === l.id); return M.length ? `<div class="lh">${esc(l.t)}</div><div class="list">${M.map(([, m, i]) => `<div class="row"><button class="libro" data-abre="${esc(l.id)}" data-marca="${i}"><span class="n">${m.p}</span><span class="t">${esc(recorta(m.t, 80))}<small>Página ${m.p}</small></span></button><button class="borrar" data-desmarca="${i}" data-de="${esc(l.id)}" aria-label="Quitar de Guardados">${ico('papelera')}</button></div>`).join('')}</div>` : ''; }).join('') : `<div class="vacio">${ico('marca')}<p>Aún no hay guardados.</p><p class="intro">Mientras lees, toca la cinta de arriba para guardar la página.</p></div>`;
  },
  ajustes: () => `<div class="em-menu em-ajustes"><section class="em-menu em-grupo"><h2>Lectura</h2><div class="em-lista">${[['libro', 'Letra y fondo', 'aa'], ['ajustes', 'Tipo de letra y márgenes', 'tipo'], ['actualizar', 'Buscar actualizaciones', 'version'], ['instalar', 'Instalación y uso sin conexión', 'instalar']].map(([i, t, a]) => `<button type="button" class="em-fila" data-hoja="${a}">${emi(i)}<span>${t}</span>${emi('der')}</button>`).join('')}</div></section><p class="em-pie">Versión ${VERSION}</p>
    <section class="em-menu em-grupo"><h2>Menús emergentes</h2><div class="em-lista"><label class="em-fila"><span>Desenfocar el fondo<small>Si lo desactivas, el fondo se oscurecerá.</small></span><input type="checkbox" role="switch" data-des ${aj.desenfoque ? 'checked' : ''} aria-label="Desenfocar el fondo"></label></div></section></div>`,
  buscar() {
    const l = libroElegido();
    if (!l) return bibliotecaVacia;
    return `<div data-buscador><form class="sbox" data-buscador-campo role="search"><campo-buscador><input id="q" type="search" placeholder="Buscar en ${esc(l.t)}" aria-label="Palabra o frase" autocomplete="off" enterkeyhint="search"></campo-buscador></form><div data-buscador-resultados role="region" aria-label="Resultados de búsqueda"><p class="intro" id="qn">Escribe una palabra o una frase del libro.</p><div class="list resultados" id="lq" style="margin-top:14px" hidden></div></div></div>`;
  },
  leer: () => '',
};
const TITULO = { libros: 'Libros', guardados: 'Guardados', ajustes: 'Ajustes', buscar: 'Buscar' };
function cabecera() {
  const v = vista, b = $('.bar');
  b.innerHTML = v === 'inicio' ? `<a class="marca" href="#" aria-label="Visor de libros, inicio">${SIMBOLO}<span>Visor de <b>libros</b></span></a><div class="acciones">${aa}${lupa}</div>`
    : `<a class="back" href="#${v === 'leer' && previa !== 'inicio' && previa !== 'buscar' ? previa : v === 'buscar' && previa === 'leer' ? 'leer' : ''}" aria-label="Volver">${ico('atras')}</a><div class="bt">${esc(v === 'leer' ? libro?.titulo || 'Abriendo…' : TITULO[v])}</div><div class="acciones">${v === 'leer' ? `<button class="icono" id="bMarca" aria-label="Guardar esta página">${ico('marca')}</button>` : ''}${aa}</div>`;
}
function pinta(paso) {
  let v = ruta();
  const elegido = v === 'leer' ? libroElegido() : null;
  if (v === 'leer' && !elegido) {
    history.replaceState(history.state, '', '#libros');
    v = 'libros';
  }
  const ley = v === 'leer';
  if (v !== vista) previa = vista || 'inicio';
  vista = v;
  const i = PEST.findIndex((p) => p[0] === (v === 'buscar' ? 'libros' : v));
  main.dataset.vista = v; main.innerHTML = V[v](); $('#lee').hidden = $('.mandos').hidden = !ley; $('.tabs').hidden = ley; raiz.toggleAttribute('data-leyendo', ley); cabecera();
  Cristal.a(Math.max(0, i), ley); Cristal.grande();
  if (paso) { delete main.dataset.emPaso; void main.offsetWidth; main.dataset.emPaso = paso; }
  scrollTo(0, 0);
  if (ley) { if (libro && id === elegido.id) rehaz(); else abre(elegido.id); }
  const q = v === 'buscar' && $('#q');
  if (q) { q.oninput = () => { clearTimeout(tb); tb = setTimeout(rastrea, 180); }; q.form.onsubmit = (e) => { e.preventDefault(); q.blur(); }; q.focus(); }
}
addEventListener('hashchange', () => pinta('tab'));
let tb = 0; const llano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
async function rastrea() {
  const entrada = $('#q'), elegido = libroElegido();
  if (!entrada || !elegido) return;
  const q = llano(entrada.value.trim()), R = []; let n = 0;
  if (q.length < 2) { $('#qn').textContent = 'Escribe una palabra o una frase del libro.'; $('#lq').hidden = true; return; }
  try { await trae(elegido.id); } catch {
    if (entrada.isConnected) { $('#qn').textContent = 'No se ha podido abrir este libro.'; $('#lq').hidden = true; }
    return;
  }
  if (!entrada.isConnected || q !== llano(entrada.value.trim())) return;
  libro.bl.forEach((b, i) => { if (!b.r) return; const t = textoDe(b).normalize('NFC'), l = [...t].map((c) => llano(c) || c).join(''), k = l.indexOf(q); if (k < 0) return; n++; if (R.length < 120) R.push([i, t, k]); });
  $('#qn').textContent = n ? `${n} ${n === 1 ? 'resultado' : 'resultados'}${n > 120 ? '. Se muestran los 120 primeros.' : ''}` : 'No aparece en este libro.'; $('#lq').hidden = !n;
  $('#lq').innerHTML = R.map(([i, t, k]) => { const a = Math.max(0, k - 34); return `<button class="row" data-res="${i}"><span class="n">${libro.bl[i].p}</span><span class="t">${a ? '…' : ''}${esc(t.slice(a, k))}<mark>${esc(t.slice(k, k + q.length))}</mark>${esc(t.slice(k + q.length, k + q.length + 60))}</span></button>`; }).join('');
}

/* ---------- toques en las pantallas ---------- */
document.addEventListener('click', async (e) => {
  const x = e.target.closest('[data-aa],[data-abre],[data-ir],[data-hoja],[data-borra],[data-desmarca],[data-res],#bMarca'); if (!x || x.closest('dialog')) return; const d = x.dataset;
  if ('aa' in d) abreAa();
  else if (x.id === 'bMarca') alterna();
  else if (d.ir) ve(d.ir);
  else if (d.hoja) ({ aa: abreAa, tipo: abreTipo, version: abreVersion, instalar: abreInstalar })[d.hoja]();
  else if (d.abre) { e.preventDefault(); const m = d.marca != null ? lee('marcas:' + d.abre, [])[d.marca] : null; const abierto = await abre(d.abre, m); if (abierto && 'ind' in d) abreIndice('i'); }
  else if (d.res) { const i = +d.res; ve('leer'); setTimeout(() => { va({ b: i, k: 0, p: libro.bl[i].p }); const y = marco.querySelector(`[data-b="${i}"]`); if (y) { y.classList.add('ver'); setTimeout(() => y.classList.remove('ver'), 1800); } }, 60); }
  else if (d.desmarca) { const M = lee('marcas:' + d.de, []); M.splice(+d.desmarca, 1); guarda('marcas:' + d.de, M); if (d.de === id) marcas = M; pinta(); }
  else if (d.borra) { const l = ficha(d.borra); hoja('Quitar el libro', `<p class="em-nota">Se quitará «${esc(l.t)}» de esta app, con sus páginas guardadas. El PDF original no se toca.</p><button type="button" class="em-principal" data-si>Quitar</button>`, (h, q) => { q('[data-si]').onclick = async () => { h.close(); suyos = suyos.filter((s) => s.id !== l.id); guarda('libros', suyos); ['ult:', 'pos:', 'marcas:'].forEach((k) => quita(k + l.id)); if (lee('ultimo') === l.id) quita('ultimo'); if (id === l.id) { libro = null; id = ''; pdf = null; } try { await orden('readwrite', (s) => s.delete(l.id)); } catch {} pinta(); }; }); }
});
document.addEventListener('change', (e) => { if (e.target.matches('[data-des]')) { aj.desenfoque = e.target.checked; guarda('ajustes', aj); ponFondo(); } else if (e.target.matches('[data-pdf]')) { const f = e.target.files[0]; e.target.value = ''; if (f) añade(f); } });
function alterna() { const k = marcada(); if (k >= 0) marcas.splice(k, 1); else marcas.push({ ...pos, t: recorta(textoDe(libro.bl[pos.b]) || 'Página ' + pos.p, 90) }); marcas.sort((a, b) => a.b - b.b || a.k - b.k); guarda('marcas:' + id, marcas); estado(); }

/* ---------- libros ---------- */
const bd = () => new Promise((s, n) => { const r = indexedDB.open('visor', 1); r.onupgradeneeded = () => r.result.createObjectStore('libros', { keyPath: 'id' }); r.onsuccess = () => s(r.result); r.onerror = () => n(r.error); });
const orden = async (modo, f) => { const d = await bd(); return new Promise((s, n) => { const r = f(d.transaction('libros', modo).objectStore('libros')); r.onsuccess = () => s(r.result); r.onerror = () => n(r.error); }); };
// Se mide con la letra ya cargada.
const fuentes = () => Promise.race([Promise.all(['400 20px ', '680 20px ', 'italic 400 20px '].map((f) => document.fonts.load(f + FAM[aj.letra], 'Año')).concat(document.fonts.load('20px Signos', '℣℟'))).catch(() => {}), new Promise((s) => setTimeout(s, 2500))]);
document.fonts?.addEventListener('loadingdone', () => { if (libro && W && vista === 'leer') rehaz(); });
async function pon(datos, k, t) {
  dims = await Promise.all(datos.im.map((u) => new Promise((s) => { const m = new Image(); m.onload = () => s(m.naturalWidth / m.naturalHeight || 1); m.onerror = () => s(1); m.src = u; })));
  await fuentes(); libro = afina(datos); id = k; libro.titulo = t; guarda('ultimo', k); marcas = lee('marcas:' + id, []); atras = []; pos = lee('pos:' + id, { b: 0, k: 0, p: 1 }); if (!libro.bl[pos.b]) pos = { b: 0, k: 0, p: 1 }; W = 0; parte();
}
const guion = (u) => new Promise((s, n) => { const e = document.createElement('script'); e.src = u; e.onload = s; e.onerror = n; document.head.append(e); });
async function motor() { if (!window.pdfjsLib) { await guion('pdf/pdf.min.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdf/pdf.worker.min.js', document.baseURI).href; } return pdfjsLib; }
const abrePdf = async (buf) => (await motor()).getDocument({ data: buf, isEvalSupported: false }).promise;
let carga = null;
async function trae(k) {
  if (libro && id === k) return;
  if (carga?.id === k) return carga.promesa;
  const elegido = ficha(k);
  if (!elegido) throw new Error('El libro ya no está en la biblioteca.');
  const promesa = (async () => {
    const guardado = await orden('readonly', (s) => s.get(k));
    if (!guardado) throw new Error('No se encuentra el PDF guardado.');
    pdf = await abrePdf(guardado.pdf.slice(0));
    await pon(guardado.datos, k, elegido.t);
  })();
  carga = { id: k, promesa };
  try { await promesa; } finally { if (carga?.promesa === promesa) carga = null; }
}
async function abre(k, m) {
  if (!ficha(k)) { ve('libros'); return false; }
  if (id !== k) { libro = null; marco.replaceChildren(); } if (vista !== 'leer') { guarda('ultimo', k); location.hash = 'leer'; previa = vista; }
  try {
    await trae(k);
    if (m) pos = { b: m.b, k: m.k, p: m.p };
    if (ruta() === 'leer') pinta();
    return true;
  } catch {
    if (ruta() !== 'leer') return false;
    hoja('No se ha podido abrir', `<p class="em-nota">El libro no está guardado en este dispositivo o falta la conexión. Vuelve a añadirlo desde Libros.</p><button type="button" class="em-principal" data-cierra>Cerrar</button>`);
    if (lee('ultimo') === k) quita('ultimo');
    id = '';
    ve('libros');
    return false;
  }
}
async function añade(f) {
  const h = hoja('Añadir un PDF', `<div class="em-medida"><span>${esc(f.name)}</span><output>0 %</output></div><span class="avance" style="height:5px;margin:14px 0"><i style="width:2%"></i></span><p class="em-nota" role="status">Preparando el libro…</p>`), q = (s) => h.querySelector(s);
  try {
    const buf = await f.arrayBuffer(), copia = buf.slice(0), doc = await abrePdf(buf), k = 'pdf-' + f.name + '-' + f.size;
    const datos = await extraerPdf(doc, (v) => { q('output').textContent = Math.round(v * 100) + ' %'; q('.avance i').style.width = v * 100 + '%'; });
    const pg = await doc.getPage(1), v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 132 / v1.width }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = Math.min(vp.height, 190); await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
    const t = datos.titulo.trim() || f.name.replace(/\.pdf$/i, '').replace(/_/g, ' '); let guardado = true; suyos = [{ id: k, t, n: datos.n, c: cv.toDataURL('image/jpeg', 0.72) }, ...suyos.filter((l) => l.id !== k)];
    try { await orden('readwrite', (s) => s.put({ id: k, pdf: copia, datos })); guarda('libros', suyos); } catch { guardado = false; }
    pdf = doc; await pon(datos, k, t); const escaneado = datos.bl.filter((b) => b.r).length < datos.n * 0.5; if (escaneado) { aj.modo = 'orig'; guarda('ajustes', aj); }
    if (h.isConnected) h.close(); ve('leer');
    if (escaneado) hoja('PDF escaneado', '<p class="em-nota">Este PDF son fotos de las páginas y no lleva texto. Se abre como página original.</p><button type="button" class="em-principal" data-cierra>Entendido</button>');
    else if (!guardado) hoja('Sin espacio', '<p class="em-nota">Puedes leerlo ahora, pero no ha cabido guardado en este dispositivo.</p><button type="button" class="em-principal" data-cierra>Entendido</button>');
  } catch { if (h.isConnected) { q('.avance').hidden = true; q('output').textContent = ''; q('.em-nota').textContent = 'No se ha podido abrir este PDF. Puede tener contraseña o estar dañado.'; } }
}

/* ---------- fondo, versión e instalación ---------- */
const oscuro = matchMedia('(prefers-color-scheme: dark)');
function ponFondo() { const f = aj.fondo === 'auto' ? (oscuro.matches ? 'noche' : 'blanco') : aj.fondo; raiz.classList.remove('blanco', 'claro', 'noche'); raiz.classList.add(f); raiz.toggleAttribute('data-em-desenfoque', !!aj.desenfoque); $('meta[name=theme-color]').content = { noche: '#30251a', claro: '#fbead2', blanco: '#fff0dc' }[f]; }
oscuro.addEventListener('change', ponFondo);
let reg = null; const hay = () => reg?.waiting && reg.active;
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((r) => { reg = r; if (hay()) abreVersion(); r.addEventListener('updatefound', () => { const n = r.installing; n?.addEventListener('statechange', () => { if (n.state === 'installed' && r.active && !$('dialog[open]')) setTimeout(() => { if (hay()) abreVersion(); }, 80); }); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); }).catch(() => {});
async function abreVersion() {
  hoja('Actualizaciones', `<p class="em-nota" role="status">Buscando actualizaciones…</p><div data-b></div>`, async (h, q) => {
    const di = (t, b = '') => { q('.em-nota').textContent = t; q('[data-b]').innerHTML = b; };
    if (!hay()) try { if (!reg) throw 0; await reg.update(); const n = reg.installing; if (n) await new Promise((s) => { n.addEventListener('statechange', () => { if (n.state !== 'installing') s(); }); setTimeout(s, 30000); }); } catch { return di('No se pudo comprobar la versión. Revisa la conexión.'); }
    if (!hay()) return di(`Tienes la última versión. Visor de libros ${VERSION}.`); di('Hay una actualización disponible. Tus libros y tus páginas guardadas se conservan.', '<button type="button" class="em-principal">Actualizar ahora</button>');
    q('[data-b] button').onclick = () => { di('Actualizando…'); navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); reg.waiting.postMessage({ type: 'INSTALAR_VISOR' }); };
  });
}
const abreInstalar = () => hoja('Instalación y uso sin conexión', `<h3>En iPhone y iPad</h3><p class="em-nota">Abre esta página en Safari, toca Compartir y elige «Añadir a pantalla de inicio».</p><h3>En Android</h3><p class="em-nota">En el menú de Chrome, elige «Instalar aplicación».</p><h3>Sin conexión</h3><p class="em-nota">Después de abrirla una vez con internet, la app y tus libros se leen sin conexión.</p><button type="button" class="em-principal" data-cierra>Listo</button>`);

Cristal.monta(PEST.map(([k, n, t]) => `<a href="#${k === 'inicio' ? '' : k}" draggable="false">${ico(n)}<span>${t}</span></a>`).join(''), (i) => ve(PEST[i][0]));
ponFondo(); pinta(); $('#marca-inicial')?.classList.add('salida'); setTimeout(() => $('#marca-inicial')?.remove(), 420);
}

(() => {
// Con el teclado abierto, el iPhone mueve la ventana entera en vez de la lista y parece atascada.
// Como en las apps del sistema: al arrastrar, el buscador suelta el teclado y la lista se desplaza.
const esBuscador = e => e?.matches?.('input,textarea') && !e.closest('campo-buscador') &&
  (e.type === 'search' || e.enterKeyHint === 'search' || !!e.closest('[role=search]'));
let inicio = null;
addEventListener('touchstart', e => {
  const campo = document.activeElement, t = e.touches[0];
  inicio = e.touches.length === 1 && esBuscador(campo) ? { x: t.clientX, y: t.clientY, a: e.timeStamp, dentro: e.target === campo } : null;
}, { capture: true, passive: true });
addEventListener('touchmove', e => {
  if (!inicio) return;
  const t = e.touches[0], dx = Math.abs(t.clientX - inicio.x), dy = Math.abs(t.clientY - inicio.y);
  if (Math.max(dx, dy) < 9) return;
  // Dentro del campo, un gesto lento o de lado mueve el cursor.
  const cerrar = dy > dx && !(inicio.dentro && e.timeStamp - inicio.a > 350);
  inicio = null;
  if (cerrar && esBuscador(document.activeElement)) document.activeElement.blur();
}, { capture: true, passive: true });
})();
(() => {
// Con una ventana o un buscador abiertos, la página de detrás no se mueve. El iPhone le pasa
// el gesto cuando lo que se toca no puede desplazarse más en ese sentido.
const CAPAS = 'dialog[open],.pantalla-busqueda,.bq-activa,#misal';
const capaAbierta = nodo => {
  const capas = [...document.querySelectorAll(CAPAS)].filter(c => c.getClientRects().length);
  // La última ventana modal queda por encima de todo lo demás.
  return capas.filter(c => c.matches('dialog')).pop() || capas.find(c => c.contains(nodo));
};
function puedeMoverse(nodo, capa, dx, dy) {
  const vertical = Math.abs(dy) >= Math.abs(dx), d = vertical ? dy : dx;
  for (let n = nodo; n && capa.contains(n); n = n.parentElement) {
    const queda = vertical ? n.scrollHeight - n.clientHeight : n.scrollWidth - n.clientWidth;
    if (queda < 2) continue;
    const e = getComputedStyle(n);
    if (!/auto|scroll/.test(vertical ? e.overflowY : e.overflowX)) continue;
    const s = vertical ? n.scrollTop : n.scrollLeft;
    if (d > 0 ? s > 0 : s < queda - 1) return true;
  }
  return false;
}
let gesto = null;
addEventListener('touchstart', e => {
  const t = e.touches[0], nodo = e.target, capa = e.touches.length === 1 && nodo.closest && capaAbierta(nodo);
  gesto = capa && !nodo.closest('input[type=range]')
    ? { x: t.clientX, y: t.clientY, a: e.timeStamp, nodo, capa, campo: nodo === document.activeElement && nodo.matches('input,textarea') } : null;
}, { capture: true, passive: true });
addEventListener('touchmove', e => {
  if (!gesto) return;
  const t = e.touches[0], dx = t.clientX - gesto.x, dy = t.clientY - gesto.y;
  if (!dx && !dy) return;
  // Mantener pulsado el campo mueve el cursor.
  if (gesto.campo && e.timeStamp - gesto.a > 350 || puedeMoverse(gesto.nodo, gesto.capa, dx, dy)) gesto = null;
  else if (e.cancelable) e.preventDefault();
}, { capture: true, passive: false });
})();
