# Naturaleza: cielo, árboles, pasto y campo (24/12)

Archivos: `src/cielo` (menos `rain.js`), `src/vegetacion`, `src/campo`. Capturas en `survey/cache/naturaleza/`.

## Qué pasaba y por qué

- **Nubes infladas, borrosas y todas iguales.** En Alta eran una foto de cielo (HDR) estirada y en Ultra otro sistema aparte. La base salía recortada porque la foto terminaba ahí. No dependían del lugar ni del mes.
- **Copas negras y macizas.** El color por especie era muy oscuro, la luz que atraviesa la hoja existía sólo en Ultra y el ramillete de hojas era un disco casi lleno.
- **Todos los árboles iguales.** Había un solo dibujo de hoja y cuatro matas en la misma posición para cuarenta especies; de lejos, una sola mancha.
- **Árboles pelados en verano.** La estación no existía: en Córdoba y Cuyo una parte fija de los plátanos salía sin hojas todo el año.
- **Campo de cajas.** La vaca eran seis cajas, el molino no giraba y el tanque era un cilindro gris.
- **Banquina pelada en la sierra, el monte y la estepa.** El pasto de la zona de camino (`yuyal.js`) sólo estaba en los biomas de llanura.

## Qué se hizo

- **Nubes en volumen, en todos los perfiles** (`nubes-volumen.js`): se recorren de verdad, con sombra propia y base oscura. Se pintan de a una franja por cuadro en una imagen y el sombreador del cielo la lee; cambia
  sólo la calidad (`CALIDAD`). Reemplaza a `nubes.js` y `cine-nubes.js`, borrados.
- **Qué nubes hay** (`tipos-nubes.js`, sólo cuentas): cúmulos, torres, cirros, borregos, lenticulares a sotavento de la cordillera, cielo cubierto y tormenta, según lugar, mes, hora y tiempo. La base sale de la humedad.
  Cada lugar toma otra parte del cielo (`origenNubes`): en la primera vuelta toda la Patagonia tenía la misma nube en el mismo sitio.
- **Cielo** (`cielo.js`): el sombreador salió de `main.js`. El atardecer tira menos a violeta. Las nubes tapan estrellas, Vía Láctea y luna.
- **Especies** (`especies.js`, sólo cuentas): color, hoja, porte, corteza y calendario de 47 especies. Otoño amarillo (o rojo en la lenga y el ñire), pelado con ramitas, brote verde limón y flores en su mes: jacarandá, tipa,
  lapacho, ceibo, chivato, aromo, palo borracho. Los colores y las fechas son de conocimiento general, no de una medición.
- **Dibujos por código** (`hojas-textura.js`): cinco clases de hoja, ramitas peladas y una silueta de lejos por porte, pintada con las mismas matas que la copa de cerca.
- **Copas** (`foliage.js`): ocho portes con seis matas, contraluz en todos los perfiles, tronco con raíces y ramas que se abren en dos.
- **Campo** (`piezas.js`): molino con aspas alabeadas que gira con el viento, tanque de chapa ondulada con agua y bebedero, rollos con sus vueltas, vacas paradas y pastando (Angus y Hereford en la pampa, cebú en el norte), ovejas y
  guanacos en la estepa, llamas en la puna.
- **Banquina**: pasto alto también en sierras, monte y estepa, con el tono del mes (`tonosDe`).
- **Bosque andino**: coihues jóvenes y ñires en los píxeles que el satélite da como arbusto junto al camino (`renoval`). Si la foto aérea del IGN mide árboles suficientes, mandan los de la foto.

## Segunda vuelta (lo que quedó abierto en hallazgos.md)

- **Cerros del fondo lavados** (Uspallata, RP 65, Jujuy). La malla lejana (`horizon.js`) le ponía un techo a la bruma y las teselas no: la ladera a 2 km salía blanca y el cerro de atrás, más oscuro. Ahora las dos usan la
  misma cuenta (`lod.js`, `BRUMA`) y el techo baja con la densidad, que en aire seco es menor (`aire` en `biomes.js`; las yungas pasan a 0,78). Además los cerros pintados toman el color de la tierra en aire seco, la malla
  lejana es verde donde hay bosque y tiene manchas. Prueba: `src/terreno/bruma.test.js`.
- **Árboles de lejos en cruz, vistos desde arriba.** Cada copa lejana lleva una carpa baja con la copa dibujada desde arriba (`techo`, `techoPalma` en `especies.js`). Aparece cuando la cámara mira hacia abajo y los planos
  parados se apagan. A la altura del auto se junta en un punto y no pinta nada: suma 5 vértices por plano.
- **Pastizal de banquina** (`yuyal.js`): del corte bajo junto al asfalto a un pastizal de hasta 1,4 m contra el alambrado, cerrado y pajizo. Tope de matas por tesela: de 15.000 a 24.000.
- **Meseta patagónica**: piso de ripio pardo (`paja` en la estepa) y matas más chicas y tupidas (`menuda`, `tupido: 6`).
- **Setos**: el ligustro al sol era un muro negro (Uspallata); más claro y con `luzDeSuelo`. La cara que da al lote no tenía hojas: desde una esquina se veía el macizo liso de adentro. Ahora también las lleva.
- **Carga**: dibujar las siluetas de lejos (`dibujaSiluetas`) trababa la página 1,1 a 1,5 s, porque teñía la casilla entera en cada sello. Con los teñidos guardados por nivel de luz, 0,12 s.

## Lecciones

- Dentro del bucle de las nubes hay que leer con `textureLod(..., 0.)`: con `texture2D` salen cuadritos en los bordes.
- Lo de cada árbol (clase de hoja, raleo) viaja en el elemento 11 de la matriz de instancia, multiplicado por 1e-7. Pesa en la w: con 1e-6 las copas se correrían lejos del origen.
- `hideTree` (`panorama.js`) tiene que saber cuántas matas lleva cada árbol: `parts.matas`.
- El cartel de error de Vite se ve en todas las páginas cuando falla cualquier archivo, aunque sea de la copia de otro. `survey/naturaleza.mjs` lo saca antes de la foto.
- Lo que se apoya en el campo va sobre `o.suelo` (lo que se dibuja), no sobre `height`: la malla está 16 cm más abajo. Vacas, molinos, rollos y matas flotaban (`campo-suelo.test.js`).
- Si dos cosas se sortean con el mismo número, cada una necesita su franja: en pasto los rodeos tapaban a los rollos y nunca salía ninguno.
- El junco no puede usar la mata de coirón, que se abre: en el humedal chaqueño quedaban agaves de cuatro metros.
- Las franjas de yuyos paradas necesitan `luzDeSuelo`: con la normal del plano, la que da la espalda al sol sale negra.

- `luzDeSuelo` envuelve el `onBeforeCompile`: si la clave de programa es la de fábrica (el texto de esa función) hay que guardar el texto de la función de antes, o dos materiales distintos comparten programa.
- Una copia congelada mientras otros editan puede llevar su código a medio hacer: `verdefinal` daba en Córdoba el triple de cuadro (34 a 96 ms) y con el código de una hora después ya no pasaba.

## Cuánto cuesta (Alta, 1100x620, `survey/ab.mjs`, 2 corridas de cada uno)

Sólo plantas y campo: el mismo código del día con y sin estos cambios (las nubes están en los dos). Las copias se congelaron antes de los tres últimos arreglos (junco, suelo dibujado y rollos).

| | Ruta | Córdoba |
|---|---|---|
| Placa por cuadro, p50 | 17,71 a 17,78 ms (+0,4 %) | 43,61 a 46,21 ms (+6 %; por corrida 43,2 y 43,6 contra 42,1 y 46,2) |
| Cuadro medio | 23,9 a 20,8 ms (ruido) | 54,7 a 49,8 ms (ruido) |
| Triángulos | 0,81 a 0,83 M | 3,55 a 3,02 M (muy variable) |
| Texturas en la placa | 286 a 294 MB | 419 a 428 MB |
| Proceso de la pestaña | 1173 a 1199 MB | 1724 a 1903 MB (sin explicar) |

Con las nubes, contra la versión de antes de la ronda en la ruta: placa 17,24 a 17,46 ms y texturas 268 a 294 MB. Esa comparación incluye cambios de otros agentes y tiene una sola corrida de la versión nueva.
El Obelisco se midió, pero una corrida de la versión vieja salió al doble (PC cargada) y no sirve para comparar.

Segunda vuelta:

- Córdoba, el código del día con y sin ella (2 corridas contra 1; la otra falló por tiempo): placa 67,9 contra 61,9 y 65,3 ms, triángulos 4,38 contra 4,47 M, texturas iguales. No se ve costo, pero es una muestra chica y con la PC cargada.
- Ruta, contra el código sin plantas nuevas y con lo de otros agentes en el medio: placa 17,1 a 18,5 ms (corridas 16,9 y 17,4 contra 16,5 y 20,6: ruido), texturas 283 a 303 MB.

## Qué falta o no se probó

- El costo en Ultra y en Media, y cambiar de perfil en vivo. El Obelisco y Laferrere quedaron sin una comparación que sirva.
- El piso muy oscuro con lluvia y con niebla ya estaba antes de esta ronda (`survey/cache/naturaleza/h15.jpg`): no se tocó.
- Desde arriba, los yuyos del baldío siguen siendo puntitos oscuros (Uspallata, `h26.jpg`).

## Ediciones en archivos de otros (avisar a su dueño)

- `src/main.js`: el bloque del cielo y las nubes.
- `src/barrios/barrio.js`: el import, `luzDeSuelo` en los yuyos y los setos, el color del ligustro y del macizo, y las hojas de la cara de atrás.
- `src/terreno/lod.js` y `src/terreno/horizon.js`: la bruma y el color de los cerros.
- `src/fotos/panorama.js`: `P.matas` en vez de 3 fijo.
- `src/graficos/cine-arboles.js` y `cine-post.test.js`: la hoja nueva en Ultra.
