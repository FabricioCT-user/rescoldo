#!/usr/bin/env bash
# Dos entrenamientos en segundo plano (reanudables: volver a ejecutarlo sigue desde el último guardado).
cd "$(dirname "$0")/.."; PY="${PY:-python3}"
lanza() { systemd-run --user --collect --unit="rescoldo-$1" -p Nice=15 -p WorkingDirectory="$PWD" -p StandardOutput=append:"$PWD/modelos/$1.log" -p StandardError=append:"$PWD/modelos/$1.log" "$PY" -B -m entrenar.entrenar --salida "modelos/$1" --minutos "${MIN:-330}" --hilos 4 "${@:2}"; }
lanza a --ocultas 128
lanza b --ocultas 192 --semilla 1 --tasa 1.5e-3
