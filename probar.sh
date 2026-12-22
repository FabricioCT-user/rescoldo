#!/usr/bin/env bash
# Pruebas: paridad Python/JS y la web en Firefox sin ventana. PY = un Python con torch.
cd "$(dirname "$0")"; PY="${PY:-python3}"
"$PY" -B tests/paridad.py & a=$!
uv run -q --no-project --with selenium python -B tests/navegador.py "$@" & b=$!
wait $a && wait $b && echo "todo bien"
