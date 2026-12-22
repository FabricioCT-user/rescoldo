# Estado · 22-12-2026
**Meta:** criaturas de células que crecen, arden y se regeneran, con una sola red entrenada desde cero.
**Hecho:** especies (SVG propios), entrenamiento reanudable, web completa (red en WebGL2, fuego, aire, sonido, transformaciones), pruebas (`bash probar.sh`).
**Hecho también:** red final modelos/b (5,5 h de CPU), medida: 96-100 % bien en las cinco pruebas (web/medidas.json).
**Siguiente:** 1) comparar con modelos/c (refinado con --vejez, medido en .tmp/med-c) y cambiar solo si arder y curar mejoran sin empeorar 2 000 pasos  2) visto bueno del usuario para publicar.
**Decisiones (y por qué):** genes por especie en vez de una red por especie (permite transformarse); solo se calculan células vivas (4 veces más rápido, mismo resultado); el fuego es una regla a mano.
**No repetir:** entrenar con todas las células de la cuadrícula (1,6 s por iteración).
