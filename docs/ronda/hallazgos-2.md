# Hallazgos del inspector 2 (24/12): manejando, de noche y con mal tiempo

**En curso.** Hasta ahora: 7 recorridos (Caballito, Lomas de Zamora, Morón, Berazategui, Pehuajó, Cuesta de Miranda, RP 307). Herramientas y capturas en `survey/cache/inspector2/`.

**Confirmado** = medido, o visto en tres lugares o más. **Visto** = está en una captura de uno o dos. **Sospecha** = no lo comprobé o no sé la causa.
`m1/<lugar>-hojas.jpg` es la secuencia del recorrido (metros, coordenadas, rumbo y km/h en cada cuadro); `m1/<lugar>-saltos.jpg`, el cuadro de antes y el de después de cada cambio brusco.

## Regresiones (contra el commit 6a2333d2, misma cámara)

1. **La última fila de cerros sale como un cartón pardo.** Confirmado en la Cuesta de Miranda -29.349341,-67.743649, rumbos 276 y 21 (`otros/miranda.jpg`, "costado" y "atrás"): antes era una sierra celeste y ahora un recorte marrón liso, más oscuro que los cerros de adelante. Causa: `src/terreno/horizon.js` ~300, el factor `[0.6, 1, 1.3][k]`: la capa más lejana es la que más toma el color de la tierra, al revés de lo que hace el aire. Los cerros del medio mejoraron.

2. **El juego se congela unos 20 s la primera vez que aparece una persona**, y otros 6 s con su sombra. Confirmado, 3 de 3 corridas en Miranda -29.3480,-67.7400, rumbo 270, a los ~310 m: 20,2, 20,6 y 20,7 s. En el commit, mismo recorrido, una corrida: 0,77 s. Los programas que aparecen en ese cuadro son "gente" y "gente sombra" (`src/gente/gente-dibujo.js:275` y `:291`); el perfil da ~11 s en `getProgramInfoLog`, dentro del dibujo, y el resto es la lectura de píxeles de mi medidor, que espera a la misma placa. Leído, sin probar: `armar()` agrega las mallas a un grupo que ya está en la escena, así que no pasan por `arrivals` (`main.js:832`), y nadie le pasa el gancho `alCargar` (`main.js:1948`). Es sin caché de shaders: un jugador lo vería la primera vez. Avisado a main a las 22:30. **Arreglado, en comprobación** (tabla de abajo).
3. **Una franja de arena parte el mar y el lago a lo lejos.** Confirmado 2 de 2 lugares de control con agua: Mar del Plata -38.0055,-57.5426 mirando a 61 (22:51 y otra vez a las 23:05) y Bariloche -41.1335,-71.3103 mirando a -6 (22:49). En el commit el agua llega entera al horizonte. `ctrl/mdp.jpg`, `ctrl/bariloche.jpg`, `agua/mdp.jpg`. No es la malla lejana ni las capas pintadas ni `lejana`: apagándolas sigue. Edición en curso en agua: repetir al cierre.
4. **Copina (-31.57,-64.70, rumbo 90): el valle lejano sale amarillo pálido y liso, pegado a una ladera gris.** Antes estaba velado por la bruma y se veía un brillo del lago, que ya no está. `ctrl/copina.jpg`, frente y alto. Causa probable: `src/terreno/horizon.js`, malla lejana hasta 10 km (`VE`) y sus colores. En edición (naturaleza 2). En el mismo lugar se arregló un defecto: las piedras y matas que flotaban.
   La franja, probada en Mar del Plata apagando objetos de a uno (23:36): es la malla de suelo de una tesela, que tapa el agua.
5. **Frentes de cuadra abiertos: faltan casas de relleno.** A 400 m, Mar del Plata pasó de 837 edificios a 721 y Mendoza de 1.221 a 1.158 (Berazategui 2.315 a 2.244; en Escobar, Salta, Córdoba y Bariloche cambian de 1 a 9). Ningún edificio de OSM se perdió: todo lo que falta es relleno de `src/barrios/linea.js` (`cerrarFrentes`), archivo igual al del commit, así que cambió lo que recibe. Sospecha: el recorte de 2,4 m de `src/barrios/suburb.js:679`. Plano: `survey/cache/inspector2/plano.jpg` (rojo, lo que se fue; lo de borde amarillo está, es un error de mi medidor). **Arreglado por edificios** (00:50; las calles llegaban partidas en cada cruce y `linea.js` decidía tramo por tramo). En la calle, tres lugares se ven cerrados como en el commit: `huecos/mdpA.jpg`, `mdpB.jpg`, `mzaA.jpg`. Plano repetido a la 01:14, versión final: Mar del Plata 835 edificios (commit 837), Mendoza 1.319 (1.221), Córdoba 1.555 (1.546); `plano4.jpg`. Mirados en la calle los tres lados que el plano daba por abiertos: **uno sigue peor**, Mar del Plata -38.006609,-57.545900 (Almirante Brown: donde había edificios con locales hay reja y pasto abierto, `huecos/mdpL.jpg`); uno leve, Mendoza -32.892222,-68.843943 (una esquina de dos plantas pasó a tapia, `mzaB.jpg`); el tercero está bien (`mzaC.jpg`).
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

- **Piso verde brillante, con corte recto, en vez de vereda:** Salta -24.7892,-65.4104, todo el frente de la recova sobre Mitre (`ctrl/salta.jpg`, tres vistas). Parece agua. Es el más feo de los nueve.
- **Piso peatonal con manchas rosadas y violetas de acuarela:** Córdoba -31.419,-64.187 y Mendoza (baldío de la esquina). `ctrl/cordoba.jpg`.
- **El escudo de Volkswagen se lee en el portón de los estacionados:** Mar del Plata -38.004393,-57.544218 (`huecos/mdpA.jpg`, frente). También está en el commit. La regla de la ronda es sin marcas ni logos reales.
