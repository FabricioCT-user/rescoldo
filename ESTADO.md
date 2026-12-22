# Estado · 22-12-2026
**Meta:** criaturas de células que crecen, arden y se regeneran, con una sola red entrenada desde cero.
**Hecho:** especies (SVG propios), entrenamiento reanudable, web completa (red en WebGL2, fuego, aire, sonido, transformaciones), pruebas (`bash probar.sh`).
**Siguiente:** 1) elegir entre modelos/a y b  2) `python -m entrenar.exportar modelos/X` y `python -m entrenar.figuras modelos/X`  3) revisar fotos (`probar.sh --fotos .tmp/fotos`)  4) README con medidas de web/medidas.json  5) visto bueno del usuario para publicar.
**Decisiones (y por qué):** genes por especie en vez de una red por especie (permite transformarse); solo se calculan células vivas (4 veces más rápido, mismo resultado); el fuego es una regla a mano.
**No repetir:** entrenar con todas las células de la cuadrícula (1,6 s por iteración).
