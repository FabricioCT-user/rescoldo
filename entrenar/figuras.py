"""python -m entrenar.figuras modelos/a — figuras de la página y medidas, todo sacado de la red (web/figuras/*.png, web/medidas.json)."""
import json, sys
import numpy as np
import torch
from PIL import Image
from .entrenar import ESPECIES, RAIZ, error, heridas, objetivos
from .red import Celula, mapa_genes, semilla

torch.set_num_threads(4); c = torch.load(sys.argv[1] + ".pt", map_location="cpu"); red = Celula(ocultas=c["ocultas"]); red.load_state_dict(c["red"]); red.eval()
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
k = torch.arange(K).repeat(16); az = np.random.default_rng(1); med = {}
x, _ = corre(semilla(len(k), L), k, 200); med["crecer"] = error(x, obj[k]).view(16, K); viejo = x
y, _ = corre(x * heridas(len(k), L, az), k, 200); med["curar"] = error(y, obj[k]).view(16, K)
k2 = torch.from_numpy(az.permuted(np.tile(np.arange(K), (16, 1)), axis=1)).flatten(); y, _ = corre(x, k2, 200); med["cambiar"] = error(y, obj[k2]).view(16, K)
y, _ = corre(x, k, 1800); med["a_2000_pasos"] = error(y, obj[k]).view(16, K)
r = {n: {"error_medio": round(v.mean().item(), 5), "bien": round((v < .01).float().mean().item(), 3), "por_especie": dict(zip(ESPECIES, [round(e, 5) for e in v.mean(0).tolist()]))} for n, v in med.items()}
r["iteraciones"] = c["it"]; json.dump(r, open(RAIZ / "web/medidas.json", "w"), indent=1); print(json.dumps({n: (v["error_medio"], v["bien"]) for n, v in r.items() if isinstance(v, dict)}))
