"""La red en JavaScript da lo mismo que en PyTorch (con pesos al azar, 12 pasos, todas las células a la vez)."""
import json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
import torch
NODE = os.environ.get("NODE") or ("/usr/bin/node" if Path("/usr/bin/node").exists() else shutil.which("node"))
RAIZ = Path(__file__).resolve().parent.parent; sys.path.insert(0, str(RAIZ))
from entrenar.red import Celula, mapa_genes, semilla

torch.manual_seed(3); red = Celula(ocultas=16); torch.nn.init.normal_(red.salida.weight, std=.05)
x = semilla(1, 24); x[:, 3:, 8:14, 6:15] = torch.rand(1, 13, 6, 9)
with tempfile.TemporaryDirectory() as t:
    torch.save({"red": red.state_dict(), "it": 0}, f"{t}/m.pt"); subprocess.run([sys.executable, "-B", "-m", "entrenar.exportar", f"{t}/m", f"{t}/m.json"], cwd=RAIZ, check=True)
    Path(f"{t}/x.json").write_text(json.dumps(x[0].permute(1, 2, 0).flatten().tolist()))
    js = f"""import {{ leerModelo, paso }} from '{RAIZ}/web/red.js'; import fs from 'fs';
let m = leerModelo(JSON.parse(fs.readFileSync('{t}/m.json'))), x = new Float32Array(JSON.parse(fs.readFileSync('{t}/x.json')));
for (let i = 0; i < 12; i++) x = paso(m, x, 24, 24, new Uint8Array(576).fill(5), () => true); console.log(JSON.stringify([...x]));"""
    Path(f"{t}/a.mjs").write_text(js); y = torch.tensor(json.loads(subprocess.run([NODE, f"{t}/a.mjs"], capture_output=True, text=True, check=True).stdout)).view(24, 24, 16)
with torch.no_grad():
    for _ in range(12): x = red(x, mapa_genes(torch.tensor([5]), 24), torch.ones(1, 1, 24, 24))
z = x[0].permute(1, 2, 0); d = (y - z).abs().max().item()
assert (z[..., 3] > .1).sum() > 20, "la prueba no tiene células vivas"
assert d < 1e-3 * max(1, z.abs().max().item()), d
print(f"paridad Python = JavaScript: diferencia máxima {d:.1e}")
