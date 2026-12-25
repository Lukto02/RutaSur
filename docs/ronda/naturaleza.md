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

- Cambiar de perfil en vivo, (el costo en Media y en Ultra, en la sección del final: no se ve una suba de placa). El Obelisco y Laferrere quedaron sin una comparación que sirva.
- El piso oscuro con lluvia y los yuyos en puntitos los resolvió el segundo agente (sección del final).
- Costa con niebla; una tesela vecina cuyo relieve falla andando; cultivos según el mes (girasol, maíz, soja) y lotes de té: no se miraron en particular.
- El parpadeo lejano en Baja con la vista a 10 km.

## Ediciones en archivos de otros (avisar a su dueño)

- `src/main.js`: el bloque del cielo y las nubes.
- `src/barrios/barrio.js`: el import, `luzDeSuelo` en los yuyos y los setos, el color del ligustro y del macizo, y las hojas de la cara de atrás.
- `src/terreno/lod.js` y `src/terreno/horizon.js`: la bruma y el color de los cerros.
- `src/fotos/panorama.js`: `P.matas` en vez de 3 fijo.
- `src/graficos/cine-arboles.js` y `cine-post.test.js`: la hoja nueva en Ultra.

## Segundo agente (24 y 25 de diciembre)

### Qué cambió

- **Luz con mal tiempo** (`src/cielo/rain.js`). El sol tapado desaparecía: el suelo recibía la cuarta parte de la luz de un día claro bajo un cielo casi blanco. Ahora vuelve repartido desde todo el cielo (`DIFUSA`) y,
  lloviendo, el cielo baja a gris plomo (`PLOMO`) sin tocar el horizonte, que es lo que refleja el asfalto. De noche y con el sol bajo casi no agrega.
- **Bruma con nublado** (`rain.js`, `horizon.js`). La densidad crecía con las nubes: un día gris y seco dejaba ver menos de 1 km y en Copina el valle era una lámina blanca. Ahora depende de la lluvia y de la tormenta. Las sierras del
  fondo pierden el celeste bajo las nubes y con lluvia se tapan (`horizon.clima(light)` en `main.js`).
- **Hueco debajo de los cerros** (RP 65; `cosido.js`, `horizon.js`). La malla lejana y las teselas no tenían la misma altura en el borde y se veía el cielo por debajo del cerro. Ahora se cose: la malla lejana toma la altura del
  suelo cercano y una pared cierra lo que falte. La cámara llega a 10,2 km en vez de 2,8: los cerros de enfrente son los reales y no la silueta pintada.
- **Bruma de los cerros** (`aire.js`). Las teselas, la malla lejana y la fila pintada usan la misma cuenta según la distancia y lo seco del aire. Se fueron la fila marrón de Miranda y el valle amarillo de Copina.
- **Sierras pintadas** (`horizon.js`). No seguían la hora (llegando de día, a la noche brillaban blancas), y desde un mirador alto quedaba una tira marrón: con el valle a más de 4° abajo, la fila perdía la distancia.
- **Reflejo del lago** (`agua-reflejo.js`, con permiso de agua). Si el rayo gasta sus pasos sin salir de la pantalla se toma lo que hay en esa dirección, lejos. Con la cámara a 10 km se perdían las nubes y el cerro salía cortado.
- **Relieve que no baja** (`dem.js`, `world.js`, `main.js`). Una falla quedaba guardada como altura 0: en la RP 65 el auto aparecía a 0 m en vez de a 800. Ahora se reintenta (5, 10, 20 y 40 s), al llegar se avisa en la pantalla de
  carga y, si no vuelve, sale el cartel de que no se pudo cargar. El mar no es una falla: las dos fuentes responden también ahí.
- **Bosque que desaparecía al llegar la foto aérea** (`bosque.js`, `ortho.worker.js`, `ortho.js`, `world.js`). El bosque se planta con la cobertura del suelo y la foto del IGN lo reemplaza. Se decidía por tesela entera: con copas medidas
  por el 40 % de lo plantado se tiraba todo. En la RP 65 la foto midió 2.834 contra 6.813, casi todas en los bordes (un bosque cerrado se ve como una mancha pareja), y a 120 m del auto quedaban 16 árboles de 363. Ahora se decide en cada
  lugar (`completan`): donde la foto midió bien manda ella; donde midió mucho menos quedan los plantados, salvo en los claros (`claros`: más brillante que el bosque de la misma foto, o liso) y encima de una copa medida.
- **Cobertura del suelo que no baja** (`cobertura.js`, `world.js`). Un 429 o un 503 pasaba por "no hay dato" y la tesela quedaba sin un árbol ni pasto para siempre. Ahora sólo un 404 (el mar) o un 424 "outside bounds" es falta de dato; lo
  demás se reintenta mientras la tesela viva (4 s, 8, 16… hasta 2 min), respetando `Retry-After` y con un freno común a todas las teselas. Medido en la RP 65 cortando la respuesta: con 429 y 503 quedaban 0 árboles; ahora vuelven los de siempre a los 12-14 s, y a los 32 s si el
  servidor pide esperar 12.
- **Cartel de PARADA** (`features.js`): recibe la luz de la hora y del tiempo; de noche conserva un brillo propio.
- **Yuyos de baldío** (`baldio.js`): en manchones, de tamaños y colores distintos, con pasto seco entre medio. **Ninguna planta sobre senderos ni plazas embaldosadas** (`pisos.js`).
- **Flores de la orilla** (`flores.js`): lupinos y retamas en los lagos, flor morada y nabo en la pampa, en su mes.
- **Selva y yungas** (`campo.js`, `tacuara.js`, `biomes.js`). Sotobosque cerrado contra el camino, tacuaras que se abren y cuelgan, helechos arborescentes con su propia corona y capín en la banquina. El tope de arbustos se gastaba en
  el norte de cada tesela y el resto quedaba pelado: ahora `reparto` los cuenta antes y los reparte.
- **Zona árida** (`bosque.js`, `world.js`). La foto aérea tomaba cardones y jarillas por árboles y el parque Los Cardones salía tapado de fresnos: ahí manda la cobertura del suelo, salvo en un pueblo.
- **Cardones** con costillas y espinas, y hasta 3.380 m: ya no salen en las Salinas Grandes. **Quebrada** más colorada (`geologia.js`, `multicolor`). **La Pampa**: los arbustos del pastizal van en manchones (`enManchon`).
- **Pinocha** con agujas y borde suelto: era una chapa marrón lisa. **Otoño** dorado en vez de amarillo limón (`especies.js`).

### Bosque con la foto aérea: árboles a menos de 120 m del auto

| Lugar | Sin foto | Con foto, antes | Con foto, ahora |
|---|---|---|---|
| RP 65 | 363 | 16 | 298 |
| Ushuaia | 62 | 32 | 40 |
| Bariloche centro | — | 106 | 106 |
| Villa La Angostura | — | 352 | 352 |
| Escobar | — | 211 | 211 |
| Oberá | — | 274 | 274 |
| Santa Rosa | — | 197 | 197 |
| Villa García (Córdoba) | sin medir | 263 | 263 |
| Los Cardones | — | 23 | 23 |
| Calamuchita (foto tiznada) | 81 | sin medir | 81 |

—: la sonda, sin foto, cuenta sólo el bosque plantado y no los árboles de vereda; no sirve para comparar en un pueblo.

Concordia dio 232 y 181, pero ahí cambió la foto y no la regla: la segunda vez el IGN la mandó con un 11 % de huecos. Contra la foto, desde arriba: `survey/cache/naturaleza/v3/fb5/contra-foto.jpg` (foto, antes, ahora).

### Costos (`survey/ab.mjs`, manejando a 120 km/h)

| Qué | Dónde | Placa (ms) | Triángulos (M) | Sombra (M) |
|---|---|---|---|---|
| Bosque completado, Alta, 2 pares | RP 65 | 16,65 → 16,35 | 0,53 → 1,13 | 0,41 → 1,81 |
| Bosque completado, Baja, 2 pares | RP 65 | 16,38 → 16,54 | 0,43 → 1,04 | 0,46 → 2,01 |
| Lo mismo con la sombra simple, Baja, 2 pares | RP 65 | 16,49 → 16,35 | 0,43 → 1,04 | 0,46 → **0,39** |
| Sólo la sombra simple, Media, 1 par | RP 65 | 16,44 → 16,20 | 1,04 → 1,05 | 1,56 → **0,43** |
| Vista a 10 km, Alta, 2 pares | RP 65 | 17,55 → 17,85 | 0,53 → 0,53 | 0,44 → 0,44 |
| Vista a 10 km, Baja, 2 pares | RP 65 | 16,62 → 17,47 | 0,49 → 0,50 | 0,45 → 0,46 |
| Reflejo del lago, Alta, 1 par | RP 65 | 18,39 → 17,09 (ruido) | 0,52 → 0,51 | 0,46 → 0,42 |
| Sotobosque, Alta, 2 pares | Oberá, té | 16,51 → 16,49 | 0,80 → 0,85 | 0,60 → 0,70 |
| Sotobosque, Media, 1 par | Oberá, té | 16,50 → 16,53 | 0,62 → 0,67 | 0,57 → 0,67 |

**Lo de todos los agentes desde las 22:06 del 24, en Ultra** (RN 2, copia de las 22:06 del 24 contra la de las 4:18 del 25, siete pares, con otros agentes usando la placa): 18,7/26,9 · 40,4/27,8 · 33,7/27,4 · 32,5/25,5 · 21,9/27,3 · 30,2/21,4 · 19,8/18,3 ms. El
mínimo de cada una es casi igual (18,7 y 18,3): no se ve una suba. En Media, dos pares más contra el código con la sombra simple (RN 2, antes/ahora):
16,38/17,15 y 16,06/16,32 ms. Tampoco se ve una suba clara (3 %, dentro de lo que varía sola). Los triángulos bajaron en los dos (Ultra 1,86 → 1,42 M; Media 0,75 → 0,58 M, y la sombra 0,54 → 0,37 M). La memoria de JS al llegar, en Media, subió de 562
a 629 MB con lo de todos; no busqué de quién es.

**La sombra de los árboles en Baja y Media** (`sombra.copa` en `graficos.js`, `verArboles` y `lejosSombra` en `foliage.js`). La hacen las tarjetas de lejos, 16 triángulos por árbol en vez de unos 200, con el borde moteado como la de las hojas. Son las
mismas de cerca y de lejos, así que el cambio de un árbol al otro no mueve la sombra; antes los de lejos no tenían. Alta y Ultra siguen con el árbol entero. Además, en Baja el mapa de sombras se redibuja una vez por segundo con el
auto quieto (`shadowEdad`, `main.js`): los árboles que llegaban con la foto quedaban sin sombra hasta andar 5 m. Capturas: `survey/cache/naturaleza/v3/h-sb2.jpg`, `h-sb3.jpg` y `h-sb4.jpg`.

**Memoria en Córdoba.** Los 180 MB de más que había anotado el primer agente ya no están: lo que sigue vivo al llegar suma 252 MB en el commit 6a2333d2 y 207 MB en la copia de las 4:18 (los 20 archivos que más pesan, una corrida de cada
uno). Lo más pesado en las dos es `tri` de `world.js`: 135 y 78 MB. No busqué qué lo había causado.

### Cómo se mide

- `survey/huecos.mjs`: pinta el cielo de fucsia y cuenta cuánto se ve debajo de un cerro, en doce rumbos y varias paradas. Da "NO VALE" si el cielo no quedó fucsia, si falta relieve o si el suelo es plano: la primera versión
  midió bajo el agua del lago y dio un número bueno que no valía.
- `survey/naturaleza.mjs`: vista nueva `parada`.

### Lecciones

- El constructor de un material de Three copia el color que se le pasa. Para compartirlo hay que asignarlo después (`m.color = COLOR`).
- `camera.far` no puede ser parte de un efecto: el reflejo del cielo dependía de chocar contra el fondo de la cámara.
- Un tope que se llena en el orden de la grilla deja pelado el sur de la tesela. Hay que contar antes y ralear todo por igual.
- Una prueba en el medio del campo no muestra el monte: el juego planta tupido cerca de las calles. Para comparar paisajes, `RUTA=1` en `survey/naturaleza.mjs`.
- Un total por tesela esconde dónde están las cosas: 40 % de las copas medidas no quiere decir 40 % en cada lugar. Las decisiones sobre el terreno se toman en el lugar.
- El tiempo de placa no se compara con otros navegadores abiertos: el mismo código dio de 18 a 40 ms. `TURNOS_GPU=1` espera para entrar, pero después entran los demás. Hacen falta varios pares y mirar el mínimo, o alternar las dos
  versiones dentro de una misma página.
- Dos defectos parecidos pueden tener causas distintas. La cobertura que fallaba era un defecto real y no explicaba las fotos de la RP 65: en ellas los arbustos, que salen de la cobertura, estaban siempre.
- Una descarga que falla no se guarda como dato. Altura 0 es válida en la costa, así que no sirve para saber si faltó.

### Anotado, sin hacer

Para decidir con el dueño: que los árboles entren de a poco, reintentar la ortofoto, el cultivo gigante de Tandil y el monte ralo a más de 75 m.

- **Relieve grueso de respaldo.** El de la malla lejana (~230 m por punto) sale del mismo servidor que la segunda fuente: si se cae uno, se cae el otro. Además habría que coserlo a las vecinas y cambiar una tesela en uso.
- **Talud junto a la ruta en triángulos** (RP 65): forma de la malla del relieve y pendiente por vértice. Pasado a "suelo".
- **Árboles que llegan tarde aparecen de golpe.** No hay nada hecho para que entren de a poco: la espera de compilación (`Gate`) sólo los esconde hasta que se pueden dibujar. Con el
  servidor caído un rato, la ruta está pelada y de un cuadro a otro queda dentro del bosque (`survey/cache/naturaleza/v3/cob/tarde.jpg`).
- **La ortofoto y los comercios no reintentan.** `ortho.worker.js` tira error si la respuesta no es buena, pero `decode(...).catch(() => null)` lo calla: la tesela queda sin foto para siempre. La imagen satelital de relleno ni mira
  el estado. `places.js` falla bien (pmtiles tira error) y `world.js` lo convierte en `null`: los locales salen repartidos por densidad. El servidor del IGN además a veces devuelve la misma foto con huecos blancos.
- **Foto tiznada** (Calamuchita, -31.98, -64.53): el vuelo tiene un tercio de la tesela casi negro, que pasa por dato válido.
- **Monte cerrado a más de 75 m de la calle**: es tan ralo que desde arriba o en una ladera parece pradera. Hay una propuesta escrita y sin mirar en el juego en `survey/cache/naturaleza/v3/idea-monte-lejano.txt`.
- **Carteles y luces que no reciben la luz del día** (leídos en el código, sin mirar en el juego): `src/barrios/fuel.js:295` y `:361`, el salón de `src/transito/puertas-colectivo.js:119`. Con brillo fijo: `furniture.js`, `peaje-dibujo.js`,
  `pueblos.js` y `vida-piezas.js`.

### Ediciones en archivos de otros

`world.js` (la carga del relieve, `senderos` y `piso` para rural, el recorte no esconde suelo ni agua, qué copas de la foto valen), `main.js` (el texto de la carga, `horizon.clima`, `copa` y `shadowEdad`), `graficos.js` (`copa`), `barrio.js` (`vacant`), `lod.js`, `horizon.js`, `dem.js`, `features.js`, `agua-reflejo.js`, `geologia.js`, `cobertura.js`, `ortho.js`, `ortho.worker.js`.
Incidente: `campo.js` quedó roto cerca de un minuto en el juego por guardar a medias. Desde ahí todo se armó en copia y se pasó de una vez.
