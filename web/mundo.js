// El mundo en la GPU: la red en un shader, el fuego que la quema, el aire caliente y la imagen final.
// Todo son texturas pequeñas (un texel por célula); la fila 0 es la de arriba.

const VS = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1), vec2(3, -1), vec2(-1, 3));
void main() { gl_Position = vec4(P[gl_VertexID], 0, 1); }`;

const AZAR = `
uint revuelve(uint v) { v = v * 747796405u + 2891336453u; v = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u; return (v >> 22u) ^ v; }
float azar(ivec2 p, uint t) { return float(revuelve(uint(p.x) + revuelve(uint(p.y) + revuelve(t))) >> 8u) / 16777216.; }`;

const RED = (H) => `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;
layout(std140) uniform Entrada { mat4 E[${(H / 4) * 16}]; };
layout(std140) uniform Resto { vec4 G[${(H / 4) * 8}]; mat4 S[${H}]; };
uniform sampler2D s0, s1, s2, s3; uniform usampler2D gen; uniform uint t; uniform bool todas;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2; layout(location = 3) out vec4 o3;
${AZAR}
ivec2 lado;
vec4 lee(sampler2D s, ivec2 p) { return all(greaterThanEqual(p, ivec2(0))) && all(lessThan(p, lado)) ? texelFetch(s, p, 0) : vec4(0); }
mat4 mira(sampler2D s, ivec2 p, vec4 o) {
  vec4 a = lee(s, p + ivec2(-1, -1)), b = lee(s, p + ivec2(0, -1)), d = lee(s, p + ivec2(1, -1)), e = lee(s, p + ivec2(-1, 0)),
       g = lee(s, p + ivec2(1, 0)), h = lee(s, p + ivec2(-1, 1)), i = lee(s, p + ivec2(0, 1)), j = lee(s, p + ivec2(1, 1));
  return transpose(mat4(o, (d + 2. * g + j - a - 2. * e - h) / 8., (h + 2. * i + j - a - 2. * b - d) / 8.,
                        (a + d + h + j + 2. * (b + e + g + i) - 12. * o) / 16.));
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); lado = textureSize(s0, 0);
  o0 = texelFetch(s0, p, 0); o1 = texelFetch(s1, p, 0); o2 = texelFetch(s2, p, 0); o3 = texelFetch(s3, p, 0);
  if (!todas && azar(p, t) >= .5) return;
  float vida = 0.;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) vida = max(vida, lee(s0, p + ivec2(x, y)).a);
  if (vida <= .1) return;
  mat4 v[4] = mat4[4](mira(s0, p, o0), mira(s1, p, o1), mira(s2, p, o2), mira(s3, p, o3));
  int k = int(texelFetch(gen, p, 0).r) * ${H / 4};
  for (int j = 0; j < ${H / 4}; j++) {
    vec4 h = G[k + j];
    for (int c = 0; c < 4; c++) { int q = j * 16 + c * 4; h += E[q] * v[c][0] + E[q + 1] * v[c][1] + E[q + 2] * v[c][2] + E[q + 3] * v[c][3]; }
    h = max(h, 0.); int q = j * 4;
    o0 += S[q] * h; o1 += S[q + 1] * h; o2 += S[q + 2] * h; o3 += S[q + 3] * h;
  }
}`;

// Fuego: r = llama (1 -> 0), g = brasa (1 -> 0, despacio). Solo arde lo que está vivo.
const FUEGO = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D fuego, vida; uniform uint t; uniform vec4 mecha[8]; uniform float radio; uniform int tramos; out vec4 o;
${AZAR}
float tramo(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / max(dot(d, d), 1e-4), 0., 1.)); }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), l = textureSize(vida, 0); vec4 f = texelFetch(fuego, p, 0);
  bool viva = texelFetch(vida, p, 0).a > .1; float r = azar(p, t * 2u + 1u);
  if (f.r > 0.) { f.r -= .035 * (.6 + .8 * r); if (f.r <= 0.) f = vec4(0, 1, 0, 0); }
  else {
    f.g = max(0., f.g - .012 * (.5 + r));
    if (viva && f.g < .05) {
      float no = 1.;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        ivec2 q = clamp(p + ivec2(x, y), ivec2(0), l - 1); float v = texelFetch(fuego, q, 0).r;
        if (v > .3 && v < .9) no *= 1. - (y > 0 ? .022 : y == 0 ? .013 : .008);      // el fuego sube mejor que baja
      }
      if (r > no) f.r = 1.;
      float cerca = radio * (.7 + .5 * azar(p, 7u)); for (int i = 0; i < tramos; i++) if (tramo(gl_FragCoord.xy, mecha[i].xy, mecha[i].zw) < cerca) f.r = 1.;
    }
  }
  o = f;
}`;

// Aplica la vida (como en el entrenamiento), lo quemado y las semillas.
const VIDA = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D s0, s1, s2, s3, antes, fuego; uniform ivec2 semillas[8]; uniform int cuantas;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2; layout(location = 3) out vec4 o3;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), l = textureSize(s0, 0); float a = 0., b = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 q = p + ivec2(x, y); if (any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, l))) continue;
    a = max(a, texelFetch(antes, q, 0).a); b = max(b, texelFetch(s0, q, 0).a);
  }
  vec2 f = texelFetch(fuego, p, 0).rg; float v = a > .1 && b > .1 && !(f.r > 0. && f.r < .6) && f.g < .4 ? 1. : 0.;
  o0 = texelFetch(s0, p, 0) * v; o1 = texelFetch(s1, p, 0) * v; o2 = texelFetch(s2, p, 0) * v; o3 = texelFetch(s3, p, 0) * v;
  for (int i = 0; i < cuantas; i++) if (semillas[i] == p) { o0 = vec4(0, 0, 0, 1); o1 = o2 = o3 = vec4(1); }
}`;

// Aire: r = calor, g = humo, b = pavesas. Sube y se enrosca.
const AIRE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D aire, fuego; uniform float s; uniform uint t; out vec4 o;
${AZAR}
float n(vec2 p) { ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(azar(i, 3u), azar(i + ivec2(1, 0), 3u), f.x), mix(azar(i + ivec2(0, 1), 3u), azar(i + ivec2(1), 3u), f.x), f.y); }
void main() {
  vec2 l = vec2(textureSize(aire, 0)), p = gl_FragCoord.xy, c = p * .5;
  float giro = n(c * .16 + vec2(0, s * 1.6)) - .5 + (n(c * .5 + vec2(9, s * 3.)) - .5) * .5;
  vec4 a = texture(aire, (p + vec2(giro * 2.6, 1.1 + .7 * n(c * .3 + s))) / l);
  vec4 f = texelFetch(fuego, ivec2(c), 0);
  a.r = max(a.r * .925 - .004, f.r * (.75 + .35 * azar(ivec2(p), t))); a.g = a.g * .982 + f.r * .02 + a.r * .006;
  o = a;
}`;

const LUZ = `#version 300 es
precision highp float; uniform sampler2D s0, fuego; out vec4 o;
void main() { ivec2 p = ivec2(gl_FragCoord.xy); vec4 c = clamp(texelFetch(s0, p, 0), 0., 1.); vec2 f = texelFetch(fuego, p, 0).rg;
  o = vec4(c.rgb * c.rgb + vec3(3., .85, .16) * f.r * 1.4 + vec3(1.2, .22, .03) * f.g * f.g * .5, 1); }`;
const BORRON = `#version 300 es
precision highp float; uniform sampler2D a; uniform vec2 d; out vec4 o;
void main() { vec2 l = vec2(textureSize(a, 0)), u = gl_FragCoord.xy / vec2(OUT); vec4 s = vec4(0); float w = 0.;
  for (int i = -8; i <= 8; i++) { float g = exp(-float(i * i) / 22.); s += texture(a, u + d * float(i) / l) * g; w += g; } o = s / w; }`;

const IMAGEN = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D s0, s1, s2, fuego, aire, cerca, lejos; uniform vec2 pantalla, origen; uniform float celda, s, senales; uniform vec4 raton; out vec4 o;
${AZAR}
float caja(vec2 p, float m, float r) { vec2 q = abs(p) - m + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main() {
  vec2 px = vec2(gl_FragCoord.x, pantalla.y - gl_FragCoord.y), m = (px - origen) / celda; ivec2 i = ivec2(floor(m)), l = textureSize(s0, 0);
  vec2 f = fract(m) - .5, u = m / vec2(l); float an = 1.2 / celda;
  bool en = all(greaterThanEqual(i, ivec2(0))) && all(lessThan(i, l));
  vec4 c = en ? clamp(texelFetch(s0, i, 0), 0., 1.) : vec4(0); vec2 q = en ? texelFetch(fuego, i, 0).rg : vec2(0);
  vec3 L = texture(lejos, u).rgb, C = texture(cerca, u).rgb; float z = azar(i, 11u);
  vec3 fondo = vec3(.012, .009, .016) + L * .20 + C * .10;
  // células dormidas: el suelo que se ilumina cuando algo vive cerca
  fondo += (vec3(.030, .026, .040) + L * 1.1) * smoothstep(an, -an, length(f) - .07);
  float a = c.a, late = .93 + .07 * sin(s * (1. + z) + z * 40.);
  vec3 col = a > .01 ? c.rgb / max(a, .35) : vec3(0); col = pow(col, vec3(2.1));
  if (senales > 0.) { vec3 h = .5 + .5 * tanh(vec3(texelFetch(s1, i, 0).rg, texelFetch(s2, i, 0).r) * 1.3); col = mix(col, h * h * 1.2, senales); }
  float d = caja(f, .47 * sqrt(smoothstep(.02, .75, a)), .16);
  float cuerpo = smoothstep(an, -an, d) * smoothstep(.04, .3, a);
  col *= late * (1.06 - .5 * dot(f, vec2(.35, .8))) + .10 * smoothstep(-.02, -.2, d);
  col *= 1. - .85 * smoothstep(1., .62, q.r) * step(.001, q.r);
  vec3 r = mix(fondo, col * 1.12, cuerpo) + C * .16 * (1. - cuerpo * .6);
  // brasas: lo que queda donde ardió
  float b = q.g * q.g * (.55 + .45 * sin(s * 5. * (.6 + z) + z * 60.));
  r += vec3(1.5, .30, .045) * b * smoothstep(an, -an, caja(f, .30 * (.4 + .6 * q.g), .12));
  // llamas y humo
  vec4 w = texture(aire, u); float h = w.r;
  vec3 llama = vec3(1.7, .34, .03) * smoothstep(.06, .45, h) + vec3(1., .66, .10) * smoothstep(.35, .75, h) + vec3(.7, .75, .55) * smoothstep(.72, 1., h);
  r = mix(r, vec3(.05, .045, .055), clamp(w.g * .5, 0., .5)); r += llama * (.55 + .45 * smoothstep(.55, .1, length(f)));
  if (raton.w > 0.) { float e = abs(length(m - raton.xy) - raton.z); r += vec3(1., .5, .16) * smoothstep(.16, .0, e) * .55 * raton.w; }
  vec2 v = gl_FragCoord.xy / pantalla - .5; r *= 1. - .55 * dot(v, v);
  r = r / (1. + max(max(r.r, r.g), r.b) * .28); r = pow(max(r, 0.), vec3(1. / 2.2)); o = vec4(r + (azar(ivec2(gl_FragCoord.xy), 5u) - .5) / 255., 1);
}`;

export class Mundo {
  constructor(lienzo, modelo) {
    const gl = lienzo.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('sin WebGL2');
    this.gl = gl; this.lienzo = lienzo; this.modelo = modelo; this.t = 1; this.cola = []; this.tex = []; this.marcos = [];
    gl.bindVertexArray(gl.createVertexArray());
    this.p = Object.fromEntries(Object.entries({ red: RED(modelo.ocultas), fuego: FUEGO, vida: VIDA, aire: AIRE, luz: LUZ, borron: BORRON.replace('vec2(OUT)', 'salida').replace('uniform vec2 d;', 'uniform vec2 d, salida;'), imagen: IMAGEN })
      .map(([n, fs]) => [n, this.programa(fs)]));
    this.pesos(modelo);
  }
  programa(fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [tipo, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + src.slice(0, 200));
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); const n = a.name.replace('[0]', ''); u[n] = [gl.getUniformLocation(p, a.name), a.type]; }
    return { p, u };
  }
  pesos(m) {
    const gl = this.gl, H = m.ocultas, E = new Float32Array(H * 64), R = new Float32Array(H * 8 + H * 16);
    // mat4 por columnas: columna i = pesos de la entrada i hacia 4 neuronas
    for (let j = 0; j < H / 4; j++) for (let c = 0; c < 16; c++) for (let i = 0; i < 4; i++) for (let r = 0; r < 4; r++)
      E[(j * 16 + c) * 16 + i * 4 + r] = m.entrada[(j * 4 + r) * 64 + c * 4 + i];
    R.set(m.genes);
    for (let j = 0; j < H / 4; j++) for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) for (let r = 0; r < 4; r++)
      R[H * 8 + (j * 4 + c) * 16 + i * 4 + r] = m.salida[(c * 4 + r) * H + j * 4 + i];
    [['Entrada', E], ['Resto', R]].forEach(([n, d], k) => {
      const b = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, b); gl.bufferData(gl.UNIFORM_BUFFER, d, gl.STATIC_DRAW);
      gl.bindBufferBase(gl.UNIFORM_BUFFER, k, b); gl.uniformBlockBinding(this.p.red.p, gl.getUniformBlockIndex(this.p.red.p, n), k);
    });
  }
  textura(w, h, lineal = false, datos = null) {
    const gl = this.gl, t = gl.createTexture(); this.tex.push(t); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    if (datos) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, datos);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, lineal ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, lineal ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return { t, w, h };
  }
  destino(...x) {
    const gl = this.gl, f = gl.createFramebuffer(); this.marcos.push(f); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    x.forEach((q, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, q.t, 0));
    gl.drawBuffers(x.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer');
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { f, x, w: x[0].w, h: x[0].h };
  }
  /** Crea (o rehace) un mundo de w × h células. */
  medir(w, h) {
    const gl = this.gl; this.tex.splice(0).forEach((t) => gl.deleteTexture(t)); this.marcos.splice(0).forEach((f) => gl.deleteFramebuffer(f)); this.w = w; this.h = h;
    const est = () => this.destino(...[0, 1, 2, 3].map(() => this.textura(w, h))), uno = (a, b, l) => this.destino(this.textura(a, b, l));
    this.e = [est(), est(), est()]; this.f = [uno(w, h), uno(w, h)]; this.a = [uno(w * 2, h * 2, true), uno(w * 2, h * 2, true)];
    const mw = Math.ceil(w / 4), mh = Math.ceil(h / 4); this.l = [uno(w, h, true), uno(w, h, true), uno(w, h, true)]; this.L = [uno(mw, mh, true), uno(mw, mh, true)];
    const g = gl.createTexture(); this.tex.push(g); this.g = { t: g }; gl.bindTexture(gl.TEXTURE_2D, g); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8UI, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  }
  genes(m) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.g.t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.w, this.h, gl.RED_INTEGER, gl.UNSIGNED_BYTE, m); }
  sembrar(x, y) { this.cola.push(x, y); }
  usar(n, destino, valores) {
    const gl = this.gl, { p, u } = this.p[n]; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, destino?.f ?? null);
    gl.viewport(0, 0, destino?.w ?? this.lienzo.width, destino?.h ?? this.lienzo.height); let k = 0;
    for (const [nombre, v] of Object.entries(valores)) {
      const [lugar, tipo] = u[nombre] ?? []; if (!lugar) continue;
      if (v?.t) { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, v.t); gl.uniform1i(lugar, k++); }
      else if (tipo === gl.FLOAT) gl.uniform1f(lugar, v); else if (tipo === gl.FLOAT_VEC2) gl.uniform2fv(lugar, v); else if (tipo === gl.FLOAT_VEC4) gl.uniform4fv(lugar, v);
      else if (tipo === gl.UNSIGNED_INT) gl.uniform1ui(lugar, v); else if (tipo === gl.INT_VEC2) gl.uniform2iv(lugar, v); else gl.uniform1i(lugar, v);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /** Un paso de la red y del fuego. mecha: tramos [x0, y0, x1, y1, radio] en células (hasta 8, o uno suelto), o null. */
  paso(s = 0, mecha = null, todas = false) {
    const [a, b, c] = this.e, S = (d) => ({ s0: d.x[0], s1: d.x[1], s2: d.x[2], s3: d.x[3] }); this.t = (this.t + 1) % 1e9;
    this.usar('red', b, { ...S(a), gen: this.g, t: this.t, todas });
    const ms = !mecha?.length ? [] : Array.isArray(mecha[0]) ? mecha.slice(0, 8) : [mecha];
    this.usar('fuego', this.f[1], { fuego: this.f[0].x[0], vida: a.x[0], t: this.t, tramos: ms.length, radio: ms[0]?.[4] ?? 0, ...(ms.length ? { mecha: ms.flatMap((m) => m.slice(0, 4)) } : {}) }); this.f.reverse();
    const n = this.cola.splice(0, 16);
    this.usar('vida', c, { ...S(b), antes: a.x[0], fuego: this.f[0].x[0], cuantas: n.length / 2, ...(n.length ? { semillas: new Int32Array(n) } : {}) });
    this.e = [c, a, b];
    this.usar('aire', this.a[1], { aire: this.a[0].x[0], fuego: this.f[0].x[0], s, t: this.t }); this.a.reverse();
  }
  pintar({ origen, celda, s = 0, senales = 0, raton = [0, 0, 0, 0] }) {
    const [l0, l1, l2] = this.l, [m0, m1] = this.L, x = (d) => d.x[0], e = this.e[0];
    this.usar('luz', l0, { s0: x(e), fuego: x(this.f[0]) });
    const bo = (de, a, d) => this.usar('borron', a, { a: x(de), d, salida: [a.w, a.h] });
    bo(l0, l1, [.55, 0]); bo(l1, l2, [0, .55]); bo(l2, m0, [2.4, 0]); bo(m0, m1, [0, .9]);
    this.usar('imagen', null, { s0: x(e), s1: e.x[1], s2: e.x[2], fuego: x(this.f[0]), aire: x(this.a[0]), cerca: x(l2), lejos: x(m1), pantalla: [this.lienzo.width, this.lienzo.height], origen, celda, s, senales, raton });
  }
  /** Lee los 4 primeros canales (o los que se pidan) para contar vida y para las pruebas. */
  leer(i = 0, de = this.e[0]) {
    const gl = this.gl, d = new Float32Array(this.w * this.h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, de.f); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i);
    gl.readPixels(0, 0, this.w, this.h, gl.RGBA, gl.FLOAT, d); return d;
  }
  arden() { const d = this.leer(0, this.f[0]); let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] > 0; return n; }
}
