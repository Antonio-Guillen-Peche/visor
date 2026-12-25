// Convierte un PDF (pdf.js 3.11) en bloques de texto que se pueden recolocar.
// Resultado: {titulo,n,w,h,crop:[x,y,w,h],toc:[{t,k,p}],bl:[bloque],im:[dataURL]}
// bloque: {p página, c centrado, d a la derecha, j justificado, x sangría en letras, o punto de color, mx/mc sitio y color de la señal, u va pegado al anterior, h nivel de título, s tamaño relativo, r:[[texto,marcas,color]], m señal al margen, n número de índice, l página a la que enlaza, a letra capital}
// o {p, i nº de imagen, w ancho relativo} o {p, lam:1} para una página que se enseña entera.
async function extraerPdf(doc, avisa = () => {}) {
  const O = pdfjsLib.OPS, pags = [], im = [];
  const NOMBRE = Object.fromEntries(Object.entries(O).map(([a, b]) => [b, a]));
  const nfk = (s) => s.replace(/[\uFB00-\uFB06]/g, (c) => c.normalize('NFKC'));
  const mul = (a, b) => [a[0]*b[0]+a[2]*b[1], a[1]*b[0]+a[3]*b[1], a[0]*b[2]+a[2]*b[3], a[1]*b[2]+a[3]*b[3], a[0]*b[4]+a[2]*b[5]+a[4], a[1]*b[4]+a[3]*b[5]+a[5]];
  const hex = (a) => typeof a[0] === 'string' ? a[0] : '#' + [0, 1, 2].map((i) => Math.round(a[i]).toString(16).padStart(2, '0')).join('');
  const indice = async (dest) => { try { const d = typeof dest === 'string' ? await doc.getDestination(dest) : dest; if (!d) return 0; return (typeof d[0] === 'number' ? d[0] : await doc.getPageIndex(d[0])) + 1; } catch { return 0; } };

  for (let n = 1; n <= doc.numPages; n++) {
    const pg = await doc.getPage(n), [vx, vy, vX, vY] = pg.view, W = vX - vx, H = vY - vy;
    const ops = await pg.getOperatorList(), tc = await pg.getTextContent(), an = await pg.getAnnotations();
    // 1. Recorrido de órdenes: letras con color y espacios reales, y sitio de las imágenes.
    let ctm = [1, 0, 0, 1, 0, 0], col = '#000000', esp = false; const pila = [], L = [], fotos = [], puntos = [], trazos = []; let caja = null; let nEsp = 0;
    ops.fnArray.forEach((f, i) => {
      const a = ops.argsArray[i];
      if (f === O.save) pila.push([ctm, col]);
      else if (f === O.restore) { if (pila.length) [ctm, col] = pila.pop(); }
      else if (f === O.transform) ctm = mul(ctm, a);
      else if (f === O.paintFormXObjectBegin) { pila.push([ctm, col]); if (a[0]) ctm = mul(ctm, a[0]); }
      else if (f === O.paintFormXObjectEnd) { if (pila.length) [ctm, col] = pila.pop(); }
      else if (f === O.setFillRGBColor) col = hex(a);
      else if (f === O.constructPath) { // Caja del trazo, con sus propias coordenadas (la que da pdf.js falla en las curvas).
        const X = [], Y = [], v = a[1]; let q = 0; for (const op of a[0]) { if (op === O.rectangle) { X.push(v[q], v[q] + v[q + 2]); Y.push(v[q + 1], v[q + 1] + v[q + 3]); q += 4; } else for (let c = { [O.moveTo]: 1, [O.lineTo]: 1, [O.curveTo]: 3, [O.curveTo2]: 2, [O.curveTo3]: 2 }[op] || 0; c--; q += 2) { X.push(v[q]); Y.push(v[q + 1]); } }
        caja = X.length && X.length < 400 ? [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] : null; }
      else if (/^(fill|eoFill|fillStroke|eoFillStroke|stroke|closeStroke)$/.test(NOMBRE[f]) && caja) {
        // Circulitos de color delante de una línea.
        const x = [ctm[0] * caja[0] + ctm[4], ctm[0] * caja[2] + ctm[4]], y = [ctm[3] * caja[1] + ctm[5], ctm[3] * caja[3] + ctm[5]], w = Math.abs(x[1] - x[0]), h = Math.abs(y[1] - y[0]);
        const redondo = w > 2.5 && w < 9 && Math.max(w, h) / Math.min(w, h) < 1.4 && h / w < 1.4;
        if (w < 20 && h < 20) trazos.push({ x: Math.min(...x) - vx, X: Math.max(...x) - vx, y: H - (Math.max(...y) - vy), Y: H - (Math.min(...y) - vy), redondo });
        if (redondo) puntos.push({ x: Math.min(...x) - vx, X: Math.max(...x) - vx, y: H - ((y[0] + y[1]) / 2 - vy), c: /ill/.test(NOMBRE[f]) ? col : null }); caja = null;
      }
      else if (f === O.showText) for (const g of a[0]) { if (!g || !g.unicode) continue; for (const ch of nfk(g.unicode)) if (/\s/.test(ch)) { esp = true; nEsp++; } else { L.push([ch, col, esp]); esp = false; } }
      else if (f === O.paintImageXObject || f === O.paintInlineImageXObject || f === O.paintJpegXObject) {
        const xs = [ctm[4], ctm[4] + ctm[0], ctm[4] + ctm[2], ctm[4] + ctm[0] + ctm[2]], ys = [ctm[5], ctm[5] + ctm[1], ctm[5] + ctm[3], ctm[5] + ctm[1] + ctm[3]];
        fotos.push({ x: Math.min(...xs) - vx, X: Math.max(...xs) - vx, y: H - (Math.max(...ys) - vy), Y: H - (Math.min(...ys) - vy) });
      }
    });
    const fiable = nEsp > L.length * 0.06;
    // 2. Trozos de texto con su sitio, tipo de letra y color.
    let k = 0; const T = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const cs = [...nfk(it.str)].filter((c) => !/\s/.test(c)); let ini = k;
      if (L[k]?.[0] !== cs[0]) { for (let j = k; j < Math.min(k + 60, L.length); j++) if (cs.slice(0, 4).every((c, q) => L[j + q]?.[0] === c)) { ini = j; break; } }
      const va = L[ini]?.[0] === cs[0] ? L.slice(ini, ini + cs.length) : null; if (va) k = ini + cs.length;
      const [a, b, c, d, e, f] = it.transform; if (Math.abs(b) > Math.abs(a) * 0.1) continue;
      let fn = ''; try { fn = pg.commonObjs.get(it.fontName).name || ''; } catch {}
      const suelto = /^(\S{1,2}\s)+\S{1,2}$/.test(it.str.trim()) && cs.length > 2;
      const txt = va && (fiable || suelto) && va.length === cs.length ? va.map((v, i) => (i && v[2] ? ' ' : '') + v[0]).join('') : nfk(it.str).trim();
      const z = Math.hypot(c, d);
      // Un trozo puede cambiar de color a mitad: se guarda cada tramo.
      let tr = null; if (va && va.length === cs.length && new Set(va.map((v) => v[1])).size > 1 && txt.replace(/\s/g, '').length === va.length) { tr = []; let q = 0; for (const ch of txt) { const c = /\s/.test(ch) ? tr.at(-1)[1] : va[q++][1]; if (tr.at(-1)?.[1] === c) tr.at(-1)[0] += ch; else tr.push([ch, c]); } }
      T.push({ x: e - vx, X: e - vx + it.width, y: H - (f - vy), z, txt, tr, esp: va && fiable ? va[0][2] : null, col: va ? va[Math.floor(va.length / 2)][1] : '#000000',
        b: /bold|black|heavy|semi|demi/i.test(fn), i: /ital|obliq/i.test(fn), sc: /SC-|smallcap|caps/i.test(fn), suelto });
    }
    const enl = []; for (const x of an) if (x.subtype === 'Link' && x.dest) enl.push({ x: x.rect[0] - vx, X: x.rect[2] - vx, y: H - (x.rect[3] - vy), Y: H - (x.rect[1] - vy), d: x.dest });
    // 3. Líneas, partidas donde hay un hueco grande.
    T.sort((p, q) => p.y - q.y || p.x - q.x); const lin = [];
    for (const t of T) { const l = lin.find((l) => Math.abs(l.y - t.y) < Math.min(3, t.z * 0.3)); if (l) l.t.push(t); else lin.push({ y: t.y, t: [t] }); }
    const seg = [];
    for (const l of lin) {
      l.t.sort((p, q) => p.x - q.x); const S = []; let s = null;
      // Línea justificada muy estirada: varios huecos grandes pero todos iguales son espacios, no columnas.
      const hs = l.t.slice(1).map((t, i) => t.x - l.t[i].X).filter((h, i) => h > l.t[i].z * 0.5), igual = hs.length >= 3 && Math.max(...hs) < l.t[0].z * 2.6 && Math.max(...hs) - Math.min(...hs) < l.t[0].z * 0.25;
      for (const t of l.t) {
        const hueco = s ? t.x - s.X : 0;
        if (!s || (!igual && hueco > Math.max(t.z, s.z) * 0.85) || t.z > s.z * 2.2 || s.z > t.z * 2.2 || (S.length === 1 && s.t.length === 1 && s.txt0.length <= 4 && !igual && t.b !== s.t[0].b && hueco > t.z * 0.5)) S.push(s = { x: t.x, X: t.X, y: l.y, z: t.z, t: [t], txt0: t.txt });
        else { t.pre = t.esp ?? hueco > t.z * 0.13; if (hueco > t.z * 0.45) t.pre = true; s.t.push(t); s.X = Math.max(s.X, t.X); }
      }
      for (const q of S) { q.txt = q.t.map((t) => (t.pre ? ' ' : '') + t.txt).join(''); const pes = {}; q.t.forEach((t) => pes[t.z] = (pes[t.z] || 0) + t.txt.length); q.z = +Object.entries(pes).sort((a, b) => b[1] - a[1])[0][0]; }
      seg.push(S);
    }
    const letras = T.reduce((s, t) => s + t.txt.length, 0);
    pags.push({ n, W, H, seg, fotos, puntos, trazos, enl, letras, lam: fotos.some((f) => (f.X - f.x) * (f.Y - f.y) > W * H * 0.6) && letras < 500 || (n === doc.numPages && letras < 200) || letras < 4 });
    if (n % 5 === 0) { avisa(n / doc.numPages); await new Promise((r) => setTimeout(r)); }
  }

  // 4. Lo que se repite arriba y abajo en muchas páginas son cabeceras y pies.
  const N = pags.length, veces = {}, cl = (y) => Math.round(y / 2.5);
  for (const p of pags) for (const y of new Set(p.seg.filter((S) => S[0].y < p.H * 0.12 || S[0].y > p.H * 0.9).map((S) => cl(S[0].y)))) veces[y] = (veces[y] || 0) + 1;
  const rep = (y) => N > 6 && ((veces[cl(y)] || 0) + (veces[cl(y) - 1] || 0) + (veces[cl(y) + 1] || 0)) > N * 0.3;
  const peso = {}, tinta = {};
  for (const p of pags) { p.seg = p.seg.filter((S) => !((S[0].y < p.H * 0.12 || S[0].y > p.H * 0.9) && rep(S[0].y))); for (const S of p.seg) for (const s of S) for (const t of s.t) { const z = Math.round(t.z * 5) / 5; peso[z] = (peso[z] || 0) + t.txt.length; tinta[t.col] = (tinta[t.col] || 0) + t.txt.length; } }
  const mayor = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0], Z = +mayor(peso) || 10;
  const color = (c) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), M = Math.max(...v), m = Math.min(...v); return M - m > 70 ? c : M > 85 && M < 215 ? 'g' : ''; };

  // 5. Bloques.
  const bl = [];
  let cx0 = 1e9, cy0 = 1e9, cx1 = 0, cy1 = 0;
  for (const p of pags) {
    if (p.lam) { bl.push({ p: p.n, lam: 1 }); continue; }
    const B = [], izq = Math.min(...p.seg.flatMap((S) => S.map((s) => s.x))), der = Math.max(...p.seg.flatMap((S) => S.map((s) => s.X)));
    for (const S of p.seg) {
      for (const s of S) { cx0 = Math.min(cx0, s.x); cx1 = Math.max(cx1, s.X); cy0 = Math.min(cy0, s.y - s.z); cy1 = Math.max(cy1, s.y + s.z * 0.35); }
      let marca = null; const esN = (s) => s && /^\d{1,4}$/.test(s.txt), Q = [];
      // Un número suelto después de un texto es su página en el índice (también en tablas de dos columnas).
      S.forEach((s, j) => { const a = Q.at(-1); if (j && esN(s) && a && !esN(a) && a.txt.length > 1 && s.x - a.X > s.z) a.num = s.txt; else Q.push(s); });
      for (let j = 0; j < Q.length; j++) {
        const s = Q[j], sig = Q[j + 1];
        if (s.txt.length === 1 && s.z > Z * 2 && /\p{L}/u.test(s.txt)) { B.capital = s; continue; }
        if (sig && s.txt.length <= 4 && sig.x - s.X < 42 && !marca && s.z < Z * 1.6) { marca = s; continue; }
        const cen = Math.abs((s.x + s.X) / 2 - p.W / 2) < 5;
        let b = null;
        const conNum = s.num; if (!marca && !conNum) for (const q of B) {
          const u = q.L.at(-1), dy = s.y - u.y; if (q.fin || dy <= 0.5 || dy > s.z * 1.62 || Math.abs(q.z - s.z) > 0.6) continue;
          const igual = Math.abs(u.x - s.x) < 2.5, centro = cen && q.cen && Math.abs((u.x + u.X) - (s.x + s.X)) < 10;
          const sangria = q.L.length === 1 && s.x < u.x && u.x - s.x < 32 && u.X > s.X - 40, cap = q.a && s.x < u.x && u.x - s.x < 45;
          const colgante = q.n && q.L.length === 1 && s.x > u.x && s.x - u.x < 16;
          if (!(igual || centro || sangria || cap || colgante)) continue; if (q.n && dy > s.z * 1.5) continue;
          const corta = igual && !centro && u.X < q.X - (q.X - q.x) * 0.22 && /[.:!?»”)]$/.test(u.txt) && /^[«“¿¡\p{Lu}\d]/u.test(s.txt);
          if (corta) continue; b = q; break;
        }
        if (b) { b.L.push(s); b.x = Math.min(b.x, s.x); b.X = Math.max(b.X, s.X); b.cen = b.cen && cen; }
        else { b = { L: [s], x: s.x, X: s.X, z: s.z, cen }; if (marca) { b.m = marca; b.x = marca.x; } B.push(b); }
        if (conNum) b.n = s.num;
        if (!marca && b.L.length === 1 && s.txt.length < 40) {
          const g = p.trazos.filter((o) => o.X < s.x + 1 && s.x - o.x < 18 && o.y > s.y - 15 && o.Y < s.y + 7); const G = g.length && { x: Math.min(...g.map((o) => o.x)), X: Math.max(...g.map((o) => o.X)), y: Math.min(...g.map((o) => o.y)), Y: Math.max(...g.map((o) => o.Y)) };
          if (G && g.some((o) => !o.redondo) && G.Y - G.y < 17 && G.Y - G.y > 6.5 && G.X - G.x > 3 && G.Y - G.y > (G.X - G.x) * 1.15) b.g = G;
        }
        if (!b.o && !b.g && b.L.length === 1) { const o = p.puntos.filter((o) => o.X < s.x + 1 && s.x - o.X < 16 && o.y < s.y + 1.5 && o.y > s.y - s.z * 1.1); if (o.length) b.o = (o.filter((x) => x.c).at(-1) || o[0]).c || '#ffffff'; }
        marca = null;
      }
      // La capital abarca dos o tres líneas: su base queda por debajo de la primera.
      if (B.capital) { const c = B.capital, q = [...B].reverse().find((q) => q.L.some((l) => l.x > c.X - 3 && l.x < c.X + 12 && c.y - l.y < c.z && c.y - l.y > -2)); if (q && !q.a) { q.a = c; q.x = c.x; delete B.capital; } }
    }
    for (const b of B) { b.y = b.L[0].y - b.z * 0.8; b.Y = b.L.at(-1).y + b.z * 0.2; if (b.m) b.x = b.m.x; }
    // Imágenes: se recortan de la página dibujada.
    const F = []; for (const f of p.fotos) { if (f.X - f.x < 12 || f.Y - f.y < 12) continue; f.Y += 12; const o = F.find((o) => f.x < o.X && f.X > o.x && f.y < o.Y && f.Y > o.y); if (o) { o.x = Math.min(o.x, f.x); o.y = Math.min(o.y, f.y); o.X = Math.max(o.X, f.X); o.Y = Math.max(o.Y, f.Y); } else F.push({ ...f }); }
    const iconos = B.filter((b) => b.g);
    if (F.length || iconos.length) {
      const pg = await doc.getPage(p.n), e = Math.min(4, 1600 / p.W), cv = document.createElement('canvas'); cv.width = p.W * e; cv.height = p.H * e;
      await pg.render({ canvasContext: cv.getContext('2d'), viewport: pg.getViewport({ scale: e }) }).promise;
      for (const f of [...F, ...iconos.map((b) => ({ x: b.g.x - 0.8, X: b.g.X + 0.8, y: b.g.y - 0.8, Y: b.g.Y + 12.8, de: b }))]) { const c = document.createElement('canvas'), x = Math.max(0, f.x), y = Math.max(0, f.y); c.width = (Math.min(p.W, f.X) - x) * e; c.height = (Math.min(p.H, f.Y - 12) - y) * e; if (c.width < 8 || c.height < 8) continue; const g = c.getContext('2d'); g.drawImage(cv, -x * e, -y * e);
        // Un dibujo sobre el color del papel se queda sin fondo, para que valga con cualquier fondo de lectura.
        const D = g.getImageData(0, 0, c.width, c.height), d = D.data, w4 = c.width * 4, esq = [0, w4 - 4, d.length - w4, d.length - 4], lej = (i, j) => Math.max(...[0, 1, 2].map((q) => Math.abs(d[i + q] - d[j + q])));
        const liso = esq.every((i) => lej(i, 0) < 6) && Math.min(d[0], d[1], d[2]) > 215;
        if (liso) { const f0 = [d[0], d[1], d[2]]; for (let i = 0; i < d.length; i += 4) { const q = Math.max(Math.abs(d[i] - f0[0]), Math.abs(d[i + 1] - f0[1]), Math.abs(d[i + 2] - f0[2])); if (q < 24) d[i + 3] = Math.max(0, (q - 6) / 18 * 255); } g.putImageData(D, 0, 0); }
        const url = liso ? c.toDataURL('image/webp', 0.9) : c.toDataURL('image/jpeg', 0.85); let k = im.indexOf(url); if (k < 0) k = im.push(url) - 1;
        if (f.de) { f.de.ic = [k, +((f.X - f.x) / Z).toFixed(2), +((f.Y - 12 - f.y) / Z).toFixed(2)]; continue; } B.push({ ...f, foto: k, L: [] }); }
      cv.width = 0;
    }
    // Orden: los bloques que comparten altura se leen por columnas, de izquierda a derecha.
    B.sort((a, b) => a.y - b.y || a.x - b.x); const orden = [];
    for (let i = 0; i < B.length;) {
      let Y = B[i].Y, j = i + 1; while (j < B.length && B[j].y < Y - 2.5) Y = Math.max(Y, B[j++].Y);
      const cols = []; for (const b of B.slice(i, j).sort((a, b) => a.x - b.x)) { const c = cols.find((c) => b.x < c.X - 2 && b.X > c.x + 2); if (c) { c.b.push(b); c.X = Math.max(c.X, b.X); } else cols.push({ x: b.x, X: b.X, b: [b] }); }
      for (const c of cols) orden.push(...c.b.sort((a, b) => a.y - b.y)); i = j;
    }
    let primero = true;
    for (const b of orden) {
      if (b.foto != null) { bl.push({ p: p.n, i: b.foto, w: +((b.X - b.x) / p.W).toFixed(2) }); primero = false; continue; }
      const r = []; const pon = (txt, t) => { const f = (t.b ? 'b' : '') + (t.i ? 'i' : '') + (t.sc ? 's' : ''), c = color(t.col), u = r.at(-1); if (u && u[1] === f && u[2] === c) u[0] += txt; else r.push([txt, f, c]); };
      if (b.a) pon(b.a.txt, { ...b.L[0].t[0], col: b.L[0].t[0].col });
      b.L.forEach((l, q) => l.t.forEach((t, w) => {
        let pre = t.pre ? ' ' : '';
        if (!w && q) { const u = r.at(-1); if (/\p{L}[\u2010\u00ad-]$/u.test(u[0]) && /^\p{Ll}/u.test(t.txt)) u[0] = u[0].slice(0, -1); else pre = ' '; }
        if (t.tr) t.tr.forEach(([x, c], q) => pon((q ? '' : pre) + x, { ...t, col: c })); else pon(pre + t.txt, t);
      }));
      const s = b.z / Z, todo = b.L.flatMap((l) => l.t), texto = r.map((x) => x[0]).join(''), o = { p: p.n, r };
      const T0 = b.L[0], Tn = b.L.slice(0, -1), xs = b.L.map((l) => l.x), tx = b.g ? b.g.x : b.a ? b.a.x : Math.min(...xs), anchoL = der - izq;
      const flecha = !b.m && !b.n && !b.o;
      if (b.cen && flecha && tx > izq + 6) o.c = 1;
      else if (flecha && b.L.every((l) => der - l.X < 3) && tx > izq + anchoL * 0.3) o.d = 1;
      else {
        const em = (tx - izq) / Z; if (em > 0.4 && em < 4.6) o.x = +em.toFixed(2);
        if (Tn.length && Tn.every((l) => Math.abs(l.X - Tn[0].X) < 1.6) && (Tn.length > 1 || der - Tn[0].X < 2.5) && b.L.at(-1).X < Tn[0].X + 1.6) o.j = 1;
      }
      if (b.m) { o.mx = +((b.m.x - izq) / Z).toFixed(2); const c = color(b.m.t[0].col); if (c) o.mc = c; if (b.m.t[0].b) o.mb = 1; }
      if (b.o) o.o = b.o; if (b.ic) { o.ic = b.ic; delete o.c; }
      if (s >= 1.7) o.h = 2; else if (s >= 1.17 && flecha) o.h = 3;
      else if (!b.m && !b.n && b.L.length < 3 && texto.length < 90 && !/[.,;…]$/.test(texto) && todo.every((t) => t.suelto || t.sc || (t.b && !t.i) || t.txt.length < 3)) o.t = 1;
      if (!o.h && Math.abs(s - 1) > 0.08) o.s = +Math.max(0.84, Math.min(1.15, s)).toFixed(2);
      const ant = orden[orden.indexOf(b) - 1]; if (ant && (ant.n || ant.m) && flecha && !o.c && !o.d && Math.abs(ant.L[0].x - T0.x) < 3 && b.L[0].y - ant.L.at(-1).y < Z * 1.45) o.u = 1;
      if (b.m) o.m = b.m.txt; if (b.n) o.n = b.n; if (b.a) o.a = color(b.a.t[0].col) || 1;
      const e = p.enl.find((e) => e.x < b.X && e.X > b.x && (e.y + e.Y) / 2 > b.y - 3 && (e.y + e.Y) / 2 < b.Y + 3); if (e) { const d = await indice(e.d); if (d && d !== p.n) o.l = d; }
      // Un párrafo cortado por el cambio de página se vuelve a unir.
      const u = bl.at(-1);
      if (primero && u && u.r && u.p === p.n - 1 && !u.h && !u.n && !o.h && !o.m && !o.n && !o.c && !o.t && !o.a && (u.s || 1) === (o.s || 1) && !o.d && !o.o && /^\p{Ll}/u.test(texto) && !/[.!?»:]$/.test(u.r.at(-1)[0])) {
        const f = u.r.at(-1); if (/\p{L}[\u2010\u00ad-]$/u.test(f[0])) f[0] = f[0].slice(0, -1); else f[0] += ' ';
        if (f[1] === r[0][1] && f[2] === r[0][2]) { f[0] += r[0][0]; u.r.push(...r.slice(1)); } else u.r.push(...r);
        u.q = p.n;
      } else if (u && u.t && o.t && u.p === o.p && !u.l && !o.l && /^\p{Ll}/u.test(texto) && (u.s || 1) === (o.s || 1) && u.r.length === 1 && r.length === 1 && u.r[0][1] === r[0][1]) u.r[0][0] += ' ' + texto;
      else bl.push(o);
      primero = false;
    }
  }
  // 6. Índice: el del PDF o, si no trae, el de los títulos.
  const toc = []; const baja = async (l, k) => { for (const x of l || []) { const p = await indice(x.dest); if (p) toc.push({ t: x.title, k, p }); if (k < 2) await baja(x.items, k + 1); } };
  try { await baja(await doc.getOutline(), 0); } catch {}
  if (!toc.length) for (const b of bl) if (b.h) toc.push({ t: b.r.map((x) => x[0]).join(''), k: b.h - 2, p: b.p });
  const { W, H } = pags[Math.min(5, N - 1)], g = 7; let meta = {}; try { meta = (await doc.getMetadata()).info; } catch {}
  cx0 = Math.max(0, cx0 - g); cy0 = Math.max(0, cy0 - g); cx1 = Math.min(W, cx1 + g); cy1 = Math.min(H, cy1 + g);
  return { v: 3, titulo: meta.Title || '', n: N, w: W, h: H, crop: [cx0 / W, cy0 / H, (cx1 - cx0) / W, (cy1 - cy0) / H].map((v) => +v.toFixed(4)), toc, bl, im };
}
