# Rendimiento (ronda del 24/12)

## La herramienta: `survey/ab.mjs`

Dice si un cambio empeoró el cuadro, la carga o la memoria. Compara dos versiones del código en el mismo servidor (5197), de a pares alternados, con la misma red (lo de
afuera se guarda en `survey/cache/rendimiento/red/` y las dos reciben lo mismo), el mismo azar y el mismo camino a 120 km/h.

    node survey/ab.mjs congelar antes                                  # ANTES de tocar nada: guarda src/ como está
    ... el cambio ...
    GPU=1 TURNOS_GPU=4 node survey/ab.mjs obelisco                     # "antes" contra lo de ahora, un par
    GPU=1 TURNOS_GPU=4 node survey/ab.mjs laferrere ruta --pares 3     # para decidir algo por tiempos
    node survey/ab.mjs obelisco ruta --igual                           # ¿arman lo mismo byte a byte? Sin placa, medio minuto por lugar

Lugares con nombre: obelisco, cordoba, laferrere, ruta, escobar; o `lat,lon`. `--a` y `--b` eligen las copias (`actual` es src/), `--solo x` mide una sola,
`--perfil` dice qué funciones pesan y qué corría en las tareas más largas, `--memoria` quién retiene lo que queda vivo, `--pesos` qué se baja de `public/`.

**Cómo leerla.**
- Lo marcado con `=` (procesador, dibujos, triángulos, MB) cambia poco con la PC cargada: con un par alcanza para ver un 10 %. Los tiempos de reloj (llegada, cuadro,
  peor cuadro) necesitan tres pares o más: con ocho agentes trabajando, la misma versión tardó 37 y 57 s en llegar al Obelisco.
- Un `?` al lado del cambio: los pares no coinciden en si subió o bajó, así que ese renglón no dice nada. Mirar siempre cada corrida, a la derecha.
- **Si "teselas al llegar" no coincide, la memoria no se puede comparar.** Lo mismo si avisa "quedaron teselas pendientes".
- El tránsito no es idéntico entre dos corridas: dibujos y triángulos bailan hasta un 15 % en el conurbano.
- `--igual` espera 8 s a lo que se suma después de mostrar la tesela; en Córdoba no siempre alcanza, y aparecen mallas de más en una de las dos.
- `--igual` no mira las celdas de casas (dependen de la cámara). Antes de culpar a un cambio, correr la misma copia contra sí misma.
- Un lugar nuevo, la primera vez, baja todo de la red: tirar esa corrida.
- Tarda ~1 minuto por par con la PC libre; con la CPU al 100 %, 3 o 4.

## La base: cómo estaba al empezar la ronda

Una corrida por lugar, placa (RTX 5070), Alta, 10 s a 120 km/h, con el perfilador puesto (suma algo a los tiempos). Datos crudos en `survey/cache/rendimiento/base1.json`;
la copia del código es `survey/cache/rendimiento/copias/base--x2`, y contra ella se compara al final: `ab.mjs … --a base`.

| | Obelisco | Córdoba | Laferrere | Ruta |
|---|---|---|---|---|
| llegada (s) | 36,8 | 31,9 | 39,2 | 17,2 |
| procesador hasta llegar (s) | 26,1 | 23,8 | 34,6 | 10,9 |
| tareas largas cargando (s) / la peor (ms) | 18,3 / 3117 | 8,9 / 1167 | 11,0 / 1984 | 6,6 / 1123 |
| cuadro medio / p95 / peor (ms) | 19,2 / 33,4 / 83 | 18,8 / 33,3 / 83 | 20,8 / 33,4 / 67 | 17,5 / 16,8 / 183 |
| tareas largas manejando (ms en 10 s) | 0 | 199 | 52 | 477 |
| procesador por segundo manejando (ms) | 979 | 968 | 1004 | 569 |
| dibujos / triángulos (M), mediana | 902 / 1,86 | 579 / 2,08 | 763 / 2,30 | 304 / 1,14 |
| JS al llegar / después de manejar (MB) | 928 / 943 | 805 / 928 | 1245 / 1477 | 581 / 696 |
| geometría / texturas en la placa (MB) | 133 / 403 | 167 / 338 | 179 / 421 | 65 / 247 |
| proceso de la pestaña (MB) | 1716 | 1633 | 2155 | 1180 |

## Las rayitas negras del horizonte

**De dónde salían.** De esta ronda: `src/calles/asfalto-ciudad.js` (nuevo, ~línea 63) hacía `exp(-min(eI,eD)/.16)`. Con suavizado de 4 muestras, en el borde de un triángulo
las coordenadas se extrapolan afuera de la calzada, el exponente se hace enorme y da infinito. El resplandor agranda ese píxel a un cuadrado negro con halo. Calles lo arregló
en el sombreador (`max(0., …)` y `centroid varying` en `world.js`). Con la misma cámara: copia con el defecto 5 NaN en el sur de la provincia (-35.5502,-57.3097) y 20 en Carlos
Paz; commit `6a2333d2`, 0; ahora, 0. En Tigre, 0 en el commit y ahora. No se midió Liniers con lo de ahora.

**La red.** `src/graficos/sano.js`: los pases del posproceso cambian un color inválido por el promedio de los vecinos. Costó tres versiones, y las dos primeras parecían andar:
1. Con `isnan()` **no hacía nada**: el compilador de Direct3D da por hecho que no hay NaN y borra la prueba (`survey/cache/rendimiento/isnan.mjs`, RTX 5070: siempre falso).
2. Por los bits del exponente encontraba los NaN pero no los infinitos: la placa guarda 1/0 como 65504, que es finito.
3. Bits y un tope de 4000. Mirando al sol la escena da 42 como mucho (`maximos.mjs`, 7:30 y 13 h, Alta y Ultra; de noche no se midió) y una muestra mala de ocho deja 8188.

Con tres puntos inválidos puestos a propósito (`red-nan.mjs`), en Alta cambian 801 píxeles sin la red y 4 con ella; en Ultra los tres puntos desaparecen (se miró el recorte: ahí
la imagen se mueve sola y contar píxeles no sirve). Costo, alternando en la misma página: Alta 0,65 ms con y sin; Ultra 2,05 y 2,17 ms, dentro del ruido.
Una red así se prueba con el defecto puesto: la imagen sana sale igual ande o no ande.

En Ultra estuvo un rato sin compilar: `SANO_GLSL` entraba dos veces en el último pase. Lo encontró y lo sacó agua. `cine-post.test.js` ahora falla si un pase define dos veces
la misma función (probado con el error repuesto) y si alguien vuelve a usar `isnan()`.

## Lo que cambió

| Qué | Dónde | Por qué |
|---|---|---|
| Los arreglos de geometría se sueltan al subirlos a la placa; si alguien los pide, se leen de vuelta | `src/graficos/soltar.js`, `prepare.js`, `src/centro/district.js` | quedaban dos veces |
| Los modelos de autos y motos se preparan mientras baja la tesela | `listos` en `src/main.js` y `world.js` | se esperaban en fila |
| Alturas de la parada y del carril de colectivo, calculadas una vez | `src/calles/bus.js` | se repetían por vértice |
| `contains` sin desarmar los puntos | `src/barrios/suburb.js` | dos veces más rápida; 300 mil comparaciones iguales |
| El agua lejana se arma de a 6 ms y la vieja queda hasta que está la nueva | `src/terreno/agua-vista.js`, `agua.js` | un tirón largo |
| `World.nearest` de radio grande usa las cajas de las calles en un arreglo | `src/mapa/cajas.js` | lo pide la policía en cada cuadro: 7 % del procesador en el Obelisco |
| Los programas de la tesela se compilan de a 4 ms | `compileSoft`, `world.js` | de a cuatro eran 0,5 s; de a uno (la primera versión) esperaba un cuadro por cada uno, aun los ya compilados |
| Si la placa se pierde, al volver se recarga en el mismo lugar | `src/main.js` | los arreglos ya no están para subirlos de nuevo |
| La estación del borde la orienta la tesela que la contiene | `src/mapa/duenia.js`, `world.js` | ver abajo |

## El mismo lugar, dos suelos

En Córdoba, dos cargas de lo mismo daban 11 vértices con 1 cm de diferencia (y las paredes de al lado). `World.frentes` decidía hacia qué calle mira una estación de servicio
con las calles de **la primera tesela que preguntaba**; la del borde la arman dos, cada una conoce calles distintas, y con el playón cambia la zona urbana del relieve. Ya podía
pasar según qué descarga llegara antes (las dos variantes salen también en la versión sin mis cambios); con `listos` salió en 2 de 8 cargas. Ahora decide siempre la tesela que la contiene. Comprobado: 8 cargas con las dos teselas entrando en
distinto orden, el mismo suelo (`relieve-campos.mjs`), y `duenia.test.js`. En una estación pegada a un borde el frente puede quedar distinto que antes.

## Lo que se ganó

Código de las 17:27 con y sin estos cambios (`ahora` y `sinmio`), así lo de los demás está en los dos lados.

**Cargar.** Las dos versiones a la vez en el mismo navegador, sin placa (`carga-par.mjs`): ven la misma PC y el ruido se cancela. Con corridas sueltas la misma versión daba
de 52 a 63 s de procesador y no se podía decir nada.

| | procesador hasta llegar | tareas largas | la peor | pares |
|---|---|---|---|---|
| Laferrere | -9 a -11 % | -21 a -26 % | 5,0 a 7,0 s → 1,4 a 1,8 s | 4 de 4 |
| Obelisco | -18 a -20 % | -26 % | 5,6 a 5,9 s → 1,6 s | 2 de 2 |
| Córdoba | -2 % | entre -10 y +1 % | cambia de signo | 3 |
| Ruta | nada (-2 a +1 %) | nada | nada | 3 |

Con la placa, en el Obelisco: 4 pares de 4 a favor, llegada 62,8 → 47,3 s y la peor 5,2 → 3,0 s (mediana, PC cargada). **La ganancia es del Gran Buenos Aires**; afuera casi no hay.

**Memoria.** Laferrere, 2 pares, 4 teselas en todas: JS al llegar 1278 y 1347 → 1109 y 1150 MB; después de manejar 1490 y 1449 → 1229 y 1292; el proceso, unos 190 MB menos.
En el Obelisco, unos 30 MB menos al llegar (4 pares de 4, mismas teselas). Recién llegado a Laferrere hay 78 MB sueltos y otros 185 marcados que esperan: three sube una malla la primera vez que entra
en cuadro, y sólo entonces se puede soltar.

**Manejar: no hay mejora demostrada.** Los pares no coinciden, o los autos terminaron en otro lado.

**Una que empeoré y se arregló.** La primera versión de `soltar.js` ponía un `get` en cada atributo; V8 lo sacaba del modo rápido y leerlo costaba 12 veces más (18 → 214 ns). El
render del Obelisco subió en 5 de 6 pares (de 5,5 a unos 7,4 ms con la PC tranquila). Ahora hay un solo `get` en el prototipo: 6 ns, y el render empata con no soltar nada (13,7 y 14,3 ms, 14 rondas
alternadas en la misma escena, `render-par.mjs`). `soltar.test.js` falla si vuelve a pasar.

## Cómo se comprobó que no cambia lo que se ve

- `--igual`: Ruta 1048 huellas y Obelisco 922, todas iguales; Laferrere, iguales todas las mallas y alturas (la huella `calles` cambia también entre dos corridas de la versión sin
  tocar). Eso es sin el arreglo de la estación, que sí mueve cosas: 16 huellas en el Obelisco, 36 en Laferrere y 66 en Córdoba. En Córdoba **no se pudo mostrar la igualdad
  byte a byte** sin ese arreglo: el suelo sale en dos variantes, y las dos aparecen tanto en la versión sin tocar como en la mía. Con el arreglo, dos cargas dan lo mismo (912 huellas).
- Capturas de antes y después en `survey/cache/rendimiento/vistas/`: cambian nubes, hojas y autos.
- Pérdida de la placa, a propósito y con la placa de verdad: 2 de 2, recarga en el mismo punto y rumbo y dibuja. Con el dibujo por programa (sin placa) la pestaña se cayó una vez después de
  recargar; no se repitió esa prueba.

## Qué falta

- El peso inicial (19 MB de assets): no se tocó ni se midió.
- Los 185 MB que esperan entrar en cuadro: subirlos de a poco los soltaría, pero ocupa placa por cosas que quizá no se vean.
- Los tirones al manejar: `survey/borde.mjs` no se corrió con estos cambios.
- La red del posproceso, de noche: no se midió el color más alto con faros y carteles.

# Segunda parte: todo junto

## Un error del medidor: la sombra iba mezclada

Hasta las 21:36 del 24/12, `ab.mjs` daba como "dibujos" y "triángulos" la mediana por cuadro de color **más sombra**. El mapa de sombras se redibuja entero cada 3 m, al girar o cada seis cuadros: a
120 km/h eso es cada unos 90 ms. Con cuadros de 20 ms entra en uno de cada cuatro o cinco; con cuadros de 80 ms, en casi todos. La mediana saltaba de "sin sombra" a "con sombra" **según lo cargada que
estuviera la PC**, sin nada nuevo en la escena. Ahora cuenta aparte: color por cuadro, lo que cuesta redibujar la sombra (p90) y en qué parte de los cuadros pasó.

Quedan en duda los dibujos y triángulos **manejando** publicados con la herramienta anterior, sobre todo donde los cuadros de las dos versiones duraban distinto. Los MB y el procesador hasta llegar no
dependen de esto.
- `gente.md`, tabla de `antes-gente`: Laferrere 2,42 → 3,20 M y 2,45 → 3,39 M, Obelisco 1,43 → 1,39 M, y sus dibujos. Es además una sola corrida, contra la copia de las 18:02 y no contra la base.
- La fila "dibujos / triángulos" de la base, más arriba: sirve como orden de magnitud, no para restarle un número de hoy.
- `naturaleza.md`, triángulos de Córdoba (3,55 a 3,02 M, "muy variable"): con cuadros de 50 ms la mediana cae justo en el salto. Los de la ruta (0,81 a 0,83 M) no parecen afectados: los cuadros eran cortos.
- `autos.md`, dibujos del Obelisco (703 y 679): la conclusión de ahí no dependía de esa diferencia.

Para saber quién trae los triángulos: `survey/tri-manejando.mjs lat,lon base,junto1`. Para los dos autos en los mismos puntos, espera a que no falte ninguna tesela y cuenta por malla, con la sombra aparte.

## Suelo en bloques (`src/graficos/suelo-partes.js`)

El suelo de una tesela es una sola malla de hasta 319 mil triángulos y se dibujaba entera aunque asomara una punta. Ahora son 25 bloques que comparten los mismos vértices, y cada uno se descarta por
cuadro de cámara. Córdoba, Alta, seis rumbos, el mismo instante dibujado de las dos maneras (`survey/imagen-igual.mjs`): **0 puntos de pantalla distintos**, entre 0,07 y 0,50 M de triángulos menos por
cuadro (2 a 13 %) y entre 13 y 29 dibujos más (1 a 2 %).

## Semáforos y columnas de lejos (`Cercanas` en `instancing.js`, `src/calles/lejos.js`)

A más de unos 80 m, una forma con el mismo alto, color y silueta y menos caras (cabezal 84 a 44 triángulos, poste 48 a 24, columna 30 a 12). También en el mapa de sombras. En los mismos puntos y con las
mismas teselas, sin → con: Córdoba Alta 3,55 → 3,31 M y 950 → 931 dibujos; Obelisco Alta 2,48 → 2,35 M y 1032 → 1024. Eso es con el primer cabezal, de 24: de esa baja, lo propio son 129 y 138 mil triángulos; el resto es vegetación que llegó
distinta en cada corrida. No agrega dibujos. El de 24 perdía, visto de atrás, la separación entre los tres cuerpos; con 44 la conserva y ahorra algo menos (sin volver a medir).

De noche los focos prendidos se ven de frente a 25, 45 y 80 m (`survey/foco.mjs`, Obelisco, 22 h).

Secuencia acercándose de 121 a 29 m, cada 4 m, mismo instante con y sin (`survey/lejos-salto.mjs`), Córdoba, Alta: de día cambian entre 13 y 72 puntos de 1.440.000, de noche entre 5 y 61.

## Celdas de casas de a poco (`src/barrios/suburb.js`)

Armar una celda ocupaba un cuadro entero. Medido a 120 km/h y 45 s (`survey/celdas-ms.mjs`), antes: Córdoba, mediana 16,9 ms y peor 162, con 34 de 61 celdas de más de 15; Laferrere, mediana 16,2 y peor 283,
con 83 de 147. Ahora `sigue` corta casa por casa y sigue en el cuadro siguiente; hasta terminar, la celda de antes queda entera para la vista, los choques y los autos. `celdas-pasos.test.js` compara byte a
byte contra armarla de una vez, y prueba el abandono a medias y el cambio de una casa en el medio. Quedan listas a unos 800 m del auto; la que falta a menos de 150 m se sigue armando de una vez.

## Veredas de a poco (`src/barrios/barrio.js`)

Lo mismo con las celdas de vereda, cercos y estacionados: en Córdoba manejando, 52 de 71 pasaban de 15 ms (mediana 20, peor 107); en Laferrere, 53 de 56 (mediana 43, peor 134). `armar` corta por tramo y lado,
cada 12 m de vereda, por lote, por poste y por malla. Lo que se arma queda en `c.obra` y se cambia todo junto: mallas, choques, baldíos, piso y estacionados. Un campo nuevo de la celda que escriba `armar`
tiene que entrar en la lista de `sigue`. Pruebas en `veredas-pasos.test.js`.

## Lo que se baja al arrancar

- **Motos, 7,26 → 4,29 MB.** Los `.glb` traían relieve, aspereza y brillo, que `prepare` nunca lee, unos mil accesorios sueltos por piloto y las mismas cinco texturas de persona en seis archivos.
  `survey/glb-podar.mjs` saca eso sin recomprimir nada. Las 20 variantes ya armadas dan iguales en los 410 atributos comparados. **Los cinco `public/motos/comun-*.webp` van en el mismo commit que los
  `.glb`**: sin ellos los pilotos salen sin textura. Los `.glb` de los autos ya venían limpios, salvo el R12, que usa ese mapa. Los `-lod.glb` de motos no los pide nadie.
- **`public/nueve/horizon.webp`, 5,12 → 3,50 MB** (sólo en el centro). Es `horizon.png` pasado a webp sin pérdida con sharp; decodificados los dos, los píxeles son idénticos. El `.png` ya no lo pide nadie en
  `src/`; no se borró.

## Programas que se compilaban al dibujar

`survey/compila-tarde.mjs` maneja y lista cada programa que three compila adentro de un cuadro, con la malla y en qué difiere su clave de lo ya compilado. Dos causas:
- `arrivals` miraba sólo los hijos directos de la escena, y la gente entra como un grupo vacío que se llena después. Ahora `Arrivals.vigila` sigue también a los grupos ya puestos, a cualquier profundidad.
- Las sombras se compilaban con la niebla de la escena y three las dibuja sin ella: otra clave, y ninguna servía. Lo encontró y arregló "calle viva" en `precompileFor`.

Antes de lo segundo, Córdoba, 45 s: 16 programas en medio de un cuadro manejando, 216 ms entre todos. En la versión armada los registros de errores ya están apagados (`checkShaderErrors` sólo con DEV),
pero apagarlos no evita la espera: la pasa a la primera consulta siguiente del programa. Lo que sirve es compilar antes.

## Los cuadros de más de un segundo: no tomar esas cifras

Los "1,6 a 1,9 s al hacerse de noche en Córdoba" y los 1.000 a 1.250 ms de la noche del 24 al 25 **están inflados**. Son tiempos de reloj con hasta ocho navegadores abiertos: cuentan también los ratos en que
Windows no le dio turno al juego (6,9 s en una corrida de 80). Se notaba en que el segundo entero caía en una sola muestra del perfil, en funciones de diez cuentas. Tampoco eran de la noche: sin cambio de hora
hay cuadros igual de largos, con las mismas funciones. `survey/tareas-largas.mjs` ahora parte por tarea del navegador y las ordena por **tiempo de procesador** del hilo, que sale del rastreo de Chrome.

## Lo de la calle, en pasos: banquina, motos y camiones de cerca

Armar algo entero en un cuadro es un tirón aunque sea poco trabajo. Se partió lo que aparecía en los cuadros más largos, sin cambiar una malla:

- **Banquina, alambrados y carteles** (`roadsideSteps`, `src/rutas/roadside.js`). `stepped` (world.js) ahora mira el reloj en cada paso. Mallas y choques iguales byte a byte contra la versión vieja en
  teselas de Córdoba, Laferrere, RN 2 y Copina (`survey/ruta-iguales.mjs`).
- **Motos de cerca** (`pasosCerca`, `src/vehiculos/motos.js`). La primera de cada modelo costaba 93 a 137 ms de reloj; ahora 31 a 62 en total, en varios cuadros. Las 20 mallas dan la misma huella
  (`survey/moto-cerca-ms.mjs`).
- **Camiones de cerca** (`truckSteps`, `src/vehiculos/trucks.js`). Un semi costaba 63 a 219 ms de procesador de una vez. Las 52 mallas (26 camiones, de lejos y de cerca), con sus enganches, dan la misma huella.
- **Cómo se usan** (`prepara`, `src/vehiculos/fleet.js`): desde 60 m se va armando, un paso por cuadro y sólo el modelo más cercano; mientras tanto se ve la malla de siempre, así que nada desaparece. Lo que nadie
  tuvo cerca en 1.800 cuadros se suelta. Prueba: `fleet-cerca.test.js`.
- **Suelo en bloques** (`partirSueloPasos`): era una tarea de hasta 165 ms por tesela en Córdoba.

La peor tarea de cada una, en ms de procesador, Córdoba, Alta, 120 km/h, 80 s, una corrida por versión (la columna del medio, sin camiones ni suelo; la última, con todo):

| | antes | motos y banquina | todo |
|---|---|---|---|
| Moto de cerca | 171 (3 tareas de más de 50) | 65 (1) | 60 (1) |
| Camión de cerca | 77 (de noche) | 82 | no aparece |
| Partir el suelo | 112 | 165 | no aparece |
| Banquina, su paso más largo (reloj, medido aparte) | | 85 | 17 |
| La peor tarea de todas | 292 | 239 | 231 |
| Tareas de más de 50 ms, en total | 92 (6,9 s) | 109 (7,9 s) | 124 (8,7 s) |

Se fueron los tirones que se buscaban, pero **el total de tareas largas no bajó en estas corridas**. Cada una tuvo la PC más cargada que la anterior (2.479, 1.901 y 1.467 cuadros en los mismos 80 s) y eso también
estira el tiempo de procesador, así que tampoco prueba que haya subido. Lo que queda es sobre todo el cuadro normal (`frame`, la mitad de esas tareas) y pasos de la carga de una tesela: veredas y esquinas (`load`,
186), `gradeRoads` (94), narices de cantero (104), campo (122), bajo nivel (92), y el modelo de siempre de un auto nuevo (`add`, 71).

### Vías del tren y semáforos

`railways` (rail.js) y `streetFurniture` (signals.js) eran las tareas más largas del Obelisco al llegar una tesela: 339 y 227 ms de procesador. Ahora van en pasos (`railwaySteps`, `furnitureSteps`). Contra las
versiones de la misma noche, en 9 teselas de Obelisco, Córdoba, Laferrere y Escobar: mallas, piedra del balasto, pintura de las sendas, choques y barreras iguales byte a byte (`survey/vias-iguales.mjs`). El paso más largo
fue de 14 ms de reloj, salvo uno de 47 en Escobar. Una tesela entra a la escena entera, con vías y semáforos ya puestos, así que no se la puede ver sin ellos; lo que podría cambiar es que entre más tarde.

**Sin resolver: la tesela de adelante no llega a tiempo a 120 km/h.** `survey/borde.mjs` sale derecho al borde más cercano sin cargar (el peor caso: 864 m en el Obelisco, 1.012 en Córdoba, 1.601 en Laferrere) y espera
hasta 400 m después del borde. Con las vías y los semáforos de una vez no llegó en 5 de 6 corridas, y en la otra entró 368 m tarde; en pasos no llegó en 6 de 6. Las dos versiones fallan, así que no lo trajo este
cambio, pero estas corridas tampoco alcanzan para decir que no lo empeora un poco. La PC estaba muy cargada (12 a 34 cuadros por segundo). Hay que repetirlo con la PC libre y contra 6a2333d2.

En el Obelisco ya no aparecen ni vías ni semáforos entre las tareas largas, y la peor pasó de 370 a 204 ms.

### ¿Se ve un barrio vacío por repartir las celdas? Laferrere, a 120 km/h

Las celdas a más de 500 m tienen ahora 9 ms por cuadro, 12 las de menos y 20 a menos de 300 m. Dos corridas seguidas de 60 s (`survey/celdas-ms.mjs`), una por versión, con 1.161 y 1.123 cuadros:

| | de una vez | en pasos |
|---|---|---|
| Pasos de más de 15 ms manejando, casas | 95 | 8 |
| Pasos de más de 15 ms manejando, veredas | 80 | 7 |
| Paso p95, casas / veredas | 27,6 / 81,4 ms | 12,8 / 11,2 ms |
| La celda sin armar más cercana que hubo: mínimo / p5 | 152 / 798 m | 750 / 775 m |
| Celdas vacías a menos de 400 m con la tesela puesta hace más de 2 s | 0 | 0 |
| Veredas listas, la más cercana | a 68 m | a 269 m |

En otra corrida, con la PC mucho más cargada (562 de 802 cuadros de más de 50 ms), hubo vacías a 305 m apenas llegaba una tesela, y ninguna que durara 2 s.

### Lo mismo en más lugares

- **Suelo en bloques contra entero**, misma escena, seis rumbos en cada lugar (`survey/imagen-igual.mjs`): Obelisco, Escobar, Mendoza, Bariloche y Copina. En 29 de 30 vistas no hay más diferencia que la de dibujar
  dos veces lo mismo; en una de Copina cambian 5 valores de color, 2 de 255 como máximo. Se dibujan de 1 a 20 % menos triángulos y de 9 a 58 llamadas más.
- **Geometría que espera entrar en cuadro**, Laferrere (`survey/memoria-espera.mjs`): a los 25 s de llegar eran 165 MB en 768 mallas y ahora 5 MB en 138. El total de JS bajó menos, de 1.344 a 1.219 MB.
- **Diez kilómetros por las calles de Laferrere**, a 120 km/h (`survey/viaje-largo.mjs`): 1.316 MB de JS al salir y 1.430 al final, con un pico de 1.656 en el km 4. Vuelve a bajar, no crece sin límite. El auto no tuvo
  que esperar ninguna tesela.
- **Semáforos de lejos**: en Laferrere, acercándose de 121 a 29 m, cambian de 69 a 334 puntos de toda la pantalla. En Ultra cambian más, pero casi todo es el pasto que se mueve; mirado, no se ve ningún salto.

## La limpieza de memoria

Córdoba, 80 s: entre 1,4 y 2,7 s limpiando de día. El juego pide unos **12 GB en 80 s** (`BASURA=1 node survey/tareas-largas.mjs`, muestreado), muy repartidos: world.js 2,0 GB, city.js 1,1, suburb.js 1,1, relieve.js
0,8. Lo más grande de un solo lugar es `drive` de city.js, 0,5 GB, un 4 %. No hay un culpable para sacar; bajarlo es reescribir muchos lugares de a poco, empezando por el tránsito, que pide en cada cuadro.

Las pausas de más de un segundo son espera, no trabajo: en una de 2,8 s el hilo del juego usó 123 ms de procesador y casi todo el resto figura como limpieza. Es la PC compartida; en una PC sola no está medido.

## El cuadro largo después del cambio de sombras

Queda **sin causa encontrada**. Salió en 2 de 4 corridas (567 y 667 ms, menos de un segundo después de cambiar). En la última, ya con los hilos de la placa a la vista, no se repitió: el cambio cayó a los 26 s y no hubo
ningún cuadro de más de 200 ms después. Los cuadros largos de antes del cambio, mientras se compilaba, tenían el hilo de la placa casi quieto (39 a 155 ms). Lo que se sabe: no es una cuenta del juego.

## Por qué tardaba más en llegar a la RN 2: esperar los programas de la placa

Se esperaba, con el hilo del juego quieto, que se compilaran los sombreadores (13,9 → 30,5 s de espera, un perfil por versión). Los de la calle pasaron de 1,5-4 s a 5-15 s cada uno. Se mide con `survey/programas.mjs`
(cuántos se piden y cuándo) y `survey/compila.mjs` (cuánto tarda uno).

Segundos hasta que aparece el juego en la RN 2, en Alta, perfil nuevo de Chrome, PC cargada, vueltas alternadas. Las dos tandas no se comparan entre sí, por la carga:

| Versión | Tanda 1 | Tanda 2 | Programas antes de aparecer |
|---|---|---|---|
| 6a2333d2 | 51,5 · 38,8 · 54,6 | 35,0 · 41,2 · 45,3 | 152 |
| antes de estos arreglos | 63,4 · 85,1 · 66,0 | | 172-176 |
| + el nivel de la calle se elige antes de compilar (`nivelInicial`) | 56,1 · 55,7 · 64,6 | | 174-178 |
| + la noche se compila cuando se acerca, no al llegar (`main.js`) | 45,6 · 46,5 · 44,5 | | 93-98 |
| + ruido de cuatro esquinas (`src/graficos/ruido-glsl.js`) | 44,0 · 49,4 · 41,2 | | 93-100 |
| + textura de olas en pasos (`pideOlas`) | | 34,4 · 33,8 · 36,9 | 93-100 |

- **El ruido** solo no está demostrado en la llegada; compilando de a uno, baja un 20 % (calle 6,7 → 5,3 s, tierra 13,7 → 10,6 s). Da el mismo valor en 3 millones de puntos, en esta placa.
- **Compilar mientras bajan los datos no entró.** La primera versión empeoraba (59,5 · 61,7 · 53,0 s, tanda 1): compilaba sin el cielo que se refleja y contaba dos veces el foco del auto, y salían otros programas.
  Corregida dio 29,5 · 25,8 · 41,0 s en la tanda 2: gana dos vueltas de tres. Faltan seis más; entra con siete de nueve.
- **Las seis versiones de la calle** (asfalto con huellas y grietas, tierra, costado, verde deshilachado, campo, borde de ruta) son distintas de verdad: no se unieron.
- **Chrome guarda los programas en disco, pero sólo unos 7 MB**: en la segunda visita se recompila casi todo. Medido en el navegador de pruebas; falta en el Chrome instalado.

## Dos cuadros más lentos anotados por otros

- **calles.md, 40 → 49 ms de placa en Córdoba, sospecha del asfalto.** El mismo cuadro quieto, tres copias que difieren sólo en `asfalto-ciudad.js`, abiertas a la vez y por turno (`survey/placa-fija.mjs`, 70
  cuadros por versión, 1600 × 900): apagado 3,3 ms de mediana (mínimo 1,59), el de antes del arreglo 3,0 (1,75), el de ahora 3,3 (1,70). El cuadro entero le lleva unos 3 ms a esta placa. El asfalto no
  explica 9 ms; lo más probable es la placa compartida con otros agentes. Las tres escenas no eran idénticas (564 a 687 dibujos: autos y árboles), así que no sirve para decir si cuesta alguna décima.
