"""Abre la web en Firefox sin ventana: la GPU da lo mismo que JavaScript, crece, arde y se regenera. Uso: python tests/navegador.py [--fotos carpeta]"""
import functools, http.server, json, sys, threading, time
from pathlib import Path
from selenium import webdriver
RAIZ = Path(__file__).resolve().parent.parent; fotos = Path(sys.argv[sys.argv.index("--fotos") + 1]) if "--fotos" in sys.argv else None

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=RAIZ / "web")); threading.Thread(target=srv.serve_forever, daemon=True).start()
o = webdriver.FirefoxOptions(); o.add_argument("-headless"); o.set_preference("webgl.force-enabled", True); o.set_preference("ui.prefersReducedMotion", 1)
f = webdriver.Firefox(options=o); f.set_script_timeout(100)
def foto(n):
    if fotos: fotos.mkdir(parents=True, exist_ok=True); f.save_screenshot(str(fotos / f"{n}.png"))
def js(c): return f.execute_async_script("const fin = arguments[arguments.length - 1]; (async () => {" + c + "})().then(fin, (e) => fin('ERROR ' + e + ' ' + e.stack))")
PASOS = """const e = window.rescoldo, M = e.mundo; let s = 1; const da = (n) => { for (let i = 0; i < n; i++) M.paso(s += .03, e.chispas.shift() ?? null); };
const cuenta = () => { const d = M.leer(); let v = 0; for (let i = 3; i < d.length; i += 4) v += d[i] > .1; return v; };"""
try:
    f.set_window_size(1440, 900 + 85); f.get(f"http://127.0.0.1:{srv.server_address[1]}/")
    for _ in range(100):
        if js("return document.documentElement.dataset.listo") == "1": break
        time.sleep(.1)
    else: raise SystemExit("la página no arranca: " + str(js("return document.querySelector('#aviso').textContent")))
    d = js("""const { leerModelo, paso, plantar } = await import('./red.js'), { Mundo } = await import('./mundo.js');
      const m = leerModelo(await (await fetch('modelo.json')).json()), M = new Mundo(document.createElement('canvas'), m), g = new Uint8Array(2304); for (let i = 0; i < 2304; i++) g[i] = i % 48 < 24 ? 1 : 4;
      M.medir(48, 48); M.genes(g); let x = new Float32Array(48 * 48 * 16); plantar(x, 48, 24, 24); M.sembrar(24, 24); M.paso(0, null, true);
      for (let i = 0; i < 20; i++) { M.paso(0, null, true); x = paso(m, x, 48, 48, g, () => true); }
      // la GPU usa media precisión: alguna célula en el umbral de «viva» puede caer al otro lado, pero las demás deben coincidir
      let v = 0; const d = new Float32Array(2304); for (let k = 0; k < 4; k++) { const y = M.leer(k); for (let i = 0; i < 2304; i++) for (let c = 0; c < 4; c++) { d[i] = Math.max(d[i], Math.abs(y[i * 4 + c] - x[i * 16 + k * 4 + c])); v = Math.max(v, Math.abs(x[i * 16 + k * 4 + c])); } }
      let vivas = 0, mal = 0; for (let i = 0; i < 2304; i++) if (x[i * 16 + 3] > .1) { vivas++; mal += d[i] > .03 * v; } return [vivas, mal];""")
    print("GPU frente a JavaScript, 20 pasos: [células vivas, distintas]", d); assert not isinstance(d, str) and d[0] > 50 and d[1] < .06 * d[0], d
    r = js(PASOS + "e.plantas.forEach((p) => { p.siembra = 0; M.sembrar(p.x, p.y); }); da(260); return cuenta();"); print("células vivas tras crecer:", r); time.sleep(.3); foto("1-crecidas")
    r2 = js(PASOS + "e.plantas.slice(0, 5).forEach((p) => e.chispas.push([p.x - 9, p.y + 8, p.x + 6, p.y + 9, 4])); da(24); return cuenta();"); time.sleep(.2); foto("2-arden")
    r3 = js(PASOS + "da(60); return cuenta();"); time.sleep(.2); foto("3-brasas"); r4 = js(PASOS + "da(260); return cuenta();"); time.sleep(.2); foto("4-curadas")
    print("quemando:", r2, "brasas:", r3, "curadas:", r4)
    js("document.querySelector('#senales').click(); await new Promise((r) => setTimeout(r, 900)); return 1"); foto("5-senales"); js("document.querySelector('#senales').click(); return 1")
    f.set_window_size(500, 900); time.sleep(1); js(PASOS + "da(200); return 1"); foto("6-movil")
    ancho = js("return [document.documentElement.scrollWidth, innerWidth]"); assert ancho[0] <= ancho[1], ancho
    # lo que rompía la revisión: dos dedos, botón derecho, trazos rápidos, contexto perdido, texto doble y sin red
    v = js("""const e = window.rescoldo, L = document.querySelector('#mundo'); document.querySelector('[data-h=fuego]').click(); let r = [];
      const da = (t, id, x, y, m = {}) => L.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, pointerType: 'touch', bubbles: true, ...m }));
      e.trazo.length = 0; da('pointerdown', 1, 50, 200); da('pointerdown', 2, 400, 200); da('pointermove', 1, 90, 200); r.push(Math.max(...e.trazo.map((t) => Math.hypot(t[2] - t[0], t[3] - t[1]))) * e.celda / e.escala < 60);
      da('pointerup', 2, 400, 200); r.push(e.dedos.has(1) && !e.dedos.has(2)); da('pointermove', 1, 90, 400); da('pointermove', 1, 300, 400); r.push(e.trazo.length === 5); da('pointerup', 1, 300, 400); r.push(e.dedos.size === 0);
      da('pointerdown', 3, 50, 200, { button: 2, pointerType: 'mouse' }); r.push(e.dedos.size === 0);
      const x = e.mundo.gl.getExtension('WEBGL_lose_context'), M = e.mundo; x.loseContext(); await new Promise((q) => setTimeout(q, 300)); r.push(e.roto); x.restoreContext();
      // sin tarjeta gráfica (GitHub Actions) tarda más en rebrotar: se le dan hasta 20 s
      const volvio = () => !e.roto && e.mundo !== M && e.mundo.gl.getError() === 0 && e.mundo.leer().some((a) => a > .1); let ok = false;
      for (let i = 0; i < 80 && !ok; i++) { await new Promise((q) => setTimeout(q, 250)); ok = volvio(); } r.push(ok);
      return r;"""); print("revisión:", v); assert v == [True] * 7, v
    for w in (500, 1440):
        f.set_window_size(w, 985); js("document.documentElement.style.fontSize = '200%'; await new Promise((q) => setTimeout(q, 500)); return 1")
        v = js("""const c = (s) => document.querySelector(s).getBoundingClientRect(), m = c('#mandos'), h = c('h1'), a = c('#abajo'); const pisa = (p, q) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom;
          return [...document.querySelectorAll('#mandos button')].filter((b) => { const r = b.getBoundingClientRect(); return r.right > innerWidth || r.bottom > c('#escena').bottom || r.left < 0; }).map((b) => b.id || b.dataset.h).concat(pisa(h, a) ? ['h1 y abajo'] : [], pisa(m, a) ? ['mandos y abajo'] : []);"""); foto(f"7-texto-doble-{w}"); assert v == [], (w, v)
    (H.do_GET, real) = (lambda s: s.send_error(503) if s.path.startswith("/modelo.json") else real(s), H.do_GET); f.refresh(); time.sleep(1)
    v = js("const a = document.querySelector('#aviso'); return [a.textContent.slice(0, 20), a.getBoundingClientRect().width > 100, document.querySelector('#mandos').offsetWidth]"); assert v[0].startswith("No se ha podido") and v[1:] == [True, 0], v
    if "--rapido" not in sys.argv: assert r > 1500 and r3 < r and r4 > .85 * r, (r, r2, r3, r4)
    print("navegador: todo bien")
finally: f.quit(); srv.shutdown()
