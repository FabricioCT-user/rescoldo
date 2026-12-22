"""Graba docs/jardin.webp: crece, arde y se cura. Fotograma a fotograma, así sale igual en cualquier ordenador.
Uso: uv run --no-project --with selenium python docs/grabar.py  (necesita Firefox y ffmpeg)"""
import base64, functools, http.server, subprocess, tempfile, threading, time
from pathlib import Path
from selenium import webdriver
RAIZ = Path(__file__).resolve().parent.parent

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=RAIZ / "web")); threading.Thread(target=srv.serve_forever, daemon=True).start()
o = webdriver.FirefoxOptions(); o.add_argument("-headless"); o.set_preference("webgl.force-enabled", True); o.set_preference("ui.prefersReducedMotion", 1)
f = webdriver.Firefox(options=o); f.set_script_timeout(100)
try:
    f.set_window_size(1200, 640 + 85); f.get(f"http://127.0.0.1:{srv.server_address[1]}/")
    for _ in range(100):
        if f.execute_script("return document.documentElement.dataset.listo") == "1": break
        time.sleep(.1)
    # se para el bucle de la página y se avanza a mano: 3 pasos de la red por fotograma, a 12 por segundo
    f.execute_script("""window.requestAnimationFrame = () => 0; const e = rescoldo, M = e.mundo; e.chispas.length = 0; e.raton = [0, 0, 0, 0]; M.medir(M.w, M.h);
      const g = new Uint8Array(M.w * M.h); for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) { let a = 0, d = 1e9; e.plantas.forEach((p, i) => { const q = (p.x - x) ** 2 + (p.y - y) ** 2; if (q < d) { d = q; a = i; } }); g[y * M.w + x] = e.plantas[a].k; }
      M.genes(g); e.plantas.forEach((p) => M.sembrar(p.x, p.y)); let s = 1;
      window.fotograma = (pasos) => { for (let i = 0; i < pasos; i++) M.paso(s += .028, e.chispas.shift() ?? null); M.pintar({ origen: e.origen, celda: e.celda, s, senales: 0, raton: e.raton }); return document.querySelector('#mundo').toDataURL('image/png').split(',')[1]; };
      window.prende = () => { for (const p of e.plantas) e.chispas.push([p.x - 8, p.y + 10, p.x + 6, p.y + 11, 3.5]); };""")
    with tempfile.TemporaryDirectory() as t:
        for i in range(150):
            if i == 44: f.execute_script("prende()")
            (Path(t) / f"{i:03}.png").write_bytes(base64.b64decode(f.execute_script("return fotograma(arguments[0])", 3 if i < 90 else 5)))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "12", "-i", f"{t}/%03d.png", "-vf", "crop=iw:ih*0.86:0:ih*0.05,scale=960:-2:flags=area", "-c:v", "libwebp_anim", "-quality", "62", "-compression_level", "5", "-loop", "0", str(RAIZ / "docs/jardin.webp")], check=True)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{t}/%03d.png", "-vf", "select='not(mod(n-20,25))',scale=640:-2,tile=3x2", "-frames:v", "1", str(RAIZ / ".tmp/jardin-hoja.png")], check=True)
    print("docs/jardin.webp", (RAIZ / "docs/jardin.webp").stat().st_size // 1024, "KB")
finally: f.quit(); srv.shutdown()
