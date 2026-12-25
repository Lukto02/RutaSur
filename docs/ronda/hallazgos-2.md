# Hallazgos del inspector 2 (24 y 25/12): manejando, de noche y con mal tiempo

Todo contra el commit 6a2333d2. Primero las tres listas de cierre; después, el registro con las mediciones. Herramientas y capturas en `survey/cache/inspector2/`.

**Confirmado** = medido, o visto en tres lugares o más. **Visto** = está en una captura de uno o dos. **Sospecha** = no lo comprobé o no sé la causa.
`m1/<lugar>-hojas.jpg` es la secuencia del recorrido (metros, coordenadas, rumbo y km/h en cada cuadro); `m1/<lugar>-saltos.jpg`, el cuadro de antes y el de después de cada cambio brusco.

## Lista 1. Peor que antes

### Abierto

1. **La autopista termina en el vacío a 110 km/h.** Acceso Oeste, -34.6292,-58.6887. Confirmado: la tesela entra a los 106 a 128 s contra 76 a 86 del commit, tres corridas de cada una. `borde/acoeste-ahora2.jpg`. En rendimiento. No sé qué etapa se alargó.
2. **Costo por cuadro en Lomas**, unos 5 ms más (25,0 y 20,3 contra 30,1 y 24,7). Medido dos veces, con la máquina ocupada. En el Obelisco y Córdoba no hay diferencia clara.
3. **Faltan unos 15 m de vereda** en Bariloche, -41.1322,-71.3095, atrás. Visto en 2 de 2 tomas (`repaso/barilago2.jpg`). Causa sin buscar.
4. **Pasto más liso tras el guardarraíl de la RN 2**, -36.3100,-57.7000, costado: perdió las matas sueltas. Visto en 1 (`fin/rn2.jpg`).
5. **Menos arbustos en las laderas de Miranda**, -29.349341,-67.743649 (`fin/miranda.jpg`). Visto en 1. Puede ser a propósito.
6. **Árboles bordó que ahora son marrones** en Bariloche, -41.1326,-71.3075 y Centro Cívico. Visto en 2. Puede ser a propósito.
7. **Una esquina de dos plantas pasó a tapia** en Mendoza, -32.892222,-68.843943 (`huecos/mzaB.jpg`). Conocida.

### Ya arreglado y vuelto a mirar

- **Carteles de locales grises y con pliegues** (según edificios, también persianas, portones y puertas azules). Vuelto a mirar el 25/12 a las 14:35-14:45: El Calafate, Escobar y Mendoza de día, y Escobar a las 22 h, donde además el cartel ya no se prende a manchas como en el commit. `cartel/*.jpg`. @@COLON@@
- **Frentes abiertos en la calle Chile de Mendoza.** Con el `linea.js` final, el lado oeste de los ocho tramos medidos suma 492 m contra 468 del commit, y los cinco tramos que se miden desde los dos puntos de carga dan lo mismo. En el tramo que se había abierto, 178 m contra 214.
- Congelamiento de 20 s con la primera persona, franja de arena en el mar y en el lago, cerros de cartón en Miranda, valle amarillo de Copina, frentes de cuadra en Mar del Plata y cordón a pedazos en Bariloche.

## Lista 2. Defectos de antes (iguales en el commit)

1. **Piso verde brillante en Salta**, -24.7892,-65.4104, todo el frente de la recova. `ctrl/salta.jpg`. **Manchas rosadas y violetas en la peatonal de Córdoba**, -31.419,-64.187, y en Mendoza. `cartel/cordoba.jpg`. Causa confirmada, la misma: `src/mapa/ortho-analysis.js:375` rellena el lugar de los techos borrados con el color de alrededor, y ese color es de copas, sombras o tejas (`orto/rec3.jpg`).
2. **Montañas en plena pampa.** 232 picos falsos del relieve de afuera. Pehuajó -35.835338,-61.950721; San Nicolás -33.3700,-60.2000; +1082 m en -32.9130,-63.8979. `src/terreno/horizon.js`, `profile`, no filtra. Lista en `picos.txt`.
3. **Curvas de montaña en línea quebrada.** Miranda y RP 307, -27.023321,-65.660789. `m1/miranda-hojas.jpg`.
4. **Tránsito sin luces con niebla cerrada y con nieve.** RN 2 y Ushuaia. Leído: las luces dependen sólo de `light.night` (`src/cielo/daylight.js:39`, `src/main.js:405`).
5. **Tirones de 0,3 a 1 s sin sombreador nuevo.** `renderInstances` 608 ms (no sé de qué malla), `BusTesela` 336 ms (`src/calles/bus.js:321`), `ponerAlturas` 137 ms (`src/mapa/tejido.js:84`). En la única corrida comparada, el peor del commit fue mayor (2.833 ms).
6. **Montículos de tierra delante de los locales**, más altos que la vereda: Av. Colón, Córdoba, -31.4125,-64.2067 (`duda/colon.jpg`). Visto en 1, sin causa.
7. **Autos, copas y troncos casi negros** lejos de una luminaria, en los 4 lugares mirados de noche.
8. **Tacuaras como conos lisos.** RP 307, -27.013115,-65.658451. `src/campo/campo.js:804`.
9. **Guardarraíl que cruza la calzada**, Morón -34.631812,-58.611621, rumbo 23 (`otros/viga.jpg`).
10. **Triángulos de pasto delante del muro de piedra**, RP 307 -27.014464,-65.658523.
11. **Nieve que no blanquea** techos de casas, autos ni baldosas (`mal/barinieve.jpg`).
12. **Chebrones y mojones que brillan de noche** sin que les dé un faro (`mal/mirandanoche.jpg`).
13. **Peatonal mojada como un espejo** en Córdoba de noche (`mal/cballuvia.jpg`).
14. **Pasto amarillo saturado** en Zárate, -34.104531,-59.010426 (`duda/zarateam.jpg`). Sospecha: la foto aérea.
15. **Matas sobre el pavimento** del cantero de la RN 2, -36.3226,-57.6958. **Carpas de playa sobre el pasto** en Mar del Plata.
16. **Taxi de la Capital en la RP 307**, Tucumán.

## Lista 3. Ideas y cosas sin confirmar

- Mar del Plata -38.006609,-57.545900: que se lea como jardín, con árboles.
- Contra la foto real: Paraná tiene hormigón rosado; Junín y Río Cuarto, bordes de tierra y pasto alto.
- Luces de los autos según el mal tiempo, y nieve en los techos.
- Sin confirmar: casas invisibles al arrancar en Berazategui, una vez de tres, quizás una edición a medias; un 504 de frente en mi carril en Lomas (-34.760128,-58.398121); la puerta de un camión que cambia de color (Lomas -34.774634,-58.397569); el auto que queda apoyado de costado en Copina.

## No probado

@@NOPROBADO@@

---

# Registro

Lo que sigue está en el orden en que se fue encontrando; donde dice que algo falta o está en curso, vale lo de arriba.

## Regresiones (contra el commit 6a2333d2, misma cámara)

1. **La última fila de cerros sale como un cartón pardo.** Confirmado en la Cuesta de Miranda -29.349341,-67.743649, rumbos 276 y 21 (`otros/miranda.jpg`, "costado" y "atrás"): antes era una sierra celeste y ahora un recorte marrón liso, más oscuro que los cerros de adelante. Causa: `src/terreno/horizon.js` ~300, el factor `[0.6, 1, 1.3][k]`: la capa más lejana es la que más toma el color de la tierra, al revés de lo que hace el aire. Los cerros del medio mejoraron.

2. **El juego se congela unos 20 s la primera vez que aparece una persona**, y otros 6 s con su sombra. Confirmado, 3 de 3 corridas en Miranda -29.3480,-67.7400, rumbo 270, a los ~310 m: 20,2, 20,6 y 20,7 s. En el commit, mismo recorrido, una corrida: 0,77 s. Los programas que aparecen en ese cuadro son "gente" y "gente sombra" (`src/gente/gente-dibujo.js:275` y `:291`); el perfil da ~11 s en `getProgramInfoLog`, dentro del dibujo, y el resto es la lectura de píxeles de mi medidor, que espera a la misma placa. Leído, sin probar: `armar()` agrega las mallas a un grupo que ya está en la escena, así que no pasan por `arrivals` (`main.js:832`), y nadie le pasa el gancho `alCargar` (`main.js:1948`). Es sin caché de shaders: un jugador lo vería la primera vez. Avisado a main a las 22:30. **Arreglado, en comprobación** (tabla de abajo).
3. **Una franja de arena parte el mar y el lago a lo lejos.** Confirmado 2 de 2 lugares de control con agua: Mar del Plata -38.0055,-57.5426 mirando a 61 (22:51 y otra vez a las 23:05) y Bariloche -41.1335,-71.3103 mirando a -6 (22:49). En el commit el agua llega entera al horizonte. `ctrl/mdp.jpg`, `ctrl/bariloche.jpg`, `agua/mdp.jpg`. No es la malla lejana ni las capas pintadas ni `lejana`: apagándolas sigue. Edición en curso en agua: repetir al cierre.
4. **Copina (-31.57,-64.70, rumbo 90): el valle lejano sale amarillo pálido y liso, pegado a una ladera gris.** Antes estaba velado por la bruma y se veía un brillo del lago, que ya no está. `ctrl/copina.jpg`, frente y alto. Causa probable: `src/terreno/horizon.js`, malla lejana hasta 10 km (`VE`) y sus colores. En edición (naturaleza 2). En el mismo lugar se arregló un defecto: las piedras y matas que flotaban.
   La franja, probada en Mar del Plata apagando objetos de a uno (23:36): es la malla de suelo de una tesela, que tapa el agua.
5. **Frentes de cuadra abiertos: faltan casas de relleno.** A 400 m, Mar del Plata pasó de 837 edificios a 721 y Mendoza de 1.221 a 1.158 (Berazategui 2.315 a 2.244; en Escobar, Salta, Córdoba y Bariloche cambian de 1 a 9). Ningún edificio de OSM se perdió: todo lo que falta es relleno de `src/barrios/linea.js` (`cerrarFrentes`), archivo igual al del commit, así que cambió lo que recibe. Sospecha: el recorte de 2,4 m de `src/barrios/suburb.js:679`. Plano: `survey/cache/inspector2/plano.jpg` (rojo, lo que se fue; lo de borde amarillo está, es un error de mi medidor). **Arreglado por edificios** (00:50; las calles llegaban partidas en cada cruce y `linea.js` decidía tramo por tramo). En la calle, tres lugares se ven cerrados como en el commit: `huecos/mdpA.jpg`, `mdpB.jpg`, `mzaA.jpg`. Plano repetido a la 01:14, versión final: Mar del Plata 835 edificios (commit 837), Mendoza 1.319 (1.221), Córdoba 1.555 (1.546); `plano4.jpg`. Mirados en la calle los tres lados que el plano daba por abiertos: Mar del Plata -38.006609,-57.545900 no es regresión: la foto aérea (`survey/cache/edificios/f-a4z.jpg`, la miré) muestra un lote arbolado en esa esquina, y los edificios del commit eran inventados; queda como mejora ponerle árboles, porque hoy se lee como baldío (`huecos/mdpL.jpg`); uno leve, Mendoza -32.892222,-68.843943 (una esquina de dos plantas pasó a tapia, `mzaB.jpg`); el tercero está bien (`mzaC.jpg`).
6. **Cordón-cuneta a pedazos (leve).** Bariloche -41.1335,-71.3103, mirando atrás: arranca en la senda, se corta a los 8 m, sigue un taco suelto de 1 m y desaparece. En el commit no había cordón, así que no molestaba (`ctrl/bariloche-ahora-atras.jpg`).

### El congelamiento con la primera persona, después del arreglo

Un Chromium nuevo por corrida (sin caché de sombreadores), sin lectura de píxeles, Alta, 14 h. "Programas": los que se compilaron manejando.

| Corrida | Gente dibujada, máximo | Peor cuadro | Alrededor de la primera persona | Más de 150 ms | Programas |
|---|---|---|---|---|---|
| Miranda 1 (antes 20 s) | 1 | 533 ms, después de que mi medidor corrió el auto | 67 ms | 18 | 2, ninguno en un cuadro lento |
| Miranda 2 | 1 | 333 ms | 67 ms | 9 | 1, a los 2 m |
| Lomas 1 (antes 6,1 s) | 28 | 100 ms | 50 ms | 0 | 0 |
| Lomas 2 | 27 | 1.700 ms (el auto quedó trabado contra un poste: no cuenta) | 400 ms | 17 | 4, de calcomanías y veredas |
| Caballito 1 (antes 3,2 s) | 22 | 1.600 ms a los 466 m, sin programa nuevo | 100 ms | 11 | 0 |
| Caballito 2 | 27 | 417 ms | 50 ms | 6 | 0 |
| Chilecito 1 (-29.1640,-67.4960) | 24 | 567 ms, sin programa nuevo | 33 ms | 20 | 1 |
| Chilecito 2 | 27 | 1.233 ms, sin programa nuevo | 200 ms | 21 | 1 |
| Lomas, Baja, 1 y 2 | 22 y 22 | 400 y 1.167 ms, sin programa nuevo | 33 y 34 ms | 5 y 16 | 1 |
| Lomas, Muy baja, 1 y 2 | 0: ese perfil no dibuja gente | 817 y 217 ms | no aplica | 6 y 4 | 1 |
| Lomas, de día a noche andando, 1 y 2 | 33 y 38 | 483 y 1.100 ms (el de 1.100: calcomanías y veredas, a los 34 m, antes del cambio) | 67 y 100 ms | 11 y 26 | 24 y 25 |

**Cambiar de perfil andando** (Alta, Media a los 80 m, Baja a los 300, Muy baja a los 500, Alta a los 700; Lomas, dos corridas): un tirón de 1.650 y 1.883 ms en el que vuelven a compilarse la gente, su sombra y el suelo. Pasa al cambiar la opción a mano, no manejando. No lo medí en el commit, así que no sé si es nuevo.
**De día a noche** (hora de 19 a 21,5 en unos 20 s): peor cuadro de 250 y 450 ms en los 900 siguientes. Sin congelamiento.

**Los tirones que quedan no son de sombreadores, y son menores que en el commit.** Caballito, 600 m con perfil, una corrida de cada versión, CPU al 85-100 %: el commit se traba 2.833 ms a los 162 m (armar la tesela: `terreno/relieve.js` y `calles/bus.js`) y ahora el peor es de 617 ms. Lo que más pesa ahora: un `renderInstances` de 608 ms a los 244 m (un dibujo instanciado sin programa nuevo; no sé de qué malla), `BusTesela` 336 ms de un tirón (`calles/bus.js:321`) y `ponerAlturas` 137 ms (`mapa/tejido.js:84`).

### Los nueve de control, de día y quietos (22:41 a 23:01, `survey/cache/inspector2/ctrl/`)

| Lugar | Contra el commit |
|---|---|
| Obelisco | Mejor: semáforos amarillos, sendas, flechas, copas, nubes. Nada peor. |
| Escobar | Mejor: vereda con baldosas, cordón-cuneta, columna de luz, techos. Nada peor. |
| Córdoba | Mejor: ventanas, balcones, techos. Queda de antes el piso peatonal con manchas rosadas. |
| Mendoza | Mejor: la plaza ya no es un viñedo. Peor: se fue la casa de relleno de la esquina con Chile, donde la foto real tiene un edificio. |
| Bariloche | Mejor las copas y los postes. Peor: franja en el lago y cordón a pedazos. |
| Mar del Plata | Mejor: flechas, sendas, pinos, espuma. Peor: franja de arena en el mar. |
| Salta | Mejor: plaza con caminos, vidrieras, veredas. Queda de antes el piso verde brillante frente a la recova. |
| RN 2 | Mejor: pastizal, nubes. Nada peor. |
| Copina | Se fueron las piedras flotantes. Peor: el valle lejano. |

## Calles y terreno

1. **Montañas en plena pampa. De antes de la ronda.** Confirmado y medido. En Pehuajó -35.835338,-61.950721, rumbo 239, hay un cerro en el horizonte (`otros/pehuajo.jpg`, igual antes y ahora); en San Nicolás -33.3700,-60.2000, rumbo 40, una aguja gris (`otros/sannicolas.jpg`, arriba del auto blanco). El relieve de afuera (Terrarium, zoom 9) trae puntos sueltos disparatados y `src/terreno/horizon.js` (`profile`) toma el más alto de cada rumbo sin filtrar. Entre -31 y -39 de latitud y -65 y -57 de longitud hay **232 puntos aislados de más de 50 m** sobre terreno llano, casi todos de un solo píxel: +1082 m en -32.9130,-63.8979, +981 en -33.3087,-60.1927, +786 en -33.2651,-60.0389, +775 en -35.3499,-63.7715. Lista: `picos.txt`. Arreglo probable: descartar el píxel que sobresale de todos sus vecinos a 6 píxeles cuando esos vecinos son parejos.
2. **Las curvas de montaña son una línea quebrada.** De antes. La doble amarilla, la línea blanca y el borde del asfalto hacen un codo en cada vértice: Miranda (`m1/miranda-hojas.jpg`, cuadros 1, 3, 4, 5, 11 y 13) y RP 307 a Tafí -27.023321,-65.660789, -27.020495,-65.655607 (`m1/rp307-hojas.jpg`, 1, 3 y 9). Es lo que más se nota manejando en la montaña.
3. **Triángulos de pasto que asoman delante del muro de piedra:** RP 307 -27.014464,-65.658523 y -27.020495,-65.655607 (`m1/rp307-saltos.jpg`, 3 y 5). Visto en 1 ruta, 4 cuadros.
4. **Un guardarraíl cruza la calzada al ras**, como una viga negra, al pie del puente de Pte. Derqui, Morón -34.631812,-58.611621, rumbo 23 (`otros/viga.jpg`). De antes. Visto en 1.

## Plantas

1. **Tacuaras como un cono liso de seis metros**, de un verde amarillento, con la textura estirada: RP 307 -27.013115,-65.658451 y -27.022664,-65.657354 (`m1/rp307/salto04-0.jpg`). Causa: `src/campo/campo.js:804`, una sola mata estirada a 3,5 × 6 m. Visto en 1 ruta, 5 cuadros. Falta ver si salen igual en Misiones.

## Tránsito

1. **Taxi negro y amarillo de la Capital en la RP 307, Tucumán** -27.024228,-65.662374 (`m1/rp307-saltos.jpg`, 2). Con el que vio el primer inspector cerca de Rosario, van 2.

## Para volver a mirar

- **Casas invisibles al arrancar, una vez de tres.** Berazategui -34.755218,-58.215624, a las 21:41: pintadas, tanques, chimeneas y cajones flotando donde van las casas, y sombras rectangulares sin auto en la calzada, unos 100 m (`m1/berazategui-hojas.jpg`). En esa corrida hubo además un error: `Cannot read properties of undefined (reading '0')` en `seguir`, `src/calles/giros.js:207`. **No se repitió:** quieto (`otros/beraza.jpg`) y manejando otra vez (`perfil/beraza2-hojas.jpg`, 0 celdas escondidas en 274 muestras) salió bien. Pudo ser una edición a medias.
- Lomas -34.774634,-58.397569: la puerta trasera de un camión pasa de gris oscuro a gris claro de un cuadro al otro (`m1/lomas-saltos.jpg`, 4).


## Noche (22 h, despejado; antes contra ahora en `survey/cache/inspector2/noche/`)

Mirados: Obelisco, Mendoza, Escobar, RN 2. Ninguna regresión de luz: ventanas, faros y luminarias dan igual que en el commit. Mejor que antes: sendas, cordones, copas y nubes.

- **Carteles y persianas que se prenden con el color de una ventana, a manchas.** Escobar -34.3496,-58.7932, costado (`noche/escobar-ahora-costado.jpg`): el cartel de la farmacia sale cubierto de un moteado crema con las letras negras; los locales de la otra vista, con franjas blancas verticales. Defecto viejo, igual en el commit. Causa probable (leída): `glassN` en `src/barrios/walls.js:147` toma por vidrio cualquier píxel oscuro y apenas azulado de la textura, y también lo son la sombra de las letras y las ranuras de la persiana. En 1 de 4 lugares se lee mal; franjas en 2 de 4 (Escobar, Mendoza).
- **Autos, copas y troncos casi negros lejos de una luminaria.** En los 4 lugares. Un taxi con el foco al lado se ve como silueta (Obelisco, vista de atrás). Defecto viejo.

## Defectos viejos vistos en los lugares de control (iguales en el commit)

- **Piso verde brillante, con corte recto, en vez de vereda:** Salta -24.7892,-65.4104, todo el frente de la recova sobre Mitre (`ctrl/salta.jpg`, tres vistas). Parece agua. Es el más feo de los nueve. **Causa confirmada** bajando la imagen que el juego apoya en el piso (`orto/salta.jpg`, `orto/rec3.jpg`; el relleno es `src/mapa/ortho-analysis.js:375`): entre la vereda y los edificios se ve la foto aérea, y ahí la foto ya es verde agua. Es el color de las copas y las sombras, estirado al rellenar el lugar de las casas borradas.
- **Piso peatonal con manchas rosadas y violetas de acuarela:** Córdoba -31.419,-64.187 y Mendoza (baldío de la esquina). `ctrl/cordoba.jpg`. **Misma causa, confirmada** (`orto/rec3.jpg`, derecha): al borrar los techos de la foto, el rojo de las tejas y membranas que queda en el borde se estira sobre la peatonal.

## Repaso de lo que corrigió naturaleza 2 (02:21-02:31, `repaso/`)

- **Cuesta de Miranda** (-29.349341,-67.743649): corregido. Los cerros del fondo tienen relieve y color, mejor que en el commit, donde eran siluetas celestes. También se fue el corte recto del pasto en la banquina. Siguen los codos de la curva (viejo).
- **Mar del Plata** (-38.0055,-57.5426 mirando a 61): corregido, el agua llega entera al horizonte.
- **Copina** (-31.57,-64.70, cuatro vistas, despejado): corregido. Se fueron el amarillo y las piedras y matas que flotaban en el commit. Los brillos celestes del commit detrás de las lomas eran cielo por un hueco entre teselas y relieve (lo revisó naturaleza 2 en el mapa), no un lago: no es pérdida.
- **Bariloche**: el cordón-cuneta sale entero en el Centro Cívico, y desde la costanera (-41.1322,-71.3095) el lago llega entero al horizonte (`repaso/barilago.jpg`).

## Los nueve de control, manejando (antes y ahora por el mismo camino)

| Lugar | Ahora contra el commit | Peor cuadro ahora / commit |
|---|---|---|
| Obelisco, 1 km por 9 de Julio | Mejor: semáforos amarillos, sendas y flechas donde no había. Nada aparece de golpe. | 933 / 867 ms, sin programa nuevo |
| Córdoba, 1 km (bulevar San Juan) | Mejor: al cruzar La Cañada el auto ya no salta ni queda debajo del piso (en el commit, golpes de 2,9 m/s a los 465 y 475 m y un cuadro negro). | 1.583 / 1.717 ms, sin programa nuevo |
| RN 2 | Igual. Los choques son míos: el rumbo 180 cae en la mano contraria. | 800 / 1.667 ms, sin programa nuevo |
| Copina, 500 m a campo traviesa | Mejor: el valle se lee y las piedras apoyan. | 617 / 1.017 ms |
| Mar del Plata, 1 km | Mejor: flechas, sendas, el mar entero. En el cruce cada versión siguió por otra calle, así que los tiempos no se comparan. | 2.167 / 1.133 ms, sin programa nuevo |
| Bariloche, 0,4 a 1 km | Mejor: cordones completos y vidrieras. La primera corrida cayó en el rato del sombreador roto (03:07 a 03:13) y la repetí. | 817 / 1.083 ms |
| Escobar, 1 km | Mejor: cordones-cuneta, vidrieras y copas. Nada salta. | 2.467 / 2.567 ms, en el paso a nivel |
| Salta, 1 km por la calle de la catedral | Mejor: hormigón con juntas, vidrieras, sendas. | 2.083 / 1.000 ms, sin programa nuevo |
| Mendoza, 1 km por la calle Chile | **Peor en un tramo, confirmado el 25/12 a las 11:39.** Lado oeste, de -32.88598,-68.84488 a -32.88386,-68.84433: el frente construido pasa de 80/65/69 m a 5/15/27 (tramos de 80 m) y queda terreno abierto. Más al sur (-32.88739 a -32.88668) depende de dónde se carga: 62 m o 16 m; en el commit, 39 o 63. El total de la zona sube, 1.174 a 1.244 edificios. Causa probable, sin probar: el umbral de `continuo()` (`src/barrios/linea.js:177`). `huecos/mzaE.jpg`, `plano5.jpg`. | 1.717 / 1.567 ms |

**El costo por cuadro subió poco o nada en el centro, y alrededor de un 20 % en Lomas.** En los recorridos la mediana daba 50 ms ahora contra 33 en el commit y parecía mucho peor. Lo repetí quieto, sin leer píxeles y alternando versiones, dos vueltas (`cuadro.mjs`, 960 × 540, Alta, ms por cuadro):

| | Commit | Ahora |
|---|---|---|
| Obelisco | 26,4 y 42,9 | 38,1 y 21,6 (se da vuelta: es ruido) |
| Córdoba | 19,6 y 22,1 | 21,5 y 21,6 |
| Lomas | 25,0 y 20,3 | 30,1 y 24,7 (sube en las dos) |

La máquina estaba con otros procesos (procesador entre 52 y 85 %). Casi todo el tiempo es de procesador, no de placa. La mediana sale 16,7 ms en 10 de 12.

## Diferencias chicas vistas en la costanera de Bariloche (dos tomas en cada lugar, `repaso/barilago2.jpg` y `barilago3.jpg`)

- **Falta un tramo corto de vereda y cordón** en -41.1322,-71.3095 (Avenida 12 de Octubre, lado del lago, atrás del auto y visto de arriba): el commit tiene unos 15 m de vereda con cordón antes de la lomada; ahora la calzada toca el pasto. Es leve, porque de los dos lados tampoco había vereda. Visto en 2 de 2 tomas. No busqué la causa.
- **Los árboles colorados ahora son marrones,** como secos: -41.1326,-71.3075 y Centro Cívico. En el commit eran bordó. Puede ser a propósito; que lo mire naturaleza.


## Pasada final de los nueve de control, quietos (25/12, 11:40 a 12:03, `fin/`)

Obelisco, Escobar, Córdoba, Mendoza, Bariloche, Mar del Plata, Salta, RN 2 y Copina, más la Cuesta de Miranda; frente, atrás, costado y desde arriba, contra 6a2333d2.

- **Ninguno quedó peor en su conjunto.** Mejor en todos: cordón-cuneta, sendas, flechas, semáforos amarillos, copas, vidrieras, techos con cosas, fondo de cerros en Copina y Miranda, y el cardón y las piedras que flotaban.
- Siguen igual que en el commit: piso verde de Salta, manchas rosadas de Córdoba y Mendoza, esquina de la línea blanca en las curvas de Miranda.
- Diferencias chicas, a decidir: en la RN 2 (-36.3100,-57.7000, costado) el pasto del otro lado del guardarraíl perdió las matas sueltas y el grano, y queda más liso y borroso (`fin/rn2.jpg`). En Miranda hay menos arbustos en las laderas (`fin/miranda.jpg`).
- Descartado: la mancha blanca de Bariloche (-41.1332,-71.3098) es la foto aérea en la ladera y está en las dos versiones (`zoom/bariloche.jpg`).

## Lluvia, niebla y nieve (`mal/`)

- Córdoba con lluvia de noche, Obelisco con lluvia, RN 2 con niebla, Bariloche y Ushuaia con nieve: **ninguna regresión**. Mejor: el Obelisco con lluvia ya no pierde el fondo en bruma y los árboles de invierno están pelados.
- De antes, igual en el commit: **con niebla cerrada y con nieve el tránsito va sin luces** (RN 2 -36.3100,-57.7000 a las 8 h; Ushuaia -54.8060,-68.3080 a las 16 h, casi de noche). `mal/rn2niebla.jpg`, `mal/ushnieve.jpg`.
- De antes: con nieve, los techos de casas y autos y las baldosas de la plaza quedan sin nada blanco mientras el pasto y la calle están tapados (`mal/barinieve.jpg`).
- De antes: la calle peatonal de Córdoba refleja ventanas de noche con lluvia como un espejo (`mal/cballuvia.jpg`), y las paredes sin ventana prendida quedan casi negras.
- Atardecer en Mar del Plata y Salta: mejor, el cielo ya no es violeta. Lomas, Miranda y Obelisco de noche, Tafí con niebla y Copina nublado: ninguna regresión; en Copina nublado el valle ya no es una sábana blanca (`mal/copinanub.jpg`).
- De antes: los chebrones y mojones brillan de noche aunque no les dé ningún faro, también los que quedan atrás del auto y a 300 m (`mal/mirandanoche.jpg`).

## Peor que antes, encontrado el 25/12

1. **Carteles de los locales sin color, grises y con pliegues.** Farmacia, Peluquería, Librería, Indumentaria. El Calafate -50.337978,-72.263863 y Escobar -34.3496,-58.7932 al costado; también Mendoza y Córdoba (4 ciudades). `zoom-carteles.jpg`. **Causa, leída en el código:** `src/barrios/walls.js:107` toma por vidrio lo que tiene más azul que rojo, y la franja 19 (carteles) no está en la lista `local` que no lleva cortinas. Pasado a edificios.
2. **Mendoza, calle Chile, lado oeste sin frentes.** Arreglado por edificios a las 12:23: 69/65/58 m contra 80/65/69 del commit.

## Recorridos del 25/12 (`m1/`)

- Costa de Mar del Plata 2,5 km, Areco 2 km, Av. Colón de Córdoba 2,5 km, Acceso Oeste 3 km: nada aparece de golpe a la vista salvo lo que sigue. Ninguna casa a menos de 130 m sin armar en ninguno.
- Iguazú (-25.6500,-54.5400), Zárate, Maquinchao y Saavedra no completaron la distancia: mi conductor cayó fuera de la ruta o quedó trabado. No valen como recorrido.
- **Acceso Oeste a 110 km/h: la autopista termina en un campo liso** en -34.6292,-58.6887, a los 2,7 km, con el tránsito parado en el borde, hasta que entra la tesela siguiente. `m1/acoeste2-saltos.jpg`, primera fila. Comparado con el commit: abajo y en la lista 1.

## Azar (`azar/`, con foto real)

- El Calafate, Junín, Puerto Madryn, Paraná y Río Cuarto: ninguna regresión fuera de los carteles.
- De antes: **pasto amarillo saturado** en la costanera de Zárate (-34.104531,-59.010426), en las dos versiones (`duda/zarateam.jpg`). Sospecha: el color de la foto aérea.
- Contra la foto: en Paraná la ruta real es de hormigón rosado y acá es asfalto; en Junín y Río Cuarto los bordes son de tierra y pasto alto, y acá césped parejo. Ideas, no regresiones.

### Acceso Oeste, tres corridas alternadas por versión (25/12, 14:03 a 14:27)

Segundos desde que arranca hasta que entra la tesela 5520,9873, a 110 km/h desde -34.6330,-58.6600: commit 85,5 / 85,5 / 75,5; ahora 106,1 / 110,3 / 127,6. El borde está a 2,7 km. En el commit la tesela le gana al auto por unos 20 s; ahora entró 5,3 s tarde en la única corrida que llegó, y en las otras dos el auto quedó parado antes (2251 y 2687 m). **Peor que antes, confirmado.** Pasado a rendimiento. No se midió qué etapa se alargó. `borde/`, `borde3.mjs`.
