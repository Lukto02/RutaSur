# Autos (ronda del 24/12)

Área: `src/vehiculos` (menos `effects.js` y `estela-agua.js`) y `src/taller`. Capturas en `survey/cache/autos-ronda/` (`a-*` antes; de `b-*` en adelante, después).

## Punto de salida del escape (para "efectos")

`src/vehiculos/escapes.js`, una fila por modelo, medida sobre la malla. Al poner el auto o cambiarle el caño en el taller, `car.js` deja:

- `car.userData.escape = { bocas: [{ x, y, z, dir, r, lado }], tipo, trae }`
- `car.userData.bocas`: la misma lista de bocas; está siempre.

Ejes del auto propio: metros, trompa a -z, derecha +x, piso en y = 0. `dir` es unitario. A la `y` hay que sumarle `spec.ride`. `lado` es 1 si tira al costado.

## Qué pasaba y qué se hizo

| Qué se veía | Por qué | Qué se hizo |
| --- | --- | --- |
| Por abajo el auto era una cáscara | El modelo no trae nada | `bajos.js`: cárter, caño con silenciador, tanque, brazos y eje. Los cinco sin punta de escape la tienen |
| El capó y las puertas no se abrían | La chapa es una malla sola | `aberturas.js`: el sombreador no dibuja lo que cae en el contorno y otra malla lo dibuja girado. Vano con motor (cambia con la preparación), revés del capó, cantos y tapizado de la puerta. Lo abollado se abre abollado |
| Escobillas pegadas a la chapa, o ninguna | Venían en el modelo | `limpiaparabrisas.js`: saca las del modelo y arma dos que barren sobre el vidrio medido, más rápido cuanto más llueve |
| Tablero dibujado, sin moverse | Era textura fija | Agujas, flechas, palanca, pedales y colgante con sus huesos; la mano derecha va a la palanca en cada cambio |
| Cubierta lisa | - | `cubierta.js`: dibujo y letras genéricas del flanco, por sombreador, sin marca |
| Parrilla del Uno con barras del color del auto | El material de la chapa la incluye | Zona de plástico en `models.js` |
| Boca del paragolpes del Corolla, blanca | Sin color en el modelo | Igual |
| Espejos del Gol con el vidrio rojo, y los del Corolla negros | El vidrio usa el material de la carcasa | `espejo` en `models.js`: lo que mira para atrás adentro de la carcasa es espejo. Vale también para el tránsito |
| Desde adentro se veía el revés de la parrilla (R12, Gol, furgón) | Nada cerraba entre el tablero y el pie del vidrio | Torpedo en `interior.js` |
| 4.000 autos del tránsito en 8 tonos exactos | Lista de 8 | `pickColor`: 19 colores base con variación por semilla, 1.151 tonos |

**Taller, opciones nuevas:** vinilos fileteado, llamas y camuflado; cinco llantas; alerones cola de pato y Turismo de carretera; toma grande y trompetas; escapes boca ancha y doble al medio; luz baja que respira o titila; y como rubros nuevos faros auxiliares, barreros, portaequipaje, enganche, butacas (con jaula), volante, colgante y color de tapizado. Juegos armados: Rutero, De barrio y Turismo. Van al final de cada lista, así que lo guardado sigue valiendo. Cada una tiene su lugar y su gesto en `garage-escena.js`: lo del motor levanta el capó y lo de adentro abre las puertas.

**Manejando:** "Cámara de adentro" en el ciclo de C, después de la del capó y sólo si el perfil dibuja el interior. U prende las balizas, que también se prenden solas en una frenada de emergencia o parado tras un choque fuerte.

## Errores que aparecieron mirando las capturas

- El portaequipaje del Gol y del 208 quedaba parado en la luneta: buscaba el techo desde atrás y en los que caen hacia el portón no lo encontraba. Las pruebas de calce lo daban por bueno porque las patas llegaban a la chapa.
- Dos costillas del revés del capó del R12 colgaban como colmillos: pasado el filo, la altura medida caía al paragolpes.
- Con el capó abierto se veía el revés de la trompa: ahora hay un cubreparrilla.
- Al cambiar las butacas o el tapizado en el taller quedaban los dos interiores, uno adentro del otro: el viejo se liberaba pero no salía de la chapa. `Interior.dispose()` ahora lo saca, con prueba.
- La mancha de contacto, que flota a 6,8 cm del piso, cortaba la base de las cubiertas con una línea recta. `sombra-contacto.js` la atenúa donde la mirada, seguida hasta el piso, choca con una cubierta.
- Con lluvia y la cámara de adentro, el tablero reflejaba la calle como un charco: el reflejo toma por piso todo lo que mira para arriba. `ssrDesde` (post.js, cine-post.js) lo corta a menos de 1,8 m sólo en esa cámara.

- Con la cámara de adentro y lluvia había además dos juegos de plumas (el del auto y el dibujado en pantalla) y gotas encima de las manos. Ahora las gotas quedan sólo en lo que se ve a través del vidrio (`cercaD`) y barre el del auto.
- Varios modelos traen triángulos dados vuelta en los parantes: desde adentro asomaban pintados. Con los ojos en la cabina, toda la chapa que la rodea se dibuja como revés (`rodeaCabina` en opticas.js, uniform `cabinaO`).
- El parasol del 208 flotaba en el medio del parabrisas, que en ese auto llega muy atrás. `marco()` busca dónde empieza el techo de chapa.
- Del espejo interior que trae el modelo del Uno quedaba un pedazo flotando: `espejoDe()` lo saca.

## Archivos de otras áreas, con ediciones chicas

- `src/main.js`: cámara de adentro, tecla U, y `lluvia` y `adentro` para `acomoda`.
- `src/graficos/post.js` y `cine-post.js`: los uniforms `ssrDesde` y `cercaD`; `main.js` llama a `post.adentro()`. En `cine-post.test.js`, `ssrDesde` se suma a los que Ultra declara y no usa.
- `src/interfaz/menu.js`: la fila "Balizas U".
- `src/graficos/cine-autos.js`: se sacó el dibujo de la cubierta, que ahora está en `cubierta.js`.
- `survey/vitrina/propio.js` y `survey/propio-lote.mjs` (nuevo): varias hojas con un solo navegador; toma `abre`, `ojos` y `lluvia`.

## Cómo se comprobó

Las pruebas nuevas están en `src/vehiculos/detalle.test.js` y `colores.test.js`, más ampliaciones en `interior.test.js` y `estetica.test.js`, que recorre todos los niveles nuevos en los ocho modelos. Suite completa: 1.281 pasan, 0 fallan. En el juego (Obelisco, lluvia, Alta y Ultra) y en el taller (entrar, seis piezas, recargar) no hubo errores de consola.

Costo en Alta, con `survey/ab.mjs obelisco`, tres pares con el mismo recorrido, autos de antes contra autos de ahora: placa por cuadro 30,1 y 29,9 ms; procesador en render 14,3 y 14,1 ms; dibujos 703 y 679; texturas iguales (460 MB). La PC estaba cargada, así que las diferencias chicas no dicen nada. Lo medido es la copia de las 17:36: los cambios posteriores (revés de la cabina, gotas, parasol, espejo del Uno) no se midieron.

En la carga, los cinco pares dieron más procesador (mediana +1,8 s en un juego y +2,6 s en el otro, sobre 43 a 52 s). El par con perfil dio al revés, y ahí a los autos les tocan unos 0,3 s: `viste` y los sombreadores suman, y el interior tarda menos que antes (703 contra 1.352 ms en Node). El resto está en funciones del mapa.

## Qué falta

- Atrás de cada cubierta queda un hilo claro de contacto, visible sólo muy de cerca y de costado.
- Los limpiaparabrisas no siguen las abolladuras, y las gotas se limpian con el ritmo de post.js, no con el de las escobillas.
- El capó no salta en un choque de frente: el vano no se deforma y asomaría por la trompa.
- Puntitos en el cromado del paragolpes y del espejo del R12 en la vitrina (sombra propia).
- Desde adentro, el burlete del parabrisas del R12 se ve dentado (ya no cromado) y en las dos esquinas de abajo del parabrisas del Gol asoma una punta pintada.

---

# Segunda vuelta: cabina, vano, terminación y taller

Capturas en `survey/cache/autos2/`: `a-cabina.jpg` (cabina antes, en el juego) y `h-juego.jpg` (después); `../autos-ronda/g-capo.jpg` (capó antes) y `e-capo.jpg`, `f-mix.jpg`, `k-mix.jpg` (después). Fotos de referencia de cada tablero, sólo para mirar: `survey/cache/autos2/fotos/`.

## Un auto nuevo entra con filas de datos

No hace falta tocar código. Sin fila, cada cosa se arma con lo del Gol; `tableros.test.js` falla si un auto del garaje no tiene las suyas.

| Archivo | Fila | Qué lleva |
| --- | --- | --- |
| `tableros.js` | `TABLEROS[nombre]` | La cabina entera (abajo) |
| `motores.js` | `MOTORES[nombre]` | `tipo`: varillas, aletas, fire, simple, doble, gasoil, tapado, integrado. `filtro`: cacerola, tacho, encima, caja, tapado. `atras`: el motor va a lo largo. `ventilador`: correa o viscoso (sin él, eléctrico). `dos`: dos baterías. `auxilio`: la rueda va en el vano |
| `aberturas.js` | `ABERTURAS[nombre]` | `capo`: medio contorno [z, abs(x)], de la trompa a la base del parabrisas (hasta 13 puntos). `y`: alto mínimo [z, y] adelante y atrás; por debajo quedan la parrilla y los faros. `puerta`: contorno [z, y] (hasta 20). `eje`: z de las bisagras |

Los contornos dependen de la malla: si se cambia el modelo hay que medirlos de nuevo (planos de juntas: `survey/cache/autos-ronda/juntas.mjs`). La cabina no: se acomoda sola a las medidas de `cabinaDe()`.

Campos de `TABLEROS`:

- `tapiz`: `tela`, `lado`, `puerta` (material y color, con `de(MAT.x, 0x…)`), `liso` (sin mullido), `rayas`, `vivo` (color de costura), `cielo`, `manija` (levantavidrios a manija), `detras` (apoyacabezas y parlantes atrás).
- `epoca` (año: decide cinturones, parasoles, manijas, triángulo del espejo), `comba` (cuánto se curva el tablero a lo ancho), `perfil` (corte del tablero: [sale, baja, parte, radio]), `color` por parte.
- `cuadro`: `w`, `h`, `dy`, `visera` (arco, caja, capsula, larga, lomo), `marco`.
- `lamina`: `relojes` (`q`: v velocímetro, r cuentavueltas, n nafta, t temperatura, p manómetro, luces, hora), `testigos`, `radio` (dial, casete, cd, pantalla), `clima` (palancas, perillas, teclas), `fuente`, y `dibuja` para lo que no entre en eso.
- `agujas` ([qué mide, qué reloj]), `aguja` (color), `flechas`, `noche` (color de la luz del instrumental), `aros`, `hondos`, `prendido`, `digitos`.
- `salidas` (ranura, redonda, …; `x` arriba de 0,5 es parte del ancho), `centro` (radio, clima, hora, teclas, tablet, marco), `consola`, `guantera`, `palanca` (`perilla`: bola, pera, pomo), `volante` (chato, clasico, cuatro, cuatroBajo, dosRayos, tresCuero, tresRayos), `volanteTeclas`, `llave`, `costura`.
- `alza` (metros que sube el tablero entero, si la base del parabrisas le queda muy arriba: Fuego, Renault 4), `furgon` (tabique y techo alto), `cajaAbierta` (camioneta).

## Qué pasaba y qué se hizo

| Qué se veía | Por qué | Qué se hizo |
| --- | --- | --- |
| Cabina casi negra, volante invisible | La luz ambiente se cortaba por estar bajo techo, y todos los plásticos daban lo mismo | `interior-luz.js`: cuánto cielo entra por los vidrios a cada punto. `interior-material.js`: dieciséis materiales con grano y brillo propios, rebote y luz del instrumental de noche |
| El mismo tablero en los ocho | Una sola forma | `tableros.js` y `lamina.js` |
| Dibujo celeste en el espejo | Textura fija | `espejos.js`: reflejo real por turnos, uno por cuadro, sólo desde adentro y en Alta y Ultra |
| Manos en bloques | Cajas | `manos.js`: se funden de un campo de distancias, una sola vez |
| Las escobillas no limpiaban | Las gotas iban con el reloj de `post.js` | `parabrisas.js`: cada punto de la pantalla se lleva al vidrio y sabe hace cuánto le pasó la goma |
| Motor igual en todos, revés del capó negro, bordes dentados | Un solo motor; la chapa cortada por píxel | `motores.js`; panel con costillas; un cordón pintado sobre el canto |
| Negro liso en el Corolla y astilla colgando en el 208 | El modelo trae una segunda chapa debajo del capó (1,1 m²) y plásticos en el filo | `escondido()` marca lo tapado y el sombreador lo saca al abrir |
| El capó no saltaba | Faltaba | Con más de 30 cm de trompa hundida salta y queda enganchado; `hundida()` mide la chapa abollada y corre el vano con ella |
| Puntitos en el cromado del R12 | No era la sombra: el cromo de esos modelos vale 0,9 justo y el sombreador preguntaba `> 0.9`, así que cada píxel caía de un lado o del otro | Umbral 0,88 |
| Parantes con triángulos grises y negros, burlete dentado del R12 | El forro fijaba `diffuseColor`, pero en esta versión de three la luz difusa sale de `diffuseContribution`; y la luz seguía la normal de triángulos dados vuelta | Se fijan los dos y la normal mira a la cámara |
| Hilo claro bajo las cubiertas | La sombra de contacto se cortaba antes de tocar la goma | `sombra-contacto.js` |
| "cánica" bajo la tecla Q | La tira corría hasta dejar la solapa cortada | `corre()` en `ui.js` |
| Franja de pasto al entrar al taller | El plano cercano de la cámara aérea (1,6 m) recortaba el piso | `garage.js` pone 0,08 al tomar la cámara |
| Rendija de luz en el parante, retazos y puntas negras al pie (Uno, 504, Gol, Spazio) | Parante y marco de la puerta vienen en chapas sueltas, y el forro se armaba por cuadraditos | `parante.js`: una pieza lisa del parabrisas a la junta de la puerta, sacada de la malla (vale para un auto nuevo sin datos) |
| Paño claro entre el tablero y el parabrisas | Quedaba a la vista el revés de la chapa | `zocalo()` en `parante.js`: banda negra mate de lado a lado, que cae a plomo para no cruzar el capó |
| Tapizado de la puerta doblado sobre el tablero (Gol) | Se apoyaba en lo más metido de cada altura, que ahí es el marco del parabrisas | Va contra `flanco`, el costado solo |
| Parasoles con la punta caída y un hilo negro | Más anchos que la parte plana del techo | Se acortan donde el techo cae |
| Techo tapizado dentro de la luneta (Fuego) | La luneta está tan acostada que pasaba por techo | Termina donde termina la chapa pintada |
| Raya de luz sobre la puerta (Uno) | La junta de la puerta con el techo, abierta en el modelo | `burlete()` en `parante.js`: una cinta pegada a la chapa a lo largo de esa junta |
| Punta del tapizado del techo colgando sobre el vidrio (Uno, Gol, 208), borde en dientes (Duster) | El borde bajaba seis centímetros a buscar el parante, y el recorte contra `limites()` va de a cuatro | Adelante no baja, sigue la curva del parabrisas y sale de la chapa medida justa. El forro del parante sube sólo hasta ahí |
| Escobillas a medio metro del vidrio (Fuego, 405) | Esos modelos traen un hueco entre el capó y el parabrisas, y el pie se medía en el piso | `vidrio()` pasa de largo los saltos |
| Manguera saliendo del capó (404) | Sin panza en el modelo, el fondo del vano se calculaba contra el revés del capó | Una panza a más de medio metro no cuenta |
| El juego clavado 30 a 35 s la primera vez que se pasaba a la cámara de adentro | Los espejos dibujan la escena sin el auto propio, y el faro cuelga de él: con una luz menos, three compilaba de nuevo todos los programas (y los buscaba otra vez en cada cuadro) | `espejos.js` junta también las luces de lo que deja afuera; `espejos.test.js` |
| Primer dibujo del conductor, 60 a 71 ms | `skinIndex` en enteros sin normalizar: Direct3D arma otra versión del sombreador | En `Float32Array`: 30 ms. No queda ningún otro atributo entero en lo que se dibuja (recorrida en el juego) |
| Triángulo negro entre las butacas del Corolla; ópticas del revés junto al asiento de atrás | Resto del asiento del modelo; no había fondo de baúl | `restosDe()` y un respaldo |
| Tránsito recién lavado | - | `mugre.js`: tierra abajo y en las ruedas, polvo arriba, distinta en cada auto, sin datos por instancia |

## Trampas

- Todo lo que se arma con `cerrada: false` tiene que mirar para el lado visible: el sombreador pinta el revés como forro oscuro.
- `Molde.arriba` es una mediana y salta en los cantos a pique; para "¿asoma?" va `cresta`.
- Los golpes de `damage()` no cuentan como choque: no hacen saltar el capó. Sólo los de `segun` y `aplaste`.
- En la vitrina el espejo de adentro sale liso: el reflejo real se ve sólo en el juego (`survey/cabina.mjs`).
- `limites()` va de a cuatro centímetros y con los vecinos: para pegar algo a un parante acostado no alcanza. `corte()` (`parante.js`) da la chapa y el vidrio por ángulo a cada altura.
- La vitrina hace fila por la placa: mirar la hora del jpg antes de juzgarlo.

## Carga y cuadro

`ab.mjs obelisco`, tres pares, Alta, con la PC compartida con otros agentes.

| | Antes | Actual | Sólo lo de autos: sin | con |
| --- | --- | --- | --- | --- |
| Procesador hasta llegar (s) | 54,4 | 52,2 | 47,1 | 48,1 |
| Tareas largas cargando (s) | 33,5 | 39,2 | 35,4 | 33,6 |
| Cuadro medio (ms) | 31,5 | 44,0 | 49,4 | 41,3 |
| Triángulos por cuadro (M) | 1,42 | 2,39 | 2,89 | 1,61 |

"Antes" es la copia `autos2antes` y "actual" trae también lo de los otros agentes: ese cuadro más lento es real en la medida, pero no salió de acá. La otra pareja (`autos2sin` y `autos2con`) es el mismo código con y sin interior del auto propio y mugre del tránsito. La diferencia queda adentro de lo que varía una corrida de otra (de 42,7 a 52,6 s), así que no se ve un aumento de 2 s, pero tampoco se puede descartar uno de menos de 5 s. Esa pareja no apaga los espejos en cámara de adentro: `ab.mjs` maneja en tercera persona. En el perfil de carga, `interior.js` ya no figura entre lo más pesado (antes, 541 ms en una tarea sola). El forro del parante y el zócalo se agregaron después de medir; en node tardan de 10 a 40 ms por auto, repartidos.

Los espejos se midieron aparte, con la cámara de adentro en el Obelisco, Alta y sin tope de cuadros (`survey/cache/autos2/esp.mjs`, seis vueltas con y seis sin, alternadas): con los espejos, 3,8 ms más por cuadro mientras les faltaba la luz del faro; ya arreglado, 1,7 ms más (medianas de 25 a 33 ms). En tercera persona no se dibujan.

## Cómo se comprobó

- Pruebas nuevas en `src/vehiculos/`: `parante.test.js` (forro, burlete y zócalo de cada auto del garaje: lisos, adentro de la chapa y tapando la junta), `espejos.test.js`, `lamina.test.js`, `tableros.test.js`, `parabrisas.test.js`, `mugre.test.js`; y casos en `interior.test.js` (`restosDe`, vértices afuera medidos contra la chapa exacta) y `detalle.test.js`. La de los espejos y la del forro se corrieron también sin su arreglo, y fallan.
- En el juego, con `survey/cabina.mjs`: `t-juego.jpg` (Uno, Gol, R12 con lluvia, Argo, Duster) y `s-juego.jpg` (R12 y Corolla de noche, 504 con lluvia, Gol). En la vitrina: `r-mix.jpg` (doce vistas, parantes, techo y capó del 404), `q-mix.jpg`, `n1-mix.jpg` y `u-mix.jpg` (mirando para atrás). Tránsito de cerca: `s-transito.jpg`.
- La cámara de adentro, con tiempos: `pico.mjs` (primer dibujo del conductor y primera pasada adentro) y `traba.mjs` (llamadas a WebGL de más de 200 ms y las luces de cada lista).
- `auto-cerca.mjs` no sirve hoy para mirar un estacionado de cerca: la cámara llega, pero el auto no se dibuja.

## Qué falta

- En el Uno, mirando para atrás, entra un hilo de luz por la junta del portón.
- Los parantes de atrás y el central siguen con la chapa del modelo: en el Gol y el Corolla se ven restos dentados mirando para atrás.
- En el Renault 4 el cuadro de instrumentos queda en parte detrás del aro.
- En el Argo y el Gol, donde el burlete de la puerta se junta con el forro del parante, queda un bultito (`x-mix.jpg`).
- Los autos del tránsito no tienen interior: vidrio oscuro.
- El costo de carga del interior quedó adentro del ruido de la medida; con la PC libre convendría repetirlo.

## Tocado fuera del área

`src/interfaz/ui.js` (`corre()`), `src/main.js`, `src/graficos/post.js`, `src/graficos/cine-post.js`, `survey/vitrina/propio.js` y `survey/propio-lote.mjs`, en ediciones chicas. Nuevo: `survey/cabina.mjs`.
