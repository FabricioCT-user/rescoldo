"""Entrena una sola red para todas las especies: crecer, mantenerse, curarse y transformarse.

  python -m entrenar.entrenar --salida modelos/a [--minutos 240] [--hilos 5]
Guarda <salida>.pt (reanudable), <salida>.csv (curva) y <salida>.png (hoja con las especies).
"""
import argparse, csv, math, os, time
from pathlib import Path

import numpy as np
import torch
from PIL import Image

from .red import CANALES, GENES, OCULTAS, Celula, mapa_genes, semilla

ESPECIES = ["naranja", "murcielago", "polilla", "seta", "buho", "carpa", "gato", "farol"]
RAIZ = Path(__file__).resolve().parent.parent


def objetivos(lado):
    out = []
    for n in ESPECIES:
        a = np.asarray(Image.open(RAIZ / "especies" / f"{n}.png").convert("RGBA"), dtype=np.float32) / 255
        a[..., :3] *= a[..., 3:]
        m = (lado - a.shape[0]) // 2
        out.append(np.pad(a, ((m, lado - a.shape[0] - m), (m, lado - a.shape[1] - m), (0, 0))))
    return torch.from_numpy(np.stack(out)).permute(0, 3, 1, 2)


def heridas(n, lado, az):
    """Quemaduras como las de la web: un círculo o medio cuerpo."""
    yy, xx = torch.meshgrid(torch.linspace(-1, 1, lado), torch.linspace(-1, 1, lado), indexing="ij")
    m = torch.ones(n, 1, lado, lado)
    for i in range(n):
        if az.random() < 0.7:
            cx, cy = az.uniform(-.55, .55, 2); r = az.uniform(.15, .5)
            m[i, 0] = ((xx - cx) ** 2 + (yy - cy) ** 2 > r * r).float()
        else:
            t = az.uniform(0, 2 * math.pi); m[i, 0] = (xx * math.cos(t) + yy * math.sin(t) < az.uniform(0, .3)).float()
    return m


def incendio(viva, az, pasos):
    """Máscaras de un fuego como el de la web: prende en una franja, avanza hacia arriba y deja un rato la zona sin células."""
    lado = viva.shape[-1]; yy, xx = torch.meshgrid(torch.arange(lado), torch.arange(lado), indexing="ij")
    cx, cy = az.uniform(10, lado - 10, 2); an, al = az.uniform(4, 16), az.uniform(2, 6)
    arde = ((xx - cx).abs() < an) & ((yy - cy).abs() < al); quemada = arde.clone(); out = []
    for t in range(pasos):
        if t < 26 and t % 2 == 0:
            v = torch.nn.functional.pad(arde.float()[None, None], (1, 1, 0, 2)); v = torch.nn.functional.max_pool2d(v, 3, 1)[0, 0][:lado]
            nueva = (v > 0) & ~quemada & (torch.rand(lado, lado) < .22); arde = nueva | (arde & (torch.rand(lado, lado) < .8)); quemada |= nueva
        out.append((~quemada).float()[None])
    return out


def error(x, y):
    return ((x[:, :4] - y) ** 2).mean((1, 2, 3))


@torch.no_grad()
def hoja(red, obj, ruta, lado):
    k = torch.arange(len(ESPECIES)); g = mapa_genes(k, lado); x = semilla(len(k), lado); filas = []; err = []
    az = np.random.default_rng(0)
    def foto(): filas.append((x[:, :3] + (1 - x[:, 3:4].clamp(0, 1)) * 0.05).clamp(0, 1).permute(0, 2, 3, 1).reshape(-1, lado, 3).reshape(len(k), lado, lado, 3).permute(1, 0, 2, 3).reshape(lado, -1, 3).numpy())
    for t in range(1, 401):
        x = red(x, g)
        if t in (24, 96, 400): foto(); err.append(error(x, obj).mean().item())
    x = x * heridas(len(k), lado, az); foto()
    for _ in range(120): x = red(x, g)
    foto(); err.append(error(x, obj).mean().item())
    k2 = (k + 1) % len(k); g = mapa_genes(k2, lado)
    for _ in range(160): x = red(x, g)
    foto(); err.append(error(x, obj[k2]).mean().item())
    im = Image.fromarray((np.concatenate(filas) * 255).astype(np.uint8)); im.resize((im.width * 3, im.height * 3), 0).save(ruta)
    return err


def main():
    p = argparse.ArgumentParser(); p.add_argument("--salida", default="modelos/a"); p.add_argument("--minutos", type=float, default=240)
    p.add_argument("--hilos", type=int, default=5); p.add_argument("--lote", type=int, default=8); p.add_argument("--lado", type=int, default=48)
    p.add_argument("--ocultas", type=int, default=OCULTAS); p.add_argument("--tasa", type=float, default=2e-3); p.add_argument("--semilla", type=int, default=0)
    p.add_argument("--pasos", type=int, default=0, help="parar tras N iteraciones (pruebas)")
    p.add_argument("--vejez", action="store_true", help="refinado final: menos heridas y metamorfosis, para que los cuerpos envejezcan sin deshacerse"); a = p.parse_args()
    if a.lote < 4: p.error("--lote tiene que ser al menos 4")
    torch.set_num_threads(a.hilos); torch.set_flush_denormal(True); torch.manual_seed(a.semilla); az = np.random.default_rng(a.semilla); ruta = RAIZ / a.salida; ruta.parent.mkdir(exist_ok=True)
    obj = objetivos(a.lado); E = len(ESPECIES); red = Celula(ocultas=a.ocultas); opt = torch.optim.Adam(red.parameters(), lr=a.tasa, betas=(0.9, 0.99))
    P = 512; pool = semilla(P, a.lado); esp = torch.arange(P) % E; it = 0; usados = 0.0
    if ruta.with_suffix(".pt").exists():
        c = torch.load(ruta.with_suffix(".pt")); red.load_state_dict(c["red"]); opt.load_state_dict(c["opt"]); pool, esp, it, usados = c["pool"], c["esp"], c["it"], c["min"]
    t0 = time.time(); med = []; ultimo = t0
    minutos = lambda: usados + (time.time() - t0) / 60
    while minutos() < a.minutos and not (a.pasos and it >= a.pasos):
        av = minutos() / a.minutos
        for g in opt.param_groups: g["lr"] = a.tasa * min(1, (it + 1) / 100) * (0.02 + 0.98 * 0.5 * (1 + math.cos(math.pi * min(1, av))))
        i = torch.from_numpy(az.choice(P, a.lote, replace=False)); x = pool[i]; k = esp[i]
        with torch.no_grad(): i, x, k = (v[torch.argsort(error(x, obj[k]), descending=True)] for v in (i, x, k))
        x[:1] = semilla(1, a.lado); k[0] = int(az.integers(E))
        h = 1 if a.vejez else 3                               # sin --vejez casi ningún cuerpo pasa muchos pasos tranquilo
        if it > 1500: x[-h:] *= heridas(h, a.lado, az)
        if it > 4000 and az.random() < (.2 if a.vejez else .5): k[-4] = int(az.integers(E))                       # metamorfosis: el mismo cuerpo, otro gen
        g = mapa_genes(k, a.lado); x.requires_grad_(False)
        T = int(az.integers(48, 80)); fuegos = {}
        if it > 1500 and az.random() < .5:                     # una criatura arde al principio del recorrido y le queda el resto para curarse
            fuegos[int(a.lote - 1)] = incendio(x[-1:, 3:4], az, int(az.integers(16, 34)))
        for t in range(T):
            x = red(x, g)
            for j, ms in fuegos.items():
                if t < len(ms): m = torch.ones(a.lote, 1, a.lado, a.lado); m[j] = ms[t]; x = x * m
        e = error(x, obj[k]); sobra = (x - x.clamp(-2, 2)).abs().mean() + (x[:, :4] - x[:, :4].clamp(0, 1)).abs().mean() * .2
        fallo = e.mean() + 0.1 * sobra
        opt.zero_grad(); fallo.backward()
        for q in red.parameters(): q.grad /= q.grad.norm() + 1e-8
        if torch.isfinite(fallo) and e.max() < 1: opt.step(); pool[i] = x.detach(); esp[i] = k
        med.append(e.mean().item()); it += 1
        if it % 100 == 0:
            with open(ruta.with_suffix(".csv"), "a") as f: csv.writer(f).writerow([it, round(minutos(), 2), f"{np.mean(med[-100:]):.6f}"])
        if time.time() - ultimo > 300 or a.pasos and it >= a.pasos:
            ultimo = time.time(); est = dict(red=red.state_dict(), opt=opt.state_dict(), pool=pool, esp=esp, it=it, min=minutos(), ocultas=a.ocultas)
            torch.save(est, str(ruta) + ".tmp"); os.replace(str(ruta) + ".tmp", ruta.with_suffix(".pt"))
            print(it, f"{minutos():.1f} min", f"{np.mean(med[-100:]):.5f}", [f"{v:.4f}" for v in hoja(red, obj, ruta.with_suffix(".png"), a.lado)], flush=True)
    print("fin", it)


if __name__ == "__main__": main()
