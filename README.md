# Rescoldo

[![Pruebas](https://github.com/FabricioCT-user/rescoldo/actions/workflows/pruebas.yml/badge.svg)](https://github.com/FabricioCT-user/rescoldo/actions/workflows/pruebas.yml)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-blue.svg)](LICENSE)

Ocho criaturas hechas de células que crecen desde una sola, arden y vuelven a formarse. Todas comparten la misma red neuronal, entrenada desde cero para este proyecto; la web la ejecuta en la tarjeta gráfica con WebGL2 y sin dependencias.

**[Abrir el jardín](https://fabricioct-user.github.io/rescoldo/)**

![Las ocho criaturas ardiendo y curándose](docs/jardin.webp)

## Qué se puede hacer

- Arrastrar para prenderles fuego y ver cómo se regeneran, o quemar el jardín entero.
- Convertir una criatura en otra: solo cambia un gen y el cuerpo se reorganiza sin borrarse.
- Ver las señales internas que las células usan para orientarse.

Funciona con ratón, dedo y teclado (`F` fuego, `Q` quemarlo todo, `S` señales, `M` sonido).

## Cómo funciona

Es un [autómata celular neuronal](https://distill.pub/2020/growing-ca/). La cuadrícula guarda 16 números por célula: color y vida (4) y señales sin significado fijado (12). En cada paso, cada célula viva lee a sus ocho vecinas con cuatro filtros, añade el gen de su especie y una red pequeña decide cuánto cambia. No hay coordenadas ni ninguna imagen guardada.

Durante el entrenamiento se arrancan trozos, se cambian genes y se provocan incendios que avanzan mientras la criatura crece, y solo se premia que el cuerpo termine en su sitio.

El fuego de la web no lo ha aprendido la red: es una regla escrita a mano.

## Resultados

<!--medidas-->
Red de 17 088 parámetros, 16 vidas de cada especie:

| Prueba | Error medio | Bien |
|---|---|---|
| Crecer desde una célula (200 pasos) | 0,0003 | 100 % |
| Perder un trozo y curarse | 0,0008 | 99 % |
| Arder y curarse | 0,0018 | 96 % |
| Convertirse en otra especie | 0,0004 | 100 % |
| Seguir viva 2 000 pasos | 0,0003 | 100 % |
<!--/medidas-->

Error cuadrático medio por píxel frente al dibujo original (0 es idéntico), medido en vidas nuevas: en cada una cambian al azar qué células se actualizan y dónde cae el daño. «Bien» es un error menor que 0,01.

### Límites

- Curarse de una quemadura es lo que peor hace: 4 de cada 100 veces el cuerpo no vuelve del todo a su forma.
- Solo sabe hacer estas ocho especies. Añadir otra obliga a volver a entrenar.
- Necesita un navegador con WebGL2.

## Estructura

| Carpeta | Contenido |
|---|---|
| `especies/` | Los ocho dibujos originales, en SVG y PNG |
| `entrenar/` | La red en PyTorch, el entrenamiento, la exportación y las figuras |
| `web/` | La web: `mundo.js` ejecuta la red en la tarjeta gráfica y `red.js` hace lo mismo en JavaScript, para comprobarla |
| `modelos/` | Curvas de los tres entrenamientos. La red publicada es la `b` |
| `tests/` | Paridad entre PyTorch, JavaScript y WebGL2, y la web en Firefox |

GitHub Actions pasa las pruebas en cada cambio y solo publica la web si van bien.

## Probarlo

```bash
python -m http.server -d web 8000     # y abrir http://localhost:8000
```

Entrenar (solo CPU; unas horas) y exportar:

```bash
pip install -r requirements.txt
PY=python bash entrenar/noche.sh          # se puede parar y reanudar
python -m entrenar.exportar modelos/b     # escribe web/modelo.json
python -m entrenar.figuras modelos/b      # figuras y medidas
bash probar.sh                            # paridad Python/JavaScript y la web en Firefox
```

`noche.sh` usa `systemd-run`, así que pide Linux con systemd. Para las pruebas de la web, `uv` y Firefox.

## Origen

La idea de los autómatas celulares neuronales es de Mordvintsev, Randazzo, Niklasson y Levin ([*Growing Neural Cellular Automata*](https://distill.pub/2020/growing-ca/), Distill, 2020). Los dibujos, los genes compartidos, el fuego y el código son de este proyecto, con licencia [MIT](LICENSE).
