# Agua (24/12)

Mar, ríos, lagos, arroyos, estela y charcos. Archivos: `src/terreno/agua.js` (forma, color por lugar, corriente), `agua-vista.js` (malla y sombreador), `agua-reflejo.js` (nuevo: la orilla reflejada),
`src/vehiculos/estela-agua.js`, `src/cielo/rain.js`. Capturas en `survey/cache/agua/` (`antes/` y `v1/`, mismo nombre, mismo lugar). Se sacan con `survey/agua.mjs`.

## Qué pasaba y por qué

- **Espuma como una línea dentada (Mar del Plata, desde arriba).** El agua terminaba donde cortaba el suelo, que es una malla de triángulos de 4 a 16 m, y la espuma se pintaba por distancia a ese corte.
- **Playa con manchas borrosas.** Lo mojado iba en el color de cada vértice del terreno, uno cada 4 a 16 m.
- **Sin brillo de sol.** El sombreador leía `directionalLights`, y el sol del juego es un `SunLight` (`sunLights[0]`): el término existía y daba siempre cero.
- **Todas las aguas parecidas**, con una grilla de repetición a la vista desde arriba, y blancas al ras (el Fresnel de un espejo plano: el Paraná parecía nieve).
- **Nada de la orilla se reflejaba.** Sólo el cielo.
- **Los lagos cambiaban de color en el borde de una tesela:** el color dependía del área, y cada tesela ve un pedazo distinto.
- **Con el cielo ya despejado seguían cayendo gotas en los charcos**, porque los anillos salían de lo mojado del piso y no de la lluvia.

## Qué se hizo

- **Orilla.** La malla se parte en dos (`parteOrilla`): lo opaco, cortado justo a una distancia de la costa, y la *orla*, transparente, que sube por la playa. En la orla están el fondo que se ve, la ola que va y
  viene (cada una llega hasta donde le da), la arena mojada con su brillo y la espuma en encaje. El borde sale de la distancia a la costa del mapa, no del triángulo del suelo. La playa sube al 7 % en vez del 30 %.
- **Rompiente.** Olas que se paran al llegar a lo playo, rompen de a pedazos y dejan una alfombra que se deshace. Corderitos mar adentro según el viento (`soplo`).
- **Escolleras.** Las tiras de tierra de menos de 18 m con mar de los dos lados van con bloques de piedra (`tiras`, `escolleras`). Sólo en el mar.
- **Olas.** Textura de 512 hecha por código, a seis escalas que no se repiten juntas, y manchas de viento de cientos de metros. Lo que no entra en un píxel pasa a rugosidad: ensancha el brillo del sol y baja el Fresnel.
- **Corriente.** Sigue el eje del río del mapa, afloja contra la orilla y estira las vetas (`corrientes`).
- **Color por región** (`aspecto`): Plata y Paraná marrones; mar bonaerense verdoso y más azul hacia Madryn; Andes del sur azul profundo; lechoso al sur de los hielos; diques de Cuyo y el NOA turquesa;
  lagunas pampeanas verde barro; Iberá color té; Bermejo y Pilcomayo rojizos. Es una regla por lugar, no una medición de cada cuerpo de agua.
- **Reflejo de la orilla** (perfiles con `reflejos`: Alta y Ultra). El agua se marca con el alfa negativo de la escena y el último pase tira un rayo sólo en esos píxeles. En el agua barrosa el reflejo va casi gris.
- **Noche.** Columnas de luz de las luminarias, la luna y las ventanas reflejadas. **Lluvia.** Anillos cerca de la cámara; `rainUniforms.gotas` es lo que llueve ahora.
- **Charcos.** Borde empapado alrededor y una arruga del viento. La forma no cambió: es la misma que frena al auto (`surface.js`).
- **Estela de los autos.** La espuma es encaje y se deshace por lo más fino, en vez de un disco que se apaga parejo.

## Ediciones en archivos de otros (avisar a su dueño)

- `src/mapa/world.js`: una línea, `piso: drawn` y `tapado` (con `overlaps`) en la llamada a `aguaDeTesela`.
- `src/graficos/post.js`: la marca alrededor del dibujo de la escena, `aguaRefleja` en el último pase, y los charcos en espejo ya no se dibujan sobre el agua (con lluvia el Paraná tenía manchas blancas).
- `src/graficos/cine-post.js`: la rama del agua en el pase de reflejos de Ultra y su alcance (de 220 a 6000 m). En los dos archivos, la oclusión ambiental no se aplica sobre el agua (dejaba una raya negra en la orilla).
- `src/graficos/cine-pasto.js`: sin pasto en la arena de la playa (en Ultra crecía hasta el agua en Mar del Plata).

## Después de la primera tanda

- **Raya negra a lo largo de la playa en Ultra.** La oclusión veía el escalón entre la orla y el agua honda. En el agua ya no se aplica (`post.js`, `cine-post.js`).
- **Corte recto entre marrón y verde (Formosa, y ya estaba antes).** El río viene en el mapa con pedazos de clase "lago" pegados. Un pedazo pegado a un río cuatro veces más grande se ve como el río, y una laguna
  partida cuenta como una sola (`como` y `vista` en `agua.js`).
- **Balneario de San Martín de los Andes.** El polígono de arena del mapa termina medio metro antes o después del agua, y lo mojado hacía una raya. En la orilla vale lo que hay 5 m tierra adentro.
- **Lagos transparentes con la arena a la vista hasta el medio.** El fondo se cava 2,5 m; para la vista ahora sigue bajando.

## El barro sobre los puentes (error de esta ronda, arreglado)

- **Qué pasaba.** En Salta la orilla del canal cruzaba la calzada de los puentes a nivel como una franja marrón. Era la malla `orilla`: para que la playa no asomara en triángulos la subí hasta el suelo dibujado y la
  adelanté en profundidad en todas las orillas, y debajo de un puente ese suelo es la calle.
- **Qué se hizo.** A menos de 6 m de una calzada (`tapado`, world.js) la orla queda a la altura del agua y sin adelanto. En las cintas de los cauces, nunca se levanta. La prueba está en `agua-vista.test.js`.
- **Alcanza con los tramos de calle.** Cuando se arma el agua `overlaps` todavía no conoce ni lo pavimentado ni los andenes, pero los dos quedan adentro de esos 6 m: el andén sale del borde del carril.
  Se mide con todo cargado: `survey/agua-calzada.mjs` cuenta los vértices de orilla sueltos a menos de 2,5 m de lo pavimentado y los puntos de calzada que cambian al apagar el agua.
- **De paso rompí la carga** en los lugares con agua entre las 19:27 y las 19:37 ("Cannot access 'bus' before initialization"). Lo arregló interfaz subiendo la declaración.

| Lugar | Cruces | 6a2333d2 | Ronda sin el arreglo | Ahora | Vértices de orilla sueltos, ahora |
|---|---|---|---|---|---|
| Salta | 16 | 1 (Vélez Sarsfield, 4 puntos) | 3 (Florida 43, Ituzaingó 21, Vélez Sarsfield 5) | 1 (Vélez Sarsfield, 4) | 0 de 17.333 (sin el arreglo, 5.426) |
| Córdoba | 6 | 0 | sin medir | 0 | 2 de 11.313 |
| Tigre | 1 | 1 (17 puntos) | sin medir | 1 (18): una bajada que termina en el río; la calzada se ve limpia | 0 de 67.426 |
| Jujuy | 1 | sin medir | sin medir | 1 (19): el agua que asoma al lado de la baranda; el tablero se ve limpio | 0 de 2.299 |
| Tucumán | 2 | sin medir | sin medir | 1 (21): el arroyo que pasa por debajo; el tablero se ve limpio | 0 de 6.591 |
| Bariloche | 2 | sin medir | sin medir | 0 | 0 de 7.698 |
| Mendoza, Mar del Plata, Rosario, Tres Arroyos, Trelew | 0 | sin medir | sin medir | sin cruces que mirar | 0 |

El medidor cuenta también 2 m a cada lado de la calzada, por eso marca el agua que de verdad está al costado.

## Los cauces angostos no recibían sol (defecto viejo)

Los triángulos de las cintas de ríos y arroyos miraban para abajo. Con `DoubleSide` three les da vuelta la normal, así que quedaban iluminados desde abajo: el río de Jujuy, casi negro a mediodía. Pasaba ya en
6a2333d2 y en todo cauce que en el mapa es una línea y no un polígono. Prueba: "toda el agua mira para arriba", en `agua-vista.test.js`.

Con sol, los arroyos (`playo`), calibrados para esa luz, quedaban blancos. Ahora toman el color del agua del lugar: la turbia tapa el lecho y la clara lo oscurece apenas. Antes y después en
`survey/cache/agua/cauces-alreves/` y `survey/cache/agua/cauces/` (Jujuy, Salta, Carlos Paz, Luján; Villa La Angostura sólo después).

## Cómo se comprobó

- **Costo del agua**, en ms por cuadro con todo el posproceso (reflejo incluido): diferencia entre prenderla y apagarla, de a pares, mediana de 21. Entre corridas iguales varía unos 0,2 ms, porque la placa la
  usaban varios agentes. El cuadro entero no sirve para comparar: sin agua, el mismo lugar dio entre 2,2 y 6,7 ms. Alta a 1280×720 y Ultra a 1920×1080.

| Lugar | Alta antes | Alta ahora | Ultra antes | Ultra ahora |
|---|---|---|---|---|
| Bariloche | 0,02 / 0,07 | -0,02 / 0,41 | 0,05 / 0,07 | 0,09 / 0,19 |
| Mar del Plata | -0,11 / 0,00 | 0,30 / 0,16 | 0,13 / -0,18 | 0,10 / 0,16 |
| Rosario | 0,04 | 0,16 | -0,19 | 0,15 |

  Las escolleras de Mar del Plata no entran en esa diferencia. `COSTO=1 VIEJO=survey/cache/agua/antes node survey/agua.mjs …` mide el agua de antes.
- **Armado de una tesela con mar** (en node, tesela sintética): 190 a 400 ms en total, repartidos en pasos de 24 a 118 ms según lo cargada que esté la PC. La textura de olas, unos 700 ms una sola vez.
- **Pruebas:** `agua.test.js`, `agua-vista.test.js` (nueva: los cuatro sombreadores tienen todos sus uniforms y varyings, la marca de alfa, el encaje) y `rain.test.js` (nueva). Se comprobó que fallan sacando cada arreglo.
- **Vista:** los once lugares del pedido, los nueve de control y Formosa, Esquel y Viedma. Antes y después, salvo dos: la de Corrientes de antes salió tapada por un error de otro archivo, y en Tigre
  el punto cambió (el primero era una dársena). Noche, atardecer, lluvia y niebla en Mar del Plata, Rosario, Bariloche o Madryn. Alta, Ultra y Baja.
  `survey/errores-shader.mjs` en Ultra, de noche y con lluvia: ningún error del agua.

## Qué falta

- **La estela del auto en un vado no se vio en el juego:** sólo está probada en node. Desde la cámara interior no se ve, y el vado que probé no tenía agua cargada.
- **Un arroyo que entra en un río dibujado como línea** sigue unos metros por encima de él. Ahora casi no se nota, porque son del mismo color.
- **El costo no se volvió a medir** después de los últimos arreglos (puentes, cara de las cintas, color de los arroyos): no agregan lecturas de textura ni mallas.
- **Salinas y ríos de sierra sin mirar.** En Salinas Grandes y Mina Clavero la herramienta no encontró una orilla de más de 2 ha cargada: no hay capturas, ni cambios pensados para ahí.
- **Un color por región, no por lago.** Epuyén, el lago Puelo o un embalse con algas salen del color de su zona. Sería mejor leerlo de la foto satelital de cada cuerpo de agua.
- **Poca luz desde arriba, de noche:** el agua queda casi negra, como el suelo de al lado.
- **La orilla de los lagos andinos** es arena o tierra lisa; las reales son de canto rodado. Falta también el camalote del Paraná.

---

# Agua, segunda vuelta (24 y 25/12)

Archivos nuevos: `src/terreno/agua-lecho.js` (cauces y costas de piedra), `agua-foto.js` (color de cada lago y río; lo escribe `survey/agua-foto.mjs`), `agua-cosas.js` (muelles, botes,
camalotes), `agua-salar.js` y `agua-fuentes.js`. Capturas en `survey/cache/agua2/`: `antes/`, `f1/` a `f4/`, y los ríos en `g0/` (antes), `g3/` y `g4/` (después). Ahí están las
herramientas: `toma.mjs` saca las vistas, `casas-agua.mjs` cuenta edificios en el agua, `borde-fuente.mjs` mide si el murete llega al suelo y `puentes.mjs` si un puente queda tapado.

## Los cuatro defectos

- **Trama en el agua lejana (Bariloche).** Las olas chicas seguían dibujadas donde ya no entran en un píxel. Se apagan antes.
- **Arroyo casi blanco contra la laguna verde (Córdoba).** El arroyo toma el color del agua a la que entra, en los últimos 26 m.
- **Río como un camino de tierra (Jujuy).** Regla para todo río de montaña (`pedregal`: los Andes, su pie y las sierras de Córdoba y San Luis; con más de 0,08 a 0,25 % de caída):
  lecho de hasta 24 m, playo, con el agua en brazos y piedras secas entre ellos. Se angosta a 10 m antes de una calle, un puente, una casa o una vía, y en el borde de la tesela.
  El que corre encajonado entre casas, o se llama canal, cañada, zanja o acequia, no cambia. El arroyo lleva un fondo de canto rodado.
- **Mancha neblinosa (San Martín de los Andes).** El murallón terminaba de un vértice al otro y el agua pasaba de honda a playa de golpe. Ahora se apaga de a poco.

## Qué más salió en los ríos

- **Un río cortado en tramos.** El mapa lo parte debajo de cada puente y cada tramo se nivelaba solo: uno de 98 m quedaba unos 4 m arriba del siguiente, como una losa en el aire (`empalmar`).
- **Un dique de pasto bajo el puente.** El dato de alturas trae el puente como suelo, y cada pedazo de río se aplanaba a una sola altura. Ahora el pedazo de un río de montaña baja con la línea del
  río (`cuesta`, agua.js): en Jujuy, de 1256,7 a 1254,4 m en 100 m, y el agua pasa entera por debajo. Antes y después en cuatro ríos: `rios-antes-despues.jpg`.
- **Cortes rectos donde el lecho entra en otra agua.** Las piedras pasan 4,5 m de la orilla y ahí se pierden (`run.desde` y `run.hasta`).
- **Espuma en todo un tramo por un escalón de 30 cm.** La caída se mide en unos 30 m para cada lado (`caida`, agua-lecho.js) y la espuma va en manchas.
- **Cuñas de pasto que cruzaban el lecho.** La malla del suelo, floja en el campo, salteaba un cauce tan playo. En las celdas con piedras la tolerancia baja a 14 cm.

## Lo pendiente de la vuelta anterior

- **Color por lago y río:** 924 lagos y 284 puntos de río medidos en el Sentinel-2 que ya usa el juego. Se mezcla con el color de la zona según el tamaño: en uno chico el píxel mezcla la orilla.
- **Costa de piedra** en lagos y ríos de la cordillera. Por eso no crecen matas en el lecho.
- **Muelles del mapa** (líneas y polígonos), con botes amarrados, y veleros donde hay una marina. **Camalotes** en el Paraná y el Paraguay, en un tercio de la costa sin murallón.
- **Noche desde arriba:** una luz pareja muy baja, que sigue las olas. **Arroyo que entra a un río de línea:** termina en su agua, a su altura.
- **Fuentes de plaza.** El mapa las trae como un lago cualquiera, y salían como una lámina sobre barro (Neuquén) o con juncos (Córdoba). Se reconocen por la forma: chicas, redondas
  o rectangulares, cerca de una calle asfaltada. Llevan borde de hormigón que sigue el suelo, pedestal en la isla, y terrazas si el terreno cae más de 1 m (Pasaje Juramento, Rosario).
- **Edificios en el agua.** El relleno del satélite no va si entra más de 1 m en el agua o si toca una fuente (`fueraDeLugar`, desencimar.js). Lo que OSM marca sobre el agua se dibuja,
  pero sin local ni cartel al azar (`sobreAgua`, muelles.js y suburb.js).
- **La raya punteada en la rompiente (Mar del Plata).** Entre dos olas el lugar de la textura salta, y la placa leía el nivel más borroso. Va con la pendiente a mano (`textureGrad`).
- **Cielo tapado:** el agua pierde algo más de la mitad del color; bajo la lluvia seguía turquesa.
- **Vado:** la estela y las salpicaduras se ven (`vado4/`); el arroyo se aclaraba en las juntas de las piedras y ya no.
- **Salinas Grandes.** En el mapa no hay agua ahí, sólo un humedal. Donde además la foto es blanca y el piso llano, va la costra de sal en placas, y no se planta nada. Vale para Arizaro y Rincón.
  En Ultra crecía pasto encima: la tesela guarda ahora su cobertura marcada (`tile.marcada`) y `cine-pasto.js` la lee.

## Errores míos en vivo, para no repetirlos

- **21:51 a 21:54 y 21:54 a 22:00:** el juego no armaba el agua, porque guardé de a partes cambios que iban juntos. Desde ahí trabajé en una copia (`obra.mjs`) y pasé todo de una vez.
- **22:00 a 22:24:** costas de piedra que parecían barro partido.
- **Hasta las 23:38:** una franja de arena partía el mar a lo lejos. Le había puesto `polygonOffset` al agua opaca; al ras y pasando 1 km, ese corrimiento es más que los 2 m que la separan
  del fondo. Prueba: "el agua opaca no se corre para atrás". Con y sin, en `franja/`.

## Cómo se comprobó

- **En vivo, 25/12 desde las 11:32:** Jujuy, Obelisco y Escobar cargan sin errores de sombreador. En Jujuy, Cosquín, Salta y Mendoza, ningún puente tapado (`puentes.mjs`, 17 tramos) y ningún vértice de
  orilla suelto junto a lo pavimentado. `calzada.mjs` marca 8 cruces, porque mira hasta 2 m afuera de la calzada y ahora el río llega a los dos lados del puente; en las tomas (`calz-v5/`) no hay agua arriba.
- **Edificios de relleno que tocan agua** (en total / con más de 1 m adentro / en una fuente). Las teselas cargadas no son siempre las mismas, sobre todo en Córdoba:

| Ciudad | Antes | Ahora |
|---|---|---|
| Neuquén | 5 / 3 / 0 | 2 / 0 / 0 |
| Córdoba | 2 / 0 / 1 | 2 / 0 / 0 |
| Rosario | 4 / 2 / 0 | 2 / 0 / 0 |
| San Martín de los Andes | 1 / 0 / 1 | 0 / 0 / 0 |
| Corrientes | 8 / 4 / 0 | 4 / 0 / 0 |
| Tigre | 39 / 19 / 0 | 21 / 1 / 0 |

  El que queda en Tigre entra justo 1 m. Los que OSM marca sobre el agua se dibujan igual (Tigre 14, Corrientes 13, Rosario 2 sobre la fuente), y ninguno lleva ya un local inventado.
- **Costo del agua** (`COSTO=1 node survey/agua.mjs`, prenderla y apagarla, ms por cuadro, cada corrida). Entre corridas iguales varía hasta 0,4 ms, así que sirve de tope y no para comparar centésimas:

| Lugar | Alta, vuelta anterior | Alta ahora | Baja ahora |
|---|---|---|---|
| Bariloche | -0,02 / 0,41 | 0,24 / 0,24 / -0,04 | 0,37 / 0,69 / 0,22 |
| Mar del Plata | 0,30 / 0,16 | 0,09 | 0,24 |
| Rosario | 0,16 | 0,04 / 0,41 / 0,33 | 0,26 / 0,04 / 0,30 |

  En Alta no pasa de los 0,41 de antes; en Rosario puede haber subido algo. De Baja no había medida anterior, y no se ve más barata que Alta: queda para mirar.
  Media y Ultra no se midieron.
- **Juego entero, `ab.mjs`, dos pares, la 01:27 contra ahora** (entran los cambios de todos, no sólo el agua): Bariloche, 44,0 a 47,6 ms de placa por cuadro; Rosario, 37,2 a 32,8. Los dos dentro del ruido.
  En Jujuy la placa dio 57 a 113 ms, pero otra corrida mía estaba al lado: no vale. Lo que no depende de la carga bajó un poco ahí (dibujos -7 %, triángulos -1 %, geometría -4 %).

## Lo que queda

- **Cosas que se ven:** unas rayitas en el agua junto al Puente Necochea (Jujuy, `calz-v5/jujuy-4.jpg`) y un banco de piedras de borde escalonado al norte de la calle Mercedes Sosa (Cosquín, `cosquin-6.jpg`).
- **Horizonte del mar en Mar del Plata:** una línea cortada de un píxel, a varios kilómetros. Ya estaba.
- **La Calera y el río de Salta** en el mapa son canales: la regla los deja afuera y siguen con bordes rectos.
- **Playas del sur** con arena amarilla (Ushuaia); las reales son de canto gris.
- **Salinas Grandes** sin las piletas turquesas: no están en el mapa.
- **Teselas empaquetadas** (`packed`): saltean los filtros de edificios sobre el agua.
