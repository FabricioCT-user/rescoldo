"""python -m entrenar.exportar modelos/a [web/modelo.json] — pesos para la web (float32 en base64)."""
import base64, json, sys
import torch
from .entrenar import ESPECIES
from .red import CANALES, GENES

c = torch.load(sys.argv[1] + ".pt", map_location="cpu"); r = c["red"]; b = lambda t: base64.b64encode(t.contiguous().float().numpy().tobytes()).decode()
w = r["entrada.weight"][:, :, 0, 0]
json.dump({"especies": ESPECIES, "canales": CANALES, "ocultas": w.shape[0], "iteraciones": c["it"], "parametros": sum(r[k].numel() for k in ("entrada.weight", "entrada.bias", "salida.weight")),
           "entrada": b(w[:, :CANALES * 4]), "genes": b((w[:, CANALES * 4:] + r["entrada.bias"][:, None]).T), "salida": b(r["salida.weight"][:, :, 0, 0])},
          open(sys.argv[2] if len(sys.argv) > 2 else "web/modelo.json", "w"))
