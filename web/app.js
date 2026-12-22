import { leerModelo } from './red.js';
import { Mundo } from './mundo.js';
import { Sonido } from './sonido.js';

const $ = (s) => document.querySelector(s), lienzo = $('#mundo'), aviso = $('#aviso');
const NOMBRES = { naranja: 'Naranja', murcielago: 'Murciélago', polilla: 'Polilla', seta: 'Seta', buho: 'Búho', carpa: 'Carpa', gato: 'Gato', farol: 'Farol' };
const HUECO = 48, quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const est = { mundo: null, plantas: [], celda: 6, origen: [0, 0], escala: 1, mano: 'fuego', trazo: [], dedos: new Map(), roto: false, raton: [0, 0, 0, 0], senales: 0, verSenales: false, ancho: 0 };

function decir(t, error = false) { aviso.textContent = t; aviso.classList.toggle('error', error); }

function colocar() {
  const d = Math.min(devicePixelRatio || 1, 2), w = lienzo.clientWidth, h = lienzo.clientHeight, movil = w < 700;
  const arriba = movil ? 64 : 76, bajo = Math.min(h * .45, h - $('#mandos').offsetTop + 12), uw = w - (movil ? 8 : 40), uh = h - arriba - bajo;
  // el reparto de filas y columnas que deja las criaturas más grandes
  const [cols, celda] = [2, 3, 4, 8].map((c) => [c, Math.min(uw / (c * HUECO), uh / (Math.ceil(8 / c) * HUECO))]).sort((a, b) => b[1] - a[1])[0];
  const filas = Math.ceil(8 / cols), px = Math.max(2, Math.floor(celda * d)), W = Math.ceil(w * d / px) + 1, H = Math.ceil(h * d / px) + 1;
  lienzo.width = Math.round(w * d); lienzo.height = Math.round(h * d); est.escala = d; est.celda = px; est.origen = [0, 0];
  const paso = Math.min(HUECO * 1.45, W / cols), izq = (W - paso * cols) / 2, sup = Math.round(arriba * d / px) + Math.max(0, (uh * d / px - filas * HUECO) / 2);
  const viejas = est.plantas;
  est.plantas = est.mundo.modelo.especies.map((_, i) => {
    const f = Math.floor(i / cols), en = f === filas - 1 ? 8 - f * cols : cols;
    return { k: viejas[i]?.k ?? i, x: Math.round(izq + paso * (i % cols + .5 + (cols - en) / 2)), y: Math.round(sup + HUECO * (f + .5)), vacia: 0 };
  });
  est.mundo.medir(W, H); genes(); est.ancho = lienzo.clientWidth; est.alto = lienzo.clientHeight;
  est.plantas.forEach((p, i) => { p.siembra = performance.now() + (quieto ? 0 : 250 + i * 170); });
}

function genes() {
  const { w, h } = est.mundo, m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = est.plantas[cual(x, y)].k;
  est.mundo.genes(m);
}
function cual(x, y) { let a = 0, d = 1e9; est.plantas.forEach((p, i) => { const q = (p.x - x) ** 2 + (p.y - y) ** 2; if (q < d) { d = q; a = i; } }); return a; }

function elegir(h) {
  est.mano = h; document.querySelectorAll('[data-h]').forEach((b) => { b.setAttribute('aria-checked', b.dataset.h === h); b.tabIndex = b.dataset.h === h ? 0 : -1; });
  lienzo.style.cursor = h === 'fuego' ? 'crosshair' : 'pointer';
  decir(h === 'fuego' ? 'Arrastra sobre una criatura para prenderle fuego.' : `Toca una criatura para convertirla en ${NOMBRES[h].toLowerCase()}. No se borra: sus células cambian de idea.`);
}
function transformar(i, k) { if (est.plantas[i].k === k) return; const de = NOMBRES[est.mundo.modelo.especies[est.plantas[i].k]]; est.plantas[i].k = k; genes(); est.sonido.nota(k); decir(`De ${de.toLowerCase()} a ${NOMBRES[est.mundo.modelo.especies[k]].toLowerCase()}: las células son las mismas, pero cambian de forma.`); }

function mandos() {
  const caja = $('#herramientas');
  est.mundo.modelo.especies.forEach((n) => {
    const b = document.createElement('button'); b.className = 'especie'; b.dataset.h = n; b.title = `Convertir en ${NOMBRES[n].toLowerCase()}`;
    b.setAttribute('role', 'radio'); b.setAttribute('aria-label', b.title); b.innerHTML = `<img src="especies/${n}.png" alt="">`; caja.append(b);
  });
  caja.addEventListener('click', (e) => { const b = e.target.closest('[data-h]'); if (b) elegir(b.dataset.h); });
  caja.addEventListener('keydown', (e) => {
    const t = [...caja.children], n = t.indexOf(document.activeElement), i = { ArrowRight: n + 1, ArrowDown: n + 1, ArrowLeft: n - 1, ArrowUp: n - 1, Home: 0, End: -1 }[e.key]; if (i === undefined) return; e.preventDefault(); const b = t[(i + t.length) % t.length]; elegir(b.dataset.h); b.focus();
  });
  elegir('fuego'); decir('Están creciendo. Nadie las dibuja: cada célula solo ve a sus vecinas.');
  const alterna = (b, f) => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', v); f(v); };
  $('#arrasar').onclick = arrasar;
  $('#senales').onclick = (e) => alterna(e.currentTarget, (v) => { est.verSenales = v; decir(v ? 'Cada color es una señal que la red se inventó para que las células se orienten.' : 'De vuelta a lo que se ve.'); });
  $('#sonido').onclick = (e) => alterna(e.currentTarget, (v) => { if (!est.sonido.poner(v)) { $('#sonido').setAttribute('aria-pressed', false); decir('Este navegador no deja reproducir sonido.'); } });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
    if (k === 'q') arrasar(); else if (k === 's') $('#senales').click(); else if (k === 'm') $('#sonido').click(); else if (k === 'f' || k === 'escape') elegir('fuego');
    else if (k >= '1' && k <= '8' && document.activeElement === lienzo) { const p = est.plantas[k - 1]; if (est.mano === 'fuego') est.chispas.push([p.x, p.y + 8, p.x, p.y + 8, 5]); else transformar(k - 1, est.mundo.modelo.especies.indexOf(est.mano)); }
  });
}
function arrasar() {
  // un reguero por la base de cada fila: el fuego sube solo
  const ys = [...new Set(est.plantas.map((p) => p.y))]; ys.forEach((y) => { for (const d of [-14, -4, 6, 15]) est.chispas.push([0, y + d, est.mundo.w, y + d, 2.6]); });
  decir('Mira las brasas: de cada una vuelve a salir una criatura.');
}

function mano() {
  const pos = (e) => { const r = lienzo.getBoundingClientRect(); return [(e.clientX - r.left) * est.escala / est.celda, (e.clientY - r.top) * est.escala / est.celda]; };
  const radio = (e) => e.pointerType === 'touch' ? 3.6 : 2.6; 
  lienzo.addEventListener('pointerdown', (e) => {
    if (e.button) return; try { lienzo.setPointerCapture(e.pointerId); } catch { /* el dedo ya se levantó */ } const p = pos(e);
    if (est.mano === 'fuego') { est.dedos.set(e.pointerId, [...p, ...p, radio(e)]); est.trazo.push([...p, ...p, radio(e)]); }
    else transformar(cual(...p), est.mundo.modelo.especies.indexOf(est.mano));
  });
  lienzo.addEventListener('pointermove', (e) => {
    const p = pos(e); est.raton = [...p, est.mano === 'fuego' ? radio(e) : 0, e.pointerType === 'mouse' && est.mano === 'fuego' ? 1 : 0];
    const d = est.dedos.get(e.pointerId); if (!d) return;
    // cada dedo deja su trazo; los pasitos de menos de 3 células se juntan
    const u = est.trazo.findLast((t) => t.id === e.pointerId);
    if (u && Math.hypot(u[2] - u[0], u[3] - u[1]) < 3) { u[2] = p[0]; u[3] = p[1]; } else est.trazo.push(Object.assign([d[2], d[3], ...p, radio(e)], { id: e.pointerId }));
    est.dedos.set(e.pointerId, [...p, ...p, radio(e)]);
  });
  const sube = (e) => est.dedos.delete(e.pointerId); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) lienzo.addEventListener(t, sube);
  addEventListener('blur', () => est.dedos.clear());
  lienzo.addEventListener('pointerleave', () => { est.raton[3] = 0; });
}

/** Cada poco mira cuántas células quedan. Si una criatura se ha consumido, su rescoldo vuelve a prender. */
function censo(ahora) {
  const d = est.mundo.leer(), { w, h } = est.mundo, viva = est.plantas.map(() => 0);
  for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > .1) viva[cual(i % w, (i / w) | 0)]++;
  est.plantas.forEach((p, i) => { p.vivas = viva[i]; if (viva[i] < 6 && !p.siembra) p.siembra = ahora + 1700; });
  est.vivas = viva.reduce((a, b) => a + b, 0);
  if (est.sonido.si) est.sonido.fuego(est.mundo.arden());
}

function bucle() {
  let antes = performance.now(), deuda = 0, cuenta = 0; const RITMO = 1000 / 36;
  const cuadro = (ahora) => {
    requestAnimationFrame(cuadro); const dt = Math.min(100, ahora - antes); antes = ahora;
    if (scrollY > innerHeight || document.hidden || est.roto) return; const s = quieto ? 0 : ahora / 1000;   // con movimiento reducido, las llamas no parpadean
    deuda += dt; let n = 0;
    while (deuda >= RITMO && n < 3) {
      est.plantas.forEach((p) => { if (p.siembra && ahora >= p.siembra) { p.siembra = 0; est.mundo.sembrar(p.x, p.y); } });
      const m = est.trazo.length ? est.trazo.splice(0, 8) : est.chispas.length ? [est.chispas.shift()] : [...est.dedos.values()];
      est.mundo.paso(s, m); deuda -= RITMO; n++; if (++cuenta % 30 === 0) censo(ahora);
    }
    if (n === 3) deuda = 0;
    est.senales += ((est.verSenales ? 1 : 0) - est.senales) * Math.min(1, dt / 160);
    est.mundo.pintar({ origen: est.origen, celda: est.celda, s, senales: est.senales < .01 ? 0 : est.senales, raton: est.raton });
  };
  requestAnimationFrame(cuadro);
}

async function empezar() {
  let modelo;
  try { const r = await fetch('modelo.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); modelo = leerModelo(await r.json()); }
  catch (e) { console.error(e); decir('No se ha podido cargar la red neuronal. Comprueba la conexión y recarga la página.', true); return; }
  document.querySelector('[data-m=parametros]').textContent = modelo.parametros.toLocaleString('es-ES', { useGrouping: 'always' });
  est.chispas = []; est.sonido = new Sonido();
  try { est.mundo = new Mundo(lienzo, modelo); } catch (e) { console.error(e); decir('Este navegador no puede mostrar el jardín: necesita WebGL2 con texturas de coma flotante.', true); return; }
  $('#mandos').hidden = false; mandos(); colocar(); mano(); bucle();
  let espera; addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => { if (lienzo.clientWidth !== est.ancho || lienzo.clientHeight !== est.alto || Math.min(devicePixelRatio || 1, 2) !== est.escala) colocar(); }, 200); });
  lienzo.addEventListener('webglcontextlost', (e) => { e.preventDefault(); est.roto = true; });
  // la tarjeta gráfica se ha reiniciado: mismo jardín, desde las semillas
  lienzo.addEventListener('webglcontextrestored', () => { est.mundo = new Mundo(lienzo, modelo); colocar(); est.roto = false; });
  document.addEventListener('visibilitychange', () => est.sonido.pausa(document.hidden));
  window.rescoldo = est; document.documentElement.dataset.listo = '1';
}
empezar();
