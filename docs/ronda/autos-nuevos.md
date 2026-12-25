# Autos nuevos (ronda del 24/12)

## Candidatos

Hoja numerada, modelo al lado de una foto real: `survey/cache/autos-nuevos/candidatos.jpg`. Las cuatro vistas de cada uno: `survey/cache/autos-nuevos/cand/`. Todos CC BY según la ficha de Sketchfab.

| N° | Auto | Autor | Triángulos | Enlace | Por qué, y qué pide |
| --- | --- | --- | --- | --- | --- |
| 1 | Renault 4 GTL | boitaloran | 3.072.393 | https://sketchfab.com/3d-models/ad9eb4be145d45889bb6e79c51336c70 | Del autor del Uno: mismos materiales, mismo camino |
| 2 | Fiat 147 Spazio TR | Tomas Rubianes (rasamot) | 276.984 | https://sketchfab.com/3d-models/5d32df1aa9c24aa8950d7df93ea97e55 | La versión argentina; el autor lo presenta así |
| 3 | Renault Fuego | boitaloran | 2.199.812 | https://sketchfab.com/3d-models/37a0f282de1046a680dbde3664cebacd | La coupé; mismo camino que el Uno |
| 4 | Peugeot 404 | boitaloran | 2.057.871 | https://sketchfab.com/3d-models/b5899c33395642088a2b0ce0797a2c24 | Clásico; mismo camino que el Uno |
| 5 | Renault 9 | ARDmation | 17.572 | https://sketchfab.com/3d-models/38c8effbb71a48c1b273b3d1c44a05c4 | "Made from scratch". Liviano: detalle justo de cerca |
| 6 | VW Senda | lael.eugenio | 246.901 | https://sketchfab.com/3d-models/d5527fb1aff24ba0bc785370ffb14fba | Es el Voyage brasileño de dos puertas; el Senda más común acá es de cuatro. El autor dice que lo modeló él |
| 7 | Citroën 3CV | MaximePages (pagesm) | 164.039 | https://sketchfab.com/3d-models/abdb2d11268b405c90b117e0992693ee | Es un 2CV Charleston: la 3CV cambia en detalles |
| 8 | Peugeot 405 | Mpgs.studio | 3.909.382 | https://sketchfab.com/3d-models/3cecab982cd14218b5447f69cb0603fb | El autor dice "made in blender" |
| 9 | Renault Duster | razor24 | 38.082 | https://sketchfab.com/3d-models/30bc2e09de66426bb67be72c95fa2476 | "Made in Blender". Hay que sacarle el emblema de Dacia |
| 10 | Fiat Argo | wjmatos | 1.248.283 | https://sketchfab.com/3d-models/5fd176af97884d1eabdce909f9a854ed | El más moderno. Sin descripción de procedencia |

Descartados:

- Falcon 1982 y 1963, Dodge 1500 y Fiat 128 de arielandrade1611: vienen sin ruedas y sin decir de dónde salen, y otros modelos de esa cuenta dicen "GTA SA".
- Ford F-100 de trnsfrm20: sin origen declarado.
- Etios, Amarok, Ranger y Hilux de cuentas que suben de a cientos: parecen extraídos.
- Torino de cristian1996coronel (4.000 triángulos): se reconoce, pero de cerca queda muy por debajo de los demás.
- Taunus de ARDmation: es el modelo europeo de los 80, distinto del que se fabricó acá.
- Escort XR3 y Vento: chapa y vidrios con defectos a la vista.
- Sin ningún resultado con licencia libre: Cronos, 3CV argentina y Suran.

## Cómo se suma un auto

Todo sale de cuatro lugares; el resto del juego lo toma solo (`suma`, en `src/vehiculos/garaje.js`).

1. **El modelo.** `node survey/sketchfab.mjs` lo baja a `survey/cache/sketchfab/<id>/`. Una fila en `DENSOS` y otra en `LIVIANOS` (`survey/autos-ajustes.mjs`). `survey/autos-denso.mjs <id>` deja el de cerca (unos 25 mil triángulos) y `survey/autos-livianos.mjs <id>` el de lejos (5.500 a 6.200).
2. **La ficha**, en `src/vehiculos/garaje.js` (`NUEVOS`): los campos están explicados arriba de todo de ese archivo.
3. **El sonido**: una fila en `public/sonido/motores.js`.
4. **El crédito**: `credito.json` del modelo en `public/autos/creditos.json`, y `node survey/creditos-autos.mjs`.

`garaje.test.js` dice qué falta. Después, `ruedas`, `rigid`, `molde`, `estetica`, `interior`, `parante`, `detalle` y `vida`.

### Herramientas

| Guion | Para qué |
| --- | --- |
| `survey/autos-mira.mjs glb salida.jpg` | Cuatro vistas de un glb sin abrir el juego |
| `survey/autos-juntas.mjs glb prefijo` | Lado, arriba, frente y cola con cuadrícula en metros y en los ejes del auto propio: de ahí salen ópticas, capó, puerta y patentes |
| `survey/cache/autos-nuevos/tabla.mjs id largo [regex] [mín] [yaw]` | Las piezas sueltas del original con su caja |
| `survey/cache/autos-nuevos/arma.sh id n [j] [pub]` | Denso y foto; `j`, las juntas; `pub`, liviano y copia a `public/autos/` |
| `survey/cache/autos-nuevos/hojas.py` y `foto.sh` | Las hojas de vitrina: cuatro vistas, dentro, noche y choques, piezas del taller |
| `survey/cache/autos-nuevos/partida.mjs` y `tano.mjs` | Elegirlo desde el garage en una partida, y correr contra el Tano |
| `survey/garaje.mjs` | 0 a 100, final, frenada y rolido contra lo publicado |

### Trampas

- El simplificador deja un modelo de millones de triángulos sin bajar si la malla viene cortada por las normales en cada arista: `modo: ["Prune", "Permissive"]` (R4 liviano, 405).
- Un forro pegado por adentro a la chapa la atraviesa al simplificar: `forro` lo saca (405).
- Una pieza lleva el nodo de su primera cara, y el autor puede haber partido la chapa en varios nodos: con `fueraNodo` se va un pedazo de capó. Mejor sacarla en `es`.
- Un filete fino del largo del auto parece "tapado" porque se compara con su caja: bajar `asoma`.
- Las ruedas van de catorce lados; con menos de 300 vértices `prepare` las descarta.
- El largo de los vidrios ubica la butaca: con una luneta larga (Fuego, R4) hay que decir `butaca`.
- Rejillas de panal o de barritas: sacarlas y ponerlas en `rejas`.
- El modelo trae el arco bien hecho y nada atrás: `arch: { r, rear, forro: true }` pone el tambor negro sin recortar la chapa y saca los pedazos sueltos. `r`, apenas más grande que el arco (`survey/cache/autos-nuevos/arco.mjs id` lo mide por ángulo).
- Vidrios dobles: los de adentro quedan tapados a medias y se ven dientes por el parabrisas. `cara` recibe la normal: se dejan sólo los que miran para afuera (Duster).
- Una pieza grande con dos colores (óptica de atrás): `corta` la parte por un plano y `cara` le da un nombre a cada mitad.
- `rejas` con `punta`: esquinas redondeadas (la parrilla del 404).
- Paragolpes un escalón más adelante que lo de abajo: `borde` (molde.js) seguía a los dos y el labio salía hecho una ve (R9, Fuego). Ya elige uno solo.
- `survey/cache/autos-nuevos/caja.mjs id x0 x1 y0 y1 z0 z1` dice qué caras hay en una caja; `bajo.mjs id`, qué chapa del capó no se abre con él.
- `aberturas`: el capó entra con 14 puntos y la puerta con 20. Con uno de más, el sombreador cierra antes y queda una punta de chapa colgando (Argo). Lo mira `garaje.test.js`.
- En el liviano la cubierta puede quedar soldada a otra pieza y la rueda sale corrida: `ejes: [adelante, atrás, radio]` (Argo, Spazio). Lo mira `detalle.test.js`.
- `escape.x`: positivo es la izquierda del auto, visto de atrás. Con el signo cambiado, el caño del taller sale del otro lado que el de fábrica.
- El reparto de freno (`bias`): con poco adelante se va de cola frenando en curva (`sensacion.test.js`); con mucho, `survey/garaje.mjs` da la frenada más larga. Mirar los dos.
- `alisa(es, x, y, z, N)`: una arista viva del modelo que en el auto es una curva (el costado del R9). `discos`: tapa lisa para un redondel sin letras (Argo).
- Faros: `fondo` 4 y 5, un rectángulo con reflector y su canto (`tazas` tiene que ser el tamaño de la lente); 1.25, tazas con caja plateada y vidrio liso (Duster).
- LIVIANOS: `tris` tiene que ser menos que los que trae el modelo, o el simplificador se cae (R9).

## Cifras: medidas en el juego (`survey/garaje.mjs`) contra las publicadas

| Auto | 0 a 100 | Final | Publicado | Fuente |
| --- | --- | --- | --- | --- |
| Spazio TR | 14,6 s | 153 km/h | 16,3 s; 142 | https://www.monkeymotor.net/2019/02/ficha-tecnica-fiat-147-spazio-tr-13-1987.html |
| Renault 4 GTL | 27,4 | 122 | en la ficha | https://www.ultimatespecs.com/car-specs/Renault/107/Renault-4-GTL.html |
| Fuego GTX | 10,6 | 187 | 11; 186 | https://parabrisas.perfil.com/noticias/clasicos/asi-probabamos-al-renault-fuego-test-prueba-de-manejo-coupe-cupe-gtx-gta-max-ford-sierra-xr4.phtml |
| 405 SRi | 10,2 | 201 | 9,9 s; 43 m de frenada | https://parabrisas.perfil.com/noticias/clasicos/asi-probabamos-al-peugeot-405-test-prueba-de-manejo-sri-abs-argentina-revista-parabrisas-retro-1994-sevel-presentacion-auto-406.phtml |
| 404 | 22,6 | 149 | 24,3; 147 | https://parabrisas.perfil.com/noticias/clasicos/asi-probabamos-al-peugeot-404-test-argentina-retro-prueba-de-manejo-lanzamiento-debut-403.phtml |
| Duster 2.0 | 11,3 | 176 | 11,68; 178 | https://www.16valvulas.com.ar/prueba-nueva-renault-duster-4wd/ |
| Renault 9 GTL | 12,4 | 169 | 12,13; 166,7 | https://parabrisas.perfil.com/noticias/clasicos/fiat-duna-renault-9-scl-gtl-test-prueba-manejo-argentina-retro-1994.phtml |
| Argo 1.8 | 10,2 | 198 | 10,6; 188 a 190 | https://autotest.com.ar/pruebas/fiat-argo-precision-pack-premium-1-8-mt/ y https://www.auto-data.net/en/fiat-argo-1.8-e-torq-130hp-automatic-33696 |

**SAE y DIN.** Los 73 CV del 404 son SAE brutos: el motor en el banco sin ventilador, filtro ni escape. Con 73 en la física el 404 hacía 16 s de 0 a 100, contra 24,3 medidos por Parabrisas; con 52 da lo de la revista. El garage muestra "73 CV SAE" (`sae` en la ficha multiplica sólo lo que se muestra). El consumo deducía la cilindrada del par y lo tomaba como de un litro: `litros` la dice, y `rinde` es cuánto aprovecha la nafta contra un motor de hoy. Da 12,4 l/100 km en ciudad y 10,1 en ruta; Parabrisas en 1974 midió 7,8 y 9,97 km/l.

`publicada` (Duster y Argo) hace lo mismo cuando la ficha rebaja el par: acá la caja no pierde nada, y con los 143 CV enteros la Duster salía más rápida que la medida.

## Comprobado y pendiente

- Los nueve: cuatro vistas con foto real al lado (`survey/cache/autos-nuevos/juego/<id>-hoja.jpg`), por dentro, vano y puertas, versión de lejos (`-b`), noche y tres choques (`-n`), veinte piezas del taller (`-p`).
- Arranque en Callao: diez modelos, 2.961 KB, ninguno de los nuevos. Al elegir el Argo baja sólo `argo.glb` (624 KB). Los livianos del tránsito bajan solos a los 100 s. Sin errores de página. Capturas en `survey/cache/autos-nuevos/partida3/`; `menu2.jpg` es el garage con los 16, que entran sin barra a 1280 x 720.
- **Manejados en el juego los siete que faltaban**, en una sola partida (`survey/cache/autos-nuevos/maneja.mjs`, hoja en `maneja/hoja.jpg`): 0 a 100 a fondo con la tecla, frenada con la tecla, medio kilómetro de la RN 2 a 90 con tránsito y una esquina de Lavalle. Ninguno golpeó nada ni se fue de la huella.

| Auto | 0 a 100 manejando | El garage dice | De 100 a 0 manejando | El garage dice |
| --- | --- | --- | --- | --- |
| Renault 4 | 27,3 s | 27,4 | 54,9 y 58,1 m | 51 m |
| Fuego | 10,7 | 10,6 | 43,3 | 46 |
| 405 | 10,2 | 10,2 | 39,7 | 43 |
| 404 | 22,6 | 22,6 | 41,1 | 43 |
| Duster | 11,3 | 11,3 | 40,3 | 42 |
| Renault 9 | 12,4 | 12,4 | 43,9 | 47 |
| Argo | 10,2 | 10,2 | 40,7 | 42 |

  La frenada en pantalla empieza a contar un cuadro tarde (de 97 a 99 km/h), y por eso da algo menos. La del Renault 4 da de más y no se buscó por qué.
- **El Argo parado era el piloto de la herramienta** (`survey/conductor.mjs`), no el auto: detrás de otro en un semáforo frena hasta quedar quieto, la caja marca R, y arranca cuando el de adelante se va. Con el teclado, en el mismo lugar, llega a 48 km/h en 3,5 s, con la cámara de atrás y con la aérea.
- **La ficha del garage es la de manejar** (`src/fisica/ficha.js`): corre el auto con `rigid.js`, la misma física del juego. `survey/garaje.mjs` usa lo mismo. `ficha.test.js` lo compara para los 16 autos.
- **Por dentro** (`cab-b.jpg`): el pie del parabrisas queda parejo y a plomo (Duster, Renault 9, Corolla), el burlete ya no se dobla sobre el parante (Argo, Gol), los parantes del medio y de atrás van tapizados y tapan la rendija de las puertas (`medio()` y `trasero()` en `parante.js`), y el cuadro del Renault 4 va montado arriba de la plancha.
- `survey/cache/autos-nuevos/dentro.mjs` dibuja el interior sin placa, con cada tapa de un color: sirve para ajustar `parante.js` sin hacer fila.

- **El auto "con luz propia" de noche** (lo vio naturaleza en Salta) era la silueta de un estacionado, la caja de ~130 triángulos que reemplaza al modelo a más de 70 m; con la cámara separada del auto se la ve de cerca. Su material (`impostorMaterial`, uno solo para todos los modelos, nuevos y de antes) sumaba un relleno propio también de noche. Medido con los mismos autos en fila en la RN 2, sin faros encima: el blanco daba 57 de 255 y el modelo 16. Ahora de noche el relleno es cero y da 22 (modelo 17, misma toma; `survey/cache/autos-nuevos/silueta-noche.png`, arriba antes, abajo ahora); de día da lo mismo que antes. Con los faros o los faroles encima, la diferencia casi no se notaba. Las versiones `-lod` del tránsito usan el mismo material que las de cerca, sin relleno. Prueba en `models.test.js`; herramienta, `survey/cache/autos-nuevos/fila-noche.mjs`.
- Queda: la silueta no tiene ópticas ni patente, y de cola el blanco se ve más claro que el modelo (con zoom de 5; a tamaño normal son unos píxeles). En el Renault 12 asoman dos triángulos oscuros en el techo mirando para atrás, y en el Corolla unas motas en el parante de atrás (`cab-d.jpg`).

## Marcas

No se agregó ninguna. Lo que los modelos traían y sigue puesto, mirado en cada `.glb` de cerca (frente y cola). El dueño decidió el 25/12 que los emblemas que ya vienen en los modelos se quedan, en los nuevos y en los de antes. La Duster y el Argo siguen lisos, porque ahí habría que dibujar uno:

| Auto | Qué lleva |
| --- | --- |
| Renault 4, Fuego, Renault 9 | Rombo en la parrilla |
| Peugeot 405 | León en la parrilla |
| Peugeot 404 | Escudo liso adelante; "PEUGEOT" en la tapa del baúl |
| Fiat 147 Spazio | Cinco barras y "FIAT" en la parrilla; "FIAT" y el nombre del modelo atrás |
| Fiat Uno | Cinco barras en la parrilla |
| Duster, Argo | Nada: se sacaron el escudo y las letras. La Duster sigue la barra cromada de punta a punta; el Argo lleva un disco liso |
| De antes: Gol | Escudo VW adelante y atrás |
| De antes: 208 | León y "208" adelante; león, "PEUGEOT", "208" y versión atrás |
| De antes: Corolla | Escudo adelante y atrás, y letras atrás |
| De antes: Renault 12 | Letras atrás |
| De antes: Ka (tránsito) | Óvalo liso adelante; escudo y "Ka" atrás |
| De antes: Hilux, 504, furgón | Sin escudo que se lea (el furgón, un disco liso y una leyenda chica atrás) |

Si alguna vez hubiera que sacarlos: devolver nada en `es` para esa pieza (survey/autos-ajustes.mjs) y volver a armar.
