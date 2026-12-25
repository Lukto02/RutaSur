# Suelo: cambios de material sin corte de tijera (ronda del 24/12)

Pedido del dueño: "falta mas blending en los cambios de textura de suelo no? Se ve muy duro como cambian".
**Orden:** primero la garita de la RN 2, con antes y después para mostrarle; con su visto bueno, todo el inventario.

## Inventario: qué se toca con qué y quién lo dibuja
| Par | Malla y código | Qué pasaba al empezar |
|---|---|---|
| Playa de garita, puesto, altar y parador contra pasto | `playa`, rutas-vida.js; material liso `pintado()` | Polígono de borde recto con puntas, sin textura. **El peor de cerca** |
| Camino de tierra o ripio contra pasto | `B.tierra`, `tierraMat` (world.js) | Se deshilacha con `discard`, a manchones duros |
| Zanja de calle de tierra contra campo | `B.verges`, cuneta-tierra.js | Igual, y del lado del campo queda una raya (RP 65) |
| Banquina y talud contra campo | roadside.js, borde-ruta.js | `discard`; donde la tira empieza o termina, corte derecho a lo ancho. Sin talud (montaña), borde recto |
| Asfalto de ruta contra banquina | `B.borde`, rutas-detalle.js | Mordidas con `discard`. Se ve bien |
| Manto de pasto de OSM contra suelo | `cover`, `coverMat`, borde-manto.js | **El peor de lejos** (RN 2, RP 36): otro verde y borde dentado. Diagonal recta, ver abajo |
| Pasto, tierra y roca en laderas | el sombreador del suelo (world.js) | Mezcla con ruido, pero la pendiente sale de la normal por vértice: en un corte de RP 65 (rumbos 180 a 270) se ven triángulos grandes en zigzag (aviso de naturaleza 2) |
| Arena contra pasto | el sombreador del suelo, `vOrilla` | Mezcla propia; la orilla es de "agua 2" |
| Balasto contra pasto | rail.js, lote `grass` | Cinta de 3,4 m de borde recto. Falta mirarlo en el juego |
| Estaciones, plazas de pueblo, cultivos, predio de aeropuerto | fuel.js, pueblos-kit.js, campo/, aeropuertos/ | Falta mirarlos en el juego |
| Cordón, vereda, hormigón, cantero, cancha | varios | Nítidos en la realidad: no se tocan |

**El corte recto de la RP 36:** no era el manto ni los polígonos del mapa: era la foto satelital en el límite entre dos teselas. Resuelto (paso 6).

## La regla común (`src/terreno/mezcla-suelo.js`)
- Cada vértice lleva los metros al borde y el sombreador saca cuánto tapa. La línea entra y sale con ruido a tres escalas y, en la franja, manda la altura del grano: el pasto
  alto asoma entre la tierra. Vale 0 justo en el borde de la malla y 1 adentro.
- La malla se mezcla de verdad sobre lo que tiene abajo, así que el color del borde es siempre el de lo que hay del otro lado. Con `discard` el borde era duro a nivel de píxel.
- No escribe profundidad (en un cruce, la franja de un camino taparía el medio del otro) y no toca el alfa de la escena, que el agua usa de marca.

- Orden de dibujo (`ORDEN`), de abajo hacia arriba: manto, banquina, zanja, tierra, borde del asfalto.

## En `src/` (visto bueno del dueño para la garita: "Me gusta mas como quedo el suelo de la garita ahora")
1. **Playa de garita, puesto, altar y parador**: `playa` (rutas-vida.js) lleva los metros al borde. Lámina: `survey/cache/suelo/garita-antes-despues.jpg`.
2. **Banquina y talud**: roadside.js y borde-ruta.js; también se afinan a lo largo, donde una tira empieza o termina. `banquina-antes-despues.jpg`.
3. **Manto de pasto del mapa**: borde-manto.js. En el campo se apoya en la malla del suelo también en el llano (antes el suelo asomaba en triángulos: la línea negra de
   la garita) y dos polígonos que comparten un lado no se deshacen ahí. `manto-antes-despues.jpg`.
4. **Borde del asfalto**: rutas-detalle.js. Mordido, con una película de tierra que se afina y piedritas de 5 a 15 mm; la línea blanca, entera. Más suave con banquina
   pavimentada (uv.y 1,08).
5. **Ultra**: cine-pasto.js decide por altura qué piso manda; ahora lo mezclado cuenta según su orden (crecía pasto sobre el talud, en parches rectos).

6. **Costura entre teselas**: `coser` (src/terreno/costura-foto.js) promedia el borde de la foto con el de la vecina. Era el corte recto de color de la RP 36.
7. **Caminos de tierra y ripio, vías y pasto de aeropuerto**: `tierraMat`, el lote `balasto` (rail.js) y `pastoAero`, con la regla común.
8. **Zanja de los caminos de tierra**: nunca se mezclaba en los biomas de banquina verde (casi todos). El sombreador elegía la rama del pasto por color antes de
   llegar a la de la zanja. Era la franja recta a los lados del camino (Rosario-Córdoba) y los triángulos de la RP 65. Una condición en roadMat.
9. **Pie de los terraplenes**: el lote `faldas` (bridges.js), una franja de 4 m en el campo y 2 m en el pueblo que se deshace sobre el suelo.
10. **Pasto corto** de banquina y pisado: oliva en vez de verde azulado.
11. **Orilla**: el pasto entra en la arena a matas. San Martín de los Andes y Playa Bonita: `survey/cache/suelo/cmp-orilla.jpg`.
12. **Laderas**: el paso de pasto a tierra se corre unos metros con ruido. El zigzag del relieve mismo (geometría, relieve.js) no se tocó.
13. **Oclusión en Ultra**: no cuenta las láminas de pasto como paredes (viento.js las marca, cine-post.js lee la marca). Al pie de cada mata salía un trazo negro.

Pruebas: mezcla-suelo, borde-manto, costura-foto, cuneta-tierra, bridges, rutas-detalle, roadside-tile, viento.

**Los reemplazos por texto.** coverMat y tierraMat se arman reemplazando textos exactos de roadMat. El 25/12, de 03:07 a 03:13, un cambio en roadMat dejó el manto sin
compilar en src/ (error de este agente, lo vio agua 2). Ahora `avisa` escribe un error en la consola si no encuentra el texto, y mezcla-suelo.test.js recorre los
reemplazos de los cuatro materiales derivados.

## Costo
**Placa** (`placa-fija.mjs`, Alta, toda la ronda contra `6a2333d2`, no sólo el suelo): RN 2, de 0,90 a 1,13 ms por cuadro; Escobar, de 2,97 a 3,83 ms (medianas).
Los triángulos del cuadro bajaron (2,30 a 1,79 M en Escobar). La parte del suelo sola no se pudo separar: `tri.mjs` cuenta lo cargado, que cambia con las teselas y los bloques.

**Armar teselas** (`survey/cache/suelo/mide.mjs`, cronómetros adentro del código, sin dibujar; suma de lo cargado):

| | teselas | zanjas | manto (paños, grilla, calles) | borde y arrastre | costura | toda la carga |
|---|---|---|---|---|---|---|
| RN 2 (mediana de 3) | 4 | 0,47 s | 0,72 s | 0,02 s | 2 ms | 27,7 s |
| Escobar (1 vez) | 4 | 0,79 s | 0,51 s | 0,02 s | 2 ms | 45,7 s |
| Córdoba (1 vez) | 2 | 0,02 s | 1,38 s | 0 | 1 ms | 37,6 s |

- En la RN 2, descontado lo que el manto ya costaba, suma cerca de 1,2 s: 4 % de la carga. El total con y sin lo del suelo cambia de signo entre rondas; el ruido es mayor.
- Las zanjas ya existían en `6a2333d2`, con diez fajas; ese costo viejo no se midió, así que el aumento de verdad es menor.
- En la ciudad ya no se mide la distancia al borde (borde-manto.js). En Córdoba los paños bajaron de 1,57 a 1,05 s, en corridas distintas: el orden vale, el número no.
- Reusar el corte entre dos tramos de zanja se probó y se sacó: 7 %, dentro del ruido.

## Vuelta final (25/12)
Los nueve lugares de control y Resistencia, Trelew y Río Gallegos: Alta con sol, lluvia, de noche y desde arriba; Ultra y Baja de día. Ningún error de sombreador.
Hoja contra `6a2333d2`: `survey/cache/suelo/hoja-final.jpg` (garita, RP 65, RP 36, camino junto a la Rosario-Córdoba, San Martín de los Andes, Río Gallegos).

## Queda
- **Centro de Córdoba**: una mancha bordó y blanca con un corte recto en el suelo. Está en la foto aérea (techo y sombra de un edificio) y era igual antes de la ronda. Llevar
  lo violeta a gris casi no se notó y no se pasó. Haría falta tapar con vereda lo que la foto muestra de un edificio corrido.
- **Uspallata**: igual que antes; ahí el cambio de tierra a pasto viene de la foto y ya era suave.
- **Pasto corto** frío al lado del alto: es el color de la foto satelital. Dos tonos más cálidos, probados y descartados.
- **Laderas**: el zigzag del relieve mismo (relieve.js).
- **Escobar, Ultra**: a los 6 s de cargar todavía falta el dibujo de la vereda y le crece pasto encima; a los 40 s está entera y sin pasto (`cmp-esc.jpg`).
- **Baja, RN 2**: una línea recta de luz sobre el agua, a la derecha de `fin-baja/rn2-auto.jpg`. Parece el fin de la sombra; no se investigó.

## Aprendido
- Un ImageBitmap se sube a la placa sin dar vuelta y un canvas se da vuelta: al pasar la foto a canvas hay que poner `flipY = false`.
- Para tirar las caras vistas desde abajo se usan derivadas y no la normal: hay tiras con triángulos al revés.
- Antes de una serie larga de tomas o medidas, congelar `src/` primero (`ab.mjs congelar`); otro agente puede estar cambiando el mismo archivo.
