// La misma red que en Python, en JavaScript puro: referencia para las pruebas y plan B si no hay WebGL2.
// Estado: Float32Array de alto × ancho × 16 (rojo, verde, azul y vida, más 12 señales).

export const CANALES = 16;

const flotantes = (b64) => new Float32Array(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer);

export function leerModelo(j) {
  return { ...j, entrada: flotantes(j.entrada), genes: flotantes(j.genes), salida: flotantes(j.salida) };
}

export function plantar(x, ancho, cx, cy) {
  x.fill(1, (cy * ancho + cx) * CANALES + 3, (cy * ancho + cx + 1) * CANALES);
}

/** Un paso. gen: Uint8Array con la especie de cada célula; toca(i): si la célula i se actualiza en este paso. */
export function paso(m, x, ancho, alto, gen, toca = () => Math.random() < 0.5) {
  const C = CANALES, H = m.ocultas, n = ancho * alto;
  const nuevo = new Float32Array(x);
  const cerca = (y, fila, col, r) => {
    for (let a = Math.max(0, fila - r); a <= Math.min(alto - 1, fila + r); a++)
      for (let b = Math.max(0, col - r); b <= Math.min(ancho - 1, col + r); b++)
        if (y[(a * ancho + b) * C + 3] > 0.1) return true;
    return false;
  };
  const ve = new Float32Array(C * 4), ocultas = new Float32Array(H);
  const v = (f, c, k) => (f < 0 || c < 0 || f >= alto || c >= ancho ? 0 : x[(f * ancho + c) * C + k]);
  for (let i = 0; i < n; i++) {
    const f = Math.floor(i / ancho), c = i % ancho;
    if (!toca(i) || !cerca(x, f, c, 2)) continue;
    for (let k = 0; k < C; k++) {
      const a = v(f - 1, c - 1, k), b = v(f - 1, c, k), d = v(f - 1, c + 1, k), e = v(f, c - 1, k), o = v(f, c, k),
        g = v(f, c + 1, k), h = v(f + 1, c - 1, k), p = v(f + 1, c, k), q = v(f + 1, c + 1, k);
      ve[k * 4] = o;
      ve[k * 4 + 1] = (d + 2 * g + q - a - 2 * e - h) / 8;
      ve[k * 4 + 2] = (h + 2 * p + q - a - 2 * b - d) / 8;
      ve[k * 4 + 3] = (a + d + h + q + 2 * (b + e + g + p) - 12 * o) / 16;
    }
    for (let j = 0; j < H; j++) {
      let s = m.genes[gen[i] * H + j];
      for (let k = 0; k < C * 4; k++) s += m.entrada[j * C * 4 + k] * ve[k];
      ocultas[j] = Math.max(0, s);
    }
    for (let k = 0; k < C; k++) {
      let s = 0;
      for (let j = 0; j < H; j++) s += m.salida[k * H + j] * ocultas[j];
      nuevo[i * C + k] += s;
    }
  }
  const sale = new Float32Array(nuevo);
  for (let i = 0; i < n; i++) {
    const f = Math.floor(i / ancho), c = i % ancho;
    if (!(cerca(x, f, c, 1) && cerca(nuevo, f, c, 1))) sale.fill(0, i * C, (i + 1) * C);
  }
  return sale;
}
