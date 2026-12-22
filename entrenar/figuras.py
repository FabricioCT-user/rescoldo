"""python -m entrenar.figuras modelos/a [--rapido] — figuras de la página y medidas, todo sacado de la red (web/figuras/*.png, web/medidas.json)."""
import json, sys
import numpy as np
import torch
from PIL import Image
from .entrenar import ESPECIES, RAIZ, error, heridas, incendio, objetivos
from .red import Celula, mapa_genes, semilla

torch.set_num_threads(4); c = torch.load(sys.argv[1] + ".pt", map_location="cpu"); red = Celula(ocultas=c["ocultas"]); red.load_state_dict(c["red"]); red.eval()
R = "--rapido" in sys.argv; V = 3 if R else 16   # vidas de cada especie
L = 48; obj = objetivos(L); K = len(ESPECIES); sal = RAIZ / "web/figuras"; sal.mkdir(exist_ok=True); torch.manual_seed(0)

def tira(cuadros, ruta):
    a = torch.cat([q[:4].clamp(0, 1) for q in cuadros], 2).permute(1, 2, 0).numpy(); al = a[..., 3:]; rgb = np.where(al > .02, a[..., :3] / np.maximum(al, .02), 0).clip(0, 1)
    im = Image.fromarray((np.concatenate([rgb, al], 2) * 255).astype(np.uint8)); im.resize((im.width * 6, im.height * 6), 0).save(ruta, optimize=True)

@torch.no_grad()
def corre(x, k, n, fotos=()):
    g = mapa_genes(k, L); out = [x[0]] if 0 in fotos else []
    for t in range(1, n + 1):
        x = red(x, g)
        if t in fotos: out.append(x[0])
    return x, out

b = lambda n: torch.tensor([ESPECIES.index(n)])
tira(corre(semilla(1, L), b("buho"), 200, (4, 12, 24, 40, 64, 200))[1], sal / "crecer.png")
x, _ = corre(semilla(1, L), b("polilla"), 200); m = torch.ones(1, 1, L, L); m[..., 26:] = 0
tira([x[0]] + corre(x * m, b("polilla"), 160, (0, 12, 30, 60, 160))[1], sal / "curar.png")
x, _ = corre(semilla(1, L), b("gato"), 200); tira(corre(x, b("carpa"), 160, (0, 8, 20, 36, 64, 160))[1], sal / "cambiar.png")

# medidas: 16 vidas de cada especie
k = torch.arange(K).repeat(V); az = np.random.default_rng(1); med = {}
x, _ = corre(semilla(len(k), L), k, 200); med["crecer"] = error(x, obj[k]).view(V, K); viejo = x
y, _ = corre(x * heridas(len(k), L, az), k, 200); med["curar"] = error(y, obj[k]).view(V, K)
with torch.no_grad():                                      # un incendio de 30 pasos como el de la web, y 200 para curarse
    fuego = [incendio(x[i:i + 1, 3:4], az, 30) for i in range(len(k))]; y = x; g = mapa_genes(k, L)
    for t in range(30): y = red(y, g) * torch.stack([f[t] for f in fuego])
y, _ = corre(y, k, 200); med["arder"] = error(y, obj[k]).view(V, K)
k2 = torch.from_numpy(az.permuted(np.tile(np.arange(K), (V, 1)), axis=1)).flatten(); y, _ = corre(x, k2, 200); med["cambiar"] = error(y, obj[k2]).view(V, K)
n = K if R else len(k); y, _ = corre(x[:n], k[:n], 800 if R else 1800); med[f"a_{1000 if R else 2000}_pasos"] = error(y, obj[k[:n]]).view(-1, K)
r = {n: {"error_medio": round(v.mean().item(), 5), "bien": round((v < .01).float().mean().item(), 3), "por_especie": dict(zip(ESPECIES, [round(e, 5) for e in v.mean(0).tolist()]))} for n, v in med.items()}
r["iteraciones"] = c["it"]; R or json.dump(r, open(RAIZ / "web/medidas.json", "w"), indent=1); print(json.dumps({n: (v["error_medio"], v["bien"]) for n, v in r.items() if isinstance(v, dict)}))
if not R:                                                  # la tabla del README sale de aquí, no se escribe a mano
    T = {"crecer": "Crecer desde una célula (200 pasos)", "curar": "Perder un trozo y curarse", "arder": "Arder y curarse", "cambiar": "Convertirse en otra especie", "a_2000_pasos": "Seguir viva 2 000 pasos"}
    e = lambda v, d: f"{v:.{d}f}".replace(".", ",")
    t = f"Red de {sum(p.numel() for p in red.parameters()):,} parámetros, 16 vidas de cada especie:\n\n".replace(",", " ", 1) + "| Prueba | Error medio | Bien |\n|---|---|---|\n" + "".join(f"| {T[n]} | {e(r[n]['error_medio'], 4)} | {r[n]['bien'] * 100:.0f} % |\n" for n in T)
    q = RAIZ / "README.md"; a, z = q.read_text().split("<!--medidas-->")[0], q.read_text().split("<!--/medidas-->")[1]; q.write_text(a + "<!--medidas-->\n" + t + "<!--/medidas-->" + z)
