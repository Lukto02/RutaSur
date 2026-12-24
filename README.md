# Ruta Sur

Prototipo web de conducción y exploración de Argentina. Requiere conexión a internet, WebGL 2 y Node.js reciente. Probado con Node 24 en Windows.

## Organización del código

`index.html` carga `src/main.js`. El resto está en `src/` por tema, cada módulo con su prueba (`*.test.js`) al lado. Los nombres de archivo no se
repiten: donde este README dice `city.js`, es `src/transito/city.js`.

| Carpeta | Qué hay |
| --- | --- |
| `src/mapa` | La carga de cada tesela (`world.js`), edificios, comercios, cobertura y ortofotos |
| `src/terreno` | Relieve, montaña, horizonte y agua |
| `src/calles` | Calzadas, puentes, cruces, señales, veredas, peajes, vías y Metrobús |
| `src/barrios` | Casas, cuadras, locales, barrios populares, estilos regionales y estaciones de servicio |
| `src/centro`, `src/pueblos`, `src/hitos`, `src/aeropuertos` | El centro porteño, los centros de los pueblos, los lugares hechos a mano y los aeropuertos |
| `src/campo`, `src/vegetacion`, `src/rutas` | Cultivos y máquinas; biomas, árboles y pasto; lo que hay al costado de la ruta |
| `src/vehiculos`, `src/fisica`, `src/choques` | Modelos de autos, camiones y motos; manejo y contacto; daños |
| `src/transito`, `src/policia`, `src/gente` | El tránsito, los patrulleros, y los peatones, ciclistas y animales de la ciudad |
| `src/taller`, `src/modos`, `src/viajes` | Taller y tuneo; rally, autódromos y picadas; viajes, GPS y vuelo por satélite |
| `src/graficos`, `src/cielo`, `src/sonido`, `src/interfaz` | Post-proceso y calidad; hora y clima; sonido; menú, avisos, minimapa y cámaras |
| `src/fotos` | Fachadas a partir de fotos de calle |
| `public/` | Datos que se sirven tal cual: el mapa cortado en miles de teselas chicas, modelos, sonidos y texturas |
| `survey/`, `datos/` | Herramientas para medir, capturar y preparar datos. No son parte del juego |
| `docs/` | Documentos de diseño |

## Escobar

[Entrada desde la RN 9](http://localhost:5194/?destino=Escobar) · [YPF de la RP 25](http://localhost:5194/?estacion=2378599337) · [Shell de Colectora Oeste](http://localhost:5194/?estacion=1464220352)

En el mapa, acercate a Escobar a partir de zoom 12. Los puntos naranjas permiten viajar a una estación. El acceso de Escobar comienza en la bajada de Panamericana frente a la YPF de Intendente Larghi. Avanzá hacia los surtidores y doblá a la izquierda para seguir la calle interna. Las columnas, los surtidores y la tienda tienen colisión. El ingreso y la salida se pueden manejar sin cambiar de cámara.

Se procesaron 465.554 contornos satelitales con alturas estimadas en 119 teselas de Escobar y zonas vecinas. Se filtran los que interfieren con calles o estaciones. Las fachadas, los techos y las aberturas se generan con modelos locales. No se verificó la apariencia de cada vivienda. Los comercios se asignan a la construcción más próxima a su punto cartográfico, con un margen de ocho metros. La posición del local puede diferir de la real. El arbolado es ilustrativo.

En la región hay 59 ubicaciones de carga derivadas de OpenStreetMap. Algunas estaciones tienen varias cubiertas. En 27 casos hay geometría de techo etiquetada explícitamente. Los demás usan el edificio, el predio o una forma orientada según la calle. Las islas, surtidores y carteles son aproximados. Fuera de esta zona, las teselas que identifican combustible usan una versión genérica. No se garantiza cobertura en todo el país.

## Centro de Buenos Aires

**F** alterna entre la cámara del capó y la vista aérea. La rueda cambia la altura de vuelo de 42 a 440 m. **H** oculta el tablero y los controles. El auto se sigue manejando en ambas vistas. **C** recorre las cuatro cámaras.

El centro usa un conjunto local de 15.640 contornos de GlobalBuildingAtlas con alturas medidas por la Ciudad (`survey/centro-alturas.mjs`). El área de extracción es de aproximadamente 2,7 × 2,7 km. Se excluyen algunas geometrías en la calzada y donde se modeló el frente fotográfico. Los polígonos se procesan en segundo plano en celdas de 180 m con tres niveles de detalle. Las alturas no son mediciones catastrales. Las superficies sin fotos, las ventanas, los retranqueos y los volúmenes de azotea son aproximaciones. El mapa de sombras se calculó para una única dirección solar. El tránsito local de la calzada norte es simulado. Los vehículos repiten recorridos y no interpretan todos los semáforos o cruces. Las demás regiones usan los datos disponibles para cada zona.

La distribución incluye capas geográficas para uso no comercial. Consultá los [créditos y licencias](public/nueve/creditos.txt).

## 9 de Julio

La partida inicia con cámara sobre el capó. Arrastrá sobre el escenario para mirar alrededor y soltá para centrar la vista. Las fachadas fotográficas del lado este del Obelisco se cargan durante la conducción. El botón Fotos abre un visor independiente opcional. [Método, cobertura y límites de la reconstrucción](survey/README.md).

## Jugar

Abrí **Jugar.cmd** o ejecutá `npm ci` y luego `npm run dev -- --port 5194` desde esta carpeta. El servidor local se detiene con Ctrl+C. Para compilar los archivos estáticos usá `npm run build` y serví la carpeta dist en la raíz de un sitio.

- **WASD o flechas** para acelerar, doblar, frenar y hacer marcha atrás. Espacio acciona el freno de mano.
- **T** cambia el manejo (se recuerda en el navegador; `?manejo=derrape` en la dirección también lo elige). **Normal**, el predeterminado, es un sedán de 1200 kg con tracción delantera (ver "Manejo y tránsito"): 0 a 100 km/h en 11 s con caja automática de cinco marchas, 189 km/h de final, de 100 a 0 en 41,5 m con ABS, el volante se endurece con la velocidad y a fondo dobla a unos 0,7 g sin cruzarse; el freno de mano traba las ruedas de atrás y, doblando, lo cruza. **Derrape** es el auto arcade de antes: al doblar con velocidad pierde adherencia, el freno de mano lo cruza y aparecen marcas de neumáticos y el puntaje de derrape.
- **G** (garaje) cambia el auto propio por el siguiente modelo real: Gol, 208, R12, Uno, Corolla, Hilux, 504 y furgón, cada uno con un color típico. Se recuerda en el navegador. Sólo cambia el aspecto: el manejo es el mismo.
- **C** cambia entre seguimiento, capó, panorámica y aérea. **R** busca una vía cercana. El botón ♫ prende o apaga el sonido (arranca con el primer clic o tecla y se recuerda en el navegador; ver "Sonido"). **Q** toca bocina.
- **Escape** abre el menú de pausa: mapa, viajes, rally, garaje, taller, ajustes, controles y créditos. Con joystick, Start; Back abre el mapa y la cruceta para arriba hace lo de la E.
- **M** abre el mapa del IGN. Elegí uno de los destinos, hacé clic sobre el mapa o escribí latitud y longitud en grados decimales separadas por coma. Podés viajar al punto elegido o abrir fotos cercanas.
- **V** busca una foto a menos de 90 metros del auto. Usá W y S para avanzar o retroceder por la secuencia de KartaView. V o Escape vuelve al auto cerca de la última toma. Si falta cobertura, el juego conserva el modo 3D.

## Alcance

La partida empieza sobre la avenida 9 de Julio. Se cargan teselas alrededor del vehículo. El mapa acepta coordenadas en un rectángulo que incluye la Argentina continental y Tierra del Fuego. No se verificó cada localidad. El viaje intenta ubicar el auto a menos de 350 metros del punto pedido. Si no encuentra calle, conserva la ubicación. El sistema de coordenadas usa una escala local fija por viaje, por lo que la distancia pierde precisión al alejarse mucho de la latitud de origen.

El modo 3D usa calles vectoriales, relieve e imagen satelital. El centro porteño está nivelado para evitar pendientes artificiales. El Obelisco tiene geometría propia. Se aprovechan polígonos y alturas cartografiadas donde existen. Fuera de los frentes reconstruidos, las fachadas, el arbolado, algunos edificios, las veredas y el ancho de las calzadas se generan de manera aproximada. Puede haber solapamientos, desniveles, faltantes y vías cortadas. Hay tránsito en las calles de alrededor del auto (city.js) y, en el tramo central de la 9 de Julio, el relevado a mano. No se simulan túneles, puentes a distinto nivel o barreras de agua. Las colisiones con muros son simples. El manejo usa velocidad longitudinal y lateral, giro, pérdida de adherencia, pendiente y resistencia por superficie, con subpasos de hasta 1/120 s.

La vista real muestra fotos consecutivas, a veces de años anteriores, con el ángulo de la cámara de captura. El visor recorre imágenes individuales. La conducción continua con los frentes reconstruidos se realiza en la escena 3D. Las maniobras y los derrapes pertenecen al modo 3D. Los proveedores externos reciben solicitudes de las zonas consultadas y pueden limitar o interrumpir el servicio.

## Datos y créditos

- Tipografía [Archivo](https://github.com/Omnibus-Type/Archivo), de Omnibus-Type, [SIL OFL 1.1](public/fuente/OFL.txt).
- [OpenFreeMap](https://openfreemap.org/) © [OpenMapTiles](https://openmaptiles.org/), datos © [colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright).
- [Mapa base del Instituto Geográfico Nacional de la República Argentina](https://www.ign.gob.ar/AreaServicios/Argenmap/introduccion).
- [Mapzen Terrain Tiles, fuentes y atribuciones](https://github.com/tilezen/joerd/blob/master/docs/attribution.md), formato Terrarium en AWS (respaldo del relieve).
- Relieve © [Mapterhorn](https://mapterhorn.com/attribution); en la Argentina, Copernicus DEM GLO-30: © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. Uso libre con esa cita ([licencia del Copernicus DEM](https://spacedata.copernicus.eu/documents/20123/121286/CSCDA_ESA_Mission-specific+Annex_31_Oct_22.pdf)).
- Cobertura del suelo: © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), servida por [Microsoft Planetary Computer](https://planetarycomputer.microsoft.com/dataset/esa-worldcover).
- Para comparar (no las usa el juego, sólo `datos/`): MDE-Ar v2.1 de 30 m © [Instituto Geográfico Nacional](https://www.ign.gob.ar/NuestrasActividades/Geodesia/ModeloDigitalElevaciones/Introduccion), Ley 27.275; Copernicus GLO-30 del [registro abierto de AWS](https://registry.opendata.aws/copernicus-dem/).
- Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2020). [CC BY-NC-SA 4.0](https://cloudless.eox.at/license-non-commercial). La capa usada es para uso no comercial.
- Ortofotos © [Instituto Geográfico Nacional de la República Argentina](https://www.ign.gob.ar/), servicio WMS de imagenes.ign.gob.ar. Reutilización libre con cita de la fuente según el art. 2 de la Ley 27.275 de acceso a la información pública.
- Aeropuertos (`public/aeropuertos/`: pistas, rodajes, plataformas, edificios y mangas): extracto de [Geofabrik](https://download.geofabrik.de/south-america/argentina.html), datos © [colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright), [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).
- Semáforos, carteles, sendas y calzadas de hormigón o adoquín: extracto de [Geofabrik](https://download.geofabrik.de/south-america/argentina.html), datos © [colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright), [ODbL](https://opendatacommons.org/licenses/odbl/). Los archivos derivados de `public/osm/` quedan bajo la misma licencia.
- Fotos © [colaboradores de KartaView](https://kartaview.org/landing/open-imagery), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Cada secuencia tiene un enlace desde el visor.

- [Fotogrametría de KartaView y materiales CC0 de Poly Haven](public/nueve/creditos.txt). Texturas CC0 de [Poly Haven](https://polyhaven.com/license) en `public/tex/`: [asphalt_04](https://polyhaven.com/a/asphalt_04), [concrete_tiles](https://polyhaven.com/a/concrete_tiles), [bark_platanus](https://polyhaven.com/a/bark_platanus), [red_brick](https://polyhaven.com/a/red_brick) (`ladrillo.jpg`) y [grey_plaster_02](https://polyhaven.com/a/grey_plaster_02) (`revoque.jpg`, en gris), achicadas a 1k (512 px la corteza, el ladrillo y el revoque); la normal y la aspereza van juntas en un JPG (`*_nr.jpg`: normal en R y G, aspereza en B).

## Verificación

`npm test` prueba la física y la proyección vial. Con el servidor en el puerto 5194, ejecutá `npx playwright install chromium` y `npm run check` para probar el juego, el viaje a Bariloche y la secuencia de fotos de Buenos Aires. Las pruebas de navegador requieren acceso a los proveedores. Para comprobar las vistas aérea y de seguimiento usá `node survey/skyline-check.mjs`. Las pruebas `node survey/ypf-check.mjs` y `node survey/escobar-check.mjs` comprueban el ingreso a la YPF y el cruce de la Shell, respectivamente. El renderizado por software de estas pruebas no permite estimar los FPS en una GPU dedicada.

**Capturas rotas: el contexto WebGL se perdía por los lienzos 2D en la GPU.** Qué pasaba: las capturas con
`GPU=1` salían con las casas negras, los árboles sin hojas y sin la foto del suelo
(`survey/consola.mjs`: "Shader Error 1282 - VALIDATE_STATUS false" y `CONTEXT_LOST_WEBGL`). En Escobar
(-34.34962, -58.79316) pasaba en 4 de 4 corridas, entre 1 y 3 s después del primer cuadro completo. Primero
se le echó la culpa a la PC cargada (Intel integrada, muchos Chromium) y después a la memoria de video, y
ninguna de las dos era la causa. Por qué: con `DEBUG=pw:browser REGISTRO=1`, `survey/memoria-gpu.mjs` muestra
lo que escribe el proceso de la GPU de Chromium: "SharedContextState context lost via Skia" y "Restarting GPU
process". Skia es lo que dibuja los lienzos 2D, que Chromium pone en la GPU por defecto. En el primer cuadro
three sube a WebGL de una vez los ~40 lienzos de las texturas (atlas de autos y motos, el regional de
1024 × 3840, carteles, ladrillos, nombres de calles), y cada subida es una copia GPU a GPU por Skia. Ahí se cae
el contexto compartido y, con él, el de WebGL. No era la memoria: se perdía con 350 MB y también una vez con
5 MB subidos, la placa tiene 16 GB compartidos con 3 GB en uso, y Windows no registró ningún reinicio de la
placa (TDR). El "1,2 GB" que medía memoria-gpu.mjs era la cuenta duplicada: después de perderse el contexto,
three vuelve a subir todo y lo viejo nunca se resta. Qué se hizo: `lienzos.js` (lo primero que importa main.js)
pide todos los contextos "2d" con `willReadFrequently`, y Chromium los deja en la CPU. Para texturas que se
dibujan una vez, eso no cambia el dibujo y la subida pasa a ser una copia de memoria común. Además, en la misma
tanda, los atlas de los autos livianos (tránsito y estacionados) y de las motos bajaron de 2048 a 1024
(`ATLAS_LOD`, models.js y motos.js; el auto propio sigue en 2048, y sin texturas son de 4 × 4): las texturas
de la escena en Escobar pasaron de 436-477 MB a 212-238 MB. Cómo se comprobó: con
`--disable-accelerated-2d-canvas` (variable `ARGS` de memoria-gpu.mjs), Escobar anduvo 70 s sin perder el
contexto. Con lienzos.js y las banderas de siempre, Escobar y Córdoba (-31.4189, -64.1935), corriendo las dos a
la vez, anduvieron 170 s después del primer cuadro sin perderlo, con un pico de 455 y 511 MB, y la captura
de Escobar con `GPU=1` (`survey/captura.mjs`) sale con las casas, los árboles con hojas y la foto del suelo. El inventario por
dueño (`survey/memoria-gpu.mjs`, al final) da en Escobar: texturas 298 MB, de las que la sombra (dos cascadas
de 2048) es 75 MB y la ortofoto 2048² 21 MB cada una; buffers 125 MB; el MSAA de post.js 32 MB. Lo "sin dueño"
son 30 MB (destinos internos de three). `survey/turno-gpu.mjs` (a lo sumo dos Chromium con GPU a la vez)
sigue: no era la causa, pero no hace daño.

## Ortofotos del IGN: piso, techos, árboles, piletas y calzadas

El IGN publica por WMS 278 vuelos fotogramétricos (ciudades y rutas de todo el país, de 2 a 50 cm por píxel). `ign-layers.js` es la lista sacada de GetCapabilities con la extensión y el año de cada capa. Para cada tesela z14 (`ortho.js`) se piden en EPSG:3857 las capas que la tocan, de la más vieja a la más nueva (la última de la lista se dibuja arriba), a 2048 px, más o menos 1 m por píxel. Donde no hubo vuelo el servidor devuelve blanco puro. El worker marca como sin dato los bloques de 16 px con 97 % o más de blanco y los completa con Sentinel-2. Sin cobertura, o si la tesela queda casi toda en blanco, se sigue usando Sentinel-2.

Todo el análisis corre en `ortho.worker.js`, con las funciones puras de `ortho-analysis.js`:

- **Piso.** La foto reemplaza la imagen satelital. El shader le suma detalle fino de pasto o tierra y deja de teñir de verde. Antes se borran de la foto los techos y las copas, que ya están en 3D: pintados en el suelo se veían como manchas rojas al lado de cada casa (la foto no es ortogonal y el techo queda corrido) y verdes debajo de cada árbol. Se marcan las huellas agrandadas 1,2 m por lado y el 90 % de cada copa colocada, y se rellenan con el color de alrededor con una pirámide "push-pull" (`fillHoles`): se achica la imagen promediando sólo lo válido y se vuelve a agrandar completando los huecos. Las calles no sirven de fuente (se dibujan encima y teñirían de gris los jardines).
- **Techos.** Se toma la mediana del color dentro de cada huella, achicada 90 cm para no tomar el borde, sin contar copas, piletas ni sombras. Un color rojizo da teja, uno claro y desaturado en un galpón da chapa, y el resto es losa. Si una mitad del techo es más clara que la otra sobre el eje mayor o menor, el techo es a dos aguas y la cumbrera queda en el sentido medido. Con las dos mitades contrastadas y una planta casi cuadrada, es a cuatro aguas. Las losas llevan parapeto y, muchas, tanque de agua.
- **Árboles.** Una copa es verde de más (ExG), con textura o oscura. Los centros se colocan cada ~4 m con separación según el radio. El radio sale de cuánta copa hay alrededor, de unos 2,5 m en un árbol suelto a 5 m en monte cerrado, y el color de cada árbol es el medido. Se colocan primero los sueltos, así el tope de 30.000 por tesela ralea el monte y no la vereda. Cerca se dibujan con tronco, tres planos cruzados y uno arriba, y pasando los 380 m con dos planos sin tronco ni sombra.
- **Piletas.** Una mancha celeste de 8 a 300 m² fuera de las casas es una pileta, con borde y agua orientados según la mancha.
- **Calzadas.** En OSM casi ninguna calle del conurbano tiene `surface`. Se toma la mediana del color sobre el eje de cada tramo, sin copas ni sombras. El hormigón y el adoquín no salen de la foto sino de OSM (ver "Semáforos, carteles, sendas y adoquines"). La tierra sale de calibrar cada tesela con sus propias calles etiquetadas en OSM (`calibrateSurfaces`): un tramo es de tierra si entre los 7 etiquetados de color más parecido hay bastantes más de tierra de lo común en la tesela. Si la tesela no tiene al menos 5 ejemplos de cada clase, no se pone tierra por la foto. Lo etiquetado en OSM manda. Un tramo sin medir hereda la superficie de sus vecinos del mismo tipo, y un tramo corto que contradice a todos sus vecinos toma la de ellos. Autopistas, rutas y primarias nunca pasan a tierra. Las calles de tierra se manejan con la adherencia de ripio y el HUD dice TIERRA u HORMIGÓN. El hormigón va en losas de 4 m a lo largo por 3,6 m de ancho desde el eje, cada una con su tono, y con juntas selladas oscuras de unos 2,5 cm. Las juntas se dibujan en el shader con las UV del tramo (distancia y corrimiento lateral) y se esfuman con la distancia para que no titilen. Las calles de hormigón no llevan pintura.

Mientras baja la foto se ven árboles de vereda estimados, que después se reemplazan por los medidos.

Lo que se aprendió armándolo:

- **La foto puede ser de invierno.** En el AMBA de 2013 los plátanos y fresnos de vereda no tienen hojas y la detección no los ve. Por eso se agregan los árboles de vereda estimados donde no se midió ninguna copa a menos de ~6 m.
- **Algunas huellas son piletas.** GlobalBuildingAtlas trae piletas como si fueran edificios. Una huella chica que es celeste en más del 42 % pasa a pileta, sin paredes ni colisión.
- **Las sombras confunden las losas.** La sombra de un tanque o de una medianera contrasta las mitades de una losa. Con umbrales bajos (13 %) salían demasiados techos a dos aguas. Ahora hace falta un 20 % de diferencia y 17 niveles de gris.
- **Árboles.** La primera versión probaba todas las celdas y ordenaba por llenado. Tardaba 15 s por tesela y llenaba el tope con monte. Con candidatos cada ~4 m y una grilla plana para la separación tarda unos 0,4 s.
- **El color de la calle no alcanza para saber si es de tierra.** Con 14.500 tramos etiquetados en OSM de 11 ciudades (`survey/calzadas-check.mjs` los junta y `survey/calzadas-ajuste.mjs` mide), la regla fija de color (marrón y saturado = tierra) marcaba como tierra el 62 % de las calles pavimentadas y acertaba el 12 % de las veces. Córdoba quedaba con 206 tramos de tierra en una tesela del centro. Corregir el balance de blancos o ajustar una regresión logística dejando una ciudad afuera no pasó del 23 % de acierto: en Santa Rosa la tierra es más oscura que el pavimento, en Córdoba y Corrientes más clara, y en Posadas todo es rojizo. Lo que funciona es comparar contra calles del mismo vuelo. Con la calibración por tesela, dejando afuera un tramo por vez, acierta el 73 %, encuentra el 39 % de la tierra y marca el 2,3 % del pavimento; en la tesela de Córdoba quedan 6 tramos de tierra. En el centro de Escobar y en Trelew la tierra se parece demasiado al pavimento y no se encuentra; esas calles quedan pavimentadas, que es el error que menos se nota. Sumar los ejemplos de las otras teselas del mismo vuelo no ayuda: encuentra 60 tramos de tierra más pero marca 51 de pavimento (precisión del 73 % al 70 %), y usarlos sólo cuando la tesela no tiene ejemplos suma 2 tramos. Lo que limita no es la cantidad de ejemplos sino que los colores se superponen; `calzadas-ajuste.mjs` mide las tres variantes.
- **El hormigón tampoco se ve en la foto.** Con los tramos de hormigón y de asfalto etiquetados en OSM en 9 ciudades (`survey/hormigon-ajuste.mjs`), el gris claro con balance de blancos encontraba 39 de 1.412 avenidas de hormigón y marcaba 555 de 3.301 de asfalto: 7 % de acierto cuando al azar sería 30 %. Va al revés: el hormigón viejo se ve oscuro y el asfalto gastado, claro. Subir el umbral de luminancia a 150, 160 o 170 baja los errores pero no encuentra casi nada; en Santa Rosa seguía marcando el 20 % del asfalto. En calles comunes encontraba 241 de 2.131. Por eso el hormigón viene sólo de OSM.
- **Tiempos.** Las pruebas con Playwright usan SwiftShader, que ocupa todos los núcleos, así que el worker tarda de 10 a 30 s por tesela. Solo, sin escena, analiza una tesela de Córdoba con 20.000 casas en ~1 s (0,5 s los techos). La bajada del WMS tarda de 4 a 40 s. Cada tesela guarda en `globalThis.orthoStats` los tiempos (`timing`: bajada, análisis y cada etapa) y lo que midió.

Con el servidor en 5194, `node survey/ortho-check.mjs [escobar tierra cordoba mendoza]` espera a que se midan dos teselas y captura la calle y la vista aérea en `survey/cache/orto-*.jpg`. `npm test` incluye techos sintéticos (losa, dos aguas en cada sentido, pileta, copas, sin dato), las capas de Escobar y el mar, y la clasificación y propagación de calzadas.

## Semáforos, carteles, sendas y adoquines de OpenStreetMap

El mapa base (OpenMapTiles) no trae semáforos, PARE, CEDA EL PASO ni sendas peatonales, y de la superficie sólo dice "paved" o "unpaved". OpenStreetMap sí los tiene: en Argentina hay 30.700 semáforos, 22.600 sendas pintadas, 4.600 PARE, 5.600 CEDA EL PASO, 84.000 tramos de hormigón, 8.200 de adoquín, 178.000 tramos con cantidad de carriles, 12.300 lomos de burro, 23.200 pasos a nivel (1.000 con barrera), 18.800 columnas de luz, 282.500 árboles sueltos y 44.700 hileras de árboles. `survey/osm-detalles.py` (con pyosmium) los saca del extracto de Geofabrik en unos 5 minutos y escribe un JSON por tesela z11 en `public/osm/` (5.585 archivos, 49 MB en total, coordenadas enteras de 0 a 65535 dentro de la tesela). Claves: `s` semáforos, `p` PARE, `g` CEDA, `c` sendas, `w` superficie, `n` carriles, `b` lomos, `x`/`xb` pasos a nivel sin y con barrera, `l` columnas, `t` árboles, `tr` hileras. `osm-details.js` baja el de la zona una sola vez y lo pasa a metros del mundo. Para actualizar los datos, se baja el extracto nuevo y se vuelve a correr el script (instrucciones en su encabezado).

- **Superficie.** Un tramo del juego toma el hormigón (1), el adoquín (2) o el asfalto (3, sólo en avenidas y rutas) de OSM si la calle etiquetada corre encima: el punto medio y los dos extremos a menos de 4 m, y paralela (si no, una transversal corta pegada a la esquina también quedaba marcada). Lo de OSM manda sobre la foto, también en avenidas y rutas. El adoquín de granito va en hileras de 14 cm a lo largo con piedras de 23 cm trabadas, cada una con su tono, sin pintura, y el HUD dice ADOQUÍN.
- **Semáforos** (`signals.js`). Uno por cada calle que llega a la esquina, en la vereda derecha y antes del cruce (se maneja por la derecha), con la caja mirando a quien llega y la luz verde prendida. El nodo de OSM suele estar en el centro de la esquina; se retrocede la mitad del ancho de la calle que cruza más 2 m.
- **PARE y CEDA EL PASO.** El nodo suele estar unos metros antes de la esquina, sobre la calle que tiene que frenar. El cartel mira hacia la esquina más cercana del tramo (donde llegan más de dos tramos), en la vereda derecha. El dorso es una chapa gris con la misma silueta.
- **Sendas.** Sólo las pintadas (`crossing=marked`, `zebra`, `uncontrolled`, `traffic_signals` o con `crossing:markings`). Franjas de 50 cm paralelas a la calle, de 3 m de largo, de cordón a cordón.
- **Ciclo de los semáforos** (`signalState` en `signals.js`). 36 s: 15 de verde, 3 de amarillo y 18 de rojo. Las calles de una esquina se reparten en dos grupos (las paralelas a la primera, y las otras) que alternan; cada esquina arranca con un desfase fijo que sale de su posición, así no cambian todas juntas. Las luces prendidas son instancias aparte que se muestran o se esconden en cada cuadro.
- **Mano única.** El mapa base trae `oneway` (1 en el sentido del dibujo, -1 al revés). Los semáforos, PARE y CEDA se ponen sólo para quien puede llegar por esa mano.
- **Nombres de las calles** (`streetnames.js`). La capa `transportation_name` da el nombre de cada línea; cada tramo toma el de la línea que le corre encima (`matchLines`, mismo criterio que la superficie). En cada cruce de dos calles con nombre distinto va un poste azul con dos chapas abreviadas como las reales (AV., GRAL., DR.), una paralela a cada calle y legible de los dos lados. Todos los nombres de la tesela van en una sola textura de 84 renglones y cada chapa elige el suyo con un atributo por instancia. El HUD muestra el nombre de la calle por la que se va.
- **Carriles y flechas.** Los carriles vienen de OSM (`lanes`) o se estiman: en mano única, uno cada 3,3 m después de dejar 2,5 m de estacionamiento (una calle de 7 m tiene uno solo; antes salía una línea de trazos al medio), y dos en doble mano. Mano única: sólo divisiones blancas de trazos. Doble mano con 4 o más: doble amarilla al centro. A 15 m de cada esquina de verdad (donde llegan 3 tramos o más), una flecha por carril en las de mano única y en las avenidas; más cerca quedaba arriba de la senda.
- **Pintura de las calles de ciudad (Ruta 25 en Escobar, fotos c38, o1, o3 y e1).**
  - **Qué pasaba.** Por Belgrano, San Martín y 25 de Mayo (Ruta Provincial 25 dentro de Escobar) el juego pintaba una línea central amarilla de trazos con líneas blancas de borde. Las fotos muestran otra cosa: doble amarilla continua, ninguna línea de borde y la pintura cortada en las sendas. En el juego, además, la doble amarilla pasaba entre las franjas de la senda y quedaba un pedazo en el medio del cruce.
  - **Por qué.** La regla de la línea central estaba pensada para la ruta abierta. En el cruce, OSM corta la calle en la esquina: la senda del otro lado es de otro tramo, y el control de "sobre otra calzada" mira sólo el centro de cada trozo de 6 m.
  - **Qué se hizo.**
    - Dentro de la ciudad (tesela con casas y alguna casa a menos de 40 m del trozo), una calle doble mano de menos de 4 carriles lleva doble amarilla continua, de un amarillo apagado (`0xd9ae4c`, el amarillo saturado de antes se veía de juguete). Las de trazos quedan para la ruta.
    - Las calles de la ciudad con cordón no llevan línea de borde. Las autopistas, las rutas troncales y las calzadas de avenidas con cantero sí.
    - Cada senda de OSM se asigna a su tramo con la misma regla que `signals.js` (`zebraAt`). La pintura (`strip` sobre `B.lines`) se corta 2,5 m a cada lado de la senda. Entre dos sendas a menos de 25 m se borra todo el cruce, y también de la senda a la esquina cuando el tramo termina en un cruce a menos de 20 m.
  - **Cómo se comprobó.** En c38c y o3b, doble amarilla como en la foto. En e1e, el cruce de 25 de Mayo queda sin pintura entre las sendas. `npm test` pasa (40).
  - **Límite.** La foto e1 muestra 25 de Mayo con la pintura gastada (casi no se ve). Eso no se puede saber de los datos.
- **Cordón amarillo en las esquinas (25 de Mayo y Belgrano en Escobar, fotos e1 y c23).**
  - **Qué pasaba.** En la ciudad el cordón de antes de la esquina está pintado de amarillo (prohibido estacionar). En el juego, todos los cordones eran grises.
  - **Qué se hizo.** En las teselas de ciudad, el trozo de cordón que queda a menos de 12 m de una esquina de verdad (3 tramos o más en el nodo) va amarillo, cara y tope. En las avenidas y calles principales va en todas las esquinas; en las de barrio, en una de cada tres (elegidas por la posición de la esquina, así es siempre la misma).
  - **Cómo se comprobó.** En e1f se ven las dos esquinas amarillas como en la foto. `npm test` pasa (40).
- **Pasarelas peatonales (Panamericana en Escobar, fotos r1 y pa1).**
  - **Qué pasaba.** Las autopistas del conurbano tienen una pasarela cada uno o dos kilómetros, y en el juego no había ninguna.
  - **Qué se hizo.**
    - `survey/osm-detalles.py` saca del extracto de Geofabrik las veredas, senderos y escaleras con `bridge=yes` o `viaduct` (clave `fb`, 6.492 tramos).
    - Regenerar `public/osm/` dio los mismos datos de antes en los 5.585 archivos (comparados sin la clave nueva), más 156 teselas que sólo tienen pasarelas.
    - `footbridges.js` arma las que pasan sobre una calle (tres muestras de cada 0,5 m o más sobre calzada). Las de arroyos no se arman.
    - Losa de 2,4 m a 5,4 m sobre la calzada más alta que cruzan. Paño de reja oscuro con pasamanos a los costados.
    - Columnas en las puntas y donde abajo no hay calzada (canteros), con 9 m o más entre una y otra.
    - Una escalera en cada punta: sigue la pasarela hacia afuera o, si ahí hay calzada, va de costado.
  - **Cómo se comprobó.**
    - Con un recorrido del extracto: 840 pasarelas cruzan autopistas (340), rutas troncales (247), avenidas principales (208) y sus ramas.
    - En pa1 (-34,3449, -58,8108), la pasarela sale donde está en la foto, con la escalera del mismo lado. `npm test` pasa (40).
  - **Límite.** La pasarela de r1 (-34,3534, -58,8018; no hay ninguna mapeada a menos de 1,3 km) no está mapeada como puente en OSM, y no sale.
- **Lomos de burro** (`furniture.js`). El punto de OSM se lleva al eje de la calle más cercana (hasta 8 m) y el lomo va de cordón a cordón: 3,2 m de largo, 10 cm de alto, perfil coseno al cuadrado, franjas amarillas y negras. El auto lo copia con las dos ruedas (`world.bump`): sube y cabecea.
- **Ferrocarril** (`rail.js`). Las vías salen de la clase `rail` del mapa base (sin túneles ni puentes): balasto, durmientes cada 60 cm y rieles de trocha ancha (1,676 m). Sobre una calle no hay balasto ni durmientes. En cada paso a nivel, la Cruz de San Andrés a la derecha de quien llega, 4,5 m antes, y la barrera si OSM la marca (baja cuando viene un tren: "Animaciones del mundo"). Un paso con varias vías tiene un nodo por vía: se pone una sola señal por calle cada 25 m.
- **Columnas de luz y refugios.** Las columnas de OSM miran a la calle más cercana. En OSM están cargadas en pocas cuadras, así que en la ciudad se agrega una cada 32 m alternando la vereda (de los dos lados en avenidas), salvo a menos de 40 m de una mapeada. Antes la regla era "si la tesela tiene menos de 5 mapeadas", y una sola cuadra cargada dejaba sin columnas a toda la tesela. Una de cada tres paradas de colectivo (capa `poi`, siempre la misma) tiene refugio con techo, vidrio y banco; el cartel de PARADA ya lo ponía `features.js`.
- **Árboles de OSM.** Los árboles sueltos y las hileras (un árbol cada 7 m) reemplazan a los estimados a menos de 7 m.

Overpass, la API pública de OSM, no sirve para el juego: la misma consulta de una zona de Córdoba tardó 43 s una vez y otra devolvió 502, y las otras instancias contestaron error. Un archivo estático por zona llega al instante y no depende de un servidor ajeno.

## Relieve del terreno

El relieve sale de Terrarium z12 (SRTM, unos 32 m por píxel en la Argentina), la única fuente de alturas crudas que habilita CORS. Copernicus GLO-30 está en AWS pero sin CORS.

**El MDE de 5 m del IGN no se puede usar en línea.** El geoserver de imágenes publica `mde_5m_vuelos:*` y `mosaico_mde_vuelos_5m`, pero sólo como imagen sombreada y coloreada: `GetFeatureInfo` devuelve `RED_BAND/GREEN_BAND/BLUE_BAND`, el WCS está apagado y los estilos propios (`SLD_BODY`) están prohibidos. Además es un modelo de superficie con edificios y árboles. Hay que bajarlo por hoja desde el buscador de MDE del IGN.

El SRTM también mide la superficie. En la llanura, las cortinas de árboles y las manzanas suben el "terreno" de 4 a 12 m en uno o dos píxeles, y las rutas que pasan por un claro quedan en un pozo. Al lado de la Panamericana en Escobar eso se veía como una pared de pasto de varios metros. `dem.js` acondiciona cada tesela de alturas antes de usarla:

- **Lomas angostas.** Se quitan con una apertura morfológica de 7 px (unos 220 m).
- **Pozos.** Se rellenan los de hasta 3 px con un cierre.
- **Escalones.** Un suavizado 3 × 3 borra los de metro entero.

Todo eso se hace sólo donde el entorno es llano: el desnivel se mide sobre la erosión, así que una cortina de árboles no cuenta pero una ladera sí. En las barrancas y las sierras el dato queda igual. Los 4 px del borde vuelven al dato crudo para que no aparezca un escalón con la tesela vecina. `npm test` prueba la cortina de árboles, el claro de la ruta, un valle ancho, una barranca, una cresta serrana y el borde.

### Montañas en el horizonte (Bariloche, foto br1)

- **Qué pasaba.** El terreno se dibuja hasta ~1 km y más allá estaba sólo el cielo. Desde la Costanera de Bariloche (br1, Av. 12 de Octubre) la foto muestra la cordillera del otro lado del Nahuel Huapi, pero en el juego se veía el lago contra un horizonte vacío. Lo mismo pasaba con los Andes desde Mendoza (4,7° sobre el horizonte hacia el oeste) y con las sierras desde Córdoba y Tandil.
- **Por qué.** Las teselas de relieve z12 se cargan sólo alrededor del auto, para el terreno que se pisa. Nada dibujaba lo lejano.
- **Qué se hizo.** `horizon.js` arma un fondo con el perfil del horizonte:
  - baja Terrarium a z9 (~230 m por píxel, 3 × 3 teselas como mucho) alrededor de la cámara;
  - para 720 rumbos mide el ángulo más alto del terreno entre 1,2 y 90 km, con la curvatura de la Tierra y la refracción (d² / 2R × 0,87);
  - lo dibuja en tres capas (hasta 8, 25 y 90 km), de atrás para adelante, cada una más clara por la bruma según la distancia de su cresta;
  - pinta de blanco lo que está arriba de la línea de nieve de verano de la latitud (`snowline`: ~3.800 m en Mendoza, ~2.000 m en Bariloche);
  - se recalcula cada 2 km, o si el ojo sube o baja 150 m (vista aérea). El cálculo se reparte en 8 cuadros: todo junto tardaba ~80 ms.
- **Trampa de three.js.** Con `renderOrder` en el grupo, three.js ordena primero por el grupo: las montañas se dibujaban antes que el cielo y el cielo las tapaba. El `renderOrder` va en cada malla (-5 a -3; el cielo, -10), sin probar la profundidad ni escribirla. Así todo lo demás se dibuja encima.
- **Cómo se comprobó.**
  - En br1c se ve la cordillera sobre el lago a la derecha, donde está en la foto.
  - En Mendoza el perfil da 4,7° al oeste (la precordillera) y 0° al norte.
  - En Escobar, que es llano, el perfil queda apenas bajo el horizonte y no aparece ninguna banda.
  - `npm test` prueba una sierra sintética de 1.000 m a 10 km (6° hacia ella, nada en la capa de 8 km, la llanura bajo el horizonte por la curvatura) y la línea de nieve. Pasa (43).

## Edificios en contexto y uniones de calles

Recorriendo el centro de Córdoba, Mendoza y Rosario, muchos edificios grandes se veían como galpones de chapa, había manzanas casi vacías y una plaza de Córdoba era una plataforma de pasto levantada. En los distribuidores, los rulos se veían dentados y las ramas despegadas de la autopista.

- **Overture casi nunca trae la altura.** En el centro de Mendoza, 11 de 7.236 edificios la traen; en Córdoba, 236 de 10.639; en Rosario, 141 de 3.345. Sin altura, antes se estimaba sólo por el área de la planta (8,2 m para más de 420 m²), y toda planta de más de 490 m² se dibujaba como galpón: un piso, portones y chapa.
- **Polígonos pegados.** Overture junta en un solo polígono las casas pegadas entre medianeras. Los de más de 400 m² son el 65 % del área construida en Rosario, el 47 % en Mendoza y el 44 % en Córdoba. `splitMerged` (`suburb.js`) parte cada polígono sin altura de más de 300 m², en zona urbana y fuera de zona industrial, en lotes de 8,66 m (10 varas) alineados con su lado más largo. Lo que queda a más de 14 m del borde es el fondo de los lotes: en la foto son patios y árboles, y no se construye.
- **Altura por contexto** (`refineHouses`). Se mide qué parte del suelo está construida en unos 150 m alrededor. Los pisos de cada lote o edificio sin altura salen de eso: en el centro, mezcla de casas de 1 a 3 pisos y algunos edificios de hasta 12; en los barrios, casi todo de 1 o 2. La mediana de los vecinos con altura no sirve para darles altura a los demás. Los que la traen son casi siempre los altos, porque son los que se mapean, y con eso el centro de Rosario quedaba un bosque de torres. Sólo indica una zona de torres (4 o más vecinos con altura y mediana de más de 15 m), donde suben las chances de un edificio alto. Una casa de menos de 140 m² queda en 7 m como máximo.
- **Galpones.** Sólo una planta de más de 490 m² de hasta 11 m de alto, y además en un uso de suelo industrial del mapa base, o de más de 1.500 m² fuera del centro. Si la foto mide chapa, el techo va de chapa igual.
- **Plazas.** Una huella de más de 600 m² dentro de una plaza, un parque o una cancha del mapa base no se dibuja. Suelen ser estacionamientos subterráneos cargados como edificio, y eran la plataforma de pasto levantada de Córdoba.
- **Uniones de calles.** Cada tramo es un rectángulo. En una curva, o donde sale una rama en ángulo, quedaba una cuña sin asfalto del lado de afuera, más ancha cuanto más ancha la calle: unos 1,2 m en una autopista que dobla 20°. En cada nodo donde se juntan dos o más tramos que no siguen derecho, va un disco del ancho del tramo más ancho, a la altura del nodo (también en los puentes), y otro para la vereda si tiene cordón. En hormigón y adoquín, el disco es una sola losa o piedra lisa. En un cruce en ángulo recto, el disco cae dentro de lo que ya cubren los rectángulos.
- **Cómo se comprobó.** Con capturas a nivel de calle y aéreas de antes y después en Córdoba, Mendoza, Rosario, Escobar y los tréboles de la Panamericana (Escobar, Ramal Pilar).

## Foto real contra juego desde el mismo lugar

`node survey/comparar.mjs nombre lat lon [rumbo]` busca la panorámica 360° de Panoramax más cercana, abre el juego en ese punto con la cámara del capó (FOV 67°) y arma `survey/cache/comparar/nombre.jpg`: arriba, el recorte de la foto con el mismo rumbo y campo visual, y abajo, el juego. El recorte lo hace `survey/comparar.py`. Escobar tiene unas 95 tomas de mayo de 2025 cada ~100 m. `node survey/tramos.mjs lat lon [radio]` lista los tramos del mapa base cerca de un punto (clase, mano, rama, puente).

`node survey/segcomparar.mjs nombre1 nombre2 ...` pasa la foto y el juego de cada captura de `comparar.mjs` por la misma segmentación del juego (segformer Cityscapes). Da qué parte de la vista es cielo, edificio, vegetación, pasto o tierra, calle, vereda, cercos, postes y vehículos en cada una, y el promedio de todas. Así se ven sesgos generales en muchos lugares a la vez, sin mirar foto por foto. Con `MASCARAS=1` guarda las máscaras en colores. La segmentación reconoce bien el cielo, los edificios, la vegetación y la calle del juego; a los autos de caja y a algunas fachadas lisas los toma por camiones o colectivos.

Lo que salió de comparar la RP 25 bajo la Panamericana (Escobar) con la foto:

- **Calzadas que se pisaban.** El mapa base sólo da la clase. Cada tramo tomaba el ancho de una calle de doble mano de su clase, pero una ruta o avenida con cantero son dos tramos de mano única, uno por sentido. Cada uno salía de 12 m y las dos calzadas se superponían en una mancha de asfalto, con las líneas de una cruzando la otra. Las ramas de enlace, de un carril, también salían de 12 m. Ahora `carriageway.js` saca el ancho de los carriles:
  - autopista de mano única: 3 carriles de 3,6 m más banquinas;
  - troncal de mano única: 2 carriles;
  - avenida de mano única: 2 carriles de 3,3 m;
  - rama de enlace: 1 carril;
  - si OSM trae la cantidad de carriles, manda ese dato.
- **Avenidas de La Plata: calzada de un carril y rambla (foto lp1, Av. 60).**
  - **Qué pasaba.**
    - La calzada salía de 4,3 m, angosta para un auto. En la foto tiene ~7 m: un carril y autos estacionados.
    - Del lado de la rambla había vereda de baldosa. En la foto hay pasto con árboles.
  - **Por qué.**
    - En OSM `lanes` cuenta sólo los carriles de circulación, no el de estacionamiento. Con `lanes=1` daba 1 × 3,3 + 1 m.
    - `barrio.js` armaba la vereda de los dos lados sin mirar el cantero (`r.island`). Sólo se fijaba en el cantero para no estacionar.
  - **Qué se hizo.**
    - Una avenida de mano única con un carril sale de 6,6 m (carril más estacionamiento).
    - Del lado del cantero, el cordón lleva pasto en vez de vereda, salvo que la foto mida menos del 15 % de pasto.
  - **Cómo se comprobó.** En lp1c se ven la calzada con los autos estacionados a la derecha y la rambla verde con árboles a la izquierda, como en la foto. `npm test` pasa (40).
- **Pintura sobre otra calzada.** Donde un tramo cae sobre otro que no es su continuación (empalmes, bifurcaciones, cruces), no se pintan carriles ni bordes. La continuación es otro tramo de la misma clase y mano que comparte un extremo.
- **Ruta que se abre en dos calzadas (RN 226 en Tandil, foto td1).**
  - **Qué pasaba.** Donde la ruta pasa de una calzada a dos, las dos manos se pisaban en los primeros 100 m. Sus líneas de borde se cruzaban en X y el cordón del cantero quedaba arriba del asfalto.
  - **Por qué.** Las dos manos comparten el nodo, una llega y la otra sale, y son de la misma clase y mano única: `foreign` las tomaba como continuación una de la otra y no cortaba la pintura.
  - **Qué se hizo.** La continuación tiene que seguir más o menos derecho: los rumbos con que los dos tramos salen del nodo forman más de 105°. Donde una ruta se abre, las dos manos salen para el mismo lado y ya no cuentan como parientes, así que se aplica la regla de la pintura sobre otra calzada.
  - **Cómo se comprobó.** En td1b el asfalto se ve parejo y el cantero empieza donde las calzadas se separan. En Escobar (b16c) no cambia nada. `npm test` pasa (43).
- **Cantero.** Cada calzada de mano única de ruta o avenida busca, a menos de 30 m y del lado de su izquierda, otra de la misma clase en sentido contrario. Si la encuentra, ese lado lleva cordón de hormigón de 15 cm.
- **Puentes y terraplenes.** Todo lo elevado era un viaducto beige sobre pilares. La Panamericana parecía una losa flotando sobre el campo, cuando en la realidad va sobre terraplén y sólo es puente el tramo sobre la calle.
  - Lo que el mapa marca como puente es una losa con vigas de borde, defensa de hormigón y baranda, con estribos en las puntas que no siguen en otro puente.
  - Las pilas van sólo en los puentes de más de 30 m.
  - Las rampas de acceso son terraplenes de pasto con talud 1:1,7. Si el pie del talud cae sobre otra calzada, como una colectora o la otra mano, va un muro de contención.
- **Árboles de más en las fotos oscuras.** El detector de copas (`ortho.worker.js`) tomaba como copa todo verde con brillo menor a 62. En los vuelos de invierno (AMBA 2013) el pasto es más oscuro que eso: el 53 % de la foto alrededor del trébol salía como copa, y el trébol, que es pasto con árboles sueltos, era un monte. Ahora los umbrales salen del pasto de la misma foto. Es copa lo verde más oscuro que el 75 % del brillo del pasto liso, o con una textura de más de 1,4 veces la mediana de lo verde. Alrededor del trébol queda el 24 %, y el golf de al lado conserva sus árboles. Se ajustó mirando la máscara sobre tres recortes de la ortofoto.
- **Cómo se comprobó.** Con la foto contra el juego en la RP 25, Belgrano y la Colectora Este, y capturas aéreas del trébol antes y después. `npm test` pasa.

## Escobar, barrios y cruces elevados

- [Barrio](http://localhost:5194/?lat=-34.355689&lon=-58.793204&rumbo=131) · [Bajo Panamericana](http://localhost:5194/?lat=-34.357161&lon=-58.798463&rumbo=28) · [Sobre Panamericana](http://localhost:5194/?lat=-34.356572&lon=-58.798538&rumbo=142). El rumbo inicial se expresa en grados desde el norte, en sentido horario.
- En la vista de conducción, orientá la cámara arrastrando el mouse. Presioná **B**, hacé clic sobre una pared a menos de 85 m y elegí una foto propia o autorizada. Marcá las esquinas de la pared o piso seleccionado en sentido horario desde arriba a la izquierda y guardá. Para deshacerlo, volvé a elegir la misma cara y usá **Quitar foto**. Esc cancela la selección. Funciona con los frentes texturados de las huellas de Escobar y las fachadas genéricas compatibles. Evitá fotos con personas o patentes visibles.
- El editor rectifica la perspectiva de un plano y guarda la textura en IndexedDB del navegador para este origen. Borrar los datos del sitio elimina las fachadas locales. Las imágenes no se envían al servidor. Para reconstruir relieve hace falta información adicional, por ejemplo varias tomas con posiciones distintas como en el relevamiento de 9 de Julio.
- Las veredas, cercos, vegetación y redes aéreas se estiman a partir de tramos y densidad urbana. Los detalles cercanos se generan por celdas de 128 m fuera de la zona central de Buenos Aires. El juego interpreta puentes y niveles positivos de la red vial, con altura nominal de 6,2 m por nivel y pendiente de aproximación del 7,2 % sobre el terreno. Estas medidas no son relevamientos. La geometría puede fallar si faltan conexiones, etiquetas o datos vecinos. Los túneles siguen excluidos.
- Con el servidor en 5194, ejecutá `node survey/barrio-check.mjs` para capturar las vistas de control y probar el editor con una textura de ensayo en un perfil temporal. Las capturas quedan en survey/cache.

## Fachadas automáticas en Argentina

Al viajar o conducir, el juego consulta [Panoramax](https://panoramax.libre.net.ar/) cerca de las coordenadas **simuladas**. Busca tomas de 360° con autor, rumbo y licencia CC BY-SA 4.0. No usa el GPS del dispositivo. Para cada pared cercana compara ángulo, distancia y obstáculos. La proyección está integrada en la conducción y no necesita el editor B ni el visor V.

Se proyectan parches de las imágenes SD, con altura estimada de cámara de 2,35 m. Hasta dos panorámicas a menos de 32 metros se reemplazan por imágenes HD remuestreadas a 3584 × 1792 si el proveedor las ofrece y el navegador no indica ahorro de datos. La posición puede desviarse varios metros. El volumen base sigue la huella del edificio. Las paredes con evidencia en varias vistas admiten relieve. La segmentación descarta tomas tapadas y busca franjas continuas de fachadas. Puede confundir objetos y dejar sombras, rejas o vehículos en la textura. Cuando faltan fotos válidas o el servicio no responde se conservan los materiales generados.

- El pie del juego muestra cantidad de paredes proyectadas en la zona, autores y enlaces a las tomas usadas. Las proyecciones y máscaras derivadas se ofrecen bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). En public/masks.json se registran autor, colección e identificador de cada panorama. Su ficha se obtiene en https://api.panoramax.xyz/api/collections/{colección}/items/{identificador}.
- Fuera del paquete local de Escobar y el centro de Buenos Aires, se consultan [edificios de Overture Maps](https://docs.overturemaps.org/attribution/#buildings), edición 2026-12-16.0, © OpenStreetMap contributors, Overture Maps Foundation, ODbL. Conexión mediante PMTiles. Se estiman alturas faltantes y se recurre al mapa base si falla el paquete. El polígono es una aproximación y no confirma el aspecto actual del edificio.
- La inferencia se ejecuta en un Web Worker con ONNX Runtime Web y [SegFormer B0 Cityscapes de NVIDIA, conversión de Xenova](https://huggingface.co/Xenova/segformer-b0-finetuned-cityscapes-1024-1024). Los pesos se consultan bajo demanda en Hugging Face. La primera carga sin máscara precalculada requiere unos 15 MB de WebAssembly y 4,4 MB del modelo antes de compresión de red. No se distribuyen los pesos en el proyecto. Se guardan en memoria hasta 300 máscaras durante la sesión. El render mantiene hasta 12 panorámicas y dos descargas simultáneas por consulta.
- Con el servidor en 5194, node survey/masks.mjs precalcula las máscaras de las zonas de prueba sin guardar las fotos. node survey/panorama-check.mjs centro rosario comprueba ambas zonas con Chromium. Requiere internet y escribe capturas en survey/cache.
- **Banda lisa sobre la planta baja fotografiada (Escobar, foto b8).**
  - **Qué pasaba.** Sobre el local de la derecha (un edificio de 9,6 m) la foto cubría la planta baja y arriba quedaban 7 m de banda beige lisa. De lejos parecía una losa flotando.
  - **Por qué.** `projectWalls` rellenaba con un parapeto liso todo lo que había entre la foto y el techo cuando la foto era de planta baja, sin importar cuánto faltara.
  - **Qué se hizo.** El parapeto liso va sólo si faltan hasta 1,6 m. Con más, queda la moldura oscura sobre la foto y arriba se ve la pared del juego con sus ventanas.
  - **Cómo se comprobó.** En b8d el local de la foto tiene dos pisos con ventanas arriba, como en la foto. `npm test` pasa (40).
- **Alturas medidas en las fotos (Escobar, fotos b15 y b16).**
  - **Qué pasaba.** GlobalBuildingAtlas da 3–3,5 m (una planta) a muchos locales de dos y tres plantas de las calles comerciales. En Av. San Martín (b16b) un local gris de dos plantas salía de 3 m: la foto de su frente quedaba aplastada en una planta. La torre de ladrillo de 25 de Mayo (b15) salía de 6,4 m.
  - **Por qué.** Las alturas de GBA salen del satélite y se suavizan en las construcciones chicas y pegadas. Ninguna otra fuente del juego tenía la altura de esas casas.
  - **Qué se hizo.** Cada foto de Panoramax que carga se usa también para medir alturas (`photoRoof` en `panorama-geometry.js`, `raiseFromPhoto` en `panorama.js`):
    - mide las paredes que la foto ve de frente entre 6 y 35 m;
    - en 15 columnas de la pared, sube desde la fila del edificio a 1,6 m mientras la segmentación diga edificio y mira que arriba haya cielo;
    - la altura vale si 5 o más columnas la miden y el 60 % coincide en ±0,8 m;
    - se descartan las dos filas de arriba del recorte (54° sobre el horizonte), donde la segmentación corta cualquier cosa;
    - si la medida supera en 2,4 m o más la altura del juego, la casa sube y su celda se rearma (`Neighborhood.raise`).
  - **La trampa.** Con una sola foto, un edificio más alto detrás o al lado asoma sobre el techo y, medido a la distancia de la pared, parece un piso más. En b16 una medida dio 12,1 m para un local de 7,5 m.
    - Dos fotos tomadas a distancias distintas de la pared (3 m o más de diferencia) que coinciden en ±0,9 m confirman la altura. Un borde más lejano que la pared da alturas distintas desde cada foto (paralaje).
    - Sin esa confirmación se toma la medida más baja, con un tope de un piso más (5 m) que el dato.
    - Sólo se sube: un frente más bajo que el dato puede ser un piso retirado.
  - **Cómo se comprobó.**
    - En b16b el local gris de Av. San Martín pasó de 3 m a 8 m y la foto muestra sus dos plantas enteras.
    - En b15 la torre pasó de 6,4 m a 11,4 m y se ve sobre los árboles. Los locales de 25 de Mayo medidos a 7,5–8,2 m son los de dos plantas de la foto.
    - Para mirar las medidas: `globalThis.__raisedLog` (`[x, z, altura anterior, nueva]`) y `roofSeen` en cada casa.
    - `npm test` suma una prueba de `photoRoof` con un borde sintético contra el cielo y otro tapado por un árbol, y pasa (41).

## Relieve y alineación con varias vistas

En cualquier zona donde haya fachadas automáticas, el motor busca hasta cuatro vistas adicionales de la misma secuencia por pared. Las proyecta sobre el plano del edificio y compara parches en escala de grises en ambas direcciones. Descarta fondos uniformes, vistas muy similares, parches ambiguos y puntos que no se confirman en el viaje inverso. Triangula las posiciones mediante las dos cámaras estimadas y exige al menos cinco coincidencias distribuidas en dos dimensiones. Agrupa las correspondencias por profundidad y error vertical. Combina los puntos de parejas compatibles y evita promediar superficies distintas. El indicador «con relieve» cuenta los frentes que pasaron el filtro alrededor del auto.

La profundidad mediana corrige la perspectiva de la textura. El muestreo busca el contacto con la vereda y el borde contra el cielo. Las diferencias locales modifican la geometría sin deformar la imagen de cada ventana. Las partes ocultas de la foto se recortan y las terminaciones se ajustan a los pisos estimados. Una malla adaptada a la fachada representa el relieve con un saliente de hasta 39 cm, que se reduce en las esquinas para mantener las uniones. Se conserva el perímetro de colisión. No se reconstruyen interiores ni caras ocultas. El GPS, la altura asumida de la cámara y el rumbo introducen errores que pueden confundirse con desplazamientos de la fachada. Sin una pareja confiable se mantiene la proyección simple o el material generado.

El análisis se ejecuta en un Web Worker, con hasta seis descargas auxiliares por zona además de las doce vistas principales. Se cancela al cambiar de zona. Para probarlo en [Escobar](http://localhost:5194/?lat=-34.349607&lon=-58.79117&rumbo=64), dejá cargar la cuadra hasta que aparezca la indicación de relieve.

En sectores sin cobertura fotográfica se generan detalles tridimensionales por proximidad en viviendas compatibles. Los marcos, rejas, aleros, medidores y equipos de aire son estimaciones y se retiran al proyectar una foto sobre esa cara. El contador de relieve excluye estos detalles.

La caché public/stereo-pairs.json contiene muestras de profundidad derivadas de Panoramax bajo CC BY-SA 4.0. Las dos primeras partes de cada clave corresponden a los identificadores de las tomas en public/masks.json, que incluye los autores y las colecciones. Para regenerarla, tras preparar las muestras de ambas zonas, ejecutá en orden `node survey/stereo-check.mjs reset bake`, `node survey/stereo-check.mjs cuadra bake` y `node survey/stereo-check.mjs rosario bake`. El navegador calcula los pares restantes en segundo plano y conserva hasta 500 resultados en memoria.

### Pruebas

- npm test incluye un par estéreo sintético con profundidad conocida, una vista repetida, una imagen sin textura y una oclusión.
- node survey/panorama-check.mjs cuadra prueba el recorrido con el servidor de desarrollo en 5194.
- python survey/stereo-sample.py y luego node survey/stereo-check.mjs permiten repetir la prueba de correspondencias con las vistas públicas del centro de Escobar. Agregá rosario al final de ambos comandos para la segunda zona de prueba. El control usa terreno plano y la caché local de fotos SD en escala de grises. Los resultados pueden variar frente al juego con elevación y descarga en vivo.

## Jumbo y Easy de Escobar, estacionamientos y autopista

En la Panamericana a la altura del Jumbo y el Easy de Escobar ([vista](http://localhost:5194/?lat=-34.359793&lon=-58.794596&rumbo=225)) el juego no se parecía a la foto. El estacionamiento era un monte de árboles, el Jumbo y el Easy eran pedazos sueltos con casas rojas pegadas, y a lo largo de la autopista había postes de luz con cables frente a un campo. Se comparó con Panoramax (`survey/comparar.mjs`) y con la ortofoto vista desde arriba.

- **Árboles en el estacionamiento.** Los autos estacionados, oscuros y con textura, pasaban por copa, y con el tinte verde del vuelo de invierno más todavía. Los pasillos de estacionamiento de OSM (`zones.aisles`) se dibujan en azul en la máscara del worker, con 22 m de ancho. Ahí sólo es copa lo bastante oscuro, sin la regla de la textura. La copa del Jumbo bajó del 41 % al 22 % de la imagen.
- **Copas en bordes claros.** La regla de la textura también agarraba bordes de techos, cordones y canchas. Ahora lo texturado es copa sólo si es más oscuro que el 95 % del pasto liso, con un piso de brillo de 58: en un centro denso el pasto de referencia sale de las sombras (brillo 40) y sin ese piso no quedaba ninguna copa. En el centro de Escobar quedan unos 10.000 a 11.000 árboles por tesela.
- **Balance de blancos sólo para mostrar.** El vuelo AMBA 2013 tiene un tinte amarillo verdoso: el asfalto mide RGB 70/73/59 y el 93 % de sus píxeles da "verde". `whiteBalance` toma la mediana del color sobre el eje de las calles anchas y corrige hacia gris, al 70 % y con ganancias entre 0,82 y 1,25. No toca rojo ni azul si la calle es marrón (tierra). Se aplica después del análisis, sólo a la imagen del piso. Aplicado antes, los árboles bajaban de ~16.000 a ~1.200 por tesela y se perdían los costados de pasto: los umbrales de copa están calibrados con el tinte, y el pasto de invierno corregido (ExG ~18) queda apenas arriba del asfalto (~16). Al 85 % el pasto se veía lila.
- **Franjas blancas y cuadros negros del IGN.** A veces el WMS devuelve una franja blanca horizontal de lado a lado (falla del servidor, no falta de vuelo) y el vuelo de 2013 tiene cuadros negros sin dato de ~130 m. Ahora `decode()` cuenta los píxeles en corridas blancas de 48 px o más. Si hay más de dos filas, la vuelve a pedir hasta tres veces, esperando 0,7, 2,8 y 6,3 s, y se queda con la de menos blanco. Lo que siga en franja, y los bloques casi todos negros, se completa con Sentinel-2. Con un solo reintento, la tesela 5516,9858 quedó con el 11 % tapado por el satélite de 10 m, porque la falla se repite cuando el servidor está cargado con nueve teselas a la vez. Con los reintentos baja a 0 %. `tile.ortho.bands` guarda la fracción que quedó.
- **Edificios: GlobalBuildingAtlas + OSM.** GBA (Escobar) trae plantas toscas a ~3 m pero con altura; el Easy salía torcido y corrido. `mergeOsm` (`suburb.js`) suma los edificios de la capa `building` del mapa base (OSM). Un edificio de GBA se saca si su centro cae dentro de uno de OSM, si la mitad de sus esquinas caen dentro, o si contiene el centro del de OSM. El de OSM toma su altura si la trae etiquetada (el mapa base pone 5 m cuando no la tiene); si no, la más alta de GBA debajo, o 3,4 m. En el centro de Escobar reemplaza 100 a 200 huellas por tesela.
- **Pedazos sueltos.** Las coberturas de los pasillos (marquesinas de menos de 900 m², angostas y largas, a menos de 24 m de un pasillo) quedan a 3 m. Los pedazos de hasta 300 m² que tocan una marquesina pasan a marquesina. Los de menos de un tercio de una caja grande (más de 4.000 m², o 1.500 en zona comercial) que la tocan a menos de 1,5 m pasan a ser parte de la caja, con su altura y su zona. Eran las "casas" rojas pegadas al Jumbo. El techo de la caja conserva el brillo medido pero casi sin color, y sin medir es gris.
- **Árboles de vereda estimados.** Se ponían en cualquier tramo y llenaban de árboles frondosos la autopista y las colectoras. Ahora van sólo a menos de ~32 m de una casa, y nunca en troncales o primarias de mano única, rampas ni puentes.
- **Postes con cables en la autopista.** Los pone `barrio.js` (postes de hormigón, brazo de luz y tres cables) junto con veredas y cercos. Salían en la colectora de mano única de la Panamericana frente a un campo. Ahora no hay veredas, cercos ni postes en primarias de mano única, rampas ni puentes. Tampoco del lado que la foto midió como pasto o tierra, ni sin casas a 40-45 m. Donde `world.js` ya dibujó la vereda medida, `barrio.js` no pone otra encima. Cuando llegan los costados medidos, se rearma (`invalidate`). En una calle de barrio queda igual.
- **Línea pintada cruzando los carriles.** La rama de enlace es `motorway` igual que la autopista y se junta en su eje. `foreign()` saltea los tramos "parientes" (misma clase y mano que comparten un extremo), así que la autopista contaba como pariente de la rama y el borde de la rama se pintaba cruzando los tres carriles. Ahora un pariente también tiene que ser rama si el otro lo es, y del mismo ancho (±2,5 m).
- **Defensa metálica.** Las autopistas llevan defensa de doble onda al borde de afuera: viga de 0,55 a 0,85 m y postes cada 4 m. No va del lado del cantero, donde ya hay vereda, ni donde cae sobre otra calzada (rampas, empalmes). No tiene colisión propia.
- **Alturas por la sombra: no anduvo.** Se probó medir la altura de cada edificio por el largo de su sombra en la ortofoto (sol del vuelo, dirección de la sombra y contraste). El error relativo dio 33 a 40 %, contra 17 % de la estimación de siempre. Al buscar sólo los "altos", acertaba entre el 10 % y el 50 % aun filtrando por consistencia entre vecinos. Los techos oscuros, los árboles y las medianeras se confunden con sombra. Se sacó todo.
- **Herramientas.** `globalThis.cenital = radio` pone la cámara mirando hacia abajo, con el radio en metros. El piso visto así desde ~600 m se ve manchado por el grano de pasto del shader: para juzgar el piso hay que bajar la imagen procesada (`globalThis.keepOrtho = true` guarda cada `bitmap` en `globalThis.orthoImages`). `globalThis.__scene`, `__camera`, `__world` y `__Raycaster` sirven para tirar rayos desde un píxel de la captura y saber qué malla es: así se encontró que los postes venían de `barrio.js`.
- **Cómo se comprobó.** Con la foto de Panoramax contra el juego en la colectora frente al Jumbo (sin postes ni líneas cruzadas, con la defensa), una calle de barrio antes y después (igual), vistas desde arriba contra la ortofoto del estacionamiento, el Easy y el Jumbo, y la imagen del piso procesada. `npm test` pasa (39).

## Calles de barrio y colectoras contra Panoramax

Se compararon con Panoramax (mayo de 2025) Juan Manuel Estrada, 25 de Mayo, Belgrano y la Colectora Este de Escobar. `survey/comparar.mjs` ahora espera a que la tesela del auto tenga la ortofoto antes de capturar: si no, a veces salía el satélite de 10 m y la comparación no servía.

- **Colectoras.** Del lado de la autopista, la Colectora Este tenía vereda de baldosa y árboles, pero en la foto hay un terraplén de pasto con defensa. `facesHighway` (`world.js`) mira cada lado de una calle en tres puntos a lo largo, a 5, 10, 15, 20, 25 y 30 m del borde. Si en dos de los tres hay una autopista o troncal casi paralela (coseno > 0,85, sin contar ramas), ese lado da a la autopista. Ahí no van vereda, cerco, postes ni árboles de vereda. Sirve para las colectoras de cualquier autopista del país sin depender del nombre.
- **Flechas pintadas.** Iban en toda calle de mano única de 7 m o más. En el conurbano las calles de barrio de mano única no tienen flechas. Ahora van sólo en avenidas (primarias, secundarias y troncales) y en la Capital.
- **Franja de pasto junto al cordón.** Casi todas las veredas de barrio del conurbano tienen pasto entre el cordón y la baldosa; las comerciales, frente a locales sobre la línea municipal, son toda de baldosa. Ya se medía cada costado en la ortofoto de 0,9 a 3,2 m del borde. Ahora `ortho.worker.js` también devuelve, por lado, qué parte de lo visible a 0,9 y 1,6 m es pasto (`verges`, 255 sin dato). Desde un 25 % de pasto, la vereda de una calle de barrio o terciaria fuera de la Capital lleva pasto de 0,3 a 1,4 m del cordón y baldosa de 1,4 a 2,8 m. En Juan Manuel Estrada da 26 % del lado del pasto y 9 % del lado de la baldosa, igual que la foto; en el tramo comercial cerca de 25 de Mayo, 14 y 17 %. Sin foto, se pone pasto si no hay casa a 3,4 ni a 4,6 m del cordón (`inHouse`, con una grilla de casas de 8 m). La cobertura construida de alrededor (`house.coverage`) no sirve para esto: en la calle con pasto daba 0,22, en Belgrano, comercial, 0,29 a 0,42, y en 25 de Mayo, también comercial, 0,23.
- **Pasto y autos en las avenidas secundarias (Av. San Martín de Escobar, foto b10).**
  - **Qué pasaba.** En la foto hay pasto junto al cordón de los dos lados y autos estacionados sobre la banquina de tierra. En el juego la vereda era toda de baldosa y no había ningún auto.
  - **Por qué.**
    - La franja de pasto era sólo para calles de barrio y terciarias.
    - `barrio.js` saltaba entero el costado medido como pasto o tierra (`sides` 2 o 3): ni vereda ni cerco ni postes, pero tampoco autos.
  - **Qué se hizo.**
    - La franja de pasto vale también para las secundarias, con la misma regla (foto o casas a 3,4 y 4,6 m). Las primarias la llevan sólo con la foto (25 % de pasto o más).
    - En los costados de pasto o tierra con casas a menos de 35 m se estaciona igual. Sigue sin haber vereda, cerco ni postes.
  - **Cómo se comprobó.** En b10c se ven el pasto a la derecha y los autos estacionados a la izquierda. `npm test` pasa (40).
- **Pasto frente a locales (Eugenia Tapia de Cruz en Escobar, foto e24).**
  - **Qué pasaba.** Frente a una fila de locales de dos y tres pisos sobre la línea municipal había franja de pasto junto al cordón. En la foto la vereda es de baldosa hasta la vidriera, con un solo cantero de árbol.
  - **Por qué.** Con la ortofoto mandaba lo medido: desde un 25 % de pasto, franja. En el vuelo de invierno de 2013 la sombra de la vereda y ese cantero daban 29 %.
  - **Qué se hizo.**
    - Si hay un edificio a 0,6 o 1,8 m detrás de la vereda (`inHouse` a 3,4 y 4,6 m del cordón), la foto tiene que medir 60 % de pasto para poner la franja.
    - Las veredas que arma `barrio.js` (calles de barrio sin vereda medida) hacen lo mismo cada 3 m: frente a una casa a 1,3 m detrás de la vereda (`builtAt`, con la planta de la casa), la franja es de baldosa.
  - **Cómo se comprobó.** En e24c la vereda de los locales es toda de baldosa. En Libertad (e23, casas con jardín) sigue el pasto. `npm test` pasa (43).
- **Cuadras sin árboles (prueba descartada; 25 de Mayo en Escobar, fotos e20 y s8).**
  - **Qué pasaba.** En la foto e20, 25 de Mayo tiene edificios de tres pisos y un solo árbol en 100 m, y el juego ponía una fila tupida de los dos lados. Donde la ortofoto no ve copa se agregan los árboles de vereda estimados, porque en el vuelo de invierno los de hoja caduca no se ven.
  - **Qué se probó.** Si en todo un frente (3 o más estimados) la foto no veía ninguna copa, completar sólo un tercio. En e20 quedaban dos o tres árboles, como en la foto.
  - **Por qué se sacó.** En el lote de 9 lugares de Escobar comparados con `segcomparar.mjs`, Juan Manuel Estrada (s8) tiene plátanos pelados cada 8 m en los dos lados. Son cuadras donde el vuelo de invierno tampoco ve ninguna copa, y la regla los borraba todos. Además el juego ya tenía de menos (5 % de vegetación contra 20 % en las fotos), no de más. Con la ortofoto de invierno no se puede distinguir un frente sin árboles de uno con árboles pelados. Para eso harían falta las fotos de la calle (la vegetación de la segmentación de cada lado).
- **Árboles de vereda que la foto de la calle no ve (25 de Mayo en Escobar, foto e20).**
  - **Qué pasaba.** El mismo problema de la entrada anterior: filas de árboles en cuadras del centro que no tienen.
  - **Por qué.** La ortofoto de invierno no distingue una cuadra sin árboles de una con árboles pelados.
  - **Qué se hizo.**
    - Las fotos de la calle sí distinguen. Cada panorámica que se carga (`panorama.js`, `treesFromPhoto`) mira los árboles estimados a 5–45 m: dónde cae su copa (en `cy` y entre el tronco y `cy`, guardados por `measuredTrees`) en la segmentación.
    - `photoTree` (`panorama-geometry.js`) da "sí" con un tercio o más de vegetación en esas 18 celdas. Da "no" si el 80 % es cielo o pared: un árbol de vereda está delante de las casas. Si no, no opina (autos, postes, fuera del recorte).
    - Un árbol estimado se saca (escala cero en sus instancias) con dos fotos que dicen "no" y ninguna que diga "sí". Los medidos en la ortofoto no se tocan.
  - **Cómo se comprobó.**
    - Alrededor de e20 se sacan 9 de 46 árboles mirados, y en e20e la vereda de la izquierda queda sin árboles, como en la foto.
    - En Juan Manuel Estrada (s8) los plátanos pelados salen como vegetación: no se saca ninguno de 22.
    - Prueba en `panorama.test.js`; `npm test` pasa (44).
- **Árboles más altos.** La segmentación de 15 lugares de Escobar (`segcomparar.mjs`) daba 5 % de vegetación en el juego contra 20 % en las fotos, y más cielo.
  - **Por qué.** Los árboles sueltos tenían ~6 m de alto. En las fotos (s3, s8, b16) los fresnos y plátanos de vereda llegan a 9–15 m, con el tronco libre hasta 3–4 m por la poda.
  - **Qué se hizo.**
    - El tronco de los sueltos pasa de 1,5 + 0,35–0,6 r a 2,2 + 0,4–0,7 r, y la copa de 1,45 r a 1,7 r de alto. Con radio 3 quedan de 9 a 10 m.
    - Los estimados pasan de 2,1–3,6 m de radio a 2,7–4,4 m.
  - **Cómo se comprobó.** En cinco lugares la vegetación del juego subió del 5 al 9,5 % de la vista (las fotos, 23 %), y el cielo de 32 a 21 % (las fotos, 18 %).
- **Veredas con un árbol por lote (Av. San Martín en Escobar, foto s5).**
  - **Qué pasaba.** En la foto hay una fila de árboles cada 7–8 m de los dos lados. El juego ponía uno estimado cada 19 m con 78 % de probabilidad, y la vereda quedaba casi vacía.
  - **Qué se hizo.** `world.js` prueba dos lugares por paso de 19 m (en 0 y en 9,5 m), cada uno con 72 % de probabilidad, sin caer en un patio. Los que las fotos de la calle no ven los saca `treesFromPhoto` (entrada anterior), así que tupir no llena las cuadras peladas del centro.
  - **Cómo se comprobó.**
    - En seis lugares (s3, s5, s7, s8, e20, e23) la vegetación del juego pasó de 9,5 a 12,3 % (las fotos, 23 %).
    - En 25 de Mayo (e20f), donde la foto casi no tiene árboles, bajó a 2 % porque las fotos sacan los que sobran.
    - `npm test` pasa.
- **Franja oscura en las copas.** El plano horizontal de arriba de cada copa, que hace que desde el aire se vea redonda, era de doble cara. Desde la calle se veía su cara de abajo, a la sombra, como una franja oscura y recta que cortaba la copa (e21, e22). Ahora va en su propia malla con un material de una sola cara (`tintedTop`), que se ve sólo desde arriba.
- **Demarcación de los pasos a nivel (Juan Manuel Estrada en Escobar, foto s1).** En la foto, antes de las vías hay una X larga pintada a lo ancho del carril, con una F y una C, y la línea de detención. `rail.js` las pinta en cada carril de quien llega: la X de 6 m que termina a 9 m de las vías y la línea a 5 m. No se pintan en caminos de tierra ni en calles de menos de 4,5 m. En s1b se leen bien desde el auto.
- **Pasto de invierno casi negro (Av. San Martín en Escobar, foto s3).**
  - **Qué pasaba.** El campo al costado de la avenida se veía en el juego como un playón gris oscuro; en la foto es pasto verde. `segcomparar.mjs` lo clasificaba como calle.
  - **Por qué.**
    - El vuelo AMBA 2013 es de julio.
    - En la ortofoto el pasto mide (29, 34, 28), más oscuro que el asfalto (62, 64, 51).
    - El suelo del juego es la ortofoto tal cual.
  - **Qué se hizo.** `greenGrass` (`ortho.worker.js`), después del balance de blancos, mide el brillo mediano de lo verde libre (sin huella de casa ni calle).
    - Si no llega a 80, aclara lo verde hasta esa mediana (como mucho ×2) y lo satura un poco.
    - Lo verde se mide con 2g − r − b, mezclando gradualmente de 3 a 12; el asfalto ya balanceado y la tierra no pasan.
    - No se toca si lo verde libre es menos del 8 % de la imagen: en el centro de Córdoba (vuelo 2014) era sombra y techos sin huella.
    - La ganancia queda en `tile.ortho.grassGain`.
  - **Cómo se comprobó.**
    - En Escobar da ×1,25–1,95; en Rosario (2022) y Mendoza, ×1–1,1, sin cambios.
    - En la vista cenital de s3 los canteros y el campo pasan de gris a verde.
    - En s6 el pasto que reconoce la segmentación pasa de 0 a 11 % (la foto, 2 %: ahí es un playón de tierra, otro problema).
    - `npm test` pasa.
- **Cabina de los autos estacionados (25 de Mayo en Escobar, foto e20).**
  - **Qué pasaba.** Los sedanes de `barrio.js` eran una caja de carrocería con una caja de vidrio y una tapa encima. De atrás se veían como cajas con una franja negra, y la segmentación tomaba varios por camiones.
  - **Qué se hizo.** La cabina es un tronco de pirámide con el parabrisas y la luneta inclinados, el techo más angosto que la base, del color del auto, y un parante en el medio. El material pasó a doble cara para no depender del sentido de los triángulos. Sigue en ~250 triángulos.
  - **Cómo se comprobó.** En e20g los autos de los costados se leen como sedanes. `npm test` pasa.
- **Copas de Mendoza (Av. Pedro Molina, foto me1).**
  - **Qué pasaba.** En la foto la calle está cerrada de plátanos y moreras (46 % de la vista es vegetación). El juego tenía 14 %, con árboles chicos y sueltos. En una plaza que la ortofoto muestra toda cubierta, las copas del juego tapaban el 14 %.
  - **Por qué.** Hay tres causas, todas en `ortho.worker.js`:
    - **Vuelo azulado.** En el vuelo de Mendoza 2014 la copa mide (73, 86, 87). La prueba de verde (2g − r − b > 10 + 5 % del brillo) no pasaba, porque el azul alto se come la cuenta.
    - **Copa lisa.** Sin pasto liso de referencia (centros, vuelos de verano), la copa tenía que tener textura, y una copa cerrada es pareja a 2 m por celda.
    - **Copa sobre la calle.** La fracción de copa alrededor de cada candidato contaba la calzada como "no copa". Un árbol de vereda con la copa sobre la calle no llegaba al 42 % o salía chico.
  - **Qué se hizo.**
    - También es verde lo que tiene g > r + 8 y g ≥ b − 4. El asfalto y su sombra no pasan.
    - Sin referencia de pasto, lo verde con brillo < 95 cuenta como copa aunque sea liso.
    - En la calzada, lo más verde que la mediana de las calles por 12 y más oscuro que ella cuenta como copa para la fracción (`overRoad`). Ahí no se ponen árboles.
    - La fracción se calcula sobre lo que se puede medir (lo libre y la calzada).
    - `tile.ortho.shares` da [verde, copa] sobre lo libre y la copa sobre la calzada; `tile.ortho.dropped`, por qué se descartó cada copa medida.
  - **Cómo se comprobó.**
    - La copa en Mendoza pasó de ~25 % a ~35 % de lo libre, y la cobertura de la plaza de 14 a 22 %.
    - Con la segmentación: Mendoza 14 → 17 %, Rosario (ro1) 23 → 26 %, Córdoba (co1) 9 → 12 %. En Córdoba la foto da 2 % porque son árboles pelados de septiembre, que el juego dibuja con hojas.
    - Sigue faltando: la copa que se cierra sobre la calle se ve como árboles sueltos y altos.
- **Puentes a nivel (Bv. San Juan en Córdoba, foto co1).**
  - **Qué pasaba.** El bulevar subía en una loma de 170 m para cruzar La Cañada, que corre encajonada debajo de la calle. Sin vereda ni autos estacionados, porque el tramo era rampa.
  - **Por qué.** Todo puente de OSM subía 6,2 m por piso, también los que cruzan agua a la altura de la calle.
  - **Qué se hizo.** `flatBridges` (`bridges.js`) junta los tramos de puente seguidos. Si suman menos de 80 m y no pasan por encima de ninguna calle ni vía, quedan a nivel (`r.level`). Los largos (ríos grandes) y los que cruzan algo siguen subiendo. `world.js` le pasa las vías.
  - **Cómo se comprobó.**
    - En co1g el bulevar es plano, con vereda y autos estacionados, como en la foto.
    - Prueba nueva en `bridges.test.js` (canal a nivel; sobre calle, vía o río largo, alto); `npm test` pasa (45).
- **Copas de canto y copas de álamo (Mendoza me1, Escobar s3).**
  - **Qué pasaba.** Todas las copas tenían una raya vertical oscura en el medio, y los plátanos y fresnos de vereda salían como óvalos altos de álamo. En las fotos son paraguas anchos que cubren la calle.
  - **Por qué.**
    - Cada copa son tres planos cruzados a 60°. El que la cámara ve de canto queda como una raya iluminada de costado.
    - El alto de la copa era 1,7 veces el radio para cualquier árbol suelto.
  - **Qué se hizo.**
    - El material de las hojas (`canopy`, `foliage.js`) desvanece con un tramado por píxel los planos que se ven a menos de ~15° del canto; los otros dos los tapan. El seto de `barrio.js` no lo usa, porque mirado a lo largo tiene que seguir lleno.
    - Los sueltos de más de 2,5 m de radio pasan de a poco a una copa 1,2 veces más ancha y un 20 % más baja (radio 4,5 m o más: ancho 2,7 r, alto 1,35 r). El monte queda igual.
  - **Cómo se comprobó.** En me1f y s7e ya no aparece la raya. `npm test` pasa (45).
- **Autos estacionados.** Las calles se veían vacías: en las fotos hay autos sobre el cordón casi en todas las cuadras. `barrio.js` pone autos en calles de barrio, terciarias y secundarias que no son de tierra ni ramas ni puentes, y sólo de los lados con vereda y con casas a menos de 35 m:
  - cajones de 5,6 m con una ocupación del 45 %, fija para cada lugar;
  - nada a menos de ~5 m de otra calzada (esquinas);
  - en las de mano única de menos de 8,5 m, sólo a la derecha: en las fotos de Escobar están ahí (la izquierda es regla de la Capital, que no arma `barrio.js`); en las de doble mano de menos de 7,5 m, de un solo lado;
  - colores con la mezcla del parque automotor (30 % blanco, 22 % gris plata y después gris oscuro, negro, rojo, azul, beige y verde) y un utilitario cada siete;
  - un modelo liviano de cajas y ruedas de 8 lados (~250 triángulos) instanciado por celda de 128 m, con la carrocería teñida por instancia;
  - chocan como los cercos (`hit`). La geometría es compartida: al desarmar la celda se libera sólo la instancia.
- **Trampa: todos los autos blancos o plateados (Escobar, fotos c38, r3 y r4).**
  - **Qué pasaba.** En el juego todos los autos estacionados salían blancos o gris plata. En la foto hay rojos, negros y grises.
  - **Por qué.** La misma semilla decidía si había auto (`seed % 100 < 45`) y el color (`seed % 100` sobre la tabla). Sólo llegaban los valores 0 a 44, que en la tabla son blanco (0-29) y plata (30-44).
  - **Qué se hizo.** El color sale de otra cuenta con la posición.
  - **Cómo se comprobó.** Contando 30.000 lugares: 30 % blanco, 22 % plata, 12 % gris, 12 % negro, 9 % rojo, 7 % azul, 4 % beige y 3 % verde, como la tabla. En c38d salen rojos, verde y blancos. `npm test` pasa (40).
  - **Regla general.** Cuando una semilla ya filtró algo, no reusarla para elegir otra cosa del mismo objeto.
  - **Lo mismo en las casas (`suburb.js`).**
    - **Qué pasaba.** En b10 (Av. San Martín) la cuadra era una fila de casas iguales, crema con techo naranja.
    - **Por qué.** Con una sola semilla, la textura de la pared (`seed % 6`) y el color del techo sin medir (`seed % 6`) salían siempre juntos. El color de la pared (`seed % 8`) compartía la paridad con la textura. De 288 combinaciones quedaban 24.
    - **Qué se hizo.** `trait(seed, rasgo, n)` mezcla la semilla con un número por rasgo (color, techo, textura, techo a dos aguas).
    - **Cómo se comprobó.** Con 2.858 semillas salen 1.214 de las 1.440 combinaciones posibles, y cada color sale entre 355 y 362 veces. En b10d, a la izquierda hay una casa amarilla y a la derecha una de ladrillo con portón. `npm test` pasa (40).
- **Avenidas con cantero.** En OSM casi todos los bulevares del país (Pellegrini en Rosario, la 7 en La Plata) son dos calzadas primarias de mano única. Para sacar los postes y árboles de la colectora de la Panamericana se habían excluido esas calzadas, y las avenidas de Rosario y La Plata quedaron peladas. Ahora las colectoras se resuelven con `facesHighway` y con la condición de casas cerca, y las primarias de mano única vuelven a llevar árboles, veredas, postes y autos estacionados. Del lado del cantero de su propia mano (`seg.island`) no se estaciona.
- **Árboles en los centros densos.** En el centro de Rosario (vuelo 2022) se detectaban 142 y 250 árboles por tesela con las calles llenas de plátanos. La referencia del pasto (mediana del brillo de lo verde y liso) salía de 3.445 píxeles de sombra, el 0,3 % de la imagen, con brillo 51. Los árboles, de brillo 57 a 87 y con textura, quedaban afuera por el tope de brillo de la regla de textura y por un umbral de textura de 1,4 veces la mediana de lo verde, que en ese centro es la de los mismos árboles. Si el pasto liso no llega al 2 % de lo libre, la referencia no vale: es copa lo verde con desvío local de más de 6,5 y brillo de menos de 120, además de lo oscuro. Rosario pasa a ~4.000 árboles por tesela (de 1,1 % a 5,5 % de la imagen marcada) y Escobar, con 10,6 % de pasto liso, no cambia (~11.000). Se comprobó con la máscara de copa sobre la foto (`survey/umbrales.py imagen.jpg [máscara.png] [variante.png]` reproduce los umbrales del worker) y con Panoramax en Pellegrini y en la 7.
- **Copas en ciudades con verano o centros densos (regla general).** La primera versión del arreglo de Rosario pedía un 2 % de pasto liso sobre la imagen. En Mendoza (vuelo 2014, de verano) seguían saliendo 58 árboles en una tesela llena de arboledas: las copas eran tan claras como la "referencia del pasto", que salía de ellas mismas. Lo que separa los casos es la parte de lo verde que es lisa: 20–32 % en los vuelos de invierno de Escobar y 2–9 % en Rosario, Córdoba, La Plata, Morón y Mendoza (`survey/umbrales.py` y un recuento con las cinco teselas). Con menos de 12 % la referencia no vale. Mendoza pasó de 58 a 7.899 árboles en esa tesela y Escobar dio idéntico (11.049 y 11.531).
- **Referencia del pasto por zona (teselas armadas con dos vuelos; Av. San Martín en Escobar, foto o1).**
  - **Qué pasaba.** A la vera de la Ruta 25, al oeste de Escobar, la foto muestra monte y arbustos pegados a la calle. En el juego había pasto oscuro y plano, sin un solo árbol a 60 m.
  - **Por qué.** La tesela es un mosaico del vuelo de invierno de 2013 y del de 2015 (el WMS pide las dos capas). La referencia del pasto se sacaba de toda la imagen y salía oscura (brillo 54, del vuelo de 2013). Ahí el monte tiene brillo 72: para la regla era "más claro que el pasto" y no daba copa. Sin copa en 3D, la foto del monte queda pintada en el piso, oscura.
  - **Qué se hizo.**
    - Los histogramas de pasto liso y de textura se arman también por bloques de 64 celdas (unos 130 m).
    - Cada bloque usa los umbrales de él y sus 8 vecinos.
    - Si hay poco pasto liso alrededor (menos de 300 celdas o menos del 12 % de lo verde), o si en toda la imagen no vale la referencia (centros densos), queda la regla de toda la imagen.
  - **Cómo se comprobó.**
    - Con `survey/arboles.mjs` (el worker solo, sin casas, con referencia global y por bloques), árboles por tesela:

      | Tesela | Global | Por bloques |
      |---|---|---|
      | La de o1 | 4.131 | 4.417 |
      | Escobar | 3.082 | 3.081 |
      | Córdoba | 6.270 | 6.270 |
      | La Plata | 5.027 | 5.027 |
      | Morón | 2.235 | 2.235 |

    - Rosario y Mendoza varían entre corridas iguales (la imagen carga distinto), dentro del ruido.
    - En el juego quedan 9 árboles a menos de 60 m de o1, donde antes no había ninguno. `npm test` pasa (40).
  - **Trampa.** La primera versión no tenía la condición de toda la imagen. En Córdoba perdía el 30 % de los árboles: los bloques junto a una plaza tomaban la referencia de la plaza y se volvían más estrictos que la regla de centro denso.
  - **Límite.** El monte bajo y parejo pegado a la calle de o1 sigue sin salir entero: a 2 m por celda tiene el brillo y la textura del pasto de su zona.
- **Cómo se comprobó.** Con la foto contra el juego en los cuatro lugares de Escobar, en Rosario, La Plata, Córdoba, Mendoza y el Acceso Oeste, antes y después. `npm test` pasa (39).

## Edificios con altura en todo el país (GlobalBuildingAtlas)

- **Qué pasaba.** Fuera de Escobar y del centro porteño los edificios venían de Overture, que en Argentina es casi todo Google Open Buildings sin altura. En el centro de Córdoba (Boulevard San Juan) 4 de 1.458 edificios traían altura y el resto salía de 3,4 a 8,2 m según el área: un barrio de casas bajas donde la foto de Panoramax muestra torres de 10 a 20 pisos.
- **Por qué.** La altura sólo existe donde alguien la cargó en OSM.
- **Qué se hizo.** `gba.js` lee GlobalBuildingAtlas LoD1 (TUM, contorno y altura de cada edificio del mundo) directo del GeoParquet público de source.coop, con pedidos por rango. El servidor permite CORS. Los archivos son de 5° × 5°, ordenados en el espacio, con grupos de ~16.000 edificios que ocupan ~0,9 MB con la altura y el contorno (ZSTD, que se descomprime con `fzstd`, junto con `hyparquet`). Se elige el grupo por las estadísticas de su `bbox` y se lo guarda decodificado (hasta 60 grupos), así las teselas vecinas no lo vuelven a bajar. Una tesela del centro de Córdoba (17.372 edificios) tarda 6,5 s la primera vez, con el pie del archivo de 644 KB, y 0,5 s la vecina. Se cruza con OSM igual que en Escobar (`mergeOsm`). Si no responde en 30 s, se usa Overture como antes. GHSL (altura media en celdas de 90 m) quedó descartado porque da una sola altura por manzana.
- **Cómo se comprobó.** En 300 m alrededor del Boulevard San Juan los edificios de más de 16 m pasaron de 4 a 137 y la comparación con la foto muestra la avenida entre edificios de 4 a 10 pisos. Las torres más altas siguen bajas: GBA da 31 m donde hay 12 pisos. En Mendoza GBA da 3 y 4 pisos donde la foto muestra casas de 1 y 2 detrás de las arboledas (probablemente los árboles inflan la estimación); no se corrigió.
- **Casas de una planta (Escobar y todo el país).** GBA les da 5 a 7 m a las casas de una planta (la altura sale de imágenes satelitales). Con la cuenta de 3,4 m por piso, en 400 m alrededor del centro de Escobar el 55 % de los edificios salía de dos plantas, y en la foto de Juan Manuel Estrada (b1) el local de una planta de la derecha salía de dos. `gbaHeight` (`suburb.js`) pasa la altura de GBA a la de una casa: menos de 6,2 m es una planta (3 a 4,2 m), hasta 9,4 m dos (6 a 7,4 m) y de ahí arriba queda la de GBA. Se aplica a Escobar (`readHouses`) y al resto (`gba.js`). Con la foto, b1 quedó con una planta a la derecha y dos a la izquierda, como en la realidad. En c35 la galería de dos plantas sigue de dos, pero a la izquierda queda una casa de dos donde hay casas bajas (GBA da más de 6,2 m ahí). Límite: contra los edificios de OSM con altura (13 teselas), GBA da en la mediana ~8 m tanto a los de una planta como a los de dos, con mucha dispersión; no distingue una de dos plantas casa por casa. El corte de 6,2 m sólo deja la proporción razonable (55 a 65 % de una planta en Escobar y Mar del Plata). No conviene afinarlo más con GBA.
- **Casas metidas en la calle (Escobar, foto b8; regla para todo el país).**
  - **Qué pasaba.** En b8 (Juan Manuel Estrada) la casa de la izquierda tapaba media mano. La foto de su frente quedaba pegada al cordón. En la foto real hay vereda y un cantero de pasto delante.
  - **Por qué.** Las huellas de GBA (a ~3 m) y algunas de OSM pisan la calzada. Sólo se sacaba la casa si su centro caía en la calle (`overlaps(x, z, -1)` en `Neighborhood`).
    - En 2 km alrededor, 437 de 38.569 plantas tenían una esquina sobre la calzada.
    - Otras 312 quedaban a menos de 1 m del cordón, sin lugar para la vereda.
  - **Qué se hizo.** `clipToRoads` (`suburb.js`), entre `mergeOsm` y `refineHouses`, corta cada planta con el semiplano a medio ancho + 1 m del eje de cada calle cercana, del lado de su centro.
    - No cuentan las calles de servicio, las huellas de tierra, los puentes ni las ramas.
    - Si queda menos del 40 % de la planta o menos de 10 m², se saca: eran manchas de GBA en la calle.
  - **Cómo se comprobó.**
    - Después del corte, ninguna planta queda a menos de 1 m del cordón. Se sacaron 210 manchas.
    - En b8b se ven la vereda y el pasto delante de la casa, como en la foto. `npm test` pasa (40).
- **Picos sueltos de GBA (Escobar, foto r4; regla para todo el país).**
  - **Qué pasaba.** En r4 (Av. San Martín) el juego ponía un edificio de 3 pisos (11 m, 95 m²) donde la foto muestra un local bajo con techo de chapa.
  - **Por qué.** GBA saca la altura del satélite y se lleva la copa de los árboles de al lado. En 2 km alrededor había 175 plantas de menos de 200 m² con 9 m o más. En una muestra de 8 con la ortofoto: 5 eran casillas, casas o nada bajo árboles altos; 3, edificios del centro con sombra larga.
  - **Qué se hizo.** En `refineHouses` (`suburb.js`), una planta chica (menos de 200 m²) de 9 m o más que no tiene altura etiquetada en OSM se baja a dos plantas (6,2 m), o a una si está bajo copas, cuando:
    - la mediana de los vecinos (150 m) es de menos de 5 m;
    - y tiene menos de 3 vecinos de 9 m o más, o menos del 5 % de los vecinos.
  - **Cómo se comprobó.**
    - Los falsos tenían del 1 al 4,5 % de vecinos altos; los del centro, del 7 al 17 %. Los árboles altos van en grupo: en r4 eran tres picos juntos.
    - De 175 quedan 67, entre ellos los 3 del centro de la muestra.
    - En r4c el local quedó de dos plantas (sigue sin ser de una, pero no de tres). `npm test` pasa (40).
- **Carteles espejados (Belgrano, Escobar, foto e4).**
  - **Qué pasaba.** El supermercado de la esquina decía "OCADREMREPUS".
  - **Por qué.** La textura de cada pared (`Chunk.add` en `suburb.js`) va con u de 0 a `repeat` del vértice a al c de la pared. Desde afuera, eso se lee de izquierda a derecha sólo si la planta está en un sentido. GBA, Overture y OSM traen plantas en los dos sentidos.
  - **Qué se hizo.** Con el área con signo de la planta (Σ x·z' − z·x' positiva) se da vuelta la u de las paredes y de las vidrieras.
  - **Cómo se comprobó.** En e4 se lee "MERCADO" al derecho. `npm test` pasa (40).
- **Trampa: bajar la pared de las casas con techo inclinado (probado y descartado).**
  - **Idea.** GBA mediría hasta la cumbrera, y el techo inclinado (hasta 2,7 m) va encima de la pared. Entonces, con techo inclinado medido en la ortofoto, la pared sería la altura de GBA menos 2,2 m.
  - **Qué pasó.** En 400 m alrededor del centro de Escobar las casas de una planta pasaron de ~60 % a 78 %, pero en b1 el local de Lup Guard, de dos plantas con techo de tejas arriba, quedó de una. No hay ningún dato que confirme que GBA mida la cumbrera, y no la promedia.
  - **Qué se hizo.** Se volvió atrás. Además, Mar del Plata (los chalets que motivaron la idea) no tiene ortofoto del IGN: la corrección no habría llegado ahí. Antes de tocar alturas con una regla, mirarla contra una foto de una casa de dos plantas, no sólo contra las de una.
- **Torres achatadas por GBA (calibración por tesela).**
  - **Qué pasaba.** GBA achata los edificios altos, y en cada ciudad distinto. Se compararon 552 edificios de OSM con altura contra la más alta de GBA adentro, en 12 teselas de 10 ciudades (`calib.mjs`):
    - los que GBA da de 15 a 18 m miden 33 m en la mediana;
    - en Bahía Blanca, torres de 30 a 45 m salen de 11 m;
    - en Neuquén la razón es de 1,2 a 1,6.
    No sirve una fórmula para todo el país.
  - **Qué se hizo.** `mergeOsm` calibra cada tesela con los edificios de OSM con altura de esa misma tesela. Toma la mediana de la razón OSM/GBA entre los de 9,4 m o más (tres pisos), la acota entre 1 y 2,6 y la achica hacia 1 si hay pocos pares (n / (n + 8)). Esa razón multiplica la altura de GBA de los demás de tres pisos o más. A las casas bajas no se les aplica: los que se etiquetan son casi siempre los altos, y la razón de ellos exageraría las casas (la misma trampa que hacía del centro de Rosario un bosque de torres).
  - **Resultados por tesela:**
    - Bahía Blanca: 1,9 y 2,4;
    - Mar del Plata: 1,77;
    - Rosario: 1,03 y 1,43;
    - Mendoza: 1,2;
    - Escobar: 1 (no hay pares).
  - **Cómo se comprobó.** `npm test` pasa (39).
    - En la foto de Bahía Blanca, el edificio que GBA daba de 16,8 m queda de 32 m.
    - Escobar y las casas bajas no cambian.
- **Plantas corridas respecto de las calles.**
  - **Qué pasaba.** En las fotos de Juan Manuel Estrada, de un lado de la calle los edificios salían retirados con reja y del otro pegados al cordón.
  - **Por qué.** Midiendo el retiro de cada planta de 40 a 400 m² hasta el borde de su calle, según hacia dónde queda (`retiro.mjs`), se ve un desfase:

    | Ciudad | Norte | Sur | Este | Oeste |
    |---|---|---|---|---|
    | Escobar | 7,1 m | 4,2 m | 5,4 m | 6,6 m |
    | Mar del Plata | 6,6 m | 4,7 m | 4,2 m | 6,6 m |
    | Santa Fe | parejo | parejo | 5,5 m | 4,6 m |

    En Escobar las plantas están corridas en bloque unos 2 m al norte y 1 m al oeste. Es parecido en las cuatro teselas: el satélite no mira derecho hacia abajo y el contorno sale del techo.
  - **Qué se hizo.** `alignHouses` (`suburb.js`) mide ese corrimiento en cada tesela y lo descuenta de GBA, Escobar y Overture antes de juntarlas con OSM (los edificios de OSM ya están en su lugar).
    - El corrimiento es la mitad de la diferencia de las medianas entre lados opuestos.
    - Se repite hasta 4 veces, porque al correrlas cambia qué casas entran en cada lado.
    - Tope de 3 m; hacen falta al menos 150 plantas por lado.
  - **Cómo se comprobó.**
    - Escobar: los cuatro lados quedan entre 5,5 y 5,8 m.
    - Mar del Plata: entre 5,4 y 5,7 m.
    - Santa Fe: entre 5,0 y 5,1 m.
    - Con las fotos: en b1 el local de dos plantas de la izquierda queda sobre la línea; en c35 a la izquierda salen reja y casa baja, y a la derecha la galería sobre la vereda.
    - `npm test` pasa (40).

## Canteros de autopista

- **Cantero no reconocido.** En el Acceso Oeste (Morón) la calzada de adelante no encontraba la otra mano: el filtro previo de `median()` comparaba puntos medios de tramos a menos de 60 m, y la otra mano venía en un tramo de 215 m con el medio a 71 m. Así ponía la defensa de borde del lado del cantero. Ahora se usa la caja del tramo (más 32 m).
- **Columnas altas.** En la foto de Morón y en la de la Panamericana en Escobar hay columnas de 12 m con un brazo hacia cada calzada en el medio del cantero. Se pone una cada 42 m en las autopistas de teselas urbanas, desde una sola de las dos manos (la que va hacia +x) para no duplicarlas, en el medio entre los ejes (`seg.islandD`).
- **New Jersey o defensa.** En el cantero angosto (menos de 8 m entre calzadas), el Acceso Oeste tiene muro New Jersey y la Panamericana en Escobar, pasto con defensa metálica doble. Las dos tienen la misma separación (2,9 y 3,3 m), así que decide la foto: con menos de 25 % de pasto junto al cordón de ese lado, New Jersey; si no, o sin foto, defensa. (Cambiado después: ahora decide lo claro del hormigón, ver "Pasto seco que parecía hormigón".) Para eso se dibuja en las calzadas que se rearman al llegar la foto, en un lote propio con el material liso (con el de calzada el muro no se distinguía). La recalzada también se dispara cuando hay un cantero de autopista medido, aunque no hayan cambiado los costados. El muro va en gris oscuro: en la foto se ve sucio y a la sombra.
- **Cómo se comprobó.** Con Panoramax en el Acceso Oeste y en la Panamericana, y con rayos sobre la vista del juego para confirmar que la banda del cantero era el muro (colores de vértice del perfil). `npm test` pasa (39).

- **Canteros angostos (Autopista Buenos Aires-La Plata en Quilmes, foto qu1).**
  - **Qué pasaba.** El cantero salía como doble defensa metálica; en la foto es un New Jersey.
  - **Por qué.**
    - Entre las dos calzadas quedan 0,7 m.
    - La ortofoto no puede medir pasto en una franja así (`verge` nulo de ese lado).
    - Sin medición, la regla elegía defensa metálica.
  - **Qué se hizo.** Con menos de 2,5 m entre calzadas va New Jersey, mida lo que mida la foto: ahí no entra pasto.
  - **Cómo se comprobó.** En qu1c sale el New Jersey con las columnas en el medio. `npm test` pasa (40).
  - **Trampa: la línea amarilla del cantero NO es general.**
    - En la Buenos Aires-La Plata el borde del lado del cantero es amarillo, y se probó pintarlo así en todas las autopistas.
    - En la Panamericana (Escobar, e3) y en el Acceso Oeste (Morón, mo1h) ese borde es blanco: es una costumbre de la concesionaria, no una norma.
    - Se volvió al blanco. Antes de generalizar una marca vial, mirarla en dos o tres autopistas.
- **Panamericana sin cantero (Escobar, foto e3).**
  - **Qué pasaba.** En la foto hay un New Jersey pegado al carril; en el juego, entre las dos manos, sólo terreno, sin muro ni defensa, en 160 m de tramo.
  - **Por qué.**
    - El muro se ponía en el medio entre los ejes según `islandD`, la separación medida en el punto medio del tramo.
    - Con 1,8 a 2,8 m entre calzadas, un metro de diferencia entre las dos vías de OSM ponía ese punto encima de la otra mano.
    - La prueba de "calzada ajena" (`foreign`) fallaba y no salía nada.
    - Además, en pan1 (la misma autopista, 1,5 km al sur) una mano suma un carril de aceleración (16,8 m contra 13,2). Con su ancho el cantero daba negativo y salía muro donde hay pasto con defensa doble.
  - **Qué se hizo.**
    - `median()` guarda la otra mano (`seg.partner`).
    - En cada pedazo de 6 m se mide la separación en las dos puntas contra esa mano. El muro o la defensa siguen esa línea, y la prueba de calzada ajena ignora a la otra mano.
    - New Jersey o defensa se decide por tramo, no por pedazo, para que no alternen cada 6 m. Cuenta el ancho de la más angosta de las dos manos: el carril de aceleración se agrega hacia afuera.
    - Con New Jersey, el piso entre las calzadas va de asfalto (banquina), no de terreno.
    - El muro, en grises neutros: con el tono cálido, al sol parecía arena.
    - Si las dos manos casi se tocan, igual va muro (e6: ejes a 13,3 m con dos manos de 13,2 m; antes no salía nada con menos de 0,6 m). El ancho supuesto de cada mano es de más; entre dos calzadas opuestas de autopista siempre hay algo.
  - **Cómo se comprobó.**
    - e3: New Jersey a lo largo de toda la vista (rayo sobre la banda: colores de vértice del perfil).
    - pan1: defensa doble, como en la foto.
    - qu1: New Jersey.
    - `npm test` pasa (40).
  - **Límite.** En e3 la ortofoto mide 72 % de pasto en ese cantero, y la foto de 2025 muestra hormigón. La ortofoto es anterior a la obra o la franja es demasiado angosta para medirla. Con menos de 2,5 m no se le cree.
- **Pasto seco que parecía hormigón (Ramal Escobar de la Panamericana, foto o2).**
  - **Qué pasaba.** El cantero de 3,1 m salía como New Jersey con banquina de asfalto; en la foto es pasto con defensa doble.
  - **Por qué.**
    - La ortofoto del IGN de esa zona es del vuelo de 2013, de invierno.
    - El pasto seco del cantero sale verde oliva oscuro, más oscuro que el asfalto (luminancia 30 a 39 contra 45 a 55). No pasa la prueba de verde y casi todo cae debajo del umbral de sombra.
    - Medía 9 % de verde, y la regla "menos de 25 % de verde → muro" ponía el muro.
  - **Qué se hizo.**
    - El worker mide también `pale`: el porcentaje de la franja junto al cordón (0,9 y 1,6 m, contando lo oscuro) que es más claro que la calzada y sin color, como el hormigón.
    - Con foto, va New Jersey con 15 % o más de claro, o con menos de 5 % de verde. Sin foto, o con menos de 2,5 m entre calzadas, la regla de antes.
  - **Cómo se comprobó.**
    - Con los dos números en los tramos de cantero de cinco lugares:

      | Lugar | Cantero en la foto | Verde % | Claro % |
      |---|---|---|---|
      | Acceso Oeste (mo1) | muro | 0 a 20 | 0 a 46 (verde 0 donde el claro es bajo) |
      | e3 | muro | 72 a 76 | 17 a 82 |
      | pan1 | pasto | 40 a 73 | 0 a 13 |
      | o2 | pasto | 9 a 33 | 0 a 3 |

    - o2b sale con defensa; mo1i y e3g con muro. `npm test` pasa (40).
  - **Límite.** El corte de 15 % de claro queda cerca de pan1 (13 %) y del tramo largo de e3 (17 %). Si aparece otro cantero mal elegido, mirar los dos números antes de mover el umbral.
- **Narices de las rampas (Panamericana en Escobar, foto pan1).**
  - **Qué pasaba.** Donde una rama se abre de la autopista, la foto muestra un triángulo de asfalto con franjas blancas anchas en diagonal (el cebrado). En el juego, entre el borde de la rama y el de la autopista se veía el terreno en cuña.
  - **Qué se hizo.** `gores()` (`world.js`):
    - recorre cada rama (hasta 160 m) desde el nudo que comparte con una autopista o autovía;
    - cada 0,5 m mide la separación entre los dos bordes contra la calzada principal más cercana;
    - mientras quede entre 0,2 y 3,5 m, rellena con asfalto y pinta franjas de 1 m cada 5 m, a unos 45°, del borde de la autopista al de la rama;
    - pasados los 3,5 m empieza el pasto.
  - **Cómo se comprobó.** Con la vista cenital (`cenital.mjs`, `globalThis.cenital`) en la salida de pan1: el cebrado queda entre el borde de la autopista y la rama, y se angosta hasta donde las calzadas se juntan. `npm test` pasa (40).
  - **Límite.** En la foto de pan1 la nariz está pegada a la cámara; en OSM la rama corre a 14 m del eje, 4,9 m de borde a borde, así que ahí ya es pasto. El trazado de las ramas en OSM tiene errores de un par de metros.

## Discos de las esquinas

- **Qué pasaba.** El disco que tapa la unión de las calzadas en cada esquina (`joints()`) tomaba en cada punto la altura del terreno más la subida más alta de los brazos. Las calzadas, en cambio, se dibujan en trozos de 6 m con las esquinas sobre el terreno, que en el medio se interpolan. En una loma, el disco quedaba encima o debajo del asfalto de alguna de las calles que une. Junto a una rampa, toda la esquina subía a la altura de la rampa.
- **Qué se hizo.** Cada punto del borde del disco va a la altura del asfalto del brazo más cercano (`surfaceAt`, la misma cuenta que hace `pave` y que usan las sendas). El centro va a la más alta de los brazos en ese punto.
- **Cómo se comprobó.** `npm test` pasa (39).

## Tono del hormigón

- **Qué pasaba.** Las calles de hormigón de OSM salían de un gris claro fijo (0x9b9890), el doble de luminoso que el asfalto. En Mendoza, Pedro Molina (hormigón en OSM) es en la foto un adoquinado de cemento gris oscuro, casi del tono del asfalto, y en el juego se veía blanca.
- **Por qué.** El color del hormigón no salía de ningún dato. En la ortofoto, contra el asfalto de la misma tesela (`pavcolor.mjs`):
  - Mendoza: el hormigón da 0,96 y 1,1 veces el asfalto (439 y 174 tramos);
  - Escobar: 0,84 (29 tramos).
  El hormigón viejo es oscuro. Por eso `measureSurfaces` no clasifica hormigón por la foto: el color no sirve para decir *qué es*, pero sí para decir *qué tono tiene* una vez que OSM dice que es hormigón.
- **Qué se hizo.** `shadeSlabs` (`ortho-analysis.js`) se corre al llegar la ortofoto:
  - toma la razón entre el hormigón y la mediana del asfalto medido de la tesela, mitad la del tramo y mitad la mediana del hormigón de la tesela (por las sombras de los árboles);
  - la pasa a un gris entre 0x75736e (0,8 o menos) y el claro de antes (1,25 o más);
  - deja el resultado en `r.slab`, que usan el tramo y el disco de la esquina;
  - con menos de 20 tramos de asfalto medidos no toca nada.
- **Cómo se comprobó.** `npm test` pasa (40, con uno nuevo para `shadeSlabs`). En la foto de Mendoza (me1c) la calzada pasó de casi blanca a gris medio.

## Fachadas: frente, costados, locales y balcones

Comparando de costado (rumbo perpendicular a la calle en `survey/comparar.mjs`) las casas del juego con las fotos de Panoramax en Escobar (e20, s7) y Córdoba (co1).

- **Cuatro frentes por casa.**
  - **Qué pasaba.** Las cuatro paredes de cada casa eran un frente con portón, puerta y dos ventanas, en cada piso y cada 11 m. Las medianeras tenían portones, y el cartel del supermercado aparecía también en el fondo.
  - **Por qué.** `build` (`suburb.js`) elegía la franja del atlas por casa y no por pared.
  - **Qué se hizo.**
    - Antes de armar las paredes se mira, para cada una, si a 3,5, 7 u 11 m hacia afuera hay calzada; es la misma prueba de `detailHouse`.
    - Sólo esas paredes llevan frente, local o cartel. Las demás toman dos franjas nuevas del atlas: pared lisa (2 de cada 3) o con una ventana chica alta.
    - Si ninguna pared da a una calle (lote interno o retiro de más de 10 m) quedan todas como frente.
  - **Cómo se comprobó.** En e20 y s7, mirando de costado, las paredes laterales visibles quedan lisas. `npm test` pasa (45).
- **Pretil del frente.** La losa llevaba un pretil de 45 cm parejo. Sobre la calle ahora es de 85 cm, porque en el conurbano la fachada de la casa de losa tapa el techo (25 de Mayo, e20). Los costados siguen con 45 cm.
- **Locales en planta baja (Bv. San Juan en Córdoba, co1; 25 de Mayo en Escobar).**
  - **Qué pasaba.** Abajo de las torres había portón y ventanas con reja de casa. En la foto hay vidrieras, persianas metálicas y carteles.
  - **Por qué.** Sólo los comercios mapeados en OSM tenían local, y eran pocos.
  - **Qué se hizo.**
    - `overlaps` (`world.js`) devuelve ahora el tramo que encuentra en vez de `true`, y cada pared sabe de qué clase es su calle.
    - Hay local con esta probabilidad, fija por casa:
      - 85 % en edificios de 3 o más pisos sobre avenida (primaria, secundaria, terciaria o troncal) o en zona comercial;
      - 40 % en esos edificios sobre calle de barrio;
      - 40 % en casas de 1 o 2 plantas sobre avenida en manzana llena (cobertura de más de 45 %);
      - en el resto, no hay local.
    - Dos franjas nuevas del atlas: vidriera con marquesina y cartel (3 de cada 5) o persianas metálicas. No se tiñen con el color de la fachada.
    - `detailHouse` no le pone puerta ni rejas en relieve a un local (`house.storefront`).
  - **Cómo se comprobó.** En co1M la planta baja del bulevar es una fila de locales, como en la foto.
- **Balcones.**
  - **Qué pasaba.** Los edificios de departamentos eran cajas con ventanas pintadas.
  - **Por qué.** Los balcones nunca se armaban: la condición `shop < 0` daba falso porque `shop` queda sin definir cuando la casa no tiene comercio. Para preguntar por "sin comercio" hay que usar `!(shop >= 0)`.
  - **Qué se hizo.** En 4 de cada 5 edificios de 3 o más pisos, del lado de la calle, desde el primer piso:
    - balcones corridos (1 de cada 3) o uno por ventana cada ~4,2 m;
    - 0,9 a 1,2 m de vuelo;
    - losa con canto y baranda llena del color de la fachada, o de caño oscuro con parantes cada 1,1 m.
  - **Cómo se comprobó.** En co1M las torres del bulevar tienen balcones, como en la foto.
- **Trampa: balcones flotando sobre la foto (25 de Mayo, e20).**
  - **Qué pasaba.** Sobre un frente con la foto de Panoramax proyectada, que ya trae los balcones reales, aparecían otros balcones flotando.
  - **Por qué.** Se armaban con la casa (`build`), que no sabe qué paredes tienen foto.
  - **Qué se hizo.** `build` sólo los anota en `house.balconies`. Se arman con el relieve del frente en `Neighborhood.update`, que se rehace cada vez que una foto cubre o descubre una pared (`photoCoverage`), y se saltean las paredes cubiertas (`isCovered`, `frontage.js`).
  - **Cómo se comprobó.** En e20O la foto queda limpia y el edificio de al lado, sin foto, conserva su balcón.
- **Color de la pared desde la foto.**
  - **Qué pasaba.** Cada casa tomaba un color de una tabla de 8. Lejos de la foto, o en los costados que la foto no ve, no tenía nada que ver con el frente real.
  - **Qué se hizo.** `paintFromPhoto` (`panorama.js`) mide cada frente que una foto ve de cerca (4 a 30 m, sin tapar, con `facadeRange`):
    - Toma 160 puntos sobre la pared. De los que la segmentación marca como edificio o pared, se queda con los del 45 al 85 % en brillo (la pared es lo claro; ventanas, rejas y vidrieras son lo oscuro) y saca la mediana de cada canal.
    - Descarta las medidas con brillo menor a 70 (sombra, toldo, vidriera) y las verdes (enredadera o copa tomada por pared).
    - Levanta el brillo a lo de una pared al sol, hasta ×1,7, y le saca un 4 % de azul a la sombra.
    - Con varias fotos usa la mediana de las medidas. `Neighborhood.repaint` rearma la celda, y el color queda en la casa (`house.paint`) para todas sus paredes.
  - **Cómo se comprobó.**
    - En e20, en una primera versión que tomaba el medio de los brillos, salían frentes casi negros (19,20,23): eran las vidrieras.
    - Con el corte de arriba, los 19 frentes medidos dan beige, ocre, rosa, blanco y un coral, como en la foto (`__paintLog`).
- **Alturas que bajan con la foto.**
  - **Qué pasaba.** GBA les da 9 a 10 m (3 pisos) a galpones y locales de una planta (Belgrano en Escobar, s7).
  - **Por qué.** `raiseFromPhoto` sólo subía alturas.
  - **Qué se hizo.** Ahora también baja, pero sólo si dos fotos tomadas a 3 m o más de distancia entre sí coinciden en ±0,9 m (paralaje, como para subir), el borde queda a 2,4 m o más por debajo del dato y a 2,6 m o más del piso.
  - **Por qué es seguro.** `photoRoof` exige cielo justo arriba del borde. Un piso retirado asoma por encima del frente y corta esa columna, así que no se confunde con el techo.
  - **Cómo se comprobó.**
    - `npm test` pasa (45).
    - En 30 s en s7 y e20 no hubo ningún par que bajara una casa: queda conservador. Sí subieron 11 casas.
- **Seis frentes distintos, con el relieve en su lugar.**
  - **Qué pasaba.**
    - Los seis frentes del atlas tenían la misma distribución (portón o ventana a la izquierda, puerta al medio, dos ventanas a la derecha), y una cuadra se veía repetida.
    - El relieve de `detailHouse` (dintel del portón, ventana de la izquierda, rejas) elegía su variante con `seed % 6` y la textura con `trait(seed, 3, 6)`. En 5 de cada 6 casas no coincidían: había dinteles de portón sobre ventanas y rejas donde no había ventana.
    - Además, la textura va espejada en la mitad de las plantas (según el sentido del contorno) y el relieve no.
  - **Qué se hizo.** `frentes.js` tiene una tabla de seis distribuciones que usan la textura (`siding`) y el relieve:
    - portón, puerta y dos ventanas;
    - ventana, puerta y dos ventanas con rejas;
    - casa chorizo con dos puertas-ventana altas y postigos de madera;
    - puerta, ventanal con persiana a media altura y portón de chapa a la derecha;
    - cochera abierta, puerta y ventana grande con rejas;
    - portón, ventana con persiana baja, puerta y ventanita.

    El medidor y el timbre siguen a la puerta (`frontParts`). La casa guarda su franja (`house.frontStrip`), el relieve se espeja igual que la textura y las dos partes miran la calle a las mismas distancias (3,5, 7 y 11 m).
  - **Cómo se comprobó.** En e23L (Libertad, Escobar) la casa de ladrillo muestra portón, ventana con persiana, puerta con alero y ventanita, con el umbral, el medidor y el dintel justo sobre lo pintado. `npm test` pasa (45).
- **Losas que salían a dos aguas (25 de Mayo, e20; todo el país).**
  - **Qué pasaba.** En 250 m alrededor del centro de Escobar, 351 de 750 techos medidos salían inclinados: 323 de teja y 28 de chapa. En las fotos de la calle se ven sobre todo losas con pretil. La casa de losa de e20 tenía un techo gris a dos aguas.
  - **Por qué.**
    - `classifyRoof` (`ortho-analysis.js`) decide dos aguas si las mitades del techo difieren en brillo. En una losa, la sombra del pretil del lado norte oscurece una franja del borde y las mitades también dan distinto.
    - Además, todo techo rojizo de menos de 400 m² salía de teja e inclinado, y en el conurbano muchas losas llevan membrana líquida color teja.
  - **Qué se hizo.**
    - `roofStats` mide también el salto junto a la cumbrera: franjas entre el 6 y el 45 % del medio ancho a cada lado del eje (`stepMajor`, `stepMinor`). El contraste entre mitades cuenta sólo si ese salto es al menos el 60 % del contraste.
    - Rojizo y parejo, sin salto: es teja inclinada sólo si es bien rojo (saturación mayor a 0,42 y rojo mayor a 130); si no, losa plana con su color.
  - **Cómo se comprobó.**
    - Pruebas nuevas en `ortho.test.js`: losa con la sombra del pretil en un borde, plana; losa con membrana color teja apagada, plana. Las de dos aguas siguen pasando. `npm test` pasa (47).
    - En el mismo radio quedan 148 inclinados de 922 (16 %), y la casa de e20 sale con su pretil.
- **Franja sobre la foto con el color de la pared.** La franja que completa el frente por encima de la foto proyectada era de un gris pardo fijo y se veía como una faja oliva (e20). Ahora toma el color medido (`house.paint`).
- **Curva de alturas por tesela (Córdoba, co1; todas las ciudades con edificios altos en OSM).**
  - **Qué pasaba.** En 300 m alrededor de Boulevard San Juan no había ningún edificio de entre 12 y 18 m: 950 de una o dos plantas y después torres de 19 m para arriba. En la foto, la cuadra es de torres de 10 a 15 pisos y edificios de 4 a 6.
  - **Por qué.**
    - La altura de GBA se corregía con una sola razón por tesela: la mediana de OSM / GBA, que en Córdoba da 2,05.
    - Con 238 pares de la misma tesela, los de 9 a 12 m de GBA miden de 11 a 13 m en OSM, y con ×2 salían de 19 a 25 m. Los de 13 a 18 m miden de 33 a 48 m, y salían de 27 a 37 m. GBA no achata parejo.
  - **Qué se hizo.**
    - `heightCurve` (`alturas.js`) arma una curva por tramos de 2 m de GBA. En cada tramo con 5 pares o más usa la mediana de OSM, achicada hacia GBA × razón si hay pocos pares. La curva es siempre creciente y, fuera de lo medido, vuelve a GBA × razón.
    - Para eso, cada huella de GBA guarda su altura sin corregir (`raw`).
    - Las casas de menos de 9,4 m no se tocan: con los pares de OSM, las de 7 a 9 m de GBA miden 8 m en la mediana.
  - **Cómo se comprobó.**
    - `alturas.test.js`: con pares como los de Córdoba, la curva da 15 m para los de 10 m de GBA (×2 daba 21) y más de 33 m para los de 14 m; es creciente y sigue subiendo fuera de lo medido. Sin pares o sin dato crudo, GBA × razón.
    - En co1 ahora hay 32 edificios de entre 9 y 15 m y 92 de entre 15 y 18 m. En la comparación de co1, los dos lados de la avenida son torres de la altura de la foto.
- **Pisos de departamentos y muro cortina (Córdoba, co1).**
  - **Qué pasaba.** Todos los pisos altos de todos los edificios usaban la misma franja de cuatro ventanas, y una torre de 12 pisos parecía una oficina vieja. En la foto de Boulevard San Juan hay puertas-ventana a balcones corridos, persianas a distintas alturas y una torre de vidrio.
  - **Qué se hizo.**
    - Dos franjas nuevas en el atlas: la 12, con tres puertas-ventana de piso a techo y la persiana de enrollar a distintas alturas, y la 13, un muro cortina de vidrio con perfiles de aluminio y una faja por losa.
    - Por edificio (`trait(seed, 17, 10)`):
      - de 4 pisos o más, la mitad lleva la franja 12 y siempre con balcones;
      - de 8 pisos o más, uno de cada cinco es de vidrio, sin balcones y sin teñir con el color de la pared;
      - el resto sigue con ventanas.
  - **Trampa.** Las franjas nuevas salían como locales con persianas metálicas en cada piso, porque el dibujo de los locales preguntaba `i >= 10` y se quedaba con la 12 y la 13. Ahora pregunta `i === 10 || i === 11`. Al agregar una franja, mirar las condiciones de las anteriores.
  - **Cómo se comprobó.** En co1z la torre de la derecha tiene balcones corridos con puertas-ventana y persianas, como en la foto. `npm test` pasa (49).
- **Locales donde hay comercios (Overture Places; todo el país).**
  - **Qué pasaba.** Qué planta baja era un local salía al azar, según los pisos, la clase de calle y la densidad de la manzana. En Avenida Pellegrini (Rosario, ro1) la vereda de los negocios salía de casas con portón, y en una cuadra de casas del centro de Escobar podían salir persianas metálicas.
  - **Qué se hizo.**
    - `places.js` baja los lugares de Overture Maps (`places.pmtiles`, la misma tesela z14 del mundo) y se queda con los negocios, la comida y los servicios personales (`shopping`, `food_and_drink`, `lifestyle_services`). Oficinas, escuelas y consultorios suelen estar en casas o edificios sin local, y no cuentan.
    - `Neighborhood` cuenta los de confianza 0,3 o más a menos de 40 m de cada planta (`poiNear`), porque el punto se ubica por la dirección y cae corrido. Además asigna los de confianza 0,6 o más a la planta que los contiene o a la más cercana a menos de 6 m (`pois`).
    - Si la tesela tiene 150 lugares o más (mosaico bien cubierto, como Escobar o Rosario):
      - con un local seguro y frente a la calle, es local;
      - con 5 o más locales cerca, el azar llega al 70 %; con 3 o 4, al 45 %;
      - sin ninguno, el azar de antes baja al 15 %.
    - Con pocos lugares (pueblos), queda el azar de antes.
  - **Cómo se comprobó.**
    - En la tesela del centro de Escobar hay 1107 lugares; 731 plantas a menos de 250 m de e20: 360 sin locales cerca y 68 con 5 o más.
    - En ro1p (Pellegrini) la vereda de la derecha tiene persianas y carteles donde la foto muestra los negocios.
    - `places.test.js` prueba qué categorías y qué confianza cuentan. `npm test` pasa (51).
- **Iglesias con nave y campanario (Mar del Plata, mdp1; todos los pueblos).**
  - **Qué pasaba.** La Parroquia Don Bosco, frente a la foto de mdp1, salía como un edificio de departamentos de dos pisos con ventanas y portón. La iglesia de la plaza está en todos los pueblos y es lo que más se reconoce de cada uno.
  - **Qué se hizo.**
    - `features.js` junta los lugares de culto del mapa (`place_of_worship`). `Neighborhood` marca la planta que contiene el punto, o la más cercana a menos de 8 m, si tiene 80 m² o más y no es una caja grande.
    - La nave:
      - mide de 9 a 18 m;
      - es de un solo nivel, con muro liso y ventanales altos cada 6 m (la franja 9 estirada);
      - va a dos aguas con la cumbrera por el lado largo aunque la ortofoto no lo vea;
      - es de color piedra, arena o ladrillo, salvo que la foto mida otro;
      - no lleva local ni relieve de casa.
    - `steeple` levanta el campanario sobre la pared más corta que da a la calle (el frente de la nave): torre cuadrada de 3 a 6 m de lado, que sube 7 m o más sobre la nave, con cornisa, huecos oscuros para las campanas, aguja de pizarra, cobre o teja y cruz.
  - **Cómo se comprobó.**
    - En mdp1c la parroquia aparece en la esquina con su nave, los ventanales y la torre con aguja.
    - Que es la planta correcta se comprobó con el extracto de OSM de la zona: la iglesia (way 766559693) cae a 49 m al oeste y 39 m al sur, igual que la planta marcada (-48, 40).
    - En la foto de Panoramax la iglesia aparece a la derecha y no a la izquierda: el rumbo de esa secuencia parece estar dado vuelta.
  - **Los de 7 a 9,4 m de GBA (Bahía Blanca, bb1).**
    - **Qué pasaba.** `gbaHeight` deja de una o dos plantas a los edificios de 7 a 9,4 m de GBA. Con 1054 pares de Bahía Blanca, los de 8 a 9 m miden 12 m en OSM (mediana) y los de 7 a 8 m, 8 m; en Neuquén, con 600 pares, miden 6 m.
    - **Qué se hizo.** `lowCurve` (`alturas.js`) arma tramos de 1 m entre 7 y 9,4 m. Un tramo cuenta sólo con 20 pares o más, porque los etiquetados son sobre todo los del centro. Su valor es la mediana de OSM, achicada hacia lo de `gbaHeight` con peso n / (n + 20). Sólo sube alturas, nunca las baja.
    - **Cómo se comprobó.** En Bahía Blanca suben 714 edificios en la tesela del centro y 458 en la de al lado. En Escobar no sube ninguno (hay 3 pares). Prueba en `alturas.test.js`.
    - **Pendiente.** En bb1 los edificios de la esquina de la foto son torres, pero OSM les da 6 m con etiqueta (deben tener mal `building:levels`) y lo etiquetado no se toca.
- **Salas de máquinas y baranda de terraza (edificios de 13 m o más).** La terraza de un edificio alto era una losa lisa y su perfil contra el cielo no se parecía al de las fotos (co1, bb1).
  - Ahora lleva la sala de máquinas del ascensor: una caja del color de la fachada de 3 a 6 m de lado y de 2,6 a 3,4 m de alto, alineada con el lado más largo, con el tanque de reserva encima.
  - El pretil del borde, que antes sólo tenían las casas de menos de 13 m, ahora también está en los edificios altos, como baranda de 1,1 m.
- **Medianeras de los edificios (Córdoba, co1).**
  - **Qué pasaba.** El costado de cada torre que asoma sobre las casas de al lado llevaba el color y las ventanitas del frente, y parecía otra fachada. En la foto de Boulevard San Juan las medianeras son muros ciegos de revoque gris o de ladrillo sin pintar.
  - **Qué se hizo.** En los edificios de 4 pisos o más, las paredes que no dan a la calle van lisas (franja 8), en gris revoque o, una de cada cuatro, en ladrillo.
  - **Cómo se comprobó.** En co1m (mirando por el boulevard) la torre blanca alta muestra el costado ciego como en la foto, y la fila de torres de los dos lados tiene la altura y el ritmo de la foto.
- **Techos en bóveda de chapa (Escobar).**
  - **Qué pasaba.** Galpones, clubes, gimnasios y depósitos con techo parabólico de chapa (como el de la derecha en la foto s1, sobre Estrada) salían con losa plana o a dos aguas. Es uno de los techos más comunes del conurbano para luces de 10 a 30 m.
  - **Por qué.** En la ortofoto una bóveda con el sol de costado es un degradé de un borde al otro. El clasificador miraba la diferencia entre las dos mitades: como el salto junto a la cumbrera es chico, la descartaba como "sombra de pretil" y la dejaba plana.
  - **Qué se hizo.** En `classifyRoof` hay un caso nuevo, `pitch = 4`. Se aplica cuando el techo es gris (no rojizo), tiene entre 150 y 4000 m², es alargado (1,2 o más), las mitades difieren más del 15 % del brillo y, junto a la cumbrera, el brillo cambia entre el 25 % y el 72 % de lo que cambia entre las mitades. Como referencia, el arco circular da 0,45 y el parabólico 0,5; el dos aguas da 0,9 o más y la losa con sombra, casi 0. En `suburb.js` la bóveda es un arco de 10 gajos a lo largo del lado largo, con flecha del 18 % de la luz (4,5 m como mucho), y los frentes cierran el arco con mampostería. No lleva alero.
  - **Cómo se comprobó.** Hay tests nuevos en `ortho.test.js`: un arco con el sol de costado sale bóveda y una chapa a dos aguas no. Alrededor de Escobar salen 57 bóvedas. En la ortofoto de las cuatro más grandes, tres son bóvedas o invernaderos de arco y una es una manzana con una bóveda al lado. La captura `survey/captura.mjs` (nueva, sólo juego en un punto) de la de Ruta 25 y Mendoza muestra el arco detrás de las casas.
  - **Trampa.** La ortofoto AMBA 2013 es oscura: la chapa da un brillo de 90 a 115. Con el umbral de 120 que se usaba para "metal" no salía ninguna bóveda.
- **El local de las estaciones de servicio (Shell de Alberdi, Escobar, s9).**
  - **Qué pasaba.** La playa y el techo de la Shell estaban, pero el local de al lado era una casa de dos pisos color durazno con portón. En la foto es vidriera abajo, vidrio oscuro arriba y la franja amarilla de la bandera.
  - **Por qué.** La playa de una estación sin trazado en OSM se estima en 25 × 25 m y borra los edificios que tapa. Muchas veces tapa el local real, y el que queda al lado es una huella más.
  - **Qué se hizo.** Por cada estación, el edificio más cercano a la playa (a 15 m del borde o menos, de 700 m² y 12 m como mucho) pasa a ser el local. Lleva pared blanca, vidriera en planta baja (sin persianas), muro cortina arriba, techo plano y un pretil de 1 m con el color de la bandera alrededor. Los colores de las banderas (`BRANDS`) pasaron a `forecourt.js` para compartirlos con `fuel.js`.
  - **Cómo se comprobó.** En s9q el local de la izquierda quedó con la vidriera, el vidrio arriba y la franja amarilla, como en la foto. Antes, con un umbral fijo de 10 m desde la playa, no salía ninguno: el edificio que quedaba estaba a 10,6 m. Por eso se elige el más cercano de cada estación y no todos los que estén cerca.
- **Alturas de las fotos que no coinciden (Escobar, s9).**
  - **Qué pasaba.** Junté las alturas medidas en las fotos en cinco esquinas de Escobar (s1, s3, s7, s9, s5): 15 edificios subidos. Sólo uno tenía dos fotos que coincidieran; los demás pasaban de 3,5–5,6 m (una planta) a 7,5–9 m con una sola foto. Uno, un local de 3,7 m, medía 8,8 m desde una foto y 12,9 m desde otra, y quedaba en 8,7 m.
  - **Por qué.** Dos fotos tomadas a distancias distintas de la pared que no coinciden prueban que el borde que ven no es la pared: es algo que está detrás (paralaje). El código tomaba igual la medida más baja.
  - **Qué se hizo.** En `raiseFromPhoto`, si dos medidas a 3 m o más de distancia entre sí difieren en 1,5 m o más y ningún par coincide, la casa vuelve a la altura del dato (`h0`). Queda marcada (`photoNo`) y desde ahí sólo sube con un par que coincida. La subida con una foto sola se mantiene: es la que arregló los locales de dos plantas de 25 de Mayo y San Martín (b15, b16b).
  - **Cómo se comprobó.** `npm test` pasa. En s9 el orden en que cargan las fotos cambia de una corrida a otra; la corrida siguiente no repitió la medida de 12,9 m, así que la vuelta atrás todavía no se vio en el juego.
  - **Pendiente.** Hay que confirmar con más fotos cuántas de las subidas con una foto sola son correctas. Las de s3 (casas bajas de ladrillo que salen de dos plantas) parecen de más.
- **Autos estacionados de cuatro tipos.**
  - **Qué pasaba.** Cada cuadra era la misma fila de sedanes blancos, plateados y rojos, más algún utilitario sin luneta, que parecía un cajón. En las fotos (s1, s9 y el resto del país) las camionetas doble cabina y los hatch son tantos como los sedanes.
  - **Qué se hizo.** `parkedModel(kind)` en `barrio.js` arma cuatro tipos:
    - sedán (45 % de los que no son utilitarios);
    - utilitario (1 de cada 7), ahora con la luneta de los portones traseros;
    - camioneta doble cabina (17 %): 5,3 m de largo, más alta, ruedas de 0,38 m y caja abierta con barandas;
    - hatch (38 %): 3,85 m, con la luneta casi vertical.
    La cabina en tronco de pirámide es la misma función para todos, con medidas distintas. Cada tipo es un `InstancedMesh`.
  - **Cómo se comprobó.** En s1, s5, s8 y s9 los autos de la cuadra dejaron de ser todos iguales. `npm test` pasa.
- **Fábricas con techo en diente de sierra y ladrillo a la vista (San Isidro, si1).**
  - **Qué pasaba.** La fábrica vieja de Intendente Tomkinson (3062 m², de OSM) salía como un galpón moderno de chapa beige con portones. En la foto es ladrillo oscuro con ventanales de hierro, y en la ortofoto el techo tiene rayas oscuras parejas cada 10 m: la sombra de cada diente.
  - **Qué se hizo.**
    - `roofStats` mide el brillo en franjas de 1 m a lo largo de cada eje, con las sombras incluidas, en la planta entera y en cada mitad por separado. `sawtooth()` busca 5 o más bajones (menos del 68 % de la mediana) con un paso de 3,5 a 14 m, parejo (desvío menor al 18 %) y angostos (menos del 40 % del largo).
    - `classifyRoof` da `pitch` 5 si las rayas cortan el eje mayor y 6 si corren a lo largo. El paso va en `out[5]`. Sólo se aplica en techos de 500 m² o más.
    - `suburb.js` arma los dientes al paso medido: el faldón del color del techo, el vidrio vertical de la claraboya y los triángulos de las puntas.
    - Hay una franja nueva en el atlas, la 14: ladrillo con tres ventanales de hierro por módulo, dintel y alféizar. La llevan todas las paredes de la fábrica cuando el techo medido es oscuro u oxidado (brillo menor a 0,3), y la mitad de las de techo claro (`sawBrick`).
  - **Trampas.**
    - Promediando todo el ancho, las rayas de la San Isidro (que ocupan media planta) no llegaban al umbral. Por eso se mira cada mitad.
    - Con 4 bajones y un desvío del 30 % salían 42 "fábricas" alrededor de San Isidro. Las cuatro primeras eran falsas: terrazas escalonadas, una fila de casas de teja con la huella unida, losas con sombras de vecinos. Con el criterio ajustado quedan 10, y las cuatro más grandes son naves de diente de sierra en la ortofoto.
    - Con un sorteo del 70 % para el ladrillo, la San Isidro salió en el 30 % de chapa. Ahora decide el color del techo.
  - **Cómo se comprobó.** En si1s la fábrica se ve de ladrillo con ventanales y los dientes asoman en la punta. Hay un test de `sawtooth` con rayas cada 8 m (da 8) y con dos manchas sueltas (no da). `npm test` pasa (55).

## Copas que cierran la calle (Mendoza, me1)

- **Qué pasaba.** En Mendoza los plátanos y moreras de vereda se abren sobre la calzada y la tapan. En el juego eran árboles sueltos y altos, con el tronco derecho y la copa centrada en la vereda: en me1 la vegetación da 46 % en la foto y 15 % en el juego.
- **Por qué.** El detector ya medía la copa sobre la calzada (`overRoad` en `ortho.worker.js`), pero sólo para la fracción de copa: el árbol se ponía siempre centrado donde está el tronco.
- **Qué se hizo.** En los árboles sueltos (`wide` < 0,6) se mira la calzada a menos de 6 m: si hay 8 celdas o más y más del 35 % tiene copa encima, la copa se corre hacia el centro de esa copa (70 % de la distancia, 3,5 m como mucho), el radio crece 1,5 m y el tronco se inclina hacia ella (`lean` en `foliage.js`). Los árboles viajan del worker con 9 valores en lugar de 7.
- **Cómo se comprobó.** En las teselas de Mendoza alrededor de me1, 1.340 de 41.719 árboles se inclinan. Sobre la Av. Pedro Molina misma casi no cambia (vegetación 15 → 17 %): ahí la copa medida sobre la calle es poca (8 a 10 % de la calzada de la tesela) y los árboles del cantero no se inclinan. Queda pendiente. `npm test` pasa (55).

## Rotondas, cabezas de cantero y discos de las esquinas (vista cenital)

Para revisar cruces se agregaron dos herramientas. `node survey/cruces.mjs lat lon [teselas]` busca rotondas, empalmes de rampas con calles y esquinas de avenidas en el mapa base. `node survey/cenital.mjs nombre lat lon [radio]` pone la ortofoto del IGN y el juego visto desde arriba lado a lado, con el norte arriba y la misma escala, en `survey/cache/cenital/` (usa `globalThis.cenital` de `main.js`).

- **Rotondas (cenital x1 en Escobar, co_r1 en Córdoba).**
  - **Qué pasaba.** No había nada para rotondas. El anillo de OSM se dibujaba como cualquier calle, en rectángulos de 6 m. En un círculo chico quedaban cuñas afuera y en el medio un polígono pálido de veredas y discos de esquina. La isleta real (pasto con cordón blanco, de 6 a 15 m) no aparecía. En Córdoba, además, el anillo era de doble mano: doble amarilla en rayitas cruzadas y autos estacionados.
  - **Por qué.** El mapa base no trae `junction=roundabout`. En Escobar el anillo viene como camino cerrado de mano única. En Córdoba viene como `secondary` cerrado sin mano. En otras, partido en varios caminos.
  - **Qué se hizo.** `roundabout.js` las reconoce por la forma:
    - un camino cerrado de mano única con 8 vértices o más, cociente isoperimétrico ≥ 0,85 y de 9 a 120 m de diámetro;
    - sin mano, con 10 vértices o más y ≥ 0,9;
    - o una cadena de hasta 12 caminos de mano única que doblan hacia el mismo lado y vuelven al inicio (las salidas abren al revés).
    En `world.js` (`rings()`):
    - se completa la corona de asfalto redonda;
    - se pone la isleta: cordón de 15 cm y pasto, u hormigón montable si el radio de adentro es menor a 2,5 m;
    - el lado de adentro cuenta como `facing` (sin vereda, cerco, postes ni árboles de vereda);
    - el anillo pasa a mano única, sin divisiones de carril y sin autos estacionados.
  - **Cómo se comprobó.** En x1 y co_r1 la isleta queda redonda, del tamaño y en el lugar de la foto. `roundabout.test.js` prueba el círculo, la manzana cuadrada, el estacionamiento, el anillo sin mano y la rotonda partida en tres con una salida.
- **Cabezas de cantero.**
  - **Qué pasaba.** Donde una avenida de dos manos con cantero llega a una esquina o a una rotonda, el cantero terminaba en cuña de tierra con los cordones cortados.
  - **Qué se hizo.** `noses()` busca el punto donde el hueco entre los bordes de las dos calzadas pasa 1 m. Ahí pone una punta en media luna con cordón y 4 m de cantero de pasto detrás. La otra mano tiene que correr al lado y no contra su extremo: si no, al lado de la rotonda la punta salía cruzada sobre la isleta. La punta también tiene que quedar fuera de la corona de cualquier rotonda.
  - **Cómo se comprobó.** En x1 se ven las dos puntas, al norte y al sur, donde la foto tiene las gotas. Las del juego son más angostas porque las calzadas de mano única salen más anchas que las reales: queda pendiente.
- **Medias lunas grises en los quiebres (cenital x3, Colectora de la Panamericana).**
  - **Qué pasaba.** El disco de vereda de cada nudo (`joints()`) se dibujaba entero aunque un lado de la calle no tuviera vereda. Del lado de la autopista quedaban semicírculos grises sobre el pasto en cada quiebre.
  - **Qué se hizo.** Cada punto del borde del disco mira el brazo más cercano. Si ese brazo no tiene vereda de ese lado (`seg.walk`), el borde queda bajo el asfalto.
  - **Cómo se comprobó.** En x3b ya no aparecen. `npm test` pasa (58).

## Esquinas redondeadas, cruces en T y choques

- **Esquinas con cordón en arco (cenital x7 en Escobar, caba3/caba4 en Caballito).**
  - **Qué pasaba.** La vereda se cortaba en escalón unos metros antes de cada cruce. El resto de la esquina quedaba rebajado bajo el asfalto, con un disco pálido, y el cordón no doblaba. En la ortofoto la vereda llega hasta la esquina y el cordón la rodea con un radio de 3 a 5 m.
  - **Qué se hizo.** `cornerFillets()` en `world.js`:
    - Para cada par de brazos vecinos de un nudo (entre 0,5 y 2,6 rad) con vereda del lado que se miran, calcula el arco tangente a los dos cordones (radio 0,45 × el ancho mayor, de 3 a 6 m).
    - Lo vale tanto para la vereda de `pave` (`sideWalk`) como para la de `barrio.js` (`barrioWalk`), que es casi toda la del conurbano y el interior.
    - Cada tramo guarda en `seg.cut[lado][extremo]` hasta dónde llega su vereda recta. `pave` y `barrio.js` la cortan ahí.
    - `roundCorners()` dibuja la vereda de la esquina (earcut), el cordón en arco (cara y tope) y el asfalto entre el arco y la punta de los cordones.
    - Trampa: el recorte tiene que valer para todos los trozos de 6 m, no sólo para los marcados como esquina. El trozo de antes del arco (sin la marca) se metía en la curva y dejaba el escalón; en x7c quedaban dos de cuatro esquinas así.
  - **Cómo se comprobó.** En x7d tres esquinas quedan redondeadas. La cuarta no: la foto mide pasto de un lado (`sides` = 2) y por eso no hay cordón.
- **Cruces en T sin nudo.**
  - **Qué pasaba.** El mapa base simplifica la calle que sigue de largo y le saca el vértice del cruce. La calle que llega termina en el medio de un tramo ajeno. Sin nudo no hay esquina: ni arco, ni disco, ni cordón amarillo, ni corte de la pintura. Medido en una tesela: 135 de esas T contra 180 nudos en Escobar, 77 contra 242 en Caballito.
  - **Qué se hizo.** `tees()` junta los caminos antes de partirlos en tramos. A la calle que sigue le devuelve el vértice en el punto exacto donde termina la otra, a menos de 1,5 m de su eje. Si ya hay un vértice a menos de 1,5 m, la punta se pega a ése. No se hace en autopistas ni ramas, ni entre niveles distintos.
  - **Cómo se comprobó.** Quedan 6 T sueltas en Escobar y 4 en Caballito; los nudos pasan de 180 a 309 y de 242 a 317. caba4 muestra la esquina redondeada. Rotonda x1 e intercambiador x6 sin cambios.
- **Choques con la planta del auto (`collide.js`).**
  - **Qué pasaba.** El auto era un punto, y cada fuente (casas, cercos, postes, autos estacionados, tránsito, estaciones, edificios de la Capital) tenía su propio margen de ~1 m. De costado se metía medio auto en las paredes y de punta chocaba un metro antes. Al tocar algo se deshacía el paso y la velocidad se daba vuelta al 19 %: rebotaba también rozando una pared en paralelo.
  - **Qué se hizo.**
    - Todo lo sólido se describe como cápsulas `[ax, az, bx, bz, r]`: pared con su medio espesor, poste como punto con radio, auto estacionado como eje con medio ancho, cajas como cuatro paredes finas. `world.obstacles(x, z, R)` las junta de todas las fuentes, una vez por cuadro.
    - El auto es un rectángulo de 4,41 × 1,96 m con esquinas redondeadas (cuatro bordes de 0,3 m y un núcleo).
    - Al chocar, se lo empuja afuera lo justo y sólo se saca la velocidad que va contra la pared, con 10 % de rebote y roce de Coulomb. Un golpe fuera del centro lo hace girar.
    - Con una sola cápsula, de punta redonda, un poste en la punta derecha lo hacía girar al revés: la fuerza pasaba por el centro de la punta. Un auto tiene el frente plano.
  - **Cómo se comprobó.**
    - `collide.test.js`:
      - de costado toca a 1,08 m, de punta a 2,3 m;
      - de frente a 15 m/s queda con menos de 2 m/s de rebote;
      - rozando a 10° conserva más de 17 de 20 m/s;
      - el golpe en la punta derecha gira a la derecha.
    - `survey/choque.mjs` en Escobar: de frente a 12 m/s se para a 2,33 m de la línea de la pared (media planta + espesor, sin meterse); a 40° se alinea con la pared mientras roza (40° → 16°).
    - Cuando "se paraba sin tocar nada" era otra pared de frente. El choque deja el auto 1 mm afuera, así que para ver qué toca hay que agrandar el obstáculo unos centímetros.
- **Veredas, cordones e isletas que se pisan (`ground.js`).**
  - **Qué pasaba.** El auto andaba a la altura del terreno en todos lados: quedaba hundido 15 cm en la vereda y cruzaba las isletas como si fueran asfalto.
  - **Qué se hizo.**
    - Cada triángulo que mira para arriba y entra al lote de cordones (`Batch.ground`) se guarda en una grilla de 8 m. Lo mismo la vereda de `barrio.js`.
    - `world.curb(x, z, base)` da la altura de lo que se pisa, sólo entre 0,3 m por debajo y por encima de la calle (así no cuentan el techo de un poste ni un puente).
    - `main.js` la mide bajo cada rueda, con una suspensión que sube rápido y baja más lento: cabecea y se ladea al subir. Un cordón tomado a más de 3 m/s le saca 3 % de velocidad.
  - **Cómo se comprobó.** `ground.test.js`. `survey/vereda.mjs` en Escobar: la delantera derecha sube 0,14 m al cruzar el cordón (la vereda mide 0,13). `npm test` pasa (65).

## Árboles y postes que chocan, cables, terraplenes y acequias

- **Árboles y postes que chocan (`World.obstacles`).**
  - **Qué pasaba.** El auto atravesaba los troncos, las columnas de luz, los postes de los semáforos, de los carteles de PARE y de los nombres de calle.
  - **Por qué.** `obstacles()` juntaba casas, cercos, autos y el tránsito, pero ni `furniture.js`, ni `signals.js`, ni `streetnames.js`, ni los árboles devolvían dónde estaba cada pie.
  - **Qué se hizo.**
    - `streetProps` devuelve `poles` y `streetFurniture` devuelve `posts`.
    - Con eso y con los carteles de nombre, `world.js` arma por tesela una grilla de 16 m (`postGrid`) de cápsulas de punto: 0,12 m las columnas, 0,07 los caños de los carteles.
    - Los árboles van en otra grilla con el radio real del tronco que dibuja `foliage.js`, `0,16 × (0,6 + 0,18 r)`. Se arma con los provisorios y se rehace cuando llega la ortofoto. Un árbol que las fotos de la calle sacan (`hidden`) no choca.
  - **Cómo se comprobó.** `node survey/poste.mjs nombre lat lon arbol|columna` pone el auto a 9 m de un tronco o columna con el camino libre y acelera.
    - `arbol1` en Escobar, a 8 m/s: se para a 2,42–2,5 m del eje del tronco, media planta más el radio.
    - `columna1`: se para a 2,32 m.
    - Captura: `survey/cache/choque/arbol1.jpg`.
- **Acometidas y cable de teléfono (`barrio.js`, foto c38 de Escobar).**
  - **Qué pasaba.** En las fotos del conurbano, de cada poste salen cables finos a las casas: cruzan la calle y bajan a la fachada o a un caño con el medidor. Además hay un mazo grueso de teléfono o cable bajo los de luz. En el juego había sólo tres cables paralelos.
  - **Qué se hizo.**
    - Un ayudante `cable()` hace una cinta vertical en 6 trozos, con comba `sag·4k(1−k)`. Los tres cables de antes salen iguales.
    - Debajo, una grampa y el mazo negro de 7,5 cm a 4,6 m.
    - Por poste salen hasta 4 acometidas, deterministas por la posición. Las dos primeras cruzan la calle, sólo si mide 10,5 m o menos; las otras van a la vereda propia.
    - Cada acometida va sólo si hay casas a 10 m. Termina a 3,4 m en la fachada si hay casa sobre la línea; si no, en un caño de medidor de 2,8 cm junto a la línea municipal.
  - **Cómo se comprobó.** c38b (`survey/cache/mapa/c38b.jpg`, antes `c38.jpg`) muestra el mazo y las acometidas a la derecha. `cables1.jpg` muestra una cuadra de barrio.
- **Terraplenes verde limón (`bridges.js`, foto terra1 en el puente de la Panamericana en Escobar).**
  - **Qué pasaba.** Los taludes de los puentes salían de un verde claro y parejo, mucho más vivo que el pasto de la foto.
  - **Qué se hizo.**
    - Los colores bajaron a `0x46602d` (húmedo) y `0x60673f` (seco).
    - Cada talud se parte en tres bandas pendiente abajo, cada una con un tono algo distinto, determinista por la posición.
  - **Cómo se comprobó.** Las capturas están en `survey/cache/mapa/`.
    - terra1 es el antes.
    - terra2 es del primer ajuste, `0x587239` y `0x6f744a`, que todavía se veía claro contra la foto.
    - terra3 es del último valor: el talud ya tiene el tono del pasto de la foto.
    - En terra3 el estribo gris tapa casi todo el talud derecho. Ver más abajo ("Estribo de hormigón que tapaba el talud").
- **Acequias y arboleda de Mendoza y San Juan (fotos me2 y me3).**
  - **Qué pasaba.** En los oasis de Cuyo las calles tienen una acequia abierta entre el cordón y la vereda, y los árboles plantados en ella cierran la calle por arriba. En el juego había vereda común, con franja de pasto o baldosa, y árboles sueltos.
  - **Por qué.** Ningún dato de mapa trae las acequias. El detector de copas (sección anterior) mide poca copa sobre la calzada en Mendoza y casi no inclina los árboles.
  - **Qué se hizo.**
    - `acequiaZone(lat, lon)` en `world.js` tiene recuadros de Gran Mendoza, San Martín, San Rafael y Gran San Juan. `World.load` marca la tesela.
    - **Veredas.** En las de `pave()` y en las de `barrio.js` (`this.acequias`), la franja junto al cordón se reemplaza por un canal de 0,8 m con paredes de hormigón y fondo de barro.
    - El fondo queda a −0,12 m. El terreno va 16 cm bajo la calle, y un fondo más hondo quedaba tapado.
    - **Árboles.** Todo árbol suelto a menos de 3,5 m del cordón inclina el tronco 1,6 m hacia la calle (`arch()`) y su radio pasa a 4,3 m como mínimo.
    - Con 2,8 m de inclinación, el tronco quedaba a 45 grados (me2b).
  - **Cómo se comprobó.**
    - me2 es el antes; me2b y me2c, el después, todos en `survey/cache/mapa/`. En me2c las copas se juntan sobre la calzada.
    - `acequia1.jpg` muestra el canal en la esquina de Espejo.
    - me3 no cargó el juego.
- **Calzadas de mano única demasiado anchas, cabezas de cantero angostas (co1, cenital rot1).**
  - **Qué pasaba.** Pendiente desde las rotondas.
  - **Por qué.**
    - En rot1 (Escobar, -34.352199, -58.788351) cada calzada real mide unos 6 m y el cantero unos 12. En el juego salen 7,6 m y 4.
    - Los ejes de OSM están más cerca entre sí que en la realidad. En el Bv. San Juan de Córdoba (co1) las dos manos van a 10 m y se pisan, sin cantero.
    - Achicar el ancho (`k·3,3+1`) sin más no alcanza, y se pensó en correr los ejes según el asfalto medido en la ortofoto (`ortho.worker.js`).
  - **Por qué no se usa la ortofoto.** Se midió el perfil de asfalto de cada calzada en el worker (`survey/calzadas.mjs` lo vuelca) y no sirve:
    - En rot1 los anchos salían 4,0, 6,0 y 4,5 m con el centro corrido −1,75, +1,25 y +0,5 m, sin patrón.
    - En co1 el asfalto se corre sobre la otra mano, porque el cantero angosto mide 1 o 2 píxeles a ~1 m/px, y se corta donde hay autos estacionados.
    - Con 1 m por píxel no se ve un cantero de 1 a 3 m. Todo ese código se sacó.
  - **Qué se hizo.** `narrowDuals()` en `world.js` corre después de calcular los anchos (`carriageway()`).
    - Toma cada calzada de mano única con pareja (`median()`), fuera de puentes y rampas.
    - Por calle de OSM (`r.way`) calcula, pesado por largo, la mediana de cuánto se pisan las dos manos: `0,8 − (distancia entre ejes − semisuma de anchos)`.
    - Si se pisan, angosta todas las calzadas de esa calle en esa medida. El piso es `carriles·2,7 + 0,4`, para no dejar un carril de 2 m.
    - La mediana es por calle y no por tramo, para que el ancho no salte de cuadra en cuadra.
    - Fuera de la Capital, una avenida `tertiary` de mano única sin `lanes` queda en 6,6 m como mucho (dos carriles de 3,3). Es la medida de rot1.
    - Los ejes no se mueven: correrlos desarma los cruces y las rotondas.
  - **Cómo se comprobó.**
    - co1b (`survey/cache/mapa/co1b.jpg`) muestra un cantero entre las dos manos, como en la foto.
    - El cantero real del Bv. San Juan está pintado de rojo oscuro y el del juego es el cordón gris claro: queda como detalle.
    - En el cenital rot1b (`survey/cache/cenital/rot1b.jpg`) los canteros salen más anchos. Las cabezas de cantero siguen chicas al lado de las gotas de la foto.

## Estribos, locales, contenedores y detalles de calle (segunda tanda)

- **Estribo de hormigón que tapaba el talud (terra3, terra4, puente de la Panamericana sobre la RP 25 en Escobar).**
  - **Qué pasaba.**
    - Bajo la punta del puente había un bloque gris de la losa al piso, de borde a borde, que de cerca tapaba medio cuadro.
    - En la foto terra1, el pasto del terraplén llega hasta la losa y sólo se ve el cabezal de hormigón.
  - **Por qué.**
    - El bloque gris es el estribo de `span()` en `bridges.js`: un muro lleno (`q(-w-0,3, w+0,3, -H-0,4, base)`) donde empieza o termina el puente (`abutA`/`abutB`), mirando a la calle de abajo.
    - La "pared" verde limón a su derecha no es vertical. Es el talud de costado de la rampa (1:1,7) visto de frente, que termina en un corte recto justo en el estribo.
    - En la foto, el terraplén envuelve la punta con un cono de talud ("cono de derrame") que baja hasta la vereda de la RP 25. Del estribo sólo se ve el cabezal bajo la losa.
    - No se encontró el cambio que lo hizo aparecer entre terra2 y terra3.
  - **Qué se probó y no sirvió.** Un estribo abierto: cabezal de 0,8 m y debajo el talud siguiendo hacia adentro del puente hasta el piso.
    - El pie del talud se acortaba mientras pisara otra calle (`overlaps`).
    - En terra5 (`survey/cache/mapa/terra5.jpg`) sale igual que terra4. La RP 25 pasa pegada al estribo, el pie del talud siempre la pisa y quedaba el muro de antes.
    - Se volvió al código original.
  - **Qué falta (ahora es de cruces, dueño de `bridges.js`).** Conos de talud en las puntas de las rampas que llegan a un puente: medio cono 1:1,7 desde el borde de la losa, bajando hacia la calle de abajo y cortado a 1 m de su cordón. Debajo, el estribo tiene que quedar como una pared baja detrás del cono, no del piso a la losa.
- **Estacionados que parecían flotar (c38 de gráficos, R12 rojo).**
  - **Qué pasaba.** En `survey/cache/graficos/despues/c38.jpg` el R12 estacionado parecía flotar sobre el asfalto y estar torcido.
  - **Qué se midió** (`survey/estacionados.mjs lat lon [radio]`; vuelca cada estacionado cerca de un punto):
    - La base del modelo contra `World.height` y contra lo dibujado (rayo para abajo bajo cada rueda).
    - El ángulo contra la calle.
    - Los apoyos de cada modelo: lo más bajo por cuarto y el centro de los vértices que tocan el piso.
  - **Por qué no era la posición.**
    - En c38 todos los autos quedan a ±3 cm de lo dibujado (1 % de pendiente) y con 0° contra la calle.
    - Los modelos apoyan las cuatro ruedas en y = 0 y simétricas. El R12 apoya en ±0,68 m. Atrás a la izquierda tiene el doble de vértices, una rueda repetida, pero en el mismo lugar.
    - Lo que se ve es la sombra del sol despegada de las ruedas (sesgo del mapa de sombras), con el asfalto claro bajo la carrocería.
  - **Lo que sí estaba mal: la pendiente.**
    - `parkedMeshes` sólo giraba en y.
    - En Bariloche (-41.13456, -71.30420), en una calle de 12 % las ruedas quedaban de −19 a +16 cm de lo dibujado; en una de 18,6 %, ±28 cm.
  - **Qué se hizo.**
    - `barrio.js` calcula para cada estacionado la normal del plano de sus ruedas (2,5 m entre ejes, 1,44 de trocha) con la altura de la calle y la pasa como `up`.
    - En `models.js` (dueño: el agente principal), `parkedMeshes` aplica `car.up` si viene. Son tres renglones y sin `up` queda igual.
    - Bajo cada estacionado va una sombra de contacto: un rectángulo oscuro 12 mm sobre la calle, del largo del auto menos 0,6 m y de 1,5 m de ancho.
  - **Cómo se comprobó.**
    - Con `estacionados.mjs` en Bariloche, inclinado: en 12 % las ruedas quedan a 2 cm, y en 18,6 % a 1 cm.
    - Queda uno con 10 % de pendiente de través donde lo dibujado está ~8 cm sobre `World.height` en las cuatro ruedas (seguramente un lomo de burro o la esquina).
    - Capturas c38c y `pendiente1.jpg` en `survey/cache/mapa/`.
- **Comparaciones que no cargaban (me3, bb2, bb2b, ro2).**
  - **Qué pasaba.** `survey/comparar.mjs` sacaba la foto del juego sin el mundo cargado, o con la página a mitad de una recarga.
  - **Por qué.** Vite recarga la página cada vez que otro agente guarda un archivo. Con varios agentes trabajando a la vez, pasa varias veces por minuto.
  - **Qué se hizo.** Se copió la idea de `survey/auto.mjs`, en hasta 5 intentos:
    - Si falta `__world`, se recarga con 180 s de espera. Después se espera la tesela 0,0, `#coords` y la ortofoto.
    - Antes de la captura se marca `globalThis.__captura = 1`. Si después de la captura la marca no está, la página se recargó en el medio y se repite.
    - `survey/calzadas.mjs` usa el mismo esquema.
  - **Cómo se comprobó.** me3b, bb2c, bb2d y ro2b en `survey/cache/mapa/`.
- **Toldos y carteles de los locales (`suburb.js`).**
  - **Qué pasaba.** En las fotos de cualquier calle comercial (Bahía Blanca, Rosario, el conurbano), la planta baja de los locales tiene toldos de lona y carteles salientes. En el juego sólo estaba la textura de la vidriera.
  - **Qué se hizo.**
    - Toda fachada de local (`storefront`, no estaciones de servicio) con frente a la calle guarda `house.awnings`. Se dibujan en el detalle cercano, como los balcones.
    - Por módulo de 11 m, cada uno de los dos locales de la textura lleva un toldo con 45 % de probabilidad, determinista con `trait`.
    - El toldo arranca al 74 % del alto de la planta baja, sale 1,2 m y baja 0,5 m.
    - Es una lona en franjas de 0,5 m (rayada en uno de cada tres), con faldón de 0,25 m y laterales. Los colores salen de `AWNING`.
    - Uno de cada tres lleva un cartel bandera de 0,9 × 0,6 m a ~3 m de altura, con su ménsula.
- **Contenedores de basura (`barrio.js`, Bahía Blanca).**
  - **Qué pasaba.** En Bahía Blanca, Rosario, Córdoba, Mar del Plata, La Plata y Mendoza hay contenedores de carga lateral estacionados contra el cordón, uno cada una o dos cuadras.
  - **Qué se hizo.**
    - `containerZone(lat, lon)` en `world.js` tiene los recuadros de esas ciudades y marca `tile.barrio.containers`.
    - En el último lugar de estacionamiento antes de la esquina, en una de cada tres cuadras con casas cerca, va un contenedor en vez de un auto.
    - Es una caja de 1,9 × 1,2 × 1,22 m con tapa más ancha y base oscura, negra, verde oscura o gris, y su cápsula de choque de 0,62 m.
- **Cordón amarillo, bocas de tormenta y tapas de cloaca (fotos me3, e1, c23).**
  - **Qué pasaba.**
    - Las veredas de `pave()` ya pintaban de amarillo el cordón cerca de la esquina. Las de `barrio.js`, que son casi todas las del conurbano y del interior, no.
    - En la foto me3 de Mendoza, el amarillo de las esquinas es lo más visible de la calle.
  - **Qué se hizo.**
    - En `barrio.js` el cordón es amarillo en los 12 m antes de una esquina redondeada (`r.cut`): en avenidas siempre y en calles de barrio en una de cada tres esquinas, determinista por la posición.
    - En una de cada dos esquinas hay una boca de tormenta: una ranura oscura de 1,4 m en la cara del cordón, a 2 m del arco.
    - En `world.js` (`pave`, calles de ciudad con casas cerca, sin tierra, puentes, rampas, autopistas, troncales ni calles de servicio) hay una tapa de cloaca cada 36 m (5 de cada 7 lugares), a un cuarto del ancho. Es un octógono de 0,7 m, oscuro, 12 mm sobre el asfalto, en el lote `B.lines`.
- **Flechas de mano única en las chapas de las esquinas (`streetnames.js`).**
  - **Qué pasaba.** En las ciudades argentinas, la chapa con el nombre de una calle de mano única lleva una flecha blanca hacia donde se circula. En el juego todas las chapas eran iguales.
  - **Qué se hizo.**
    - `corners()` guarda en cada brazo `flow`: 1 si la mano única sale de la esquina, −1 si llega, 0 si es doble mano.
    - `slot(name, arrow)` dibuja en el atlas la flecha en la punta de la chapa y corre el nombre al resto.
    - La cara de adelante de la chapa lee en la dirección del brazo; la de atrás, al revés. Cada cara usa su propio renglón, con la flecha dada vuelta.
- **Boca del caño de la acequia en las esquinas (`barrio.js`).**
  - **Qué pasaba.** En las esquinas redondeadas, el canal abierto de la acequia se cortaba de golpe y se veía hueco.
  - **Qué se hizo.** La acequia pasa bajo la esquina por un caño. Donde termina el canal hay una pared de hormigón con la boca oscura, 1 cm adelantada para que no titile.
- **Troncos de Mendoza (me2c, me3b).**
  - **Qué pasaba.** En me2c los troncos inclinados hacia la calle parecían palos largos y rectos.
  - **Qué se vio.** En la foto me3b, las moreras y los fresnos de la acequia tienen el tronco inclinado hasta unos 2,5 m y ahí se abren en tres o cuatro ramas que suben a la copa.
    - `foliage.js` (de gráficos) ya hace el tronco con cuatro ramas abiertas hasta la copa, así que no se tocó.
    - En el juego el tronco se ve recto porque `arch()` mueve la copa entera 1,6 m sin curvar el tronco. Si molesta, el cambio es de gráficos: que la inclinación se aplique sólo al primer tercio del tronco.

## Equipamiento de barrio, baldíos y cámara de las comparaciones (tercera tanda)

- **La cámara de `comparar.mjs` en la vereda o mirando de costado (bb2c, bb2d, ro2b).**
  - **Qué pasaba.** El juego pone el auto en la calle más cercana al punto, que cerca de una esquina suele ser la transversal.
  - **Qué se hizo.**
    - La foto está en (0, 0) del mundo. Antes de capturar, se busca la calzada a menos de 25 m que mejor sigue el rumbo de la foto: distancia al borde más 30 × (1 − coseno del ángulo).
    - El punto se proyecta sobre el carril de su mano (como `settle` en main.js) y el auto mira con el rumbo de la foto.
    - El log dice qué calzada eligió y a cuántos grados del rumbo quedó.
  - **Lo que quedó.**
    - En bb2e y ro2c la calzada elegida quedó a 32° y 58° del rumbo. La foto mira derecho por una calle, pero `survey/rumbos.mjs` (nuevo: rumbo de las calles cerca de un punto) da calles a 45/135° en Bahía Blanca y a 13/103° en Rosario.
    - O sea, en esas fotos el `view:azimuth` de Panoramax no es hacia donde mira el centro de la panorámica. Cuando el log da más de ~20°, la foto está mal orientada y hay que pasar el rumbo a mano después de mirar la panorámica.
- **Atlas de las chapas de las esquinas sin lugar (`streetnames.js`).**
  - **Qué pasaba.** El atlas de 1024 × 1024 tenía lugar para 84 chapas. Una calle de mano única ocupa dos (una flecha por cara), así que en el centro las últimas esquinas quedaban sin cartel.
  - **Qué se hizo.**
    - El alto del atlas sale de cuántas chapas distintas hacen falta: de 256 a 4096 px, duplicando.
    - Si igual no alcanza, la chapa va sin flecha antes que sin cartel.
    - El alto entra en el shader, así que el material lleva `customProgramCacheKey` por alto. Si no, three.js reusa el programa de otra tesela: con el mismo texto en `onBeforeCompile` cree que es el mismo shader.
- **Cantero rojo del Bv. San Juan (co1).**
  - **Qué se vio.** Ningún dato de OSM trae el color del cordón: es una regla de la ciudad.
  - **Qué se hizo.**
    - `CIUDADES` y `cityStyle(lat, lon)` en world.js. Por ahora sólo Córdoba, con `separador` en rojo ladrillo.
    - Se aplica en las avenidas urbanas cuyo cantero mide menos de 3 m (no en autopistas ni troncales).
  - **Estilos por ciudad.** Ahora son del agente "regiones" (regional.js). `cityStyle` queda como punto de enganche: si regional.js trae sus parámetros, alcanza con que `cityStyle` los devuelva.
- **Cabezas de cantero de rot1, más largas (`noses` en world.js).**
  - **Qué pasaba.** Detrás de la media luna había 4 m de pasto y el resto del triángulo entre las dos manos que se abren hacia la rotonda quedaba en tierra. En la ortofoto, es una gota de 25 a 30 m.
  - **Qué se hizo.**
    - Llegando a una rotonda (`r.ring` entre las calzadas del nudo), el cantero sigue mientras el hueco entre las manos siga creciendo, hasta 30 m.
    - El relleno de atrás va en franjas de 2 m entre los dos bordes. Con un solo abanico desde el centro, la gota larga se cruzaba.
  - **Cómo se comprobó.** En la cenital `rot1-gota`, la del norte llena el triángulo como en la ortofoto.
- **Baldíos (`barrio.js`, `vacant`).**
  - **Cuándo se pone uno.** Es un lote de una calle de barrio sin casa a 10 m pero con casas en la cuadra (`homesNear`). No va en lo que world.js marca como uso del suelo que no es de casas (`zones.taken`: escuelas, plazas, comercio, industria, vías…), ni donde haya huella de edificio en el lote (`builtAt` en cuatro puntos).
  - **Qué lleva.**
    - Matas de pasto seco: dos planos cruzados con una textura de hojas finas, teñidas por vértice.
    - Uno de cada dos lleva un montón de escombro.
    - Al frente, alambrado romboidal en postes de hormigón (2 de cada 5), tapia de ladrillo hueco sin revocar (1 de cada 5) o nada. Las dos primeras son obstáculos para los choques.
    - El piso lo pinta la ortofoto.
- **Reja metida en la fachada.** El cerco de los frentes (pilares, reja y seto) se ponía aunque la casa estuviera sobre la línea municipal, y la reja quedaba adentro de la pared. Ahora, si la línea (3,7 m del cordón) cae dentro de una huella, no va cerco: la pared es el frente.
- **Escuelas (features.js → suburb.js).**
  - **De dónde sale.** El poi `school` del mapa base (sin universidades) marca la planta como `house.school`, como con las iglesias.
  - **Qué se dibuja.**
    - Pared blanca, con fila de ventanas también en planta baja (sin portón de casa).
    - Zócalo celeste de 1,3 m con filete azul en las paredes que dan a la calle.
    - Sobre la primera de esas paredes, la bandera en un asta inclinada que sale de la fachada (`flagPole`). El sol va apenas separado del paño a cada lado para que no titile.
- **Monoblocks (suburb.js).**
  - **Qué pasaba.** En un bloque de 3 a 5 pisos sin ninguna pared a menos de 11 m de una calle (un complejo FONAVI en el medio del pasto común), todas las paredes contaban como frente. Salía con portón de casa en planta baja y, por sorteo, con locales de los cuatro lados.
  - **Qué se hizo.** Ahora es `house.block`: ventanas en todos los pisos, sin locales y sin el relieve de puerta y rejas (frontage.js).
- **Plazas, kioscos y barrios cerrados (plaza.js, nuevo).**
  - **Plazas** (landcover `park` de 1.500 a 25.000 m², sólo en teselas urbanas):
    - un banco a cada lado de las diagonales cada 9 m, de espaldas al sendero;
    - juegos (hamacas y tobogán sobre un arenero) en uno de los cuartos;
    - en las de más de 4.000 m², el mástil de 9 m con la bandera en el medio.
  - **Kioscos** (poi `convenience` y `kiosk`): la heladera de bebidas roja lisa, sin marca, contra la línea municipal de la calle más cercana y de frente a la calzada. En Escobar casi no hay kioscos en OSM (los almacenes están como `supermarket`); en Rosario hay más de 100 por tesela.
  - **Barrios cerrados.**
    - OpenMapTiles trae `access: "no"` en las calles de acceso privado. Esas calles (`minor` o `service`) quedan como `r.private`: sin cordón, vereda, cerco ni autos estacionados (ni world.js `sideWalk`/`barrioWalk` ni barrio.js).
    - En cada portón de OSM (poi `gate`) sobre una calle con calles privadas a menos de 60 m va la garita de la guardia y la barrera levantada.
    - Las casas grandes, las piletas y el verde ya salían de GBA y de la ortofoto.
    - Ni la garita ni lo de las plazas tiene choques: quedan fuera de la calzada.
  - **Sin hacer.** El paredón perimetral del barrio cerrado: el borde del barrio no viene como polígono en el mapa base.
- **Torres de Bahía Blanca.** En bb2e el juego ya muestra las torres del centro alrededor de la plaza, con las alturas de GBA, así que no hizo falta una regla.

## Placas, sombras de los estacionados y comprobaciones (cuarta tanda)

- **Edificio como lámina en Mendoza (muestra2, -32.8895 -68.8458).**
  - **Qué pasaba.** Era una placa de 12 m de alto con balcones y sin profundidad.
  - **Por qué.** `survey/huellas.mjs` (nuevo: las huellas cerca de un punto como las arma el juego, con su rectángulo mínimo y sus marcas) dio una huella de GBA de 10,1 × 2,1 m con 12 m de alto, y la manzana casi vacía (`coverage` 0,03). Es un pedazo de un edificio: GBA lo partió o `clipToRoads` le cortó el resto contra la calle.
  - **Qué se hizo.** En `refineHouses`, una huella de menos de 3,2 m de ancho queda de 3 m de alto (garaje, tapia o resto).
  - **Cómo se comprobó.** En t4-mendoza queda un volumen bajo.
- **Losa negra delante de los autos estacionados (t4-kiosco).**
  - **Qué pasaba.** La sombra de contacto usaba el largo de `KINDS` (4,4 m el sedán), y un Ka de 3,8 m quedaba con 60 cm de sombra negra delante.
  - **Qué se hizo.** Ahora usa el largo del modelo que se va a dibujar: `modelFor` con la misma semilla que `parkedMeshes`, menos 0,45 m.
- **Manchas negras de lejos en matas y alambrados con transparencia.**
  - **Por qué.** En un canvas, el fondo transparente es negro (rgba 0) y las mipmaps lo mezclan en los bordes.
  - **Qué se hizo.** `canvasMaterial` (barrio.js) pinta primero un fondo casi transparente (alfa 0,03) del color de lo dibujado.
- **Loma cortada en Mar del Plata (muestra2).** Es la malla del suelo ajustada a la calle: baja de golpe detrás de la vereda en vez de bajar en talud. Se le avisó a "datos" en AGENTES.md.
- **Comprobado en el juego.**
  - **Escuela** (t4-escuela, Rosario): pared blanca con zócalo celeste y filete azul.
  - **Cantero rojo del Bv. San Juan** (t4-cordoba).
  - **Garitas** (`survey/conteos.mjs`, cuentas de la tesela): en la tesela de Pilar (-34.4065 -58.7321), 2 garitas y 180 tramos de calles privadas.
  - **Kioscos**: en el centro de Rosario, 71 heladeras, 19 plazas y 6 garitas. En la captura no se ve ninguna: `captura.mjs` acomoda el auto mirando a lo largo de la calle.
  - **Monoblocks** (huellas.mjs en Fuerte Apache): salen con `block=true`.
- **Caja blanca de copina5 (sierras).** No es de suburb.js ni de villa.js (detalle en AGENTES.md, para rendimiento y motos).
  - `survey/mallas.mjs` lista las mallas chicas cerca del auto. Si una sale con la caja centrada en (0, 0), es la geometría de un InstancedMesh invisible, no un objeto que esté ahí.
  - Del InstancedMesh visible da la instancia más cercana y su escala: así salieron las copas de los árboles (16 triángulos, escala 4 × 2 × 4).
- **Herramientas nuevas.**
  - `survey/lugares.mjs lat lon calle:<nombre>` da puntos de una calle por nombre.
  - `survey/rumbos.mjs` da, además, el punto más cercano de cada calle y el rumbo desde ahí hacia el lugar (para apuntar `captura.mjs`).

## Barrios cerrados, avenidas de la Capital y lo que no entraba en cuadro (quinta tanda)

- **Mirar algo que está de costado a la calle.**
  - **Qué pasaba.** `captura.mjs` con el rumbo de `rumbos.mjs` igual dejaba la heladera, la garita y los monoblocks fuera de cuadro.
  - **Por qué.** `main.js` (`settle`) lleva el rumbo pedido al sentido del tramo más parecido y la cámara va detrás del auto. Girar el auto a mano (`__car.h`) y correrlo tampoco sirve: lo mete en una pared (primera t5/kiosco).
  - **Qué se hizo.** `OJO=lat,lon[,alto]` en `captura.mjs`: la cámara se para ahí y mira al punto de la línea de comandos (`MIRA_ALTO` para el alto del punto mirado). No toca main.js: se envuelve `renderer.render` y se pisa la cámara justo antes de cada dibujo. `conteos.mjs` ahora da en lat/lon las heladeras, garitas, puestos de diarios y tramos del paredón más cercanos (`tile.spots`; `kiosks` y `gatehouses` devuelven dónde quedó cada uno), con un punto para `OJO=` frente a cada tramo del paredón que da a una calle pública.
  - **Cómo se comprobó.** t5/kiosco (heladera roja con su vidrio y estantes contra la línea municipal, Rosario), t5/garita (garita blanca con ventanal y la barrera levantada, Pilar) y t5/monoblocks (bloques de ladrillo y las torres, desde la plaza del barrio Ejército de los Andes, -34.6235 -58.5415; `lugares.mjs lat lon nombre:<texto>` busca barrios y lugares por nombre).
- **Monoblocks rodeados de alambrado (t5/monoblocks).**
  - **Qué pasaba.** El pasto común entre los bloques salía como baldío: alambrado romboidal y tapia de ladrillo hueco al frente.
  - **Por qué.** Un lote sin casa a 16 m pero con casas en la cuadra es baldío (tercera tanda), y entre monoblocks siempre pasa.
  - **Qué se hizo.** No es baldío si hay un edificio de 9 m o más a menos de 35 m.
- **Barrios cerrados y countries (plaza.js `gated`, barrio.js `walls`).**
  - **De dónde sale el contorno.** OpenMapTiles no trae `barrier=wall`. `survey/cerrados.mjs` (nuevo) lista los polígonos de landuse con cuántos tramos privados tienen adentro: en Pilar y Nordelta todos los tramos privados caen en algún `landuse=residential`, y de esos, los que son barrio cerrado tienen casi sólo calles privadas. Regla: 4 o más tramos privados (minor o service, con el punto medio adentro) y el doble de privados que públicos.
  - **Trampa: villas con pasillos privados.** En Pilar (-34.4067 -58.7136, t5/paredon) un barrio popular del RENABAP tiene los pasillos cargados como acceso privado y salía como country. Se descarta el anillo si el 20 % o más de sus tramos privados cae en un barrio popular (villa.js); por eso `gated` corre después de `await villa` en world.js.
  - **El paredón.** Tramos de hasta 4 m por el anillo de afuera (un barrio dibujado adentro de otro no lleva paredón propio). Donde cruza una calle queda la abertura (la entrada, con la garita). Donde el anillo va por el eje de una calle pública paralela (OSM suele dibujar el landuse hasta el eje), se corre hacia adentro hasta 3,3 m detrás del cordón; si la paralela es privada (la calle de ronda), hacia afuera de ella. Cada tesela pone su parte (el anillo llega recortado con un margen).
  - **Cómo se ve.** Dos de cada tres: muro revocado de 2,6 m con pilastras, zócalo y alambre de púas en ménsulas abiertas hacia afuera; el resto, reja negra sobre murete con pilares de ladrillo. Adentro, a 2,4 m, una hilera de árboles (un tronco y dos copas cruzadas por tramo, con la textura del seto). Choca (`c.edges`). Va en las celdas de barrio.js (se crean si no había: el paredón también pasa detrás de campos); del lado de la calle pública no van cercos ni baldíos.
  - **Adentro.** Las calles privadas llevan pasto cortado en franjas de dos verdes hasta 6 m o hasta la casa, sin cordón ni vereda. Las casas (`house.gated`) van de revoque blanco, crema o gris (alguna de ladrillo), más techos a dos aguas y sólo los frentes sin rejas (frentes.js 0, 3 y 5).
  - **Prueba.** plaza.test.js: anillo con calles privadas, abertura en la entrada, corrimiento sobre la calle pública, el anillo de adentro sin paredón, y que no lo sea con calles públicas o en un barrio popular.
  - **Nordelta: barrios pegados.** Una tesela tiene 18 barrios cerrados y 6.600 tramos de paredón. Dos barrios vecinos comparten el lado, así que salían dos paredones superpuestos que titilaban. Ahora un tramo se descarta si ya hay otro con el punto medio a menos de 1,6 m (grilla de 2 m en `gated`). El alambre de púas pasó de cilindros (`beam`, 20 caras por tramo) a cintas de un cuadrado.
  - **Cómo se comprobó.** t5/nordelta: desde la calle pública se ve la reja negra con pilares de ladrillo y la arboleda detrás, con la abertura de la entrada.
- **Para ubicar lo que se pone.** `tile.spots` (world.js) guarda dónde quedó cada heladera, garita, puesto de diarios, tramo de paredón y refugio; `survey/conteos.mjs lat lon` los lista en lat/lon. Con eso y `rumbos.mjs` se arma el `OJO=` de la captura.
- **Capturas con el servidor compartido cargado.** Con `npm test` u otro agente capturando a la vez, `captura.mjs` puede pasar los 150 s de espera de la carga (TimeoutError en `waitForFunction`). No es un error del mapa: se vuelve a correr sola.
- **Avenidas de la Capital.**
  - **Canteros con árboles** (`medianTrees` en los conteos: 102 en la tesela de Caballito). La 9 de Julio es "trunk" de mano única y los árboles de vereda no van en esas calzadas (`highway`). Ahora, en teselas de ciudad, las avenidas con cantero de 3,5 m o más llevan una hilera por el medio cada 11 m, o dos (a 2,5 m de cada cordón) si pasa de 12 m; trunk sólo en la capital. La pone una sola de las dos manos. Los árboles de OSM los reemplazan donde están mapeados.
  - **Refugios.** Ya estaban (furniture.js: uno de cada tres paradas, techo, vidrio, banco; el poste con el cartel de la parada es de features.js). Se les sumó el cartel de publicidad iluminado en una punta, de canto a la calle.
  - **Puestos de diarios** (poi `newsagent`, plaza.js `newsstands`): casilla de chapa verde oscuro de 2,4 × 1,2 m sobre la vereda, a 1 m del cordón, con las revistas colgadas, las dos hojas abiertas y el techo que vuela. Sólo en calles de 9 m o más (en una angosta el punto suele ser un local) y fuera de la zona relevada del Obelisco (district.js).

## Ladrillo, barrios cerrados chicos y zanjas del conurbano (sexta tanda)

- **Ladrillo de plástico.**
  - **Qué pasaba.** En t5/nordelta los pilares de la reja salían naranja saturado, lisos, como de plástico.
  - **Por qué.** Eran `beam` con el color plano 0xa4593c. Al sol, con Lambert y sin textura, queda un naranja parejo. La tapia de los baldíos usaba el mismo color con rayitas.
  - **Qué se hizo.** barrio.js tiene una textura de ladrillo en canvas (`brickMat`) y un lote aparte, `brick`, con UV.
    - Cada vuelta del canvas son 2 ladrillos por 4 hiladas, rojizos apagados y cada uno algo distinto, con la junta gris.
    - El pilar (`brickPost`) es una caja con tapa de hormigón. La vuelta es de 0,5 × 0,3 m para el ladrillo común.
    - La tapia de ladrillo hueco usa la misma textura a 0,66 × 0,72 m, teñida un poco más clara.
- **Barrios cerrados: tamaño mínimo y la Capital.**
  - **Qué pasaba.** En Caballito, un landuse de 4 ha junto a las vías, con 6 tramos privados, contaba como barrio cerrado. Las casas salían blancas de country.
  - **Por qué.** El mínimo era de 0,5 ha. Con 4 tramos privados alcanzaba.
  - **Qué se hizo.** Nada en la Capital (world.js). El anillo tiene que tener 8 ha o más, o de 3 a 8 ha con 20 tramos privados o más.
  - **Por qué no 8 ha a secas.** En la tesela de Nordelta (`survey/cerrados.mjs`) hay barrios de verdad de 4 a 6 ha con 30 a 67 tramos privados.
  - **Cómo se comprobó.** plaza.test.js, con una manzana de 6,25 ha con pasajes privados que no cuenta.
- **Zanjas de las calles de tierra del conurbano (Moreno, Merlo, José C. Paz).**
  - **Qué pasaba.** Las calles de tierra de barrio tenían cordón y vereda de barrio.js, como las asfaltadas. La "zanja" de world.js era una franja plana oscura.
  - **Por qué.** relieve.js ya cava una cuneta en V por clase de calle, pero la multiplica por `rural`: en zona urbana (landuse residencial) no hay ninguna.
  - **Qué se hizo.**
    - **relieve.js (aviso a datos).** Las calles de tierra de minor para arriba (no service ni track) llevan zanja también en zona urbana: `ZANJA` = 2,2 m de ancho y 0,6 de hondo, desde 0,3 m del borde. Fuera de eso, la cuenta es la misma de antes.
    - **world.js.** La banquina y la cuneta de las calles de tierra van en fajas de 31 cm que siguen el terreno, del color de la banquina al de la cuneta. Las dos franjas planas de antes cruzaban el pozo de borde a borde.
    - **barrio.js `ditch`.** En lugar de cordón y vereda va el agua quieta en el fondo, con matas verdes en las orillas y algún junco. En cada lote de 11 m con casa va la alcantarilla de la entrada: losa de hormigón (dos de cada tres) o caño tapado con tierra, con las bocas de hormigón. El fondo se busca en el terreno, porque relieve.js usa `max(r[4], r.ancho)` y barrio.js usa `r[4]`.
  - **Coordinación.** villa.js (conurbano) no tenía nada parecido. Sus calles (`villaStreet`) quedan como estaban, pero el pozo de relieve.js también les llega.
  - **Prueba.** relieve.test.js, "zona urbana: la calle de tierra de barrio lleva zanja": zanja en la de tierra, nada en la asfaltada ni en la huella.
  - **Ojo.** La malla del suelo se subdivide hasta celdas de unos 2 m cerca de las calles y va 16 cm más baja. Una V de 2,2 m puede quedar más gruesa en la malla que en `relief.at`.
- **Capturas con la PC cargada.** Con muchas instancias de Chrome abiertas, la GPU pierde el contexto WebGL (`CONTEXT_LOST_WEBGL`, después "Shader Error 1282 VALIDATE_STATUS false" en MeshDepthMaterial) y la carga no termina: `captura.mjs` corta a los 150 s. `survey/consola.mjs` lo muestra. No es del código: hay que esperar o capturar sin `GPU=1`.
- **Vereda de un solo lado en el centro de Salta (reg4-salta-b).**
  - **Qué pasaba.** La vereda izquierda no se dibujaba. Al lado del cordón se veía la ortofoto verde azulada.
  - **Por qué.** `sideWalk` (pave, world.js) se arma antes de que llegue la ortofoto. Fuera de la Capital sólo pone vereda por omisión en calles urbanas de 7 a 9 m; si no, la deja a barrio.js.
    - barrio.js la saca del lado que la ortofoto mide como pasto o tierra (`bare`).
    - En una calle angosta con casas de dos pisos, la sombra azulada de un lado se mide como pasto.
    - No eran tags de OSM: `sidewalk=*` no viene en las teselas de OpenMapTiles.
  - **Qué se hizo.** En un centro denso sin pasto en las veredas (regional `calle.pasto` falso: los centros de Salta, Jujuy y Tucumán), las calles pavimentadas de minor a primary llevan vereda de pave de los dos lados, sea cual sea el ancho y lo medido. barrio.js no pone otra encima (`walk`).
  - **Cómo se comprobó (séptima tanda).**
    - `costados.mjs -24.7880 -65.4110 120`: la ortofoto mide pasto (2) en muchos lados de las calles del centro (`lados [2,2]`, `[2,0]`), y ahora todas tienen `vereda [true,true]`.
    - t5/salta: vereda de baldosa con cordón de los dos lados de la esquina, sin la ortofoto verde azulada.
- **Zanjas vistas y comparadas con foto (séptima tanda).**
  - **Moreno, t5/zanja y t5/zanja-cerca** (-34.627999 -58.804927, rumbo 18): se ven las fajas verdes de la zanja con matas a los dos lados y la losa de la alcantarilla frente a una casa. El pozo se lee poco desde la calle.
  - **Agua.** En oliva oscuro (0x3f4a38) se confundía con el pasto de las orillas. Pasó a gris azulado (0x6f8088, barro con el cielo reflejado) y a 14 cm sobre el fondo, para no quedar bajo la malla del suelo, que es más gruesa que la V.
  - **Foto.** Panoramax tiene muy pocas panorámicas 360 en calles de tierra del conurbano. `survey/tierra-fotos.mjs lat lon [n]` recorre una grilla de cajas, pide las 360 y se queda con las que están a menos de 6 m de una calle `surface=unpaved`.
    - En Moreno, Merlo, José C. Paz, Garín y Varela no hubo ninguna. Las de Moreno van por el Acceso Oeste.
    - En Escobar sí: Horacio Quiroga, -34.318225 -58.760202, rumbo 69; captura t5/tierra-escobar.
    - La foto muestra la calle de tosca clara, banquinas anchas de pasto con apenas una cuneta, cercos vivos y pilares de ladrillo. En el juego la zanja se ve como un surco al costado de la banquina.
  - **Lo que sigue mal (de biomas).** La calzada de tierra sale marrón rojiza (`bioma.tierra` de la pampa) en lugar de tosca clara.
- **Rivadavia y el cartel de la parada (séptima tanda).** t5/refugio (`OJO=-34.620063,-58.440644,1.6`, mirando a -34.620024 -58.440567, rumbo 62): se ven la vereda con árboles de alineación y el cartel de PARADA en su poste. Esta parada no lleva refugio con techo (es una de cada tres). En Primera Junta Rivadavia no tiene cantero (es una primaria de unos 14,6 m), así que la fila de árboles del medio queda sólo en avenidas con `median`. La captura tardó 5 min en la cola de `turno-gpu.mjs`: con la PC cargada, una sola a la vez.
- **`survey/costados.mjs lat lon [radio]`.** Para cada calle cerca del punto da lo medido en la ortofoto (`sides`), dónde puso vereda pave (`walk`), el pasto medido y si es de tierra. `sidesAt` de world.js devuelve también `walk`, `dirt`, `facing` y `verge`. `rumbos.mjs` marca con "~" las calles de tierra (surface=unpaved).

## Frentes de quinta y barrio parque (octava tanda)

- **Qué pasaba.** En la foto de Horacio Quiroga, en Escobar (t5/tierra-escobar), la calle de tierra va encerrada entre cercos vivos de ligustro de 2 a 3 m. Sobre la línea municipal hay pilares de ladrillo con portón y faroles, y árboles grandes en las banquinas cuyas copas casi se tocan sobre la calle. El juego mostraba un parque abierto: casas chicas lejos, nada en la línea municipal y árboles finos y altos cada 10 m.
- **Por qué.**
  - barrio.js arma el frente en lotes de 11 m y sólo si hay una casa a menos de 16 m del punto a 12 m de la calle. En una quinta la casa está a 20-40 m, así que el lote salía baldío o vacío.
  - La banquina medida como pasto (`sides` 2) además saca la vereda, los cercos y la zanja con su agua.
- **Qué se hizo.**
  - **quinta.js** (nuevo):
    - `markQuintas` cuenta las casas (de 40 m² o más) por hectárea en un radio de 60 m, a 20 m del borde de cada lado de la calle.
    - Entre 1,5 y 14 casas/ha es quinta: `r.quinta = [izq, der]`. Con una construcción de 800 m² o más cerca no lo es (parque industrial), y con menos de 1,5 es campo.
    - Vale para minor y tertiary (y secondary de tierra), nunca para calles privadas, de cantero, rampas ni puentes. Se decide por densidad, no por coordenadas.
    - `quintaLots` reparte los lotes (18 a 30 m de frente) a lo largo de toda la calle, iguales en todas las celdas que la cortan. Cada lote trae el portón de 3,4 m cerca de una punta y cómo es el frente: ligustro (62 %), alambrado con ligustro (23 %) o murete con rejas entre pilares (15 %), portón de madera o de reja, faroles en la mitad.
  - **barrio.js `quintaFront`:**
    - La línea municipal va a 3,8 m del borde de la calzada (`lineOffset`, más lo que `r.ancho` pase del ancho de OSM): queda pasando la zanja.
    - El cerco vivo va de a 1,4 m, en los Batch de la celda (una malla por material; el ligustro suma una por celda).
      - Cada tramo es un macizo opaco verde oscuro (frente y techo) con tres tarjetas de hojas.
      - Dos van al frente, una sobre otra y más anchas que altas (2,6 y 3 m).
      - La tercera va de canto, para que tenga cuerpo mirado a lo largo de la calle.
      - El material es el del seto de las casas, oscurecido (`ligustroMat`).
      - En la primera vuelta había una sola tarjeta de todo el alto. Cada disco de hojas quedaba como un óvalo parado y el cerco parecía una fila de cipreses verde amarillento; el macizo asomaba plano por arriba.
    - Portón: dos pilares de ladrillo (`brickPost`) con faroles, tablas de madera con dos travesaños o una reja, y la entrada de ripio hasta la calle. `ditch` pone la alcantarilla frente a cada portón (`gates`) en vez de cada 11 m.
    - El lado de quinta no lleva cordón, vereda ni los cercos de 11 m. Aunque la banquina se mida como pasto, sí lleva su zanja.
  - **Ortofoto:** `World` le pasa a la barriada las copas medidas (`canopies`). Si en el 30 % de la línea de un lote hay copa encima, el cerco sale de 2,4 a 3 m y nunca de rejas. Lo que mide la ortofoto en los costados (`sides`, `verges`) no distingue un ligustro de un pasto a la sombra, así que no se usó para elegir el frente.
  - **Árboles (world.js):**
    - En el lado de quinta, en lugar de los de vereda, va uno cada 7 m (80 %) a 0,8 m delante de la línea, fuera de las entradas (`nearGate`) y no del lado que da a una autopista.
    - `arch` les da (también a los medidos en la ortofoto hasta 2 m pasando la línea) radio de 4,4 a 6 m (unos 12 m de alto) y una inclinación de 1,4 m sobre la calle.
    - La especie y la forma siguen siendo de foliage.js.
- **Cómo se comprobó.**
  - `quinta.test.js`: lotes grandes dan quinta; lotes de 10 m, campo o galpones no; los lotes son contiguos y deterministas, con el portón adentro.
  - `survey/costados.mjs` (ahora imprime `casas/ha` y `quinta`):
    - Horacio Quiroga da 3,4 a 6,7 casas/ha (quinta).
    - Las calles de tierra de Moreno de la zanja dan 26 a 31 (no).
    - La colectora del Acceso Oeste del lado de la autopista da 3 a 9, pero ese lado ya lo saltean barrio.js (`facing`) y los árboles (`facesHighway`).
  - Capturas `survey/comparar.mjs` en t8/ (tierra-escobar, -2 y -3):
    - Los dos lados quedan encerrados por el cerco vivo continuo, con portones entre pilares de ladrillo (uno de reja con faroles).
    - Las copas grandes se inclinan sobre la calle, y hay alcantarilla y ripio en las entradas.
    - Sigue distinto: la foto es más oscura (media sombra), los árboles de verdad son más irregulares y hay más pasto entre la calle y el cerco del lado izquierdo.
- **La zanja en la ladera (Melipal, Bariloche).**
  - **Qué pasaba.** En reg6-melipal-b (-41.1300 -71.3460, rumbo 0), la zanja de una calle de tierra era una trinchera en cuña, mucho más ancha y honda que 2,2 × 0,6 m.
  - **Por qué.**
    - En un desmonte (el cerro más alto que la calle), relieve.js `eval` deja una franja de `zw` al nivel de la calzada y recién ahí arranca el talud a 45°.
    - La zanja sumaba sus 2,2 m a esa franja y cavaba la V al pie: el corte del cerro y la zanja quedaban una sobre la otra.
    - Una zanja de barrio de 0,6 m es de llanura (Moreno, Merlo), donde el agua se estanca. En la montaña la cuneta es chica, de piedra u hormigón, y el agua corre.
  - **Qué se hizo.**
    - `setRoads` guarda en cada tramo de tierra la pendiente del terreno (`s.slope`), con el DEM promediado (`ref`) a ±40 m del medio del tramo. El DEM crudo es de superficie y una arboleda del conurbano daba pendientes falsas.
    - `eval` achica la zanja entre 3 y 7 % y desde 7 % no la pone: la ladera queda como antes de la zanja (sin cuneta en zona urbana).
    - barrio.js `ditch` no dibuja agua ni alcantarillas donde no encuentra la V.
    - Las fajas de la banquina de tierra (world.js `pave`) iban siempre del color de banquina al de cuneta hacia 1,5 m del borde. Sin pozo quedaba una zanja pintada (t8/melipal, primera vuelta). Ahora el color de cuneta va en proporción a lo hondo a 1,5 m del borde: 30 cm o más, entero.
  - **Cómo se comprobó.** relieve.test.js "ladera urbana": con 12 % de costado, la calle de tierra da la misma altura que la asfaltada a 4, 4,9 y 7 m; con 1 %, la zanja sigue.

### Calle de quinta, segunda vuelta (novena tanda)

Comparando t8/tierra-escobar-3 con la foto de Horacio Quiroga (Escobar, -34.318225 -58.760202, rumbo 69).

- **El agua de la zanja.**
  - **Qué pasaba.** Se veía como un caño celeste brillante de bordes duros a lo largo de toda la calle. En la foto la zanja casi no se ve.
  - **Por qué.** Era de barrio.js `ditch` (no el `WATER` de datos): una franja continua de 1 m, gris azulada (0x6f8088), que de lejos tomaba el cielo.
  - **Qué se hizo.** Charcos sueltos en la mitad de los tramos de 3 m, angostos en las puntas y de 0,8 m en el medio, 12 cm sobre el fondo, pardo oscuro (0x433f33 a 0x514a3a). Los bordes quedan enterrados en el talud y tapados por los yuyos.
- **Las matas tipo agave.**
  - **Qué pasaba.** En la zanja y en la banquina había plantas en roseta. En la foto hay pasto alto, tréboles y hojas secas.
  - **Por qué.** Eran de barrio.js, no de biomas ni de foliage.js. La textura `dryGrass` dibujaba hojas que se abrían desde un punto, y dos planos cruzados de eso es una roseta.
  - **Qué se hizo.**
    - Textura nueva `weedsMat`: tallos casi derechos que nacen en todo el ancho, de alto desparejo, con algo seco y tréboles y hojas caídas abajo. `dryGrass` se sacó.
    - En la zanja van matas de 0,8 a 2 m de largo, de 0,3 a 0,65 m de alto, en las orillas, en verde apagado. Corridas a lo largo de todo el tramo (primera vuelta de t9) eran un peine de pasto parejo y amarillento.
    - Los yuyos de los baldíos usan la misma textura.
- **La calle demasiado ancha.**
  - **Qué pasaba.** La calle de tierra de quinta mide 4,5 a 5 m y en el juego salía de 7 u 8.
  - **Por qué.** Las teselas del mapa base no traen el `width` de OSM. La minor de tierra tomaba el ancho de la asfaltada (`WIDTHS.minor` = 7).
  - **Qué se hizo.**
    - world.js `DIRT_WIDTHS` (minor 5, tertiary 6, secondary 6,5) y `dirtWidth(r)`; con carriles en OSM manda carriageway.js.
    - Se aplica a `r[4]` al armar los tramos y en el paso de carriles, y a `r.ancho` antes del relieve.
    - Las que la ortofoto da de tierra después (`measureSurfaces`) se angostan sólo en `r[4]`. El relieve ya está hecho con `r.ancho`, así que la parte plana que sobra queda de banquina y `lineOffset` corre la línea municipal lo mismo. barrio.js se invalida también con `resurfaced`.
- **Postes de madera con cables.**
  - **Qué pasaba.** En la foto hay postes de luz y teléfono de madera, torcidos, con cables que cruzan. En el juego no salía ninguno.
  - **Por qué.** Los postes de barrio.js iban sólo donde el costado no es de pasto (`!bare`), y en las quintas lo es.
  - **Qué se hizo.**
    - En las calles de tierra con zanja también van con el costado de pasto, pasando la zanja: a 2,6 m del borde, o en las quintas 1,2 m antes del cerco.
    - Son de madera gris parda, de 0,13 m, enterrados 30 cm y torcidos hasta unos 4° para cualquier lado. Todo lo que cuelga (crucetas, aisladores, cables, brazo de la luz) sigue la inclinación.
    - En uno de cada tres, un cable cruza la calle hasta la línea de enfrente.
    - Las de cordón siguen con el poste de hormigón derecho a 0,74 m.
  - OSM `power=pole` no se usa: el mapa base no lo trae y Overpass no respondió en la prueba. En el conurbano la red de baja tensión casi no está mapeada.
- **Cerco más irregular.**
  - **Qué pasaba.** El cerco era una pared pareja, de una altura y una especie.
  - **Qué se hizo** (barrio.js `hedgeRun`):
    - La altura sigue dos senos largos (±18 %) más un salto chico por paso.
    - La cara se mete o se sale hasta 0,3 m.
    - En una décima parte del largo el cerco se ralea: sin el macizo opaco ni la tarjeta cruzada, y con la mitad de las de abajo.
    - La especie va por lote: ligustro oscuro; claro (`lightHedgeMat`, eleagnus o fotinia, también en tramos sueltos de un ligustro); o florido (`blossomMat`, abelia o jazmín). El florido es la textura del seto con puntitos blancos y rosados sólo donde ya hay hoja, así que la silueta no cambia.
  - **Lección.** La primera vuelta raleaba un tercio del largo con tarjetas angostas, y cada paso de 1,4 m quedaba como un arbusto suelto: el cerco parecía una fila de topiarios. Lo ralo tiene que ser poco y sin achicar las tarjetas: se ve adentro por los huecos de las hojas, no entre plantas.
- **Entradas a pueblos (pendiente).**
  - Carteles verdes, bienvenida, pórtico y columnas de luz los hace roadside.js (rutas). Las rotondas de acceso son de cruces y las estaciones de servicio, de fuel.js. No hay nada que duplicar ahí.
  - Lo de mapa sería la transición campo → quintas → barrio sobre la ruta misma: markQuintas sólo mira calles, no primarias ni secundarias de asfalto.
  - Se probó extenderlo a las rutas de doble mano: desde 2,5 casas/ha, porque roadside cuenta "pueblo" desde unas 2 y corta ahí el alambrado. La línea iba a 7 m del borde.
  - Quedó deshecho: no llegó a comprobarse con una captura (la de la RP 25, -34.377632 -58.818968 rumbo 46, no salió del turno de GPU).
- **Cómo se comprobó.** `npm test` (225). Captura t9/tierra-escobar-4:
  - La calle quedó de unos 5 m.
  - Sale el poste de madera torcido con la luz y los cables, y no se ve agua.
  - Las rosetas se fueron.
  - Lo último no tiene captura: los yuyos en matas, el cerco menos ralo y el claro más apagado son retoques que bajan lo que esa captura mostró exagerado.

## Autos, sol y sombras (lo que hacía parecer "Minecraft")

- **Autos.**
  - **Qué pasaba:** en las comparaciones con las fotos de Escobar (c38) y Córdoba (co1), los estacionados, el tránsito y el auto propio eran cajas con una franja negra.
  - **Qué se hizo:** `vehicles.js` arma cada modelo por barrido. Hay una sección cada 7 cm (12 cm en el nivel bajo de detalle), sacada de tres curvas del perfil: techo, cintura y piso con pasarruedas. La planta es un rectángulo con esquinas en cuarto de elipse y tapas en las puntas; con una superelipse que llegaba a ancho 0, la trompa terminaba en cuña. El vidrio va por zona (entre la cintura y la altura máxima del techo); elegirlo por pendiente dejaba franjas de chapa en la luneta. Color, tinte y aspereza/metal van por vértice, con un solo material para todos.
  - **Trampa:** en three r187 `vColor` es vec4. Reemplazar `color_vertex` con un vec3 no compila, y lo único que se ve son las sombras de los autos (el pase de sombras no usa ese shader).
  - **Cómo se comprobó:** `node survey/vitrina.mjs frente|atras [lod]` (vitrina de los 7 modelos) y `survey/comparar.mjs` en c38 y co1.
  - **Después:** el barrido seguía sin parecer real; se reemplazó por modelos de Sketchfab (sección siguiente). `vehicles.js` queda para furgones, colectivos, el taxi y mientras se bajan los modelos.
- **Sombras invisibles.**
  - **Qué pasaba:** no se veía ninguna sombra en la calle. El mapa de sombras sí se dibujaba: con sólo el sol encendido (`survey/luz.mjs` y una variante con `__hemi.intensity = 0`), casi todo quedaba en sombra.
  - **Por qué:** el sol estaba al sur (z +76), al revés del hemisferio, y a 26°, así que las sombras de las casas cruzaban calles enteras. Además el hemisferio a 1,2 con el sol a 3,28 aclaraba tanto lo sombreado que no se distinguía, y sin tone mapping los blancos se quemaban.
  - **Qué se hizo:** sol al noroeste a ~50° (−55, +125, −85) con intensidad 3,6, hemisferio a 0,75 y ACES con exposición 1,2.
  - **Cómo se comprobó:** `survey/luz.mjs` con variantes en c38; ahora se ven las sombras de los autos y los árboles en el asfalto.
- **Herramientas nuevas.**
  - `survey/luz.mjs nombre lat lon rumbo variantes.json`: corre código en la página por cada variante y saca una captura, sin recargar el mapa. Tiene `__renderer`, `__sun`, `__hemi`, `__sky` y `__T` como globales.
  - `survey/consola.mjs /ruta`: muestra los mensajes de consola de una página. En Git Bash hay que correrlo con `MSYS_NO_PATHCONV=1`, porque si no convierte `/ruta` en una ruta de Windows.
  - `survey/auto.mjs`: captura el auto propio con la cámara de persecución.

## Luz, post-proceso, asfalto y árboles (calidad alta)

Comparaciones en `survey/cache/graficos/`: `antes/c38.jpg` y `antes/co1.jpg` (foto arriba, juego abajo, antes de
estos cambios) y `despues/c38.jpg` y `despues/co1.jpg`. Se sacan con
`CALIDAD=alta GPU=1 node survey/comparar.mjs c38 -34.3489646 -58.7904623 - carpeta`.

- **Calidad.**
  - (Desde el 22/12 hay perfiles: ver "Perfiles gráficos".) Había dos calidades. **Alta** pasa por `post.js`. **Baja** dibuja directo con el MSAA del lienzo: sombras de 1024 actualizadas sólo al moverse 5 m o girar ~7°, sin oclusión ni bloom.
  - El juego baja solo a baja si anda a menos de 32 fps. `?calidad=alta|baja` la fija para las pruebas.
- **Post-proceso (`post.js`).** Funciona así:
  - la escena se dibuja en un render target HalfFloat con MSAA 4× y textura de profundidad;
  - oclusión ambiental tipo SAO a media resolución, con 12 muestras en espiral y radio de 1,4 m, que se esfuma entre 70 y 190 m, más un desenfoque que respeta la profundidad;
  - bloom suave: umbral 1,6 y 5 %;
  - ACES con la misma exposición que `renderer.toneMappingExposure`;
  - algo más de contraste (1,12) y saturación (1,15), y las sombras levemente azuladas.
- **Sombras en cascada.** Usa `SunLight` de three r187 con un `SunLightShadow` propio (`StreetShadow` en `post.js`):
  - con la cámara del capó, la cascada cercana llega a 36 m (~5 cm por texel) y la lejana a 300 m (170 m en baja);
  - desde el aire, el corte sigue a la altura;
  - las matrices se rehacen sólo cuando se dibuja el mapa de sombras, así que en baja se puede dibujar cada tanto sin que la sombra se corra.
- **Luz.**
  - Sol de 4 al noroeste, a ~50°, y hemisferio de 0,75 (cielo `b7d3ff`, suelo `b5a48f`).
  - ACES con exposición 1,05 y niebla exponencial de 0,0009 (0,0016 en baja).
  - Reemplaza los valores de "Autos, sol y sombras".
- **Rendimiento.** Medido con `survey/fps.mjs` en c38, con GPU Intel integrada a 1600×900 y la PC cargada con los navegadores de otros agentes (los números varían ±50 % entre corridas).
  - **Antes:** 54 fps quieto y 22 andando en la mejor corrida (6 a 11 en otras); 470–546 draw calls y 2,2–3,1 M triángulos.
  - **Después, alta:** 31 fps quieto y 26,6 andando; ~1.000 draw calls (las dos cascadas de sombra) y 5,6–6,6 M triángulos (las matas son 88 triángulos por árbol, más las ramas).
  - **Después, baja:** 28 fps quieto y 25,6 andando.
  - **Qué pesa:** dibujar las sombras en cada cuadro bajaba alta a 4–6 fps. Por eso se dibujan al moverse 1,5 m, al girar ~3° o cada tres cuadros: las matrices de la cascada se guardan con el mapa y la sombra no se corre.
- **Cielo.** Es un shader propio:
  - degradé de Rayleigh, con cenit azul profundo (medido en c38: foto 65/137/214 y juego 38–86/136–152/229) y horizonte celeste;
  - resplandor y disco del sol;
  - sólo las nubes blancas del HDR, al 25 %.
  - Pasa por el mismo ACES que la escena (`tonemapping_fragment` en el ShaderMaterial), así que en alta y en baja da igual.

### Lecciones

- **Las copas no hacían sombra en la calle** (c38: sólo se veían las de los autos).
  - **Qué pasaba:** desde la cámara de la sombra (5 cm por texel), la textura de hojas se lee en un mip alto. El alfa promedio de hojas con huecos cae bajo el corte de 0,5 y el pase de profundidad de three descartaba casi toda la copa.
  - **Qué se hizo:** un `customDepthMaterial` (`leafDepth` en `foliage.js`) con el mismo refuerzo de alfa por nivel de mip que el material visible, y 1,8 veces más alfa. Una copa real deja pasar poco sol; sin eso, la sombra salía a medias (gris).
  - **Cómo se comprobó:** `survey/luz.mjs` con la variante `__hemi.intensity = 0`. A la sombra de los árboles, la calle pasó de ~90 a casi negro, y en `despues/c38.jpg` aparecen las manchas de las copas en el asfalto, como en la foto.
- **Árboles negros en Córdoba (co1)**, con el post-proceso y sin él.
  - **Por qué:**
    - el color de cada copa se mide en la ortofoto, y entre edificios altos la copa está en sombra: salía casi negro;
    - a la sombra de los edificios la copa sólo recibe cielo, que es un cuarto del sol;
    - la oclusión de adentro de la mata la bajaba todavía más.
  - El píxel HDR de la copa daba 0,002–0,009 (`readRenderTargetPixels` sobre `__post.color`).
  - **Qué se hizo:**
    - piso de luminancia de 0,12 para el color medido y, si no tiene verde, se acerca a un verde de fresno;
    - luz que pasa a través de las hojas (`LEAF_GLOW`: `indirectDiffuse += diffuseColor * (.3, .36, .26)`);
    - oclusión de la mata con piso de 0,55 en vez de 0,42.
    - Las copas de planos de `canopy()` (bulevares, `avenue.js`) inclinan la normal hacia arriba: con DoubleSide, la cara de atrás de cada plano miraba al revés del sol.
  - **Cómo se comprobó:** `despues/co1.jpg` muestra copas verde oscuro con lado al sol, no siluetas.
- **Doble sombra en el centro de Córdoba.**
  - **Qué pasaba:** la calle quedaba azul oscura.
  - **Por qué:** `districtLight` (district.js) oscurece y azula lo que está a la sombra de los edificios según una textura horneada, y ahora encima dibuja la sombra el sol de verdad.
  - **Qué se hizo:** la sombra horneada se esfuma entre 130 y 230 m de la cámara y queda para lo lejano.
- **El asfalto era casi negro y de grano parejo.**
  - **Qué pasaba:** la textura vieja (asphalt_02) multiplicada por 0,61 daba ~114 sRGB al sol, cuando la foto da ~171.
  - **Qué se hizo:**
    - asphalt_04 a 4 m, mezclado con la misma textura a 11 m y girada, para que no se note la repetición;
    - manchas grandes y parches de bacheo más oscuros con su junta de brea;
    - relieve de la normal en un marco horizontal (`roadBump`), que se apaga después de 40 m;
    - el ruido de grano viejo, de 0,39 a 0,12 en el asfalto (de cerca parecía lija).
    - El brillo se ajustó con `survey/medir.py` (promedio sRGB de un recuadro en la foto y en el juego) hasta ~175/166/142, contra 171/164/157 en la foto.
  - **La pintura** (`pavement`) era MeshBasic, sin luz: la doble amarilla brillaba igual a la sombra de los árboles. Ahora es Lambert.
- **Veredas.** La baldosa de 40 cm (concrete_tiles, 8 × 8 losetas en 3,2 m) va en luminancia sobre el color medido de la vereda, sólo en las caras horizontales claras del material de calle. Las juntas se esfuman a 12–45 m.
- **Trampas de GLSL y de three.**
  - `half` es palabra reservada en GLSL ES y un uniform con ese nombre no compila. `step` es una función y no puede ser el nombre de un uniform.
  - El último pase no puede definir `RRTAndODTFit`, porque three ya lo agrega a todos los ShaderMaterial; además lleva `toneMapped: false` para que three no sume su propio ACES.
  - three no aplica tone mapping ni espacio de color al dibujar en un render target: lo hace el pase final.
  - Con DoubleSide, `normal_fragment_begin` da vuelta la normal por `faceDirection`. Las matas lo reemplazan para conservar la normal esférica.
- **Herramientas.**
  - `survey/fps.mjs lat lon [rumbo] [alta|baja]`: fps quieto y andando con la GPU de la PC (ANGLE/D3D11, headless) y costo de dibujo con y sin sombras.
  - `survey/sombra.mjs lat lon rumbo prefijo`: datos de las cascadas y capturas con y sin sombra.
  - `survey/medir.py imagen x0,y0,x1,y1…`: promedio sRGB de recuadros.
  - `survey/gpu.mjs`: qué GPU usa Chromium con cada juego de opciones. Sin `--use-angle=d3d11`, el headless usa swiftshader.
  - `GPU=1` y `CALIDAD=alta|baja` en comparar.mjs, captura.mjs y luz.mjs.

### Tanda 2: fachadas, hora del día, árboles por región

Capturas en `survey/cache/graficos/r2/` (`c38.jpg`, `co1.jpg`: foto arriba, juego abajo) y en
`survey/cache/graficos/hora/` (`c38-tira.jpg`: 8,5, 12,5, 17,7 y 22 h; `co1/14.5.jpg` y `co1/22.jpg`).
Las de varias horas salen con `CALIDAD=alta GPU=1 node survey/noche.mjs carpeta lat lon rumbo 8.5,17.7,22`.

- **Fachadas con uso (`walls.js`).** `weathered(material)` se suma al onBeforeCompile de cualquier material de
  paredes (world.js `facade` y `backdrop`, suburb.js `retail`, `walls` y `solid`, district.js `architecture`), con
  su propia clave de programa (`|muros`). En las caras verticales:
  - **blancos con techo:** el color de la pared se recorta a 0,58 de máximo (un revoque blanco refleja ~70 %; con el
    sol de 4 las paredes claras de c38 salían 255);
  - **revoque:** grey_plaster_02 (Poly Haven, 1 m) en luminancia, a 1,6 m y a 9 m, al 35 %, que se apaga a 70–170 m;
  - **chorreado de lluvia** debajo de cada piso (cada 3 m) y **zócalo** oscuro en el primer metro; el zócalo
    necesita la altura del suelo y la toma de `wallGround` (main.js la pone en cada cuadro con el suelo debajo del
    auto): lejos se apaga, así que las lomas no lo desarman;
  - **rebote** del suelo y del cielo (`indirectDiffuse += color × (.2, .19, .17)`), que de noche se apaga;
  - **vidrios** (píxeles oscuros y azulados de las texturas de fachada): reflejan el cielo con Fresnel; de noche, un
    tercio de las ventanas (por celda de 3,1 × 3 m) se prende, cálida o fría.
  - **Ladrillo visto** en district.js (Córdoba, Rosario): red_brick (Poly Haven, 1,4 m) en un tercio de los
    edificios de vivienda y en los de tono rojizo; lejos, su color promedio.
- **Hora del día (`daylight.js`).** `?hora=17.5` la fija; la **N** recorre mañana (8,5), mediodía (12,5), tarde
  (14,5, la de siempre), atardecer (17,7) y noche (22). `setHour` (main.js) mueve:
  - el sol: sale al este a las 6, pasa por el norte a 62° y se pone al oeste a las 18 (a las 14,5 queda casi donde
    estaba el sol fijo); color de blanco cálido a naranja e intensidad que cae a 0 con el sol bajo el horizonte;
  - cielo (cuatro colores: de día los medidos, al atardecer horizonte naranja, de noche azul marino casi negro),
    nubes (`cloudLight`), niebla, hemisferio, entorno y exposición (hasta ×1,8 de noche: el ojo se acomoda);
  - `NIGHT` de models.js (faros y ópticas traseras de todos los autos), el vidrio de las luminarias
    (`lampGlass`, furniture.js) y el bloom (de 0,05 a 0,35 de noche);
  - **faros del auto propio:** un `SpotLight` en la trompa (0,72 m de alto, 2,05 m adelante) apuntando 20 m
    adelante; sombra sólo en alta. Las ópticas traseras (`car.userData.lights`) pasan de 1 de noche para que el
    bloom las tome;
  - **luminarias:** sin `PointLight`. Cada medio segundo `nearLamps` junta las 24 más cercanas a la cámara (las
    teselas ya traen `lamps`) y el shader de calles suma el charco de luz de cada una como emisión
    (`lampLight` en daylight.js: coseno sobre distancia², luz de sodio cálida).
- **Árboles por región (`foliage.js`).** Cada árbol sortea una especie de la mezcla de su región (`treeRegion`:
  NOA, Cuyo, Córdoba, Patagonia y el resto, pampa y Litoral), con tono propio (60 % sobre el medido), tamaño y forma
  (tipa y palo borracho chatos, álamo angosto y alto, naranjo chico). Los **pelados** (plátanos de invierno: el 35 %
  en Córdoba, 15 % en Cuyo, 6 % en Buenos Aires) dejan pasar un cuarto de las hojas, también en la sombra. Las matas
  tienen **8 tarjetas** (eran 11), un poco más grandes.
- **Cables (barrio.js).** De 4,2 / 7,5 / 2,2 cm negros a 2,2 / 4,5 / 1,4 cm gris oscuro: contra el cielo de c38
  salían gruesos; lejos la cinta queda bajo el píxel y el MSAA la aclara sola.
- **Pasto.** Manchas secas color paja de 10 a 30 m y matas sin cortar, más oscuras y ásperas (en el pasto de las
  calles y en el suelo teñido sin ortofoto).
- **Calidad baja.** Sin pase extra: `renderer.toneMapping = CustomToneMapping`, que es el ACES de three más la misma
  corrección del último pase de post.js (saturación 1,15, contraste 1,12, sombras al azul). En alta no cambia nada
  (three no aplica tone mapping al dibujar en un render target). El `antialias` del canvas va sólo con
  `?calidad=baja`: en alta era un segundo multisample del tamaño de la pantalla que no se usaba.

#### Lecciones (tanda 2)

- **La pared a la sombra salía casi negra (c38, derecha).**
  - **Por qué:** Lambert divide todo por π; una cara vertical a la sombra sólo recibe medio hemisferio de cielo, sin
    el rebote del suelo y de las paredes de enfrente al sol, que en la foto es lo que la ilumina.
  - **Qué se hizo:** rebote fijo en las caras verticales (`walls.js`), que se apaga de noche.
  - **Cómo se comprobó:** `r2/c38.jpg`: el revoque de la derecha se ve, como en la foto.
- **El asfalto de Córdoba (co1) salía oscuro y azulado.**
  - **Qué pasaba:** al sol 145/144/149 y a la sombra 80/84/98, contra ~170/155/140 en la foto.
  - **Por qué:** no era la niebla ni el tinte azul del post: la oclusión horneada del cañón de edificios
    (`districtLight`, district.js) multiplicaba el color entero por hasta 0,47, al sol y a la sombra, y encima la
    sombra la ilumina sólo el cielo azul. c38 no está dentro del centro y no la tiene.
  - **Qué se hizo:** cerca de la cámara (130–230 m) la oclusión baja a un tercio; de cerca ya la pone el SAO.
- **Los árboles pelados salían rojos.**
  - **Por qué:** el flag de pelado viaja en el color de instancia (+4 en el rojo, los colores de instancia son float)
    y se leía en `begin_vertex`, pero en Lambert `color_vertex` va antes: al restar el flag, `vBare` todavía era 0.
  - **Qué se hizo:** se lee en los dos lugares (el material de sombra no tiene `color_vertex`).
- **Pelados con cuadrados negros (sierras de Córdoba, copina):** recortar celdas de 1/9 de la textura de hojas
  dejaba, de cerca, cuadrados oscuros sueltos. Ahora el vértice achica a un punto dos de cada tres tarjetas
  (`gl_VertexID / 6` es la tarjeta: la mata no tiene índice). Sin captura de comprobación (cierre por tokens).
- **"Lago" en el horizonte (copina3):** el pie de cada capa de horizon.js iba más claro que la ladera (bruma + 0,1);
  ahora es del color de la ladera. horizon.js es sin luz: `HORIZON_TINT` lo oscurece con la hora del día. Sin
  captura de comprobación.
- **Sacar algo del tone mapping para baja sin un pase:** `T.ShaderChunk.tonemapping_pars_fragment` se puede
  reemplazar antes de compilar el primer material; `CustomToneMapping` llama a `ACESFilmicToneMapping` de three.
- **Hora del día y sombras:** con `shadowMap.autoUpdate = false`, al cambiar la hora hay que pedir
  `shadowMap.needsUpdate` (si no, la sombra queda la de la hora anterior hasta moverse).
- **Las capturas fallaban por tiempo** con la PC cargada (39 Chrome abiertos de otros agentes): `page.goto` de 30 s
  no alcanza; survey/noche.mjs espera 120 s. Editar un .js durante una captura la arruina (vite recarga).
- **Herramientas.** survey/noche.mjs (capturas a varias horas, `EVAL=` para probar variantes de luz);
  survey/captura.mjs acepta `HORA=`.

### Tanda 3: lo que salía casi negro

Capturas de antes en `survey/cache/muestra2/` y `muestra/`; las de después, con las mismas coordenadas y rumbos,
en `survey/cache/muestra3/` (Córdoba, Mar del Plata, Mendoza, Escobar). Los diagnósticos, en `muestra3/diag/`.
Para saber qué es un píxel: `survey/rayo.mjs lat lon rumbo x,y…` tira un rayo desde la cámara de la captura
(objeto, material, clave del programa) y otro desde ese punto hacia el sol (qué le hace sombra).

#### Lecciones (tanda 3)

- **Autos, copas y todo lo que estaba a la sombra salía azul marino casi negro** (el auto de la izquierda en
  muestra2/cordoba, el estacionado de muestra/escobar, las copas de mendoza).
  - **Qué pasaba:** no era el material de los autos. Con `environmentIntensity` 0 (variante en
    `diag/esc/14.5-v1.jpg`) todo se oscurece parejo, o sea que el ambiente sí llega; el SAO apagado casi no
    cambia nada; la pintura tiene metalness 0,35, que no alcanza para un negro.
  - **Por qué:** el contraste del último pase (post.js) era `(c - 0,5) · 1,12 + 0,5` sobre el color **lineal**.
    Todo lo que quedaba bajo 0,054 lineal (65 de 255 en sRGB, es decir casi cualquier cosa oscura a la sombra)
    iba a 0, y después el "lift" de las sombras sumaba 0,012 de azul: negro azulado sin detalle. En baja pasaba lo
    mismo dentro de `CustomToneMapping` (main.js).
  - **Qué se hizo:** el contraste va en sRGB y con una curva S (`smoothstep` mezclada al 24 %) que deja fijos el
    0 y el 1; el lift se mide con la luma ya en sRGB. Lo mismo en baja.
  - **Cómo se comprobó:** muestra3/cordoba (el auto oscuro de la izquierda tiene forma y reflejos),
    muestra3/escobar (la cola del auto a la sombra es gris) y muestra3/mendoza (copas verdes). Lo que está al sol no cambia.
- **El "charco" oscuro en el medio de la calle (mendoza):** `rayo.mjs` dice que la calle ahí es el shader de
  calles normal y que lo que tapa el sol es una mata de hojas a 5,7 m de altura (la copa del árbol de arriba a la
  izquierda, fuera de cuadro). Es la sombra de una mata de la copa: sólo se veía como charco porque era azul
  marino (lo de arriba). Ahora es una sombra gris. **Mal diagnosticado:** era un parche de bacheo (ver tanda 4).
- **Manchas oscuras grandes en la calzada (mardelplata):** el rayo pega primero en el suelo (`suelo0`, con la
  ortofoto) a y = 14,85 y recién después en la calle, a 14,54: en la loma el suelo queda 31 cm por encima de la
  calzada y se ve la foto aérea de esa calle, con sus sombras, y encima la sombra del árbol. No es de gráficos:
  aviso a datos y mapa en AGENTES.md. No eran la oclusión horneada ni el charco de las luminarias (que es sólo de
  noche) ni los parches de bacheo (tienen borde con junta). Tampoco eran rectángulos de sombra de las matas,
  como el suelo negro de Misiones que encontró datos (`leafDepth` sin tope en la cascada lejana): con las
  sombras de las hojas apagadas (`diag/sombras/mdp/14.5-v1.jpg`) el brillo de la calzada sube sólo de 58,9 a
  67,4 (`survey/brillo.mjs`), la sombra del árbol tiene forma de copa y el verde oscuro de la foto aérea queda.
  La sombra de una mata en Mendoza cae a 7 m de la cámara, en la cascada cercana, donde el tope no cambia nada.
- **Matas como puntitos negros sobre el pasto (mardelplata, derecha).** Eran de campo.js (biomas).
  - **Qué pasaba:** de cerca, la mitad de las matas eran de un amarillo pasto y la otra mitad negras.
  - **Por qué:** no era el alfa ni el color. Las matas son tres planos con las normales hacia arriba y
    `DoubleSide`, y three da vuelta la normal en la cara de atrás (`faceDirection`). Esa cara quedaba mirando al
    piso, sin sol ni cielo. Las copas de foliage.js ya lo evitaban.
  - **Qué se hizo:** `litFromAbove(material)` (foliage.js) no da vuelta la normal; campo.js lo usa en las matas
    y en las palmeras (edición chica, anotada).
  - **Cómo se comprobó:** el mismo cuadro con y sin el arreglo: `diag/matas/14.5.jpg` (matas color paja) contra
    `14.5-v1.jpg` (el material de antes: vuelven los puntos negros). muestra3/mardelplata, sin puntos negros.
- **El edificio placa de Mendoza** era de mapa (ya lo tenía anotado); en muestra3/mendoza ya no está.
- **Las capturas en paralelo fallaban** (`page.goto` de 30 s con la PC cargada): captura.mjs ahora espera 120 s.

### Tanda 4: el charco de Mendoza, nubes con agujeros y la noche

Capturas en `survey/cache/muestra4/`.

#### Lecciones (tanda 4)

- **El "charco" de Mendoza era un parche de bacheo, no una sombra** (corrige la tanda 3).
  - **Qué pasaba:** en el medio de la calle había una mancha redonda, oscura y azulada.
  - **Por qué:** el rayo al sol de `rayo.mjs` cruzaba una copa, y eso alcanzó para culpar a la sombra. Pero la mancha era idéntica
    en todas las capturas aunque cambiaran los árboles, y el tramado de la sombra de las hojas no la movió. Era
    un parche del ruido `patchN` del asfalto (world.js): su borde con `smoothstep(.71±aa)` es
    blando y su color (`c*vec3(.58,.6,.64)`) muy oscuro y azul. Así no parecía bacheo sino un charco.
  - **Qué se hizo:** se midió el borde en metros (`edgeM`), con un corte neto, una junta oscura de unos 3 cm que se
    apaga de lejos, y un color apenas más oscuro (`vec3(.8,.8,.81)`).
  - **Cómo se comprobó:** `muestra4/mendoza-b.jpg` (sólo con el tramado: la mancha sigue igual) contra
    `mendoza-c.jpg` (con el parche nuevo: no está).
  - **La lección:** un rayo que pega en algo no prueba que eso sea la causa. Primero hay que ver si la mancha
    cambia al cambiar lo que se culpa.
- **La sombra de las copas ahora es moteada.** `leafDepth` (foliage.js) corta con un umbral distinto por texel
  (`leafCut`) en vez de un `alphaTest` fijo, y el refuerzo del alfa por mip bajó a `1,1 + 0,4·log2`, con tope de
  2,3. Con el refuerzo de antes, la cascada cercana ya llegaba al tope y el tramado no se notaba. Se ve en
  `muestra4/escobar.jpg`.
- **La plaza blanca de Mendoza no es la vereda.** `rayo.mjs` en la franja lavada (850,392 / 1000,400) pega en
  `suelo0s`: el suelo con la ortofoto. La foto aérea ya trae el sol del vuelo y el motor la ilumina otra vez,
  así que el cemento claro de la foto queda casi blanco. Aviso a datos en AGENTES.md: comprimir los claros de la foto (que el albedo de la ortofoto no pase de
  ~0,55). A la vereda de verdad (world.js) igual se le bajó el albedo (×0,86). También se le sumaron las
  manchas de `paving` a 17 m y un grano que se apaga de lejos.
- **El edificio blanco de Mar del Plata es de mapa:** es una caja `solid` de suburb.js o `plain` de villa.js,
  sin ventanas, con brillo de 188 en la captura. Queda anotado en AGENTES.md.
- **Las nubes de Mar del Plata tenían agujeros azules.**
  - **Por qué:** la máscara de nube del cielo (main.js) salía de la saturación de un solo texel del domo HDR. En las
    nubes finas, un texel apenas más azul daba saturación alta y recortaba un agujero neto.
  - **Qué se hizo:** se promedia la saturación en 5 tomas (±0,006 en u, ±0,009 en v) y la rampa va de
    0,5 a 0,08.
  - **Cómo se comprobó:** `muestra4/mardelplata.jpg`: las nubes tienen borde suave y no quedan huecos recortados.
- **La noche quedó clara al arreglar el contraste.**
  - **Qué pasaba:** el contraste nuevo de la tanda 3 ya no aplastaba las sombras. El brillo medio de
    escobar-noche pasó de 25,7 (`muestra/escobar-noche.jpg`) a 42,4 (`muestra4/escobar-noche-a.jpg`), con las copas
    verdes como de día.
  - **Por qué:** `LEAF_GLOW` (foliage.js) le suma a las hojas una luz indirecta fija, también de noche. Además, el
    hemisferio nocturno (0,06) y la exposición de noche (×1,8) estaban pensados para la curva vieja.
  - **Qué se hizo:** `LEAF_GLOW` se multiplica por `1 - 0,95·night` (uniforme `leafNight` de
    `nightUniforms`). En daylight.js, el hemisferio nocturno baja a 0,04 y la exposición de noche a ×1,35.
  - **Cómo se comprobó:** `muestra4/escobar-noche.jpg` da un brillo de 36,5. Las copas son siluetas oscuras, el
    cielo es azul marino y se ven los charcos de luz de las luminarias. Queda más clara que la muestra vieja
    (25,7) porque las sombras ya no van a negro puro.
- **El cielo con puntitos de las copas lejanas:** es el tramado en pantalla del borde de las copas (`vEdge`,
  foliage.js). Lo vi pero no estaba pedido; queda para otra tanda (arreglado en la tanda 5).

### Tanda 5: noche habitada, ortofoto, lluvia

Capturas en `survey/cache/muestra5/`.

#### Lecciones (tanda 5)

- **Puntitos de cielo en el borde de las copas.**
  - **Qué pasaba:** contra el cielo, cada copa tenía en el borde una grilla de puntitos.
  - **Por qué:** las tarjetas de hojas que la cámara ve de canto se apagaban con un tramado por píxel de
    pantalla (`gl_FragCoord`), en las copas lejanas (`canopy`, `vEdge`) y en las matas (`leaves`). Un
    tramado así sólo se ve bien cuando hay algo que lo promedie (TAA); acá quedaba la grilla.
  - **Qué se hizo:** el canto ahora baja el alfa de la textura antes del corte. La tarjeta se achica hoja por
    hoja: primero se van los bordes de cada hoja, después la hoja entera.
  - **Cómo se comprobó:** `muestra5/escobar-seco.jpg` contra `escobar.jpg` de muestra4 (copa de arriba a la
    izquierda).
- **Ventanas negras de noche: el color de la casa tapaba el vidrio.**
  - **Por qué:** walls.js busca los vidrios por "azulado y oscuro". Lo miraba después de multiplicar por el
    color de la casa, y un frente beige o rosado le saca el azul al vidrio. En las casas de suburb.js no se
    prendía casi ninguna.
  - **Qué se hizo:**
    - El vidrio se busca en el texel sin teñir (`wallRaw`, antes de `color_fragment`).
    - Cada casa tiene su semilla (su color y el tramo de ~9 m de frente). En 6 de cada 10 hay alguien, y ahí
      se prende casi la mitad de las ventanas: luz cálida o, en una de cada cinco, la fría de la tele.
    - La pared alrededor de una ventana prendida se tiñe apenas.
  - **Cómo se comprobó:** `muestra5/escobar-noche.jpg`.
  - **Pendiente:** la vereda de enfrente no se tiñe. Para eso hace falta saber en el procesador dónde hay ventanas
    prendidas, y hoy eso sólo lo sabe el sombreador.
- **Lo de abajo de los autos, negro puro.** Eran dos cosas.
  - **La franja de sombra de contacto de barrio.js** (0x2b2c2e) y los cordones (`flat` de world.js) no recibían
    el charco de las luminarias, que sólo lo pinta el sombreador de la calle. Ahora `floorLamps(material)`
    (daylight.js) les suma `lampLight` en lo que mira para arriba, con un piso de albedo de 0,05.
  - **Nada devolvía luz hacia arriba.** `LampBounce` (daylight.js) pone cuatro PointLight, una debajo de cada
    una de las cuatro luminarias más cercanas, 2 m bajo el piso. Al piso no lo tocan, porque les llega desde
    abajo; a lo de abajo del auto, a los zócalos y a la panza de las copas les llega la luz del piso.
  - **Están siempre en la escena** (de día, con intensidad 0). Al principio se prendían con `visible` al
    hacerse de noche, pero así three tiene que recompilar todos los materiales de golpe, porque cambia la cantidad de
    luces (un tirón al anochecer). Ahora se compilan una vez al cargar, con las cuatro luces. De día cuestan cuatro
    luces puntuales por píxel.
  - **Capturas colgadas:** después de este cambio las capturas se colgaban en `screenshot` o en la carga, con
    `CONTEXT_LOST_WEBGL` en la consola. Pasaba igual con `floorLamps` y `wetFloor` apagados (prueba con `INIT=`
    en `survey/consola.mjs`), así que no era de estos sombreadores. Mi diagnóstico de la tanda 5 (la carga de
    la placa) estaba mal: Skia subía los lienzos 2D a la GPU y tumbaba el contexto. Lo arregló rendimiento con
    lienzos.js (`willReadFrequently`). Verificado en la tanda 6 (`muestra5/escobar-noche-*.jpg`): lo de abajo
    del auto ya no sale negro.
- **Luminarias de sodio y LED.** `lampLed(x, z)` reparte la zona por cuadros de ~240 m: la mitad sodio
  (1; 0,6; 0,28) y la mitad LED (0,82; 0,9; 1). La cabeza de la luminaria (furniture.js) y su luz usan la
  misma cuenta. El tipo viaja en el signo del peso de `lampPos`, sin cambiar el formato de las teselas.
- **La ortofoto traía la luz dos veces** (plaza de Mendoza lavada, sombras de los árboles horneadas negras).
  - **Qué se hizo:** en el sombreador del suelo, la luminancia de la foto pasa por L^0,85·0,8 y, por encima de 0,35, se
    comprime hasta ~0,5. Lo oscuro sube (la sombra horneada, ~40 %) y el cemento claro (0,72) queda en 0,48.
  - **Pendiente con datos:** revisar el tono del pasto lejano y de los biomas (está anotado en AGENTES.md).
- **Lluvia** (rain.js, `?clima=lluvia` o la tecla L):
  - **Cielo:** `overcast(light, k)` lleva el cielo a gris (de noche, gris anaranjado por la luz de la ciudad).
    Además: sol ×0,1, más hemisferio de día, niebla 0,0042 y saturación 0,95.
  - **Gotas que caen:** 9000 cuadriláteros instanciados en una caja de 44 × 24 × 44 m que sigue a la cámara.
    Cada gota está quieta en el mundo y se envuelve al salir de la caja, así al avanzar se pasa entre ellas.
    La rayita se estira según la caída menos la velocidad del auto.
  - **Piso mojado:** `wetFloor` (en el sombreador de la calle) oscurece el albedo y suma el cielo con Fresnel.
    Cada luminaria deja una mancha alargada hacia la cámara (Blinn-Phong con el grano del asfalto, normalizado).
    Los charcos salen de un ruido, son casi espejo y tienen ondas de gotas cerca. El pasto no brilla.
  - **Paredes y suelo:** el suelo oscurece un 30 % y las paredes un 22 %.
  - **Parabrisas:** gotas que hacen de lente en post.js, sólo con la cámara del capó y en calidad alta.
  - **Costo** (`survey/lluvia.mjs`, 60 cuadros con `readPixels`, a 1100 × 640 y con la PC cargada): de día
    61,0 → 65,3 ms y de noche 54,6 → 62,2 ms. Son +4 a +8 ms, y la mayor parte de noche es la vuelta por
    las 24 luminarias del reflejo en cada píxel de calle.
- **Un `#define` pegado a un `}`.** Al anteponer `LAMP_GLSL` a un sombreador hay que cortar la línea: el
  sombreador de three empieza con `#define LAMBERT`, y una directiva del preprocesador que no arranca la línea
  no compila (`}#define LAMBERT`). El error sólo se ve al compilar, no en `node --check`.

### Tanda 6: la lluvia y la noche revisadas, pasto sobre el asfalto

Capturas en `survey/cache/muestra5/` (Escobar, -34.34962 -58.79316, rumbo 0): `escobar-noche-lluvia.jpg`,
`escobar-lluvia.jpg` y `escobar-noche-seco.jpg`.

#### Lecciones (tanda 6)

- **No se veía ni una gota de lluvia.**
  - **Qué pasaba:** en las capturas de la tanda 5 no había rayitas, ni de día ni de noche. La malla estaba
    visible, con 9000 instancias y los uniformes bien (lo comprobé con `INFO=` en `survey/lluvia.mjs`).
  - **Por qué:** el cuadrilátero se arma en el sombreador de vértices (de la cabeza a la cola de la gota, con el
    costado perpendicular). Con ese orden los triángulos quedan en sentido horario vistos de frente, y con el
    `FrontSide` de siempre three los descartaba todos.
  - **Qué se hizo:** `side: T.DoubleSide`. Ensanchar y subir el alfa (lo que probé en la tanda 5) no podía
    andar: no se dibujaba nada.
  - **Regla:** una malla armada en el sombreador que no aparece → probar `DoubleSide` antes que tocar colores.
- **Gotas prendidas por las luminarias.** De noche la gota tenía un color fijo muy oscuro. Ahora el sombreador
  de vértices suma la luz de las 24 luminarias cercanas (`lampPos`, con 1/(d²+6) y el color sodio o LED).
  Se ve el chaparrón en el cono de cada farol, como en las fotos.
- **Reflejo más fuerte y día más gris.**
  - El reflejo de las luminarias en el piso mojado subió ×3; casi no se notaba.
  - El cielo de noche con lluvia es gris anaranjado, más claro hacia el horizonte (`GLOW` por franja).
  - De día con lluvia: exposición ×1,12 (era ×1,3) y hemisferio ×1,5 (era ×1,7). La calle mojada salía
    igual de clara que la seca al sol; también se oscurece más el albedo mojado (45 %, 60 % en charcos).
- **Costo** (`survey/lluvia.mjs`, mediana de 4 × 60 cuadros, PC cargada): de día 48,4 → 52,7 ms y de noche
  56,4 → 59,9 ms. Las gotas iluminadas por 24 luminarias en el vértice no se notan aparte.
- **Placas de pasto sobre el asfalto** (escobar-gpu, abajo de la captura).
  - **Qué era:** `survey/rayo.mjs` dio una malla con `roadMat` (orden 1), color de vértice verde, 2 cm sobre
    el asfalto. Es la banquina de una calle de tierra (`B.verges` en world.js: fajas de 31 cm que siguen el
    terreno). En el cruce con la calle asfaltada pasaba por encima del asfalto, cortada en trozos de 6 m:
    de ahí los bordes dentados.
  - **Qué se hizo:** la banquina va en trozos de 1,5 m y se saltea el trozo que cae sobre otra calzada
    (`foreign(x, z, 0.3, seg)`, la misma prueba de la pintura). Aviso a mapa en AGENTES.md.
  - **Cómo se comprobó:** `escobar-noche-lluvia.jpg`: el asfalto del primer plano quedó limpio.
- **Vereda teñida por las ventanas: no la hice.** Saber qué ventana está prendida es un hash del sombreador de
  walls.js (por cara de pared y tramo de 9 m). La vereda es otra malla, con otro sombreador, y no sabe a qué
  pared mira. Haría falta repetir el hash en el procesador y pasar las ventanas prendidas como luces o como
  textura, y no sale fácil.

### Tanda 7: reflejos del piso mojado, gotas en el vidrio, faros

Capturas en `survey/cache/muestra5/`: `escobar-noche-lluvia.jpg`, `escobar-lluvia.jpg` y `escobar-faros.jpg`
(de noche, con dos autos de mentira de frente).

#### Lecciones (tanda 7)

- **Los círculos grises eran las gotas del parabrisas.**
  - **Qué pasaba:** la cámara de las capturas es la 1 (la del capó o de adentro), y con lluvia post.js le
    ponía gotas. Eran grandes (de 1/9 y 1/17 de la altura), repartidas parejo y oscurecidas un 25 %, así que se
    leían como burbujas flotando.
  - **Qué se hizo** (post.js, `lensDrops`):
    - tres capas de gotas chicas (de 2 a 13 píxeles a 640 de alto), más abajo que arriba;
    - cada gota muestra la imagen de lo que tiene detrás, achicada y dada vuelta (el cielo queda abajo en la
      gota), con el borde más oscuro y un brillo arriba;
    - limpiaparabrisas: un brazo que barre medio círculo cada 2,2 s y borra lo que toca; las gotas vuelven a caer
      de a poco y la pluma se ve como una franja oscura;
    - arriba de ~25 km/h el viento las arrastra hacia arriba y se van.
  - Siguen yendo sólo con la cámara 1. Las de afuera (seguimiento, panorámica, aérea) no tienen gotas.
- **El reflejo del piso mojado no se puede hacer sólo con luces.** Las manchas de las luminarias (`wetFloor`) no
  muestran las ventanas, los autos ni la casa de enfrente, que es lo que hace que una calle se lea mojada en
  las fotos.
  - **Qué se hizo:** reflejo en espacio de pantalla en el pase final de post.js, sólo con lluvia y calidad alta
    (`ssr` = `wet`).
    - Sólo en lo que mira para arriba (la normal sale de la profundidad) y no en el pasto.
    - El rayo reflejado avanza contra la profundidad en 20 pasos que crecen ×1,3, hasta ~150 m.
    - En los charcos (los mismos de `wetFloor`, por el mismo ruido en coordenadas de mundo) es la imagen
      nítida: un espejo de borde irregular.
    - En el resto del asfalto mojado es sólo lo brillante: el bloom, leído en 9 puntos sobre la vertical. Así
      cada luz sale como una raya estirada hacia la cámara.
  - **Costo** (`survey/lluvia.mjs`, PC cargada): de noche 47,2 → 49,1 ms y de día 52,8 → 54,1 ms, contando la
    lluvia entera. Entra holgado en los +5 ms.
  - **Trampa:** `dFdx` y `dFdy` de la posición tienen que calcularse fuera de cualquier rama que dependa del
    píxel. Van dentro de `if(ssr>0.)`, que es igual para toda la pantalla.
- **Cielo de noche con lluvia: mitad azul y mitad anaranjado.** Las nubes del HDR se pintan con `cloud`, que de
  noche es azul marino. Los claros entre nubes tomaban el gris anaranjado de `overcast`, y las nubes, el azul.
  Ahora `overcast` lleva también `cloud` a un gris anaranjado (`CLOUD_GLOW`) y el cielo sale parejo.
- **Faros del tránsito.** Los autos del tránsito tenían las ópticas prendidas, pero no iluminaban nada.
  - main.js (`nearCars`) junta los 8 más cercanos (frente, rumbo y altura de los faros) en `carLamp`.
  - El charco de luz va en `lampLight` (daylight.js): un cono de ~30°. La luz baja sube hacia el horizonte,
    así que cerca del auto el piso queda más oscuro.
  - El reflejo en lo mojado sale de `wetFloor`, como el de las luminarias.
  - El auto propio ya tenía su SpotLight. Su reflejo en lo mojado se va para adelante, lejos de la cámara (como en
    la realidad), así que no se suma.
  - **Cómo se comprobó:** `escobar-faros-lluvia.jpg`, con dos autos de mentira de frente
    (`EVAL="globalThis.__farosPrueba=[{x, y, z, h, len}]"` en `survey/lluvia.mjs`). Bajo el auto se ve el
    charco del faro y su reflejo estirado hacia la cámara.
  - **Pendiente:** el charco sale un poco fuerte y ancho (el piso se blanquea): bajar el 26 de `lampLight` y
    del reflejo a ~16.
- **El bulto blanco en el medio de la calle** (todas las capturas de ese punto de Escobar) es un auto
  estacionado (models.js `parkedMeshes`, puesto por barrio.js) en el medio de la calzada. Avisado a mapa y
  física en AGENTES.md.
- **La ortofoto estaba espejada norte-sur** (datos lo arregló en `groundTexture`). La curva de luminancia de la
  tanda 5 no depende de la orientación, y en `escobar-lluvia.jpg` el suelo no cambió de tono. Queda por mirar
  Mendoza.

## Autos de verdad: modelos CC-BY de Sketchfab (`models.js`)

- **Qué pasaba:** los autos armados por código (`vehicles.js`) seguían pareciendo de juguete. El usuario pidió modelos gratuitos con las ruedas separadas.
- **De dónde salen:**
  - `survey/sketchfab.mjs <uid> <nombre>` los baja con el token de la API, que está en `.env` (ignorado por git; no se copia a ningún lado).
  - Cada modelo queda en `survey/cache/sketchfab/<nombre>/` con su `credito.json`.
  - Se usan Gol, Renault 12, Hilux, 208 y Corolla, todos CC BY 4.0. La Kangoo se descartó (cáscara con una puerta abierta y texturas rotas) y el Fiat 128 también (sus 26 materiales vienen sin color).
  - Créditos: `public/autos/creditos.json` → `public/autos/creditos.html` (`survey/creditos-autos.mjs`), enlazados en el pie («Autos 3D (Sketchfab) · CC BY»). CC-BY obliga a nombrar autor, obra, licencia y enlace.
- **Preparación offline (`node survey/autos.mjs`):** deja `public/autos/<n>.glb` (hasta ~20 mil triángulos, para el auto propio) y `<n>-lod.glb` (~5 a 7 mil, para estacionados y tránsito), con gltf-transform y meshoptimizer.
  - **Trampa 1:** la Hilux (venida de Collada) y el 208 (facetado) traen una normal por cara. Con eso `weld` no une ningún vértice, meshopt no tiene aristas que colapsar y no bajaban de 16 mil. El lod se simplifica sin normales, y antes se juntan las mallas (`flatten` + `join`, porque la Hilux viene en cientos de mallas chicas). `models.js` rehace las normales con `toCreasedNormals` (pliegue de 35°).
  - **Trampa 2:** `dedup` junta materiales iguales. Los tres negros de la Hilux (chapa, cubiertas, burletes) quedaban en uno y no se podía pintar sólo la chapa. Ahora se deduplican accesores, mallas y texturas, pero no materiales.
- **Preparación al cargar (`models.js`, `prepare`):**
  - **Geometría:** una sola geometría por modelo, con el largo sobre z, la trompa a +z (`yaw` por modelo), el piso en 0, centrada y escalada al largo real.
  - **Piezas sueltas:** el Gol trae un plano suelto a 4 m. Con él la caja salía corrida y el auto quedaba atravesado, así que se descartan las piezas chicas que caen fuera de la caja de las grandes.
  - **Atlas y material:** las texturas van a un atlas de 2048 px (con una celda blanca para los materiales sin textura), así cada modelo es un solo draw call instanciado. Color base, aspereza y metal van por vértice.
- **Pintura por instancia (`tint`):** el shader pasa el texel a gris donde `tint = 1` y lo multiplica por el `setColorAt` de cada auto. Cada modelo marca su chapa de una de cuatro formas:
  - por nombre de material (Gol, Hilux, Corolla). Si la chapa trae textura, el color se escala por la luma media de la textura para que mande el de la instancia;
  - por el color dominante de la textura (208): el texel que más superficie cubre entre 0,5 y 1,1 m de alto. Se decide por mayoría de cuatro muestras por triángulo, porque en el lod los triángulos son grandes y el centro de la UV caía fuera de la isla de la pintura y dejaba manchas;
  - por zona de la UV (R12): su textura es una paleta, con una fila de muestras arriba y un degradé con la luz horneada abajo. Comparar contra un color dejaba parches triangulares oscuros en la chapa. `node survey/uvaltura.mjs archivo.glb` cruza la altura de cada triángulo con su UV, y pintando cada zona en la vitrina se vio que la chapa es el degradé grande, los vidrios la 4.ª muestra y los marcos la 3.ª (la primera prueba lo tenía al revés). La chapa va lisa, sin el degradé: la sombra la pone la luz;
  - **vidrios:** materiales transparentes o con «glass» o «window» en el nombre, más los vidrios dibujados en la textura (claros y azulados en el 208, la zona de la UV en el R12). Quedan opacos, oscuros y reflejantes; celestes de dibujito no parecían vidrio.
- **Ruedas:**
  - Se separan por componentes conectadas (vértices soldados por posición) que caen enteras en las cuatro esquinas de abajo: no pasan de 0,9 m, están contra un costado y lejos del medio a lo largo.
  - El Corolla las trae fundidas con la carrocería, así que se le ponen las de `vehicles.js` (`wheels` en `MODELS`).
  - El auto propio (`car.js`) hace girar y doblar las del Gol. Arranca con el sedán de código y cambia cuerpo, luces y ruedas en el lugar cuando llega el modelo; main.js recorre el mismo arreglo `wheels`.
  - Las ópticas traseras (rojo en la cola, atributo `lamp`) van a un material propio que main.js prende al frenar.
- **En el juego:**
  - `main.js` hace `await loadModels({ lod: true })` antes de armar el mundo.
  - Estacionados: `parkedMeshes` (barrio.js), con un `InstancedMesh` por modelo. El modelo sale del tipo (`modelFor`: hatch → Gol, 208; sedán → Corolla, R12; SUV → 208; camioneta → Hilux; viejo → R12) y de la posición, así que es determinista.
  - Tránsito: Gol, 208 y Corolla; el taxi y el colectivo siguen con `vehicles.js`.
- **Cómo se comprobó:**
  - `node survey/preparados.mjs frente|atras|lado [1]` (vitrina de `survey/vitrina/preparados.html`, con el lod si se pasa 1): cada modelo con un color de instancia y, atrás, el cuerpo con las ruedas sueltas.
  - `node survey/auto.mjs` en Escobar (-34.3496, -58.7932, rumbo 90): Gol amarillo y R12 y Corolla estacionados.
  - `npm test`.
- **Trampa de las capturas con varios agentes:** con cuatro agentes guardando archivos, vite recarga la página seguido y salía una captura sin estilos. `survey/auto.mjs` ahora espera a `__world` y `__ownModel`, marca la página y repite la captura si se recargó en el medio.
- **Segunda tanda: Uno, Ka, furgón, 504 y colectivo O 405.**
  - **Qué se sumó:** Fiat Uno, Ford Ka, un furgón chico, Peugeot 504 y el Mercedes O 405 urbano (blanco con franja). Ahora hay 10 modelos. `modelFor`: hatch → Gol, 208, Uno, Ka; viejo → R12, 504, Uno; van → furgón; bus → O 405. `traffic.js` usa el O 405 para el colectivo; `fleet.js` los toma por `modelFor`.
  - **Descartados:** la Amarok (salía lavada), el O 350 (es de larga distancia, no urbano) y otra Kangoo de 1997 (vidrios transparentes por todos lados).
  - **Texturas en webp:** `survey/autos.mjs` las pasa a webp con sharp (1024 px el completo, 512 el lod). Los archivos quedaron entre 91 KB y 2,4 MB.
  - **Uno, chapa gris sin pintar:** la votación del texel dominante elegía el gris de los paragolpes. `node survey/cajas.mjs` mostró que la chapa es el material llamado `material`, así que se pinta por nombre.
  - **Ka y colectivo con ruedas duplicadas:** traen las ruedas fundidas con la carrocería y no se separan. (Del Ka no era cierto: ver "Tanda 11".) Antes se les agregaban las de código encima: eran 8 ruedas. Ahora las de código van sólo si el modelo las pide (`wheels`, el Corolla). Si no, quedan las propias, quietas, que en estacionados y tránsito no se nota.
  - **Colectivo, ruedas:** las suyas miden 1 m de diámetro y la detección cortaba en 0,9 m de alto (`wheelTop: 1.15` para él). Se separan las cuatro con 5,85 m entre ejes, como el real.
  - **Colectivo, lod roto:** simplificado sin normales y con las mallas juntas, perdía los paneles de los costados (son láminas abiertas pegadas a las del interior) y se veían los asientos. Su lod va con normales y hasta 9 mil triángulos (15 mil salieron).
  - **Colectivo, color de línea:** la franja de abajo es roja sucia, con muchos tonos parecidos, y en la votación ganaba el blanco parejo de arriba. Con `paintColor` (sRGB dado a mano) y `paintTol: 0.2` se pinta la franja y el blanco queda blanco: en la vitrina con azul de instancia sale una línea azul y blanca.
  - **Vidrios del Ka:** las ópticas y molduras tenían «glass» en el nombre y salían negras: `notGlass: /light|trim/`.
  - **Luces de freno del tránsito:** el material del atlas suma una emisión roja en las ópticas traseras (`lamp`) multiplicada por un atributo por instancia `brake`. `brakeGeometry(model, n)` da la copia de la geometría con ese atributo (los estacionados comparten la otra y no lo tienen: WebGL da 0 en un atributo ausente).
  - **Cómo se comprobó:** `node survey/preparados.mjs <cam> <lod> <modelos> <sufijo>` (se agregó el filtro de modelos): `frente 1 gol,uno,ka,furgon,p504,r12` y `lado 1 o405`. Captura en Escobar con el Gol propio y estacionados variados; `npm test` 79/79.
- **Faros y noche (`NIGHT` de `models.js`):**
  - **Qué hace:** un solo uniforme compartido por todos los materiales de modelos. Con `NIGHT.value = 1`, los faros delanteros (atributo `head`) brillan blanco cálido y las ópticas traseras (`lamp`) quedan a media luz; al frenar (`brake`) se prenden del todo.
  - **Qué es faro:** triángulos de la trompa (los últimos 0,35 m) entre 0,4 y 1,05 m de alto, que no sean chapa, y que cumplan una de tres condiciones:
    - el material se llama luz o faro (el `frontLight` del 504);
    - son una tapa transparente (el Gol las trae oscuras y salían como vidrio negro);
    - son muy claros y casi sin color (más de 0,85, mínimo de 0,6).
  - **Trampas:**
    - Con el corte de color de antes (sólo mínimo 0,45 y poca saturación) la Hilux no prendía su faro amarillento (0,93; 0,91; 0,67).
    - Al aflojar la saturación se prendía entero el paragolpes cromado (0,75); por eso el piso de claridad de 0,85.
  - **Cómo se comprobó:** vitrina de noche, `node survey/preparados.mjs frente 1 "" -noche 1` (y `atras`): se prenden los faros de los 10 y las ópticas traseras rojas.
- **Garaje (tecla G, `car.js`):**
  - **Qué hace:** cambia el auto propio en el lugar por el siguiente de `GARAGE` (los que tienen ruedas que giran: separadas del modelo o puestas por código). Lo elegido se guarda en `localStorage` (`auto` = `modelo:color`).
  - **Cómo cambia:** `choose()` saca las piezas anteriores (cuerpo, ópticas y pivotes) y libera sus geometrías, que son copias propias. El material del atlas no se libera, porque lo comparten los estacionados. Las ruedas se reemplazan dentro del mismo arreglo `wheels` que recorre main.js.
  - **Pedidos encimados:** si se aprieta G dos veces antes de que baje el primero, gana el último pedido (`ticket`).
  - **Cómo se comprobó:** `node survey/auto.mjs nombre lat lon rumbo <veces G>`. Con 2 sale un R12 celeste y con 5 una Hilux gris, cada uno con patente, ópticas y sombra a su medida.
- **Pendiente:** un Cronos u Onix livianos (los de Sketchfab tienen entre 300 y 575 mil triángulos y no hay Cronos), girar las ruedas de los modelos que las tienen fundidas. Los camiones se hicieron por código (ver "Camiones"). Camiones probados y descartados: el Ford Cargo de Sketchfab (cabina buena, pero sin texturas, todo blanco y sin caja), un recolector de dibujito con un cartel de marca inventada, dos camiones de caja de caricatura y uno japonés realista con texto en japonés en la caja (quedan en `survey/cache/sketchfab/`: `cargo`, `recolector*`, `caja1..3`). Para el Cargo haría falta pintar por zonas a mano (cabina, vidrio, chasis, cubiertas) y armarle la caja por código.

### Motos (`motos.js`)

- **Qué pasaba:** el tránsito no tenía motos de verdad (fleet.js dibujaba una caja provisoria para el tipo `moto`).
- **Qué hay:** cinco tipos — `wave` (Honda Wave 110 moderna: el modelo es la Supra X 125, la misma moto en Indonesia), `cub` (Honda Super Cub C70, la vieja, con canasto), `titan` (Honda CG Titan 160), `fz` (Yamaha FZ16) y `scooter` — con cuatro variantes cada uno: con el piloto, de reparto (caja térmica armada por código), con acompañante y sola (estacionada). Cada variante es una geometría con un atlas (moto + piloto + acompañante, 2 × 2 celdas de 1024) y un draw call instanciado; lod de 4,5 a 5,7 mil triángulos con la gente (moto ~2,5 mil, piloto ~2 mil).
  - **Color:** un solo `setColorAt` por moto. `tint` 1 es la chapa (como en los autos), 2 el casco y 3 la caja de reparto: el shader elige el casco y la caja de dos paletas (negro, blanco, rojo, azul, gris, amarillo; rojo, naranja, fucsia, amarillo, verde, negro, azul, sin logos) con un hash del color de la instancia.
  - **Ropa:** la campera del piloto (celda 1 del atlas: `prepare` arma las celdas en el orden de las mallas del glb) va teñida: `tint` 4 torso y brazos (paleta `CLOTH`: cuero negro, azul, bordó, gris, oliva, rojo, blanco, azul claro), 5 antebrazos (piel si esa ropa es de manga corta, `SHORT`: remera) y 6 el chaleco de los de reparto (torso del color de la caja). Como la campera es de cuero negro, el color del vértice la aclara (0,55 / luminancia media de su celda) antes de multiplicar por la paleta.
  - **Luces:** las de models.js (`lamp`, `head`, `NIGHT`, `brake` por instancia). Las variantes traen `full` y `material` puestos, así `fullGeometry`, `brakeGeometry` y `modelMaterial` de models.js las tratan como a un auto.
- **Uso:** `await loadMotos()` (main.js, junto con `loadModels`); `motoFor(seed)` da el modelo del tránsito (determinista: 3 de 10 Wave, 1 Cub, 3 Titan, 1 FZ, 2 scooters; 1 de cada 5 de reparto y 1 de cada 7 con acompañante) y fleet.js `look()` lo usa para el tipo `moto` (la caja queda mientras no cargan). Largo 1,8 a 2,03 m y ancho 0,7 a 0,87 m en `model.L`/`model.W`, que `add` devuelve para el choque. `parkedMotos([{P, fx, fz, seed, color}])` da un `InstancedMesh` por tipo de motos solas apoyadas en la pata de costado (10° hacia su izquierda): sin `color`, rojo, negro, azul, blanco o gris según `seed`. barrio.js lo llama (edición chica del agente "motos", con "mapa" en pausa): en parte de los lugares de estacionamiento sin auto (10 de cada 100, 30 frente a los locales, o sea casas sobre la línea municipal), de 1 a 3 motos de culata contra el cordón, en diagonal (30°) hacia la mano, con su cápsula de choque de 0,35 m; frente a los locales, a veces otra en la vereda. `lod()` las apaga a más de 90 m (no tienen caja lejana). En los barrios populares (villa.js `villaStreet`, con la lista `motos` que le pasa barrio.js en el ctx) cada ~7 m, en la mitad de los lugares, 1 o 2 de trompa a la casa, con la rueda a 10 cm de la pared. Frente a los kioscos (plaza.js `kiosks` devuelve `placed.motos`; world.js las agrega al grupo de la tesela con `userData.shared` para que `destroy` no libere la geometría compartida): en tres de cada cuatro, de 1 a 3 en la vereda a 1,1 m del cordón, al costado de la heladera, de culata a la calle. Chocan como dos postes de 0,35 m a ±0,45 m del centro (`postGrid` de la tesela, la cápsula de 1,2 m de barrio.js) y `cull` las apaga a más de 90 m (`userData.cull` y `far`, lo que ya hacía con las instancias repartidas por zonas).
- **Preparación offline:** `node survey/motos-preparar.mjs [nombres]` deja `public/motos/<n>.glb` (~10 mil) y `<n>-lod.glb` (~2,5 mil), texturas webp, y suma los créditos a `public/autos/creditos.json` (regenera `creditos.html`).
- **Cómo se comprobó:** vitrina `survey/vitrina/motos.html` con `node survey/motos.mjs preparadas <nombre> tres|cerca|frente|faros|atras [noche]` (adelante cada tipo con piloto, reparto y acompañante; atrás estacionadas) y `node survey/motos-juego.mjs <nombre> lat lon [s]` (auto propio detrás de la moto del tránsito más cercana; en Escobar, -34.355689 -58.793204: 3 motos de 23 vehículos; con un nombre que empieza con `estac`, la estacionada más cercana vista desde 5 m: en Escobar centro, -34.3496 -58.7932, 181 estacionadas en lo cargado). Con `PUERTO=5197` y el servidor sin recarga (`npx vite --config survey/vite-medir.config.mjs`): con el de 5194 la página se recargaba en el medio y la captura no salía; con SwiftShader la captura del juego tarda más de 30 s (timeout de 180 s). `npm test` 189/189.
- **Modelos probados** (todos CC BY, en `survey/cache/sketchfab/<n>/`, vistos crudos con `node survey/motos.mjs crudas <nombre> "a,b" lado|frente|tres [motos]`):
  - **Descartados:** `moto125` (naked tipo YBR, muy linda, pero viene de Collada con cada cara suelta: weld no une nada y meshopt no la baja de 35 mil triángulos ni con error 0,06; la reemplazó la FZ16), `moto001` (chopper), `motodelivery` (de caricatura, tela africana en la caja), `motociclista` y `motociclista2` (de newArteest: en pose T, sin huesos, mono de carrera), `motoconpiloto` (chopper con piloto amarillo liso), `biker990` (caricatura), `scooterrider` (monopatín), `scooter2` (sobre una tarima con cartel), `scooter3` (monopatín eléctrico), `pv50` (mini moto), `bros` y `rx115` (enduro y moto vieja, poco típicas).
- **Lecciones:**
  - **Pisos y cajas sueltas.** Qué pasaba: la vitrina de `moto125` salía negra y la FZ16 se veía como un cubo. Por qué: un plano «ground» de 29 km y una caja de 12 triángulos (material `Root`) que envuelve todo. Qué se hizo: fuera las primitivas planas o de ≤ 12 triángulos mucho más grandes que la mediana y las de material ground/floor/shadow (`clean` en el script). Cómo se comprobó: vitrina de crudas.
  - **Sentar a un motociclista con huesos sin conocer los ejes del rig.** Qué pasaba: no hay motociclistas sentados realistas con licencia libre; `biker80` (casco integral, campera, jean, botas) está en pose T con huesos de Character Creator. Qué se hizo: cada rotación de la pose es en ejes del mundo alrededor de la articulación ya movida (`M = T(p)·R·T(-p)`, acumulada en el hueso y todos sus hijos) y se hornea `v = Σ w_j·M_j·(W_j·IBM_j)·v`; así no importan los ejes locales de cada hueso. Después se sacan piel, morfos y animaciones y queda una malla quieta. Cómo se comprobó: vitrina `cerca`: sentado con las manos en el manubrio.
  - **El piloto quedaba de costado.** Qué pasaba: con los codos afuera el piloto sentado es más ancho que largo y `prepare` (que acuesta el largo sobre z) lo giraba 90°. Qué se hizo: `yaw: -90` cuando x > z, que deshace ese giro. Cómo se comprobó: vitrina `frente`.
  - **Casco.** Qué pasaba: cortar por altura (los 0,27 m de arriba) pintaba parches blancos en los hombros y dejaba bordes serruchados (triángulos grandes en el lod). Qué se hizo: el casco tiene su propia textura, así que es la celda del atlas de `prepare` con los triángulos más altos (la grilla sale de la celda blanca, que sigue a la última textura); la visera es lo de cara adelante en la franja de los ojos. Cómo se comprobó: vitrina de día (cascos negros, blancos, azules, con visera oscura).
  - **Visera «murciélago».** Qué pasaba: en los cascos claros la visera (triángulos del casco de cara adelante y a la altura de los ojos) era un dibujo negro serruchado. Por qué: en el lod los triángulos del casco son grandes y la franja corta por triángulos enteros. Descartado: marcar por vértice (queda un degradé sucio). Qué se hizo: todo el casco es del color de la paleta (más brillante: rugosidad 0,16) y la visera es una pieza aparte, un gajo de elipsoide oscuro y liso con el centro y los radios de la caja del casco (3 % más grande), de -58° a 58° alrededor y de -16° a 24° de alto (`visor`). Cómo se comprobó: vitrina `cerca`: vidrio oscuro parejo en cascos blancos, negros y azules.
  - **Esquirlas sobre las motos.** Qué pasaba: en la vitrina flotaban pedazos negros y amarillos sobre la Titan y la FZ16 estacionadas. Por qué: eran los espejos en el lod: meshopt se come los vástagos finos y deja las cabezas sueltas (o unidas sólo por astillas de alto casi nulo). Qué se hizo (`islands` en `motos-preparar.mjs`, sólo en los lod muy reducidos): antes de simplificar, fuera las islas chicas enteras por encima del 88 % del alto (las cabezas de los espejos); después, fuera las islas de menos de 60 triángulos que no tocan la caja de ninguna isla grande, sin contar las astillas (alto < 3 % del lado mayor) como unión. Descartado: sacar todas las islas de menos de 24 triángulos (la FZ16 conservaba las carcasas, que tocan la caja del manubrio, y el scooter, que casi no se reduce, perdía piezas: por eso sólo si el original tiene más de 4 veces los triángulos pedidos). Cómo se comprobó: vitrina `estac` (la fila de estacionadas de cerca), con el lod y con los completos (`lod=0`) para saber qué pieza era cada esquirla.
  - **Hash de la ropa.** Qué pasaba: casi todos los pilotos salían con campera negra. Por qué: el color de la instancia está en lineal; en los colores oscuros (rojo 0x9a1c1c = 0,33; 0,01; 0,01) una suma como `r·97 + g·57 + b·31` cae casi siempre en el mismo índice. Qué se hizo: para la ropa, `fract(sin(dot(ic, …)) · 43758)`. Cómo se comprobó: vitrina `cerca` con nueve colores: camperas bordó, azules, oliva de manga corta, chalecos del color de la caja.
  - **Faros.** Qué pasaba: la regla de los autos (trompa entre 0,4 y 1,05 m, claro) no prendía ninguno o prendía el guardabarros. Por qué: en una moto el faro está a ~1 m, chico, en el medio; en la Cub y el scooter va en el manubrio, medio metro detrás de la punta, y es oscuro en la textura. Qué se hizo: `headlight` con caja por modelo (`head: [alto mín, máx, distancia desde la punta]`, de cara adelante, a < 0,13 m del medio, sin chapa); la Titan usa la regla con brillo. Cómo se comprobó: vitrina `faros` de noche: se prenden los cuatro.
  - **Pintura.** Qué pasaba: el scooter quedaba rojo con cualquier color y la Cub azul tenía manchas rojas. Por qué: brillo y suciedad horneados reparten la chapa en muchos tonos y en la votación ganaba otro texel. Qué se hizo: scooter con `paintColor` y `paintTol: 0,25`; Cub con `paintTol: 0,18`; FZ16 por nombre (`BodyPaint`, `RedPaint`) y `LogoYamaha` en negro (sin marcas). Cómo se comprobó: vitrina de día con seis colores.
  - **Orientación.** La Cub, la Titan y el scooter vienen con la trompa a +z (`yaw: 0`); la Supra y la FZ16 al revés (`yaw: 180`). Desde la vitrina de frente cuesta saber qué lado se ve (la Cub tiene una chapa adelante): se decidió con la vista de costado (`cerca`). La FZ16 estuvo tres tandas al revés sin que se notara (es casi simétrica de lejos): se vio al buscar sus puños, que caían en la mitad de atrás; el `head` que tenía prendía la luz de atrás. Para ubicar algo en una moto, mejor medir los vértices por franjas (ancho por altura) que mirar la foto.
  - **Manos en el manubrio.** Qué pasaba: las manos quedaban abiertas en el aire, a la altura del pecho, con las palmas afuera: un solo piloto con los brazos en una pose fija para las cinco motos. Qué se hizo: un piloto por tipo (`public/motos/piloto-<tipo>.glb`; motos.js carga el suyo). `motos-preparar.mjs` busca los puños en el lod de esa moto (`gripsOf`: la franja de 5 cm más ancha entre 0,12 y 0,33 m sobre el asiento, adelante del medio; la punta de cada lado 7 cm hacia adentro, espejada desde la más ancha porque en el lod de la Cub se pierde una), inclina el torso de a 2° (hasta 24°) mientras la muñeca no llegue, y hace IK de dos huesos con un polo hacia afuera y abajo (codos abiertos); la mano sigue al antebrazo con la palma hacia abajo y los dedos se cierran (55°/70°/45° por falange, el pulgar 25° alrededor del puño). Descartado: buscar lo más ancho de toda la trompa (en el scooter ganaban los espejos, en la Cub el canasto, en la FZ16 el motor) y la pose fija de brazos (de 4 a 20 cm cortos según la moto). Cómo se comprobó: el script imprime los puños y lo que falta (`no llega`): queda en 0; vitrina `cerca`.
  - **La Cub quedaba 7 cm corta.** Qué pasaba: con el torso inclinado al tope (24°) el piloto agarraba la punta del puño: el manubrio de la Cub está bajo y adelante. Descartado: estirar más el brazo o inclinar más (se ve forzado). Qué se hizo: el `seat` de la Cub pasa de -0,2 a -0,12 (la cadera 8 cm adelante; el asiento llega hasta z ≈ 0, adelante está el hueco del pasaje, medido con el alto máximo por franja de 5 cm en |x| < 0,12 m); el acompañante va 0,34 m detrás del `seat` y se corre con él. Cómo se comprobó: «inclinado 22°», «no llega 0,005 m» (dentro de los 7 cm hacia adentro del puño) y vitrina `cerca`.
  - **Acompañante.** Qué pasaba: con los brazos al frente parecía manejar él. Qué se hizo: el mismo IK con las manos a los costados de la cintura del piloto (±0,16 m, 0,27 m adelante de su cadera) y los dedos a medio cerrar. Cómo se comprobó: vitrina `dos` (de atrás y arriba, la fila con acompañante).
  - **El manubrio de la Cub se borraba.** Qué pasaba: con los piloto-<tipo>, el de la Cub agarraba el aire. Por qué: la regla de los espejos (fuera las islas chicas por encima del 88 % del alto) se llevaba el manubrio de la Cub, que es lo más alto de la moto. Qué se hizo: fuera sólo las islas que no cruzan el medio de la moto y que empiezan por encima del manubrio (lo más alto de las islas que sí lo cruzan). Cómo se comprobó: el script imprime «manubrio a 0,87/0,97/0,82 del alto» (FZ16, Cub, Titan) y los anchos por franja de la Cub vuelven a llegar a 0,33 m a 1,0 m de alto.
  - **Espinas rojas en la Cub.** Qué pasaba: de cerca, triángulos rojos salían como espinas del guardabarros y el escudo, y una punta bajo el motor. Por qué: la simplificación, no el modelo ni el atlas (con `lod=0` no aparecen): la Cub viene de 57.704 triángulos y para llegar a 2500 meshopt tiene que aceptar un error del 1,6 %. Descartado: `lockBorder` (52 triángulos fuera de la superficie en vez de 16). Qué se hizo: `lod: 3500` en la Cub (error 0,8 %; 3405 triángulos). Cómo se comprobó: midiendo cuántos triángulos del lod se separan más de 3 cm de la superficie del glb completo (16 → 0) y vitrina `cerca` con `lod` 0 y 1.
  - **Wave moderna.** No hay una Wave 110 con licencia libre en Sketchfab («honda wave» no encuentra nada descargable); la Supra X 125 (iwak.rebus, CC BY, 12.565 triángulos) es la misma moto con otro nombre en Indonesia. Viene al revés (`yaw: 180`) y con calcomanías; queda en 2662 triángulos sin espinas.
- **Pendiente:** una caja lejana para las estacionadas (hoy se apagan a 90 m); otra malla de piloto (la ropa cambia de color, no de forma: no hay buzo con capucha ni mochila).
- **Capturas en el juego** (`survey/motos-juego.mjs estac…`): con el nombre terminado en `-atras` el auto se pone detrás de la moto: las de los barrios populares tienen la trompa contra la casa y desde adelante la cámara quedaba adentro. Villa del Parque (Luján, -34.5666622 -59.0791531): 60 motos; la villa 1534 de Escobar (-34.347760 -58.814792): 46.

## Manejo y tránsito (`physics.js`, `city.js`, `fleet.js`)

El auto propio pasó de un modelo "cinemático con límite de agarre" a uno dinámico de dos ejes, y las calles alrededor del auto tienen tránsito. Pruebas: `npm test` (`physics.test.js`, `city.test.js`), `node survey/manejo.mjs` (telemetría sin navegador), `node survey/transito-sim.mjs [s] [autos]` (tránsito en una cuadrícula sin navegador) y, con el servidor, `node survey/manejo-web.mjs`, `survey/vereda.mjs`, `survey/choque.mjs` y `survey/transito.mjs`.

**Números del auto (normal), antes → después** (`survey/manejo.mjs`):

| Prueba | Antes | Ahora | Referencia |
|---|---|---|---|
| 0-100 km/h | 8,7 s | 11,0 s (3.ª marcha) | sedán 1.6 de calle: 11-13 s |
| Final | 166 km/h | 189 km/h | |
| 100-0 asfalto | 42,8 m | 41,5 m (2,97 s, ABS) | ~40 m |
| 100-0 tierra | 53,0 m | 60,8 m | |
| A fondo a 30 / 50 / 100 km/h | 0,85 g, radio 8,3 m a 30 | 0,72 / 0,68 / 0,71 g, radio 10 m a 30 y 29 m a 50 | sin cruzarse a velocidad urbana |
| Freno de mano a 50 km/h, 1 s doblando | 45°, sin cruzarse | 107°, derrapa (deslizamiento 12 m/s) | |
| A fondo a 40 km/h, 2 s: deriva asfalto / tierra (`survey/superficie.mjs`) | 4° / 2° (en tierra "araba") | 4° / 9° (deslizamiento 1,0 / 2,7 m/s) | en ripio la cola se abre |
| Fin del trompo con freno de mano | golpe de 6-8,5 g | menos de 1,5 g mientras anda | |

- **Modelo.** Bicicleta de dos ejes con fuerza lateral tipo Pacejka (`-agarre·sin(C·atan(B·α))`) por eje, con carga que se pasa adelante al frenar y afuera al doblar (y menos agarre por kg cuanto más cargada la rueda), elipse de fricción entre frenar/acelerar y doblar, motor con tabla de par (150 Nm a 4250 rpm), embrague que patina al arrancar, caja automática con tiempo de cambio, inercia de lo que gira sumada a la masa al acelerar, ABS, rodadura y aire. La carrocería va sobre cuatro resortes (`suspend`): cabecea, se ladea y rebota; el piso de cada rueda sale de `ground.js` y de los lomos.
- **Integrar en ejes del mundo.** Qué pasaba: con las velocidades en ejes del auto y los términos de giro a mano el auto ganaba o perdía velocidad al doblar en redondo. Por qué: los términos de marco giratorio estaban con el signo de la convención del juego (rumbo `h` con adelante = (sin h, −cos h)) cambiado. Qué se hizo: las fuerzas se calculan en ejes del auto y se suman a `vx`, `vz` del mundo; después gira `h`. Cómo se comprobó: a fondo en círculo durante 120 s sin acelerar la velocidad no cambia más de lo que frena la cubierta (`physics.test.js`, "teclas al azar" sin NaN).
- **Ángulo de deriva a baja velocidad.** Qué pasaba: parado con el volante girado, el auto vibraba o se movía de costado. Por qué: `α = atan(v_lat / v_long)` divide por casi cero. Qué se hizo: se mide con un piso de 3 m/s en el denominador y la fuerza lateral de cada eje se recorta a la que frena la velocidad de costado en un paso (`|v_lat|·m·0,5/dt`); por debajo de 6 m/s hay dos subpasos. Cómo se comprobó: prueba "quieto con el volante no se mueve" y paso de 0,09 s estable.
- **Volante según la velocidad.** El ángulo máximo es el que da el giro con el subviraje propio del auto a 0,7 g: `min(0,5 rad, (L/u² + 0,0018)·0,7·g)`. Así a fondo nunca pide más que la cubierta (no se cruza doblando a 50 km/h) y a 20 km/h dobla en 5 m de radio.
- **Freno de mano.** Antes "frena, no cruza"; ahora traba las de atrás con roce de deslizamiento (0,85 del agarre) y deja la mitad de la fuerza lateral: derecho frena a ~0,3 g sin desviarse (rumbo < 0,05 rad en 1 s) y doblando cruza la cola. Es lo que hace uno de verdad.
- **Marcha atrás.** Qué pasaba: en reversa llegaba a 59 km/h. Por qué: el corte de 6800 rpm con la relación de reversa. Qué se hizo: corte a 4000 rpm en reversa (~35 km/h). Cómo se comprobó: `physics.test.js` ("acelera, frena y da marcha atrás").
- **Cordones.** Qué pasaba: el auto subía a la vereda como por una rampa, sin perder nada. Qué se hizo: cuando el piso bajo una rueda sube más de 4 cm de un cuadro al otro (`main.js`), un impulso en esa rueda (`curbHit`) en la dirección normal al cordón (estimada con un anillo de 8 muestras de `world.curb`) saca 12-30 % de la velocidad contra el cordón y hace girar el auto hacia ese lado; la rueda sube con la suspensión. Cómo se comprobó: `physics.test.js` (pérdida en las cuatro ruedas, giro hacia el lado de la rueda) y `survey/vereda.mjs` en Escobar: sobre un cordón de 0,15 m la carrocería sube 0,12 m con 0,096 rad de rolido mientras están arriba las dos de un lado.
- **Pruebas en el navegador con tiempo de juego.** Qué pasaba: `survey/vereda.mjs` medía el auto quieto (postura 0) aunque había apretado W. Por qué: con SwiftShader el juego va a pocos cuadros por segundo y cada cuadro avanza como mucho 0,09 s: 3 s reales eran menos de 1 s de juego. Qué se hizo: `main.js` suma el tiempo del juego en `globalThis.__time` y las pruebas esperan eso (`gameWait`). Además, la primera W de una página recién cargada a veces se pierde: las pruebas la aprietan de nuevo.
- **Tierra y ripio derrapan más que el asfalto.** Qué pasaba: en tierra el auto doblaba "en riel" y hasta menos cruzado que en asfalto (deriva 2° contra 4°). Por qué: la tierra sólo bajaba el agarre (0,65 contra 1,05), con la misma rigidez de la cubierta (B): la fuerza llegaba a su tope con el mismo ángulo y el auto subviraba parejo. En suelo suelto la cubierta llega a su máximo con mucho más ángulo de deriva y atrás más que adelante (la piedra suelta rueda bajo la goma). Qué se hizo: en tierra B se multiplica por 0,6 adelante y 0,42 atrás (`SEDAN.dirtBf`, `dirtBr`), así el eje de atrás se abre primero. En asfalto no cambia nada. Cómo se comprobó: `survey/superficie.mjs` (tabla de arriba) y `physics.test.js` ("en tierra anda más cruzado", deriva en tierra más de 1,8 veces la del asfalto). No hay lluvia en el juego: no hay piso mojado.
- **El trompo terminaba con un golpe.** Qué pasaba: al medir el freno de mano aparecían aceleraciones de 6-8,5 g al final de cada trompo. Por qué: las dos reglas que paran el auto ("al cambiar de sentido con freno, a cero" y "frenado y casi parado, los frenos lo sostienen") miraban sólo la velocidad hacia adelante; con el auto cruzado esa velocidad pasa por cero aunque se mueva a 15 km/h de costado, y la segunda le sacaba la de costado a 20/s. Qué se hizo: no actúan si va de costado a más de 1 m/s o gira a más de 0,5 rad/s. Cómo se comprobó: `physics.test.js` ("el trompo termina sin golpes", menos de 1,5 g mientras anda a más de 1 m/s, en asfalto y tierra); el freno de mano a 50 km/h sigue en 107°.
- **Aparecer sobre un estacionado.** Qué pasaba: en Escobar (-34.3496, -58.7932, rumbo 90) el auto propio aparecía encima de un auto estacionado. Por qué: el lugar de aparición es la punta del tramo de calle más cercano, sin mirar lo sólido; ahí la calle tiene autos estacionados contra el cordón. Qué se hizo: `settle` en `main.js` (después de `reset` y al cambiar el rumbo por URL) lo pone en el medio de su carril (en doble mano a un cuarto del ancho; en mano única a 1,8 m del borde derecho) y, si toca algo de `world.obstacles` (`collide.contact`), lo prueba 2, 4, ... hasta 40 m adelante y atrás por el mismo tramo. Cómo se comprobó: `node survey/auto.mjs aparicion -34.3496 -58.7932 90`: el Gol queda en el medio de la calle (corrido ~4 m, en -34.34962, -58.79316) con el R12 estacionado al lado contra el cordón, sin tocarlo.
- **Pruebas en el navegador con otros agentes trabajando.** Qué pasaba: las capturas fallaban a la mitad o medían cualquier cosa: cada archivo que guarda otro agente hace que vite recargue la página y `__time` vuelve a 0. Qué se hizo: `survey/juego.mjs` (`listo`, `gameWait`, `intentos`): marca la página al estar lista (`__marca`), toda espera de tiempo de juego tira `Recarga` si la marca se perdió, y `intentos` vuelve a empezar la prueba (hasta 6 veces) soltando las teclas. Lo usan `transito.mjs`, `vereda.mjs` y `choque.mjs`. Ojo: mientras uno mismo edita los `.js` del juego pasa lo mismo; correr las capturas cuando se terminó de editar.
- **Choques entre autos.** `collide.crash` es un choque de dos cuerpos con masa e inercia de guiñada: se separan según las masas y se cambian un impulso en el punto de contacto con rebote 0,15 y roce entre chapas, así un golpe en la puerta hace girar a los dos. Lo usa `city.collide(p)` en cada paso de 1/120 s del auto propio.

**Tránsito** (`city.js` la lógica, sin three.js, se prueba en node; `fleet.js` lo visual):

- **De dónde sale.** Un grafo con los tramos de calle de las teselas cargadas (motorway a minor; nudos donde las puntas coinciden a medio metro). Aparecen a 60-260 m del auto (fuera de lo que ve la cámara si están a menos de 160 m), uno cada ~70 m de calle cerca hasta 28 (16 en calidad baja), más colectivos en las avenidas; se van a más de 330 m. En las esquinas eligen salida sin contramano ni vuelta en U, prefiriendo seguir derecho y las calles grandes; en el borde de una tesela siguen por el tramo de la vecina que esté alineado. La 9 de Julio relevada tiene su propio tránsito (`traffic.js`) y se saltea.
- **Por su mano.** Carril a la derecha del eje (en las de mano única, a lo ancho), con la cantidad de carriles de OSM o por el ancho. Para doblar se cambia al carril de ese lado.
- **Doblar sin meterse en la otra mano.** Qué pasaba: en la cuadrícula de prueba los autos que doblaban quedaban del lado izquierdo de la calle nueva 15 m después. Por qué: el recorrido iba por el carril hasta el nudo y de ahí volvía al comienzo del carril nuevo (los carriles corridos del eje no se juntan en el nudo), así que el punto que sigue el volante saltaba y el auto doblaba tarde y abierto; además, al cortar la esquina, la proyección sobre el tramo viejo dejaba de avanzar y el auto daba vueltas alrededor de un punto fijo. Qué se hizo: el carril de llegada termina y el de salida empieza donde se cruzan las dos líneas de carril (`corner`) y se pasa al tramo nuevo cuando el auto ya está más cerca de él que del viejo. Cómo se comprobó: `survey/vuelta-sim.mjs` (a la derecha queda a 1,5 m de su lado, antes cruzaba a -0,2) y `survey/transito-sim.mjs 90 30`: 0 del lado equivocado y 0 toques en 90 s (antes 588 cuadros con autos tocándose a los 40 s).
- **Seguir al de adelante y frenar.** Modelo IDM (aceleración 1,7, frenada cómoda 2,4 m/s², 2,2 m de separación, 1,3 s de seguimiento) con lo que hay en el camino por delante: autos del tránsito, el auto propio, la línea del semáforo en rojo o amarillo (si se puede parar), la de una esquina donde hay que ceder, el fin del recorrido y los lomos (a 15 km/h encima). La distancia es de paragolpe a paragolpe. El IDM sólo se arrima a la separación mínima sin terminar de parar (se quedaba a 0,1-0,2 m/s): cerca de la línea frena firme. En curvas, la velocidad que da 3 m/s² de aceleración lateral.
- **Esquinas sin semáforo.** Cede el de la calle más chica; entre iguales, el que tiene al otro a su derecha. Nadie entra si hay alguien adentro del cruce, y todos ceden al auto propio si llega en menos de 4 s. Para que cuatro no se traben, después de esperar 4-8 s pasa igual si el cruce está vacío.
- **Estacionados.** Cada carril tiene un corrimiento cada 3 m: si el auto (cápsula de 4,6 m con 0,95 de radio, 1,3 los anchos como el colectivo) toca algo de `world.obstacles` en su carril, se corre hacia el medio (en doble mano hasta 0,6 m pasada la línea del medio); si no hay lugar, para antes. Qué pasaba: el auto rozaba el estacionado. Por qué: el volante sigue un punto 5-16 m adelante y corta camino, así que volvía a su carril antes de terminar de pasar; y un colectivo es más ancho que el auto de la prueba. Qué se hizo: el corrimiento se mantiene 6 m antes y después de lo que lo pide, y hay un perfil aparte para los anchos. Cómo se comprobó: `city.test.js` ("esquiva los estacionados") y `survey/estacionados-sim.mjs`.
- **Choques.** El auto propio los choca con `collide.crash` (masas: 1050 kg un hatch, 12 t un colectivo). Con un golpe de más de 0,8 m/s el del tránsito queda patinando con las ruedas trabadas, se para 2,5-5,5 s y vuelve a su carril (si quedó al revés en una de doble mano, por la otra mano; en una de mano única, se lo saca cuando no se ve).
- **Lo visual, para cambiar modelos.** `fleet.js` tiene un `InstancedMesh` por modelo con el color de cada auto en `setColorAt`; `look()` es lo único que elige geometría y material: los modelos livianos de `models.js` (`modelFor`: Gol, 208, Uno, Ka, Corolla, R12, 504, Hilux, el furgón y el colectivo O 405) y, para el taxi (o si los modelos no cargaron), `vehicles.js`. City sólo llama `add` (que devuelve el largo y ancho del modelo, con los que choca: el O 405 mide 11,6 m y es "ancho", con su propio corrimiento para esquivar), `set`, `remove` y `flush`. Las instancias van con `frustumCulled = false` porque la esfera que abarca las instancias de three.js no se recalcula sola al moverlas. Los colectivos llevan los colores de las líneas porteñas (rojo, azul, verde, amarillo, bordó) en la franja de abajo.
- **Luces de freno.** Cada grupo de un modelo usa `brakeGeometry(model, capacidad)` (una copia de la geometría con el atributo por instancia `brake`, porque la de `fullGeometry` la comparten los estacionados) girada π como antes. `set` cambia `brake` sólo si cambió y `flush` sube el atributo sólo en los grupos con algún cambio: con 28 autos se sube casi nunca más de un grupo por cuadro.
- **Luces de giro.** No están en el material de los modelos (es de `models.js`): `fleet.js` tiene un `InstancedMesh` aparte de cajitas ámbar, dos por auto (punta delantera y trasera del lado que dobla, con el largo y ancho del modelo); `set(..., blink)` las pone o las esconde con escala 0. El titileo (1,4 por segundo, cada auto desfasado) lo da `city.draw`. Se prenden 35 m antes de doblar y hasta 1,2 s después, durante un cambio de carril y en la parada del colectivo.
- **Pasar al lento (avenidas de 2 o más carriles por mano).** Cada medio segundo: si el de adelante (a menos de 30 m) va a menos de 3/4 de lo que quiere ir y más de 2 m/s más lento, o está chocado, o es un colectivo en la parada, se pasa al carril de la izquierda; cuando el de adelante quedó a más de 35 m o no hay nadie, vuelve a su carril. Nunca a menos de 45 m + 2,5 s de la esquina (ahí ya eligió carril para doblar). El carril tiene que estar libre: nadie (ni el auto propio) desde 10 m atrás (más lo que se acerca en 3 s si viene más rápido) hasta 25 m adelante con el centro a menos de 0,9 carriles del nuevo, ni estacionados que lo tapen en 40 m. El cambio es una S suave sobre el mismo elemento del recorrido (`r.from`, `r.ts`, `r.tl`: de 15 a 45 m según la velocidad, como mucho ~2,3 m/s² de costado) y el resto del recorrido se arma de nuevo desde el carril nuevo. Qué pasaba en el primer intento (en papel): cambiar `r.lane` de golpe hacía que el volante (que sigue un punto 5-16 m adelante) pidiera 1,1 g de costado y la curva bajara la velocidad a 26 km/h. Cómo se comprobó: `city.test.js` ("pasa al lento por la izquierda y vuelve", sin tocarse).
- **Doblar a la izquierda.** Se espera en la línea a los que vienen de frente derecho o doblando a la derecha (los que vienen de frente doblando a la izquierda no se cruzan): los que están adentro del cruce viniendo de frente y los que llegan antes de que uno termine de doblar más 3,5 s. Los parados antes de la esquina no cuentan (esperan ellos: si no, se trababan los dos). Con semáforo, en verde lo mismo. Al auto propio se lo espera igual. Después de 10 s esperando en la línea, pasa si el cruce está libre. Cómo se comprobó: `city.test.js` ("doblando a la izquierda espera", antes se metía delante del otro: las vueltas a la izquierda no se miraban).
- **Paradas de colectivo.** Las paradas del mapa base (`poi` con `bus_stop`, que `world.js` ya juntaba para los refugios de `furniture.js`, ahora también en `t.busStops`) se asignan al tramo de calle (terciaria o más) más cercano a menos de 14 m y al sentido que la tiene a la derecha; en las teselas sin ninguna, se inventa una en el medio de algunos tramos de avenida (una cada ~300 m). El colectivo se pasa al carril de la derecha si hace falta, para 5-9 s con la luz de giro derecha y sale con la izquierda; los de atrás esperan o lo pasan. Una parada por tramo y colectivo. Cómo se comprobó: `city.test.js` ("el colectivo para en la parada").
- **Colectivos en las pruebas.** Qué pasaba: al agregar las paradas falló "esquiva los estacionados": el auto de la prueba salía colectivo (por el azar del tipo) y paraba en la parada inventada del medio del tramo. Qué se hizo: `spawn(r, t, pt, tipo)` acepta el tipo y las pruebas que no son de colectivos lo fijan.
- **En el juego** (`node survey/transito.mjs escobar -34.355689 -58.793204`, SwiftShader en calidad baja): 2417 tramos cargados, 16-28 autos a 31 km/h de media, 0 fuera del carril, 0 del lado izquierdo y 0 tocándose; `city.tick` lleva 1,5-2,8 ms por cuadro (`__traffic.ms`). Al bajar la calidad sobraban autos (28 para 16): ahora se va el más lejano que no se ve, uno cada 0,35 s. La prueba se rehace sola si vite recarga la página (otro agente guardó un archivo): `__time` vuelve a 0. Con lo de la tanda 2 (pasar, doblar a la izquierda, paradas, luces de giro), en 27 s de juego: 16-22 autos a 23-31 km/h de media, 0 fuera del carril, 0 del lado izquierdo, 0 tocándose, 0 chocados; `city.tick` 1,1-4,7 ms (con SwiftShader).
- **Trampa de node.** `city.js` no puede importar `avenue.js` (importa un JSON sin `with { type: "json" }` y node no lo carga): lo que se saltea se pasa desde `main.js` (`skip`). Por lo mismo, `signals.js` importa `./physics.js` con la extensión.

**Tanda 3: física por modelo del garaje y tránsito de ruta.**

- **Cada auto del garaje anda como el suyo** (`specFor(model)` de `physics.js`; `main.js` lo toma cuando cambia `OWN.model` con la G). Qué pasaba: todos los modelos eran el mismo sedán. Qué se hizo: una tabla `CARS` con los datos de ficha de la versión argentina (masa, curva de par, relaciones de caja y diferencial, rueda, distancia entre ejes y reparto de peso, alto del centro de masa, trocha, aire, frenos, ABS, tracción, frecuencia y amortiguamiento de la suspensión); la inercia de guiñada, cabeceo y rolido y los resortes salen escalados del sedán. Nuevo en `dynamic`: tracción repartida (`front`: 1 delantera, 0 trasera, 0,5 4x4), cada eje patina por su cuenta; sin ABS (`abs: false`), si el pedal pide más de lo que agarra una rueda se traba y patina contra la velocidad de su contacto (adelante trabada no dobla); umbrales de cambio y embrague (`down`, `coast`, `downCoast`, `launch`) por auto. `SEDAN` quedó con los mismos números: las pruebas viejas dan igual. `node survey/garaje.mjs` imprime la tabla:

| Modelo | 0-100 | Final | 100-0 asfalto | 100-0 tierra | Rolido a fondo a 50 |
|---|---|---|---|---|---|
| Gol Trend 1.6 | 11,1 s | 185 | 41,8 m | 61,0 m | 2,8° |
| 208 1.6 | 10,3 s | 191 | 41,6 m | 60,9 m | 2,5° |
| R12 1.4 (sin ABS) | 14,9 s | 155 | 50,5 m (traba) | 72,3 m (traba) | 6,2° |
| Uno 1.3 (sin ABS) | 14,6 s | 160 | 49,4 m (traba) | 70,1 m (traba) | 3,7° |
| Corolla 1.8 | 10,6 s | 205 | 41,2 m | 60,5 m | 2,6° |
| Hilux 2.8 TDI 4x2 (diésel) | 10,4 s | 181 | 43,8 m | 55,3 m | 4,5° |
| 504 2.0 (trasera, sin ABS) | 12,5 s | 169 | 48,2 m (traba) | 68,6 m (traba) | 4,9° |
| Kangoo 1.6 (furgón) | 14,8 s | 151 | 41,9 m | 60,3 m | 4,0° |

  Ajuste: con el aire de un sedán moderno el Gol, el R12 y el Uno pasaban la final de ficha en 5-10 km/h; se subió `cda` (0,73 / 0,85 / 0,72). Cómo se comprobó: `physics.test.js`, una prueba por modelo (0-100 y 100-0 a ±12 % de la ficha) y "el R12 sin ABS traba y se va derecho frenando y doblando en tierra; el Gol dobla", "la 4x4 llega más lejos en tierra".
- **El diésel suena a diésel.** `sound.js` manda `diesel` y `corte` (rpm de corte del modelo) al worklet; `sintesis.js` tiene un segundo motor propio de 4 cilindros diésel (pulsos filosos, golpeteo) que se usa cuando `diesel`, y el limitador suena 150 rpm antes del corte de cada auto (antes, fijo en 6650: la Hilux corta a 4200). La aguja de vueltas de `main.js` va de ralentí al corte de cada auto. El choque con el tránsito usa la masa del modelo (`city.collide(p, m, iz)`).
- **Velocidades por tipo de camino.** Autopista 130, ruta (trunk) 110, avenida 60, calle 40 (`LIMIT`), o el `maxspeed` del tramo si algún día viene de OSM (hoy las teselas no lo traen). Una ruta con semáforos pasa por un pueblo: 70. Accesos de autopista o ruta a 70, los demás a 50. Camiones a 80 como manda la ley; motos hasta 85.
- **Adelantarse en la ruta** (doble mano, un carril por mano, 80 km/h o más; `overtake`, `clearAhead`, `meeting`). Se calcula cuánto tarda en pasar (lo que tiene que ganar sobre el lento a la diferencia de velocidad, más 3 s de ir y volver) y cuánta ruta libre hace falta: lo que anda en ese tiempo más lo que anda uno que viene de frente a la máxima, más 30 m (pasar un camión a 80 en una ruta de 110 pide ~700 m). Sale sólo si la ruta se ve recta (nada a más de 2,5 m de la línea de ahora), sin loma que tape la vista (a 1,2 m de alto sobre `world.height`), sin cruces ni semáforos, sin nadie de frente ni quieto en la otra mano, y con lugar para volver delante del lento. Va corrido a la izquierda (`c.shift`, a 1,3 m/s de costado, sobre el mismo recorrido) y vuelve cuando la cola quedó 5 m delante del lento; si aparece uno de frente a menos de 6 s antes de estar a la par, aborta y frena para volver detrás. No sobre doble amarilla: `seg.noPassing` / `overtaking = "no"` (no viene en las teselas todavía).
- **Accesos.** Un acceso (`ramp`) tiene medio punto menos de prioridad que la mano a la que entra, así los de la autopista nunca le ceden. En vez de parar en una línea, el que entra mira a los que llegan por la mano al punto donde se juntan (o ya lo pasaron) antes o casi a la par y frena para quedar detrás (`merge`). Supone que el acceso termina en un nudo compartido con la calzada (las puntas a medio metro, como las arma `world.js` con `tees`); si "cruces" cambia cómo llegan las ramas al grafo, mirar `merge` y `rank`.
- **Anillo más grande en la ruta.** En las rutas y autopistas (o yendo rápido) aparecen y se van hasta a 560 m (en la ciudad, 260); la densidad baja en la misma proporción.
- **Camiones.** Semis y camiones con acoplado de `trucks.js` con el remolque articulado (`trailerFollow`): el tractor sigue el carril y el remolque lo arrastra (corta por adentro en las esquinas). Para que no se suba a la esquina doblan más abiertos (`corner(..., late)`: siguen 4 m más derecho y entran 4 m más adentro de la calle nueva) y más despacio; arrancan a 0,5 m/s², dejan 1,9 s y no se meten en calles chicas mientras haya otra salida. Los que los siguen, los que cambian de carril y el auto propio ven también el remolque. Muchos en rutas y autopistas (27 %), pocos en avenidas y casi ninguno en las calles; los semis en el centro, una quinta parte. Sin la vista (pruebas) el enganche es el del semi tolva.
- **Motos (110 de reparto).** Salen a 2,8 m/s², siguen más cerca y se inclinan en las curvas. Entre dos filas paradas avanzan por la línea entre su carril y el de la izquierda (`filter`) sólo si los de los dos carriles están quietos o a menos de 3 m/s y bien metidos en su carril (25 cm libres de cada lado), a no más de 20 km/h ni 3 m/s más que los de al lado; cuando arrancan vuelven a su carril en cuanto tienen lugar. Pueden ir por tierra angosta, donde no entran autos. Mientras "motos" no haga los modelos, `fleet.js` dibuja una caja.
- **Barrios populares.** Los tramos marcados `pasillo` (villa.js, cuando los marque) o de menos de 3,2 m no entran al grafo; la tierra de menos de 5,5 m (o `narrow`) es sólo para motos.
- **Pendiente.** No se probó en el navegador (corte por tokens): la aparición alineada (`node survey/aparicion.mjs`), `vereda.mjs esc35` y `choque.mjs esc90`, ni el tránsito con camiones y motos en el juego. Faltan pruebas de `city.test.js` para adelantarse, meterse desde un acceso, camiones y motos.


**Tanda 4: el auto propio como cuerpo rígido con cuatro ruedas (`rigid.js`).**

- **Qué pasaba.** El auto propio era el modelo de bicicleta de dos ejes de `physics.js`: el rolido y el cabeceo los
  dibujaba `suspend()` aparte, así que no cambiaban el agarre, y el auto no podía volar en una loma, quedar en dos ruedas
  ni volcar. El pedido era un manejo "tipo GTA IV": suspensión blanda, mucho rolido, que se sienta el peso.
- **Qué se hizo.** `rigid.js` (sólo el auto propio; el tránsito sigue con el modelo simple):
  - Cuerpo rígido en 3D: centro de masa, velocidad, cuaternión y giro, con inercias de cabeceo, guiñada y rolido
    (0,95·iz, iz y 0,6·m·(trocha/2)²·alto/1,45).
  - Cada rueda es un rayo desde su anclaje por el eje de la suspensión contra `groundAt(x, z)` de `main.js` (calle o
    puente + vereda/cordón/isleta + lomo de burro). Resorte con precarga a `hz` (atrás ×1,08), amortiguador 0,7/1,3
    (comprime/extiende), tope a `travel` (×8 y ×25 más allá de 4 cm), la rueda cuelga hasta `droop` en el aire.
    Barras por eje (`arbF`, `arbR`, fracción del resorte) y la fuerza de costado aplicada a la altura `rc` (centro de rolido).
  - Cubierta por rueda con la carga de su resorte: deformación de la banda (largo de relajación 0,25 m) que da la
    deriva y el resbalamiento, combinadas en el círculo de fricción con la curva de `physics.js`.
  - Giro de cada rueda: diferencial abierto (el mismo par a las dos del eje: la que está en el aire se dispara), freno
    (sin ABS se traba sola cuando pide más de lo que agarra; con ABS, hasta el 96 % de lo que le queda después de
    doblar), rodadura y la inercia del motor en las tractoras.
  - Doce puntos de la carrocería (piso, cintura, techo) tocan el suelo cuando vuelca; R arma un auto nuevo (`reset`).
  - Interfaz igual a la de antes para choques, tránsito, cámara y sonido: `p.x`, `p.z` (centro del modelo, a mitad de
    los ejes), `p.vx`, `p.vz`, `p.h`, `p.yaw`; lo de 3D queda en `p.rb`. Lo que cambian `collide.js` y `city.collide`
    se copia al cuerpo al empezar el paso; si alguien lo mueve más de 3 m (las pruebas que lo teletransportan) se apoya
    de nuevo. `main.js` dibuja con `pose(p)` (cuaternión, cada rueda sube con su suspensión y gira a su velocidad: trabada,
    quieta). El modo derrape (arcade) sigue con lo de antes.
- **Por modelo** (`CARS` en `physics.js`): `arbF`, `arbR`, `rc`, `travel`, `droop`, `tall`. Rolido con 0,7 g:

  | Modelo | Rolido 0,7 g | 0-100 | 100-0 | Doblando a fondo a 60 |
  |---|---|---|---|---|
  | 208 (firme) | 3,0° | 10,5 s | 41,0 m | 0,70 g, 3,1° |
  | Corolla | 3,5° | 10,8 s | 40,9 m | 0,70 g, 3,6° |
  | Gol | 3,7° | 11,1 s | 41,5 m | 0,70 g, 3,9° |
  | Uno | 4,6° | 14,6 s | 49,9 m (traba) | 0,69 g, 4,8° |
  | Kangoo | 4,9° | 15,0 s | 42,6 m | 0,72 g, 5,3° |
  | Hilux (blanda y alta) | 5,2° | 10,7 s | 43,6 m | 0,73 g, 5,7° |
  | R12 (blando) | 5,5° | 15,2 s | 51,3 m (traba) | 0,69 g, 5,7° |
  | 504 (blando) | 5,5° | 12,8 s | 48,5 m (traba) | 0,70 g, 5,7° |

- **Trampas.**
  - **La rueda casi parada.** El resbalamiento clásico ((ωr − v)/v) explota cerca de 0 y una rueda de 1 kg·m² contra
    una cubierta de 50 kN por unidad oscila a 120 Hz. Por qué: es un sistema rígido integrado explícito. Qué se hizo: la
    cubierta guarda su deformación (largo de relajación) y el giro de la rueda y la deformación se resuelven juntos
    (implícito, con la rigidez secante de la curva). Parado, la deformación es un resorte: con un amortiguamiento
    viscoso solo, en pendiente del 15 % el auto se iba ~1,5 m por minuto.
  - **El freno de estacionar.** Primero el "sostener parado" se soltaba arriba de 0,5 m/s: en la pendiente, el
    acomodo inicial lo pasaba de eso y se iba 24 m cuesta abajo. Ahora queda trabado hasta que se acelera (como la P).
  - **El cordón de 15 cm.** La rueda subía 15 cm en un paso: compresión de 0,22 m, contra el tope a más de 100 kN, y
    el Uno volcaba cruzando cordones en diagonal doblando. Qué se hizo: lo que sube más que una pendiente del 60 % se
    reparte en ~30 ms (la cubierta y la masa de la rueda que no están), el tope duro bajó a ×25, y el golpe del cordón
    (el `curbHit` de antes, ahora adentro) saca sólo la velocidad contra el borde (normal con cuatro puntos alrededor),
    no toda la de esa rueda. De frente a 30 queda en 23 km/h, como antes.
  - **La fuerza del resorte, por la normal del piso.** Por el eje del amortiguador, con el auto ladeado 5° empujaba
    hacia afuera un 9 % de la carga y le restaba agarre en la curva. Va por la normal del plano de los cuatro puntos
    bajo las ruedas.
  - **Los rolidos.** Con barras de 0,4/0,2 y centro de rolido a 12 cm todos daban 1,7-4,5° (demasiado firmes para lo
    pedido). Barrido con `node survey/rolido.mjs arbF arbR rc`: sin barras y con el centro en el piso, el R12 daba 9,1°.
    Quedó 0,1/0/5 cm de base y cada uno en `CARS`.
- **Cómo se comprobó.** `rigid.test.js` (dentro de `npm test`): por modelo reposo a su alto, 0-100 y 100-0 contra las
  fichas (±12 %) y rolido con 0,7 g en su rango; doblando a fondo a 60, 0,6-0,9 g sin volcar; estacionado en el 15 %
  de frente y de costado (< 5 cm); salto de una loma de 1 m a 60 con un solo vuelo y asentado; vuelco forzado que queda
  quieto y R que lo arma; cordones de 15 cm en diagonal a 54 km/h doblando sin volcar ni explotar; seguir lo que mueven
  los choques 2D. `node survey/rigido.mjs [modelo]` imprime todo eso; `survey/rigido-costo.mjs`: ~90 µs por paso (dos
  pasos por cuadro). En el juego: `node survey/rigido-web.mjs [lat lon rumbo]`.
- **Tránsito (pruebas nuevas en `city.test.js` y lo que encontraron).**
  - Adelantarse en la ruta (y esperar si viene uno de frente), meterse desde un acceso detrás del que viene, el semi
    (remolque enganchado, no entra a calles chicas) y la moto entre filas paradas.
  - **La moto no pasaba entre las filas.** Tres cosas: el lado de los de al lado se medía con el corrimiento pedido
    (`c.shift`) como si ya estuviera ahí, pero casi parada todavía no se había corrido (ahora `c.lat`, dónde está de
    verdad); la persecución nunca miraba a menos de 4 m (`clamp(4 + 0,5v, 5, 16)` no baja de 4) y dobla como mucho con
    radio 5 m: la moto se corría 10 cm por segundo y se metía contra el paragolpes. Ahora, entre filas mira a 2 + 0,3v m,
    dobla hasta radio 2,2 y no avanza más rápido de lo que le deja correrse antes del de adelante.
  - **El acceso no cedía.** `merge` ponía al que viene como "el de adelante" con su velocidad: si llegaba a la par, la
    distancia era 0,1 m pero el IDM, con un líder a 27 m/s, ni frenaba. Con menos de 4 m proyectados, el líder cuenta a
    la mitad de la velocidad propia y frena de verdad.
  - **Trampa de las pruebas:** con `count: 0` el `manage` saca al más lejano si hay más de dos (`target` queda en 0);
    las pruebas de tres autos lo apagan (`city.manage = () => {}`) y mueven el auto propio con la escena.
- **En el navegador (tanda 5).** Se corrieron `rigido-web.mjs` y `aparicion.mjs` y se manejó con teclas simuladas
  (abajo). Lo de la tanda 4 que quedaba pendiente está visto.

### Tanda 5: manejarlo en el navegador

- **Cómo.** `PUERTO=5197 node survey/manejo-web.mjs [carpeta] [modelo]` (servidor sin recarga; reescribí la herramienta
  vieja del mismo nombre). Pone en la página un piloto automático (`globalThis.__auto`) que aprieta W/A/S/D con
  `KeyboardEvent` en `window`: gas a fondo, freno a fondo, sostener una velocidad, seguir el carril o doblar. Anota cada
  cuadro balanceo, cabeceo, deriva, aceleraciones, ruedas apoyadas, chirrido y teclas, y guarda
  `survey/cache/manejo/telemetria.json` (una fila cada 0,25 s), capturas `N-nombre.jpg` desde la cámara de persecución,
  la misma con `-lado` (cámara a 7 m, 35° de la trompa, para ver la carrocería) y las tiras `tira-*-NN.jpg`.
  Recorrido: RN 8 cerca de Areco (0-100, 100-0, a 60 y un cambio de carril fuerte), la bajada de una autopista (trébol
  `esc1`, rama de 99 m que baja 1 m) y San Antonio de Areco (subir el cordón de la izquierda a 25).
  `survey/de-frente.mjs [lat lon rumbo]` dice qué hay a 9 m adelante de la aparición y si el auto arranca.
- **Resultado (Gol).**

  | Prueba | En el juego | Real (aprox.) |
  |---|---|---|
  | 0-100 | 11,1-11,2 s | 11,2 s |
  | 100-0 (ABS) | 43-44,5 m, 0,97 g, trompa abajo 2,4-2,8° | 38-42 m, 1,5-3° |
  | Doblar fuerte a 60 | 0,68-0,69 g, balanceo 3,9°, deriva 0,5° | 3-5° a 0,7 g |
  | Bajada de 1 m a 50 | cabeceo -1,2°, sin rebote | |
  | Cordón a 25 | sube con las ruedas izquierdas: queda con 4,5° de balanceo y 2° de cabeceo | |

  El balanceo de la tabla de la tanda 4 (3 a 5,5°) y los tiempos de `rigid.test.js` contra fichas: 208 1.6 10,5 s
  (real ~10,9), Corolla 10,8 (~10,5), Hilux 10,7 (~10,8-11), Uno 14,6 (~14,5), R12 15,2 (~15,5-16), 504 12,8 (~13),
  Kangoo 15,0 (~14-15). Los de ABS frenan en 41-43 m; Uno, R12 y 504 sin ABS traban (49-51 m), como tiene que ser.
  Las tiras `tira-frena.jpg` y `tira-dobla.jpg` y los GIF `frena.gif` y `dobla.gif` quedan en `survey/cache/manejo/`.
- **El auto blanco pegado a la cámara (areco.jpg).** Qué pasaba: en San Antonio de Areco el auto propio aparecía
  trabado delante de un auto blanco. Por qué: no era tránsito. `settle` buscaba un lugar donde el auto no tocara nada,
  pero lo puso a 0,3 m detrás de una moto estacionada, con un estacionado de frente a 9 m: con W llegaba a 0,09 m/s.
  Qué se hizo: `settle` (main.js) pide además 9 m libres adelante (sondas a 0, 3, 6 y 9 m), probando corrimientos de
  2 m hacia adelante y atrás y del carril hacia el cordón; si no hay, se queda con el primer lugar que no toca.
  Cómo se comprobó: `de-frente.mjs` en el lugar de la foto: nada adelante y 6,9 m/s a los 1,5 s.
- **El tránsito que pasa a un estacionado cruzando la línea del medio** ahora espera si viene uno de frente (city.js
  `drive`, en calles de doble mano: busca el tramo donde el perfil del carril cruza el eje y frena antes si hay un
  auto, o el propio, viniendo por ese tramo). Prueba nueva en `city.test.js`.
- **Cámara.** La de persecución y la de adentro siguen el balanceo y el cabeceo del cuerpo (`attitude(p)`) menos los
  del piso, filtrados con 0,15 s y topeados en 8°: la de adentro toma el 80 % y la de persecución el 30 % (que el
  horizonte se mueva un poco, no que maree). La altura de la de persecución se suaviza (0,1 s; salta si cambia más de
  4 m) para que los cordones y los lomos no la sacudan.
- **Sonido.** El chirrido de cubiertas (`cubiertas` en sound.js) suma rueda por rueda con `p.wslip`/`p.wspin` que
  deja rigid.js: una rueda sola chilla a la mitad, la que patina cuenta como 4 m/s. En la prueba, frenando con ABS no
  chilla y en el derrape llega a 1.
- **Trampas de la prueba en el navegador.**
  - **Con la máquina al 100 %** (unos 16 Chromium de otros agentes), cada cuadro con SwiftShader tardaba más de 30 s y
    `page.screenshot` vencía. Qué se hizo: no dibujar salvo al capturar (`renderer.render` envuelto) y capturar dentro
    de la página con `__draw()` + `canvas.toDataURL` en la misma tarea. `aparicion.mjs` todavía usa `page.screenshot`
    y vence con la máquina así; lo de la aparición se comprobó con `de-frente.mjs`.
  - **El tiempo del juego no corre** mientras carga (`loading`) o con un diálogo abierto: teletransportar a 1 km deja
    el auto quieto hasta que llegan las teselas. Lugares cerca de la aparición.
  - **Sobre la autopista elevada** el paso se deshacía cada cuadro (`p.lift` 0 contra un tramo a 6 m): al mover el
    auto hay que ponerle `p.lift` de `world.nearest(x, z, 4, lift).lift`.
  - **`city.max` lo pisa main.js cada cuadro**: para sacar el tránsito, `Object.defineProperty(city, "max", ...)`.
  - **El piloto automático:** un cambio de carril con el volante a fondo a 60 sostenido 0,9 s sacaba el auto al
    cantero (deriva de 15°, es el conductor, no el auto). Doblar hasta cruzar el eje y contravolantear lo mismo; aun
    así el "contra" se pasa y la deriva llega a 15° (sirve para oír el chirrido, no para medir).

### Tanda 6: choques, freno de mano, marcas de frenada y lomos

- **Choques del auto rígido.**
  - Qué pasaba: collide.js trataba al auto propio como un disco plano. Corregía la velocidad, pero no el giro: de
    costado contra un estacionado rebotaba derecho y no se cruzaba, y los estacionados no se movían.
  - Qué se hizo:
    - collide.js resuelve todo con un impulso en el punto de contacto, con restitución 0,1 y rozamiento de Coulomb
      0,35. Separa por las masas y lo aplica a un "cuerpo" `{m, vel, inv, apply, shift}`.
    - `flat(p, m, I)` es el cuerpo plano (tránsito, auto de derrape). rigid.js `body(p)` es el auto rígido: el
      impulso entra a la altura del paragolpes (`C.bumper`, 0,42 m) con el tensor de inercia en el mundo. Así un
      golpe de costado lo hace girar, cabecear y rolar, y deja `p.vx`, `p.vz` y `p.yaw` al día.
    - main.js le pasa ese cuerpo y la forma del auto (largo y trocha de la ficha) a `resolve` y a `city.collide`.
  - **Estacionados que se mueven (parked.js nuevo).**
    - La arista del estacionado trae el auto (barrio.js); `resolve` llama a `push(o)`, que lo convierte en un cuerpo
      con la masa de su modelo (`1150·(L/4,45)^2,4`: un Gol ~1000 kg, una Hilux ~2000).
    - `tick` lo hace deslizar con las ruedas sin freno: 0,8 g de costado, 0,4 g a lo largo y el giro frenado a
      3 rad/s². También lo choca contra lo demás y mueve su instancia (`car.slot` de models.js) y su cápsula.
  - **Choque de frente que hacía trompo.**
    - Qué pasaba: con el paragolpes paralelo a la pared, el contacto caía en una esquina y el impulso descentrado lo
      hacía girar (-1,7 m/s de rebote, 4,7 rad/s).
    - Qué se hizo: `touch` toma el medio de la parte superpuesta si los segmentos son casi paralelos. En `contact`,
      una parte tiene que ser 1e-4 más honda para ganar, así ganan la trompa y la cola antes que los costados.
  - Cómo se comprobó (rigid.test.js, cuatro pruebas nuevas; `survey/choques-rigido.mjs` imprime todo, Gol):
    - De frente a 40 contra una pared: para, cabecea -4° trompa abajo, no gira ni se mete, y con S se despega
      (18 m marcha atrás).
    - Contra un estacionado:
      - En T a 40: un estacionado tipo Gol se corre 3,9 m y una Hilux 8,9 m.
      - Esquina contra la cola: el propio gira 32° y rola 4,7°; el estacionado se corre 4 m y gira 57°.
    - Contra un poste:
      - Con 0,3 m de trompa: gira ~70° y para.
      - Con la punta (0,1 m): se desvía 10,7° y sigue a 41 km/h.
      - Rozándolo de costado: se desvía 6,8° y sigue.
    - A 150 contra una pared fina no la atraviesa (cabeceo -20°). Dos estacionados en fila a 30°: no se traba.
    - En el juego (`ESCENAS=areco`, a 45° desde 6 m contra la puerta de un estacionado a 30 km/h): golpe de
      5,8 m/s; el estacionado se corre 0,92 m y gira 3,2°. El propio queda con 18° de deriva y lo que le queda de
      velocidad es de costado a sus ruedas, así que para en 0,7 s.
- **Freno de mano (espacio).**
  - Qué se hizo: rigid.js suma `3·W·r` de par de freno en las ruedas de atrás, después del ABS, así traban también
    en los autos con ABS.
  - Contravolanteo: si se dobla hacia donde se va la cola con más de 3° de deriva, el tope del volante pasa de
    `max` (que baja con la velocidad) a `max + |β|` (hasta `C.steer`), y gira más rápido (5 rad/s). Sin eso, a
    50 km/h el volante no alcanzaba a seguir la deriva y el auto terminaba en trompo.
  - Cómo se comprobó (`survey/freno-mano.mjs [modelo] [km/h] [s] [rumbo°]`, en node):
    - A 50 km/h, 0,5 s de mano y salida a 90°: cruza 28° y se recupera en 4,9 s.
    - A 40 km/h: 0,6 s cruza 37° y sale; 0,8 s ya es trompo.
    - R12: 30°. Hilux: 27°.
    - En el juego (RN 8, 0,45 s a 50 km/h y después contravolanteo): deriva 30° y vuelve derecho en ~0,8 s. El
      piloto automático se pasa, sale a la banquina y roza el alambrado a 34 km/h (golpe 4,3 m/s); sigue andando.
- **Marcas de frenada.**
  - main.js `marks`: un InstancedMesh de 1600 tramos (de 0,35 m o más) apoyados en el piso.
  - Material: mezcla multiplicativa (`CustomBlending`, ZeroFactor × SrcColorFactor), sin niebla ni tone mapping.
  - Para que se desvanezcan, el color de cada instancia va de oscuro a blanco (multiplicar por blanco no cambia
    nada): 30 s de vida, los últimos 12 aclarándose, revisado cada 0,2 s. No hubo que tocar shaders.
  - En el auto rígido marca cada rueda que derrapa (más de 2,4 m/s de resbale), que está trabada o que patina. En
    el de derrape, las dos de atrás.
  - Se ven en `7-contra.jpg` y en las tiras de frenada y de freno de mano.
- **Lomos de burro.**
  - OSM ya los traía (`traffic_calming` → `t.bumps`, perfil cos² de 3,2 m y 10 cm en furniture.js). `groundAt`
    los suma, así que el auto rígido los pisa; hay 12266 en `public/osm`.
  - Cómo se comprobó: `survey/lomo.mjs` (node, perfil copiado porque furniture.js no carga en node) y en el juego
    `ESCENAS=lomo` (el de Escobar más cerca, -34,362643, -58,789679).
  - Resultados:

    | Gol | cabeceo node | cabeceo juego | sacudón vertical |
    |---|---|---|---|
    | a 20 km/h | -3,3..2,7° | -3,2..2,7° | 0,49 g |
    | a 50 km/h | -2,6..1,9° | -3,1..2,3° | 0,69 g, ninguna rueda en el aire |

  - Un bache de 6 cm de un lado: rolido 0,4-1,2°. R12 y Hilux parecidos.
- **Vista de costado a 4 m.**
  - Las capturas `-lado` de `manejo-web.mjs` salen desde 4 m, a 65° de la trompa y a 0,75 m de alto.
  - GIF en `survey/cache/manejo/`: `frena.gif` (100-0), `mano.gif` (freno de mano y salida), `choque.gif`,
    `lomo20.gif` y `lomo50.gif`, con su tira `tira-*.jpg` (los arma `python survey/gif-manejo.py`).
- **Trampas de la prueba en el navegador.**
  - **Lo corto hay que temporizarlo adentro de la página.**
    - Qué pasaba: 0,45 s de freno de mano duraban ~1 s, porque `gameWait` desde node mide de a 0,25 s o más, y el
      auto hacía trompo.
    - Qué se hizo: el piloto automático acepta `{for, next, nextTag}` y cambia de orden solo, en el cuadro justo.
  - **Un lomo por el carril de la derecha** (a w/4 del eje) en una calle angosta iba contra los estacionados: el
    auto propio los empujaba cuadra abajo (se ve en `__hitLog`: la misma arista corriéndose cuadro a cuadro). Se
    pasa cerca del medio.
  - **Para chocar un estacionado a propósito:**
    - Desde atrás no sirve: en una fila, el camino a la cola pasa por el de atrás, y corrido hacia la calle se
      clavaba en un poste de la vereda (`__hitLog` mostró un obstáculo de radio 0,35 que no era el estacionado).
    - Elegirlo con los obstáculos pedidos alrededor del auto, a 80 m, eligió uno "solo" porque faltaban los
      vecinos.
    - Con el estacionado arriba de la vereda, el cordón desviaba al auto antes de llegar.
    - Ahora se busca uno con el camino libre, pidiendo los obstáculos alrededor de cada candidato y con todo el
      camino a nivel de calle (`world.curb`). Se prueba a 90°, 60° y 45°, desde 9 o 6 m.
  - **`globalThis.__hitLog`:** si es un arreglo, `resolve` anota cada golpe (arista, si es estacionado, velocidad,
    normal y punto). La telemetría lo guarda en `with`. Así se encontró el poste al final de la bajada del trébol,
    contra el que el piloto automático, zigzagueando, para de golpe a 48 km/h.
- **Herramientas.**
  - `survey/choques-rigido.mjs`: choques en node.
  - `survey/freno-mano.mjs`: freno de mano en node.
  - `survey/lomo.mjs`: lomo y bache en node.
  - `survey/manejo-web.mjs`: con `GPU=1` y `ESCENAS=rn8,trebol,lomo,areco`. Anota también `hit`, `with`, `x`, `z`,
    `h`, `rear` (ruedas de atrás trabadas) y la tecla H (freno de mano).
  - `survey/gif-manejo.py`: GIF y tiras de las capturas `-lado`.
- **Queda.** En el cambio de carril fuerte y en el zigzag de la bajada el rolido llega a 9-12° (0,7-0,8 g): en la
  prueba de doblar sostenido da 4°, así que es el vaivén del volante del piloto automático sobre la suspensión.
  Conviene mirarlo con un volante real antes de tocar amortiguadores.

### Tanda 7: lluvia, superficies, daño, el tránsito ante un choque y el rolido

**Superficies (`surface.js`, nuevo; `rigid.js`).** Antes `drive` recibía `road` como un booleano
(asfalto o tierra) para todo el auto. Ahora main.js le pasa, para el auto rígido, un objeto
`{ s: [4 superficies], wet, puddle }`: cada rueda pisa lo suyo (`surfaceAt(world, x, z, lift)`). Se
decide así:

- estación de servicio → hormigón;
- sobre la calzada: calle de tierra o `track` → ripio en los biomas secos o de sierra (monte, estepa,
  puna, altos Andes, bosque, serrano) y, si no, tierra para `track` y tosca para las demás;
  `sett` → adoquín; `concrete` → hormigón; lo demás, asfalto;
- fuera de la calzada: vereda si hay cordón; si no, por la cobertura de WorldCover: desnudo → tierra,
  construido → tosca, lo demás → pasto.

En OSM no viene `tracktype`: se usa la clase y `surface`. Cada superficie trae agarre, rodadura, rigidez
de la cubierta, agarre mojado, aspereza (un ruido de alta frecuencia sumado a la altura del piso bajo
cada rueda) y polvo. El booleano sigue andando igual: las pruebas viejas dan idéntico (15,7 y 41,8 m).

Medido con `node survey/superficies.mjs` (Gol; frenada en m y g en un círculo a 40):

| superficie | 60→0 seco / mojado | 100→0 seco / mojado | círculo seco / mojado | carga ± | carga mín. | vertical RMS |
|---|---|---|---|---|---|---|
| asfalto | 15,7 / 22,1 | 41,8 / 58,9 | 0,92 / 0,62 g | 1,6 % | 95 % | 0,001 g |
| hormigón | 15,7 / 21,5 | 41,8 / 57,3 | 0,92 / 0,63 g | 1,8 % | 94 % | 0,005 g |
| adoquín | 17,0 / 26,9 | 45,5 / 71,7 | 0,70 / 0,53 g | 10,8 % | 53 % | 0,054 g |
| vereda | 16,8 / 23,1 | 44,7 / 61,5 | 0,70 / 0,60 g | 5,4 % | 81 % | 0,023 g |
| tosca | 21,1 / 26,3 | 56,4 / 75,1 | 0,64 / 0,53 g | 8,5 % | 71 % | 0,028 g |
| tierra | 24,7 / 36,6 | 68,4 / 99,5 | 0,57 / 0,42 g | 14,0 % | 54 % | 0,051 g |
| ripio | 28,3 / 32,2 | 77,2 / 87,4 | 0,50 / 0,46 g | 17,9 % | 47 % | 0,080 g |
| pasto | 34,5 / 50,1 | 93,0 / 133,4 | 0,44 / 0,32 g | 13,0 % | 57 % | 0,052 g |

Ninguna rueda se despega en ninguna superficie: el auto se mueve, no salta.

**Lluvia.** El mojado se lee de `rainUniforms.wet.value` (rain.js; no se tocó su sombreador). En
asfalto el agarre baja de 0,92 a 0,62 g: a 60 km/h frena en 22,1 m en vez de 15,7, o sea
**+6,4 m (+41 %)**; a 100 km/h, +17 m. En los charcos (sólo con `wet` > 0,5 y en piso duro) la
rueda pierde hasta el 75 % del agarre desde 47 km/h y el agua la frena. Con las dos ruedas izquierdas
en un charco el auto tira hacia ese lado: a 60 km/h, 0,8° (2,4 °/s); a 80, 1,2°; a 100, 1,8°
(10 °/s).

**Daño (`damage.js`, nuevo).** El golpe más fuerte de cada cuadro (de `resolve` y ahora también de
`crash`, que acepta `log`) arriba de 3 m/s:

- hunde los vértices de la chapa en un elipsoide de 0,5 × 0,38 m alrededor del golpe: hasta 8 cm por
  golpe, 14 cm en total, con un poco de ruido;
- inclina las normales de lo abollado hacia la del triángulo, para que se vea arrugado;
- si el golpe pasa de 6 m/s a menos de 0,8 m de una rueda, la tuerce hasta 2,5°
  (`p.damage.toe`) y el auto tira para un lado.

Es barato: una pasada por los vértices sólo en el cuadro del golpe y, en la física, un ángulo fijo en
esa rueda (con toe 0 se usa el camino de siempre). Se arregla al volver a aparecer, porque el `p` es
nuevo. car.js deja la malla en `car.userData.body`.

**El tránsito ante un choque (`city.js`).** Cuentan como choque un auto chocado o aturdido y el
auto propio casi quieto que chocó hace menos de 20 s (`p.wreckT`) o quedó cruzado. Ante eso, los
autos del tránsito:

- se paran 5 m más atrás que de costumbre, para tener lugar de salir de costado;
- tocan bocina: uno largo si tienen que clavar los frenos, uno corto al esquivar y tres cortos si
  quedan un rato parados. city.js pone el pedido en `c.horn` y sound.js lo toca;
- lo esquivan (`dodge`) en las calles de un carril por mano si hay lugar entre el chocado y el borde,
  sin postes ni estacionados en el camino. Van a 18 km/h, con la mira de la dirección corta, y en doble
  mano sólo si no viene nadie de frente en lo que tardan en pasarlo;
- en las avenidas, se cambian de carril.

**Rolido en los vaivenes (punto 5).** Con `node survey/rolido.mjs` y el volante en rampa de 0,3 s (el
volante analógico nuevo: `k.steer`), el Gol a 60 km/h en plano se inclina 3,1° en una curva a
0,57 g y 3,4° en un cambio de carril suave. Con teclado, 4,2° a 0,73 g, y en zigzags de cualquier
período, como mucho 4,4°: unos 6 °/g, sin resonancia. **Los 9-12° que se veían en el navegador no
son del auto ni de la herramienta**: son la pendiente de costado del piso (banquina, rampa), que entra
en el `attitude` medido contra el mundo. Falta confirmarlo en el navegador, restando el rolido del piso
en la telemetría.

Trampas:

- **Los charcos del sombreador no se pueden reproducir en la CPU.** Qué pasaba: para que el auto
  pierda agarre justo donde se ve agua, hacía falta la misma fórmula. Por qué: `wetHash` usa
  `fract(sin(...) * 43758)` y el seno de números grandes da distinto en cada GPU y en JavaScript. Qué
  se hizo: `surface.js` usa el hash de Hoskins (sin seno) en fp32 (`Math.fround`) con la misma
  estructura de ruido. Hasta que gráficos cambie `wetHash` en rain.js por el mismo hash, los charcos
  que frenan no coinciden con los que se ven. Cómo se comprobó: `surface.test.js` (determinista, nada
  con `wet` < 0,5). La fórmula da agua en cerca de la mitad del asfalto con lluvia fuerte; como el
  efecto empieza recién a 47 km/h, no molesta en la ciudad.
- **Esquivar desde parado se enganchaba con el chocado.** Qué pasaba: el que esperaba a 2,5 m salía
  de costado y le tocaba la esquina. Por qué: el corrimiento (`shift`) mueve el camino al instante, el
  control del IDM ya no ve al chocado, y el seguidor de la trayectoria (mira de 5-16 m) necesita
  ~9 m para correrse 2 m. Qué se hizo: parar 5 m más atrás detrás de un choque y, esquivando, una
  mira de 3-6 m. Cómo se comprobó: `city.test.js`, "ante un chocado..." (pasa a más de 0,1 m y vuelve a
  su carril; con uno de frente, espera).
- **El auto propio parado no es siempre un choque**: frenado en el semáforo, los de atrás lo
  esquivaban. Por eso cuenta como choque sólo si chocó hace menos de 20 s o quedó cruzado (prueba "el
  auto propio parado...").
- **Normalizar la carga de cada rueda con m·g/4** mezcla el reparto adelante-atrás (un 23 %): se
  compara cada rueda con su propio promedio (`survey/superficies.mjs`).

Pendiente:

- los GIFs de lluvia (frenada) y tierra (curva) en el navegador: no se llegaron a sacar;
- confirmar el rolido del piso en la telemetría del navegador;
- que gráficos cambie `wetHash` y use `p.dust` / `p.surface` para el polvo (AGENTES.md).

Pruebas: `surface.test.js` (superficies, charcos, frenada mojada, tierra sin saltar, charco a 100 y
daño) y dos pruebas nuevas en `city.test.js`. Herramientas: `survey/superficies.mjs` y
`survey/rolido.mjs`.

## Camiones (`trucks.js`)

**Qué pasaba.** En las rutas argentinas la mitad del tránsito son camiones y el juego no tenía ninguno. Los de Sketchfab que había bajados no servían: el Cargo y el Constellation, un solo material; el Eurocargo, sólo color y frente; el Actros, materiales con nombre pero sin texturas y 11 mil triángulos en el liviano; el Scania, texturado pero todo blanco. Ninguno traía semirremolque ni caja.

**Qué se hizo.** Todos los camiones se arman por código en `trucks.js`, con el mismo formato que los modelos de models.js: atributos `color`, `tint` (1 = chapa que toma el color de la instancia), `rm` (rugosidad y metal), `lamp` (ópticas traseras: freno y de noche al 35 %) y `head` (faros de noche), y un "atlas" blanco de 1x1 con el uv en el medio. Por eso `modelMaterial`, `fullGeometry`, `brakeGeometry` y `parkedMeshes` andan sin cambios. trucks.js no importa models.js (se prueba con node); models.js lo importa y `modelFor` los arma la primera vez que se piden.

- **Tipos** (`TRUCK_KINDS`, los mismos en `FOR_KIND`):
  - `semi`: tractor 4x2 con semirremolque de tres ejes. Variantes: tolva cerealera con lona (la más vista), furgón, térmico con equipo de frío, jaula ganadera de dos pisos, cisterna de combustible pulida con faja y pasarela, playo con pallets atados y contenedor de 40'.
  - `acoplado`: camión 6x2 con caja tolva y acoplado de dos ejes con lanza y plato giratorio.
  - `truck`: reparto con caja y persiana (el de 8,5 m tipo Cargo/Atego y el chico tipo Delivery/Accelo).
  - `recolector` (compactadora con balizas, estribos y cabina blanca) y `volcador` (6x4 con caja volcadora y cilindro).
- **Medidas reales**: semi de 12,5 a 14,5 m y tractor de 6,2 m (17 a 18 m en total), acoplado de 20,1 m, 2,6 m de ancho sin espejos, hasta 4,08 m de alto. La quinta rueda va 0,5 m delante del eje de atrás del tractor y a 1,24 m; el piso del semi, a 1,36 m.
- **Cabinas**: la de ruta (techo bajo o alto con visera, faros en el paragolpes, marcadores ámbar en el techo) y la de reparto (faros en las esquinas de la cabina, paragolpes gris). Detrás de todo: paragolpes antiempotramiento con franjas rojas y blancas, ópticas, giros, marcha atrás y patente Mercosur.
- **Articulado**: cada semi y el acoplado traen `model.tractor` y `model.trailer` (dos modelos), `model.parts` (centro de cada pieza en el entero), `model.hitch` (la quinta rueda, en coordenadas del tractor) y `trailer.kingpin`/`trailer.axleZ` (el perno y el eje medio, en coordenadas del remolque). `trailerFollow` mueve el eje del remolque como un tractriz detrás del perno (no patina de costado), con el quiebre limitado a ±80°.
- **Dos niveles**: el liviano (`lod: 1`, el de `modelFor`) tiene 4,5-6,3 mil triángulos el semi y 2-2,5 mil el rígido; el completo (`lod: 0`), 15-17 mil y 6-9 mil. Lo que cambia: segmentos de las cubiertas (22 → 10), parantes y nervaduras cada doble distancia, sin auxilio ni detalles chicos.
- **Colores**: `truckColor(nombre, semilla)`. Mucho blanco, después rojo, azul, gris, negro, naranja y verde; los contenedores, con colores de navieras, y los recolectores, de municipio.

**Trampas.**
- **El vidrio negro.** El primer vidrio (lineal 0,01) se veía como un agujero negro de frente. Ahora va gris azulado (0x5d686f) con metal 0,85, como los vidrios de models.js, y refleja el cielo.
- **La cisterna azul marino.** Con metal 1 y rugosidad 0,14 reflejaba la mitad oscura del HDR. Con metal 0,7 y rugosidad 0,24 se ve acero pulido.
- **Lo que sobresale.** Los parantes y perfiles de las cajas se arman por fuera de la chapa: una caja de 2,6 m con perfiles quedaba en 2,72. Las cajas van de 2,5 a 2,56 y la prueba mira cada vértice por debajo de 1,45 m (arriba están los espejos).
- **El largo del modelo.** Al principio el largo salía de números puestos a mano y el semi contaba aire adelante. Ahora `L` y el centrado salen de la caja de los vértices (`toModel`), y el entero se arma con las piezas ya centradas (`articulated`).
- **La normal del revolve.** El perfil se pasaba con normales sin normalizar y la prueba de normales unitarias falló en la cisterna. Se normalizan al armar el anillo.

**Cómo se comprobó.**
- `trucks.test.js`, dentro de `npm test`:
  - medidas (alto ≤ 4,1, ancho ≤ 2,6 sin espejos, largos de cada tipo, total ≤ 20,5);
  - triángulos (liviano ≤ 8 mil);
  - atributos sin NaN y normales unitarias, ópticas traseras, faros y chapa pintable en todos;
  - el remolque girado de -60° a 60° (el acoplado, ±45°) alrededor del perno no se cruza con las cajas sólidas del tractor (ejes separadores en planta más solape en altura);
  - el perno cae sobre la quinta rueda y debajo del piso del remolque;
  - `trailerFollow`: derecho no quiebra, y en un círculo de 18 m el quiebre tiende a asin(lt/R);
  - `truckFor` y `truckColor` deterministas.
- Vitrina `survey/vitrina/camiones.html` (`?cam=frente|atras|lado|arriba&lod=1&t=semi-tolva,reparto&noche=1&quebrado=1`). Capturas con `node survey/camiones.mjs <cam> [lod] [nombres] [sufijo] [noche] [extra]`, que guarda en `survey/cache/camiones/`: frente, atrás, costado, de noche (faros y ópticas encendidas) y desde arriba con el remolque quebrado 25°.

**Pendiente.**
- Que el tránsito los use: los semis por las rutas (rutas y física) y los de reparto y recolectores en la ciudad (física, con la regla de no meter más de uno o dos por cuadra).
- Los articulados en fleet.js: dos InstancedMesh, o el entero si nadie lo ve doblar.
- Logos y letreros en las cajas (empresas de transporte, "TRANSPORTE DE CARGAS", "PELIGRO INFLAMABLE"), que hoy van lisas.
- Cabinas con marca: hoy hay dos genéricas, la de ruta y la de reparto.

## Biomas (`biomes.js` y `campo.js`)

Que el campo, el monte y el suelo cambien como en la Argentina real: el bioma de la tesela dice qué crece y de qué
color es la tierra; la cobertura real (WorldCover) dice dónde.

- **Fuentes.**
  - Ecorregiones: RESOLVE 2017 (Dinerstein et al., la actualización de WWF; CC BY 4.0),
    `https://storage.googleapis.com/teow2016/Ecoregions2017.zip` (149 MB, bajado a `survey/cache/ecorregiones/`).
    `survey/biomas-ecorregiones.py` (con `datos/.venv`) las rasteriza a 0,025° en `public/biomas/ecorregiones.bin`
    (37 KB, corridas por fila, con un bit de costa atlántica al sur de Punta Rasa) y lleva cada ecorregión a un
    bioma del juego (pampa, espinal, monte, estepa, bosque andino, Chaco seco y húmedo, yungas, selva, delta,
    Iberá, campos, Puna, altos Andes). La vista de control queda en `survey/cache/ecorregiones/vista.png`.
  - Cobertura: ESA WorldCover 2021 (10 m) de `cobertura.js` ("datos"), `tile.cover` de 512 px por tesela.
- **`biomes.js`** (puro, con `biomes.test.js`). `biome(lat, lon, alto)` corrige con la altura: Puna sobre 3.400 m
  en el NOA, prepuna con cardones (1.700–3.500 m), límite del bosque en la cordillera, oasis en el monte (Cuyo,
  valles calchaquíes) y **serrano** (sierras de Córdoba y San Luis sobre 750 m). Por bioma: color del camino de
  tierra y de la banquina, mezcla de árboles, arbustos, matas, rocas, palmares y densidad de molinos,
  rodeos y rollos. Lo sembrado (lotes, viñedos, yerbales, silobolsas) pasó a rural.js: ver "El campo trabajado".
- **En el juego.** `World.load` calcula el bioma del centro de la tesela: los caminos de tierra, los cruces y la
  banquina de `pave` toman `tierra`/`banquina`. Cuando llega `tile.cover`, `campo(tile, …)` (campo.js) recorre la
  cobertura de a 2 px (~9 m) y pone:
  - árboles en los píxeles de árboles **sólo si la tesela no tiene vuelo del IGN** (con vuelo los mide la foto),
    con la especie del bioma (`t.species` en `measuredTrees`; foliage.js suma eucalipto, pino, caldén, algarrobo,
    quebracho, coihue, lenga, araucaria, molle, coco, espinillo… y un factor `trunk`); se suman a
    `tile.treeCells` y a `tile.treePosts` (choques);
  - arbustos (las hojas de foliage.js, exportadas como `plantParts`), matas al lado de la calle (pasto, coirón,
    paja, junco, tola), cardones en la prepuna, palmeras, rocas de granito en las sierras;
  - en la pampa molinos australianos con tanque, rodeos y rollos, nunca en medio de un lote en pie (`o.rural.libre`);
  - en el monte cerrado (selva, yungas) la pared del borde de la ruta: tres cuartos del tope de árboles en los
    primeros ~110 m, y en los primeros ~75 m sotobosque (dos arbustos por píxel), tacuaras y helechos
    arborescentes (`tacuaras`, `helechos` del bioma);
  - en la selva la banquina de los caminos de tierra es pasto ralo sobre tierra colorada y la cuneta roja
    (`cuneta` del bioma, `pave` de world.js). `tile.biome` lleva `tierra` y `banquina` para "rutas";
  - plantaciones de pino, eucalipto, álamo o sauce en filas (5 × 4 m, ~75 m a cada lado de la calle) dentro de
    los bosques `landcover` clase `wood` subclase `forest` de OpenMapTiles (= `landuse=forest` de OSM), en los
    biomas con `plantaciones` (selva, Iberá, campos, Chaco húmedo, Delta). La especie sale del bioma, una por
    polígono: OpenMapTiles no trae `leaf_type`. `survey/biomas-bosques.mjs lat lon` cuenta los bosques de la
    tesela;
  Todo en instancias por zonas de 512 m (matas 128 m) con `far`; rocas y vacas sin sombra (matas 170 m, arbustos 650 m), con topes por tesela
  (9.000 árboles, 14.000 arbustos, 22.000 matas). `tile.biome = { id, nombre, ready, stats }` para las pruebas.
- **Probar.** `GPU=1 node survey/biomas-capturas.mjs carpeta copina,pergamino,…` saca `<lugar>.jpg` (desde el
  auto) y `<lugar>-alto.jpg` (cámara F) de los lugares de `survey/biomas-lugares.mjs` e imprime `tile.biome.stats`.
- **Lecciones.**
  - **El rasterizado no terminó en 11 minutos.** Qué pasaba: el script leía el .shp entero (243 MB) desde el zip
    y armaba cada polígono con shapely buscando huecos por contención. Por qué: los polígonos de la Patagonia y
    el Chaco tienen decenas de miles de vértices y cientos de huecos. Qué se hizo: extraer el .shp una vez y pasar
    los anillos tal cual a `rasterio.features.rasterize` (par-impar). Cómo se comprobó: tarda 57 s, imprime las
    celdas por bioma y `npm test` pasa con la grilla.
  - **El Alto Paraná y el Delta quedaban sin bioma.** Qué pasaba: dos ecorregiones no entraban en la tabla. Por
    qué: el .dbf está en latin-1 y leído como utf-8 "Paraná" salía roto. Qué se hizo: probar utf-8 y caer a
    latin-1. Cómo se comprobó: Misiones da selva y las islas de la RN 12 delta en `biomes.test.js`.
  - **Copina salía Chaco.** Qué pasaba: RESOLVE pone las sierras de Córdoba dentro del "Chaco serrano". Por qué: a
    0,025° la ecorregión no separa el pie de las sierras de las cumbres. Qué se hizo: el bioma `serrano` derivado
    por altura (> 750 m en el recuadro de las sierras) con molle, coco, espinillo, tala, pastizal y rocas. Cómo se
    comprobó: test de Copina a 1.500 m y la captura de Copina (rocas y arbustos, árboles de la foto del IGN).
  - **WorldCover ya estaba resuelto por "datos"** (`cobertura.js`): el COG de AWS no tiene CORS y el tiler de
    Planetary Computer sí. Antes de bajar algo, buscar `worldcover` en el proyecto.
  - **Las matas y las rocas se veían de juguete.** Qué pasaba: matas amarillo chillón y bochas blancas cada 20 m
    en Copina. Por qué: la textura de las matas era casi blanca (el color de la instancia la multiplica) y la
    roca tenía un gris de cal con 4 % por píxel de pastizal. Qué se hizo: textura más oscura, granito gris
    0x77706a y rocas sólo 2,4 % en pastizal (12 % en lo pelado). Cómo se comprobó: capturas de Copina antes y
    después (`survey/cache/biomas/despues/`).
  - **La selva parecía un parque.** Qué pasaba: en Misiones, pasto parejo con árboles sueltos. Por qué: el tope
    de 9.000 árboles se repartía parejo en 50.000 píxeles de monte (uno cada 5–6 píxeles) y no había nada bajo
    las copas. Qué se hizo: el tope se concentra en el borde de la ruta (lo único que se ve desde el auto) y ahí
    va sotobosque, tacuaras y helechos. Cómo se comprobó: `survey/cache/biomas/tanda3/misiones.jpg`.
  - **Arbustos negros y colgados.** Qué pasaba: en la estepa los arbustos se veían negros y alguno flotando
    con su sombra abajo. Por qué: el color de las hojas de foliage.js está pensado para una copa a la sombra
    (luminancia ~0,1) y la mata se apoyaba con la altura del centro, que en una ladera deja colgando el lado de
    abajo. Qué se hizo: arbustos ×1,6 de brillo (`k` por instancia en `zoned`), apoyados en el punto más bajo de
    su ancho y hundidos un 10 % más. Cómo se comprobó: capturas de Chubut antes y después.
  - **Matas como estrellas.** Qué pasaba: en Copina las matas eran estrellas amarillas sueltas. Por qué: tres
    planos con hojas muy abiertas, altos y con un amarillo saturado, tres por píxel. Qué se hizo: hojas menos
    abiertas, mata más baja y ancha, colores grisáceos, seis por píxel; y dos o tres arbustos chicos alrededor
    de cada roca. Cómo se comprobó: `tanda3/copina.jpg`.
- **Rendimiento.** `node survey/rendimiento.mjs -27.0505,-55.2505 --gpu --puerto 5197 --segundos 30` (RN 12 en
  Misiones, con la pared de selva): 49 fps, hasta 762 draw calls y 2,5 M triángulos, dentro del presupuesto.
- **Para otros agentes.** "datos": en Misiones, Agrelo y Pinamar hay grandes manchas de suelo casi negro (el
  costado derecho de la RN 12 y el "corte" de la izquierda en la captura vieja): es el suelo de la tesela, no
  sombra ni campo.js. "rutas": la banquina de las rutas asfaltadas puede tomar `tile.biome.tierra` (tierra
  colorada en Misiones). En la tesela del centro de Pinamar `tile.cover` no llega y campo.js no corre.
  - **Las matas seguían pareciendo cuencos.** Qué pasaba: con la textura gris, en Copina las matas eran conos
    negros con borde claro. Por qué: el lienzo guarda el color premultiplicado; el fondo transparente es negro
    y los mipmaps promediaban hojas finas con ese negro y un alfa que pasaba el corte, así que el hueco entre
    hojas se llenaba de negro. Qué se hizo: fondo del mismo gris con 2 % de alfa y sin mipmaps en esa textura.
    Cómo se comprobó: `tanda4/copina.jpg`, matas de pasto con hojas sueltas.
  - **Capturas con `null`.** Qué pasaba: Agrelo y Virasoro sin `tile.biome`. Por qué: Agrelo se cargó mientras
    se editaba campo.js y biomes.js (el servidor sin recarga sirvió un campo.js nuevo con un biomes.js viejo);
    Virasoro y Eldorado caen en pueblos sin bosques de OSM. Qué se hizo: no editar durante una corrida;
    `biomas-capturas.mjs` imprime ahora `cover`/`ortho` y los avisos de campo.js de la consola, y
    `biomas-bosques.mjs` dice si la tesela tiene `wood/forest`. Cómo se comprobó: Agrelo da 12.001 hileras
    al recapturar, `pinares` (RN 14 al sur de Virasoro) 602 pinos y eucaliptos de plantación.
  - **Plantaciones a la vista.** Qué pasaba: la plantación no entraba en cuadro y en el Delta no salía.
    Por qué: los puntos de prueba caían a cientos de metros de la calle, y en las islas OpenMapTiles casi no
    tiene `landuse=forest` (ninguno en las teselas de -34,0 a -34,25). Qué se hizo: los lugares pasan por
    `survey/ruta-cercana.mjs`; en el Delta (`arbolEnFilas`) lo arbolado de WorldCover se planta en filas por
    bloques de ~75 m, cada uno de una especie (álamo, sauce, eucalipto); bajo pinos y eucaliptos, un cuadro de
    pinocha u hojarasca por píxel, inclinado con el terreno (bajo álamos y sauces queda el pasto). Cómo se
    comprobó: `tanda5/pinares.jpg` (filas derechas de pino desde la RN 14) y `tanda5/delta-alto.jpg`.
  - **Maíz en damero de setos.** Qué pasaba: de lejos los surcos eran setos sueltos en cuadros. Por qué: cuatro o
    cinco hileras por píxel de 9,4 m con huecos entre píxeles, dibujadas hasta 260 m. Qué se hizo: siete hileras por
    píxel y hasta ~110 m (de ahí en más queda el color del lote en la foto). Cómo se comprobó:
    `tanda5b/pergamino.jpg`, pared pareja cerca y campo liso al fondo.
  - **Matas en grilla.** Qué pasaba: en Copina las matas estaban todas a la misma distancia. Por qué: seis por
    píxel, repartidas parejo dentro del píxel y del mismo tamaño. Qué se hizo: manchones de 1 a 5 matas (un 30 %
    de los píxeles sin ninguno), corridos hasta medio píxel afuera y con tamaños de 0,5 a 1,7. Arbustos del serrano
    mezclados un 45 % con pajizo (`pajizo`) y los parches de pasto y monte de OSM con `bioma.pasto`. Cómo se
    comprobó: `tanda5b/copina.jpg`. El verde fuerte de las laderas no cambió: es el pasto genérico del sombreado
    de pendientes del suelo (world.js, de datos), no campo.js (aviso abajo).
  - **Pinamar sin campo.** Qué pasaba: en la tesela del centro `tile.cover` llegaba `null`. Por qué: no era
    "construido": el pedido a WorldCover vencía a los 15 s con muchas teselas pidiéndose a la vez (desde node, la
    misma tesela tarda 1,4 s) y el `catch` dejaba la tesela sin campo. Qué se hizo: un segundo intento con 60 s;
    en el bioma costero (`calleArbolada`) pinos y acacias entre 1,5 y 4,5 m del borde de las calles en los píxeles
    construidos. Cómo se comprobó: `tanda5b/pinamar` da 7.742 árboles y 2.214 de calle; Cariló, 217.
- **Para otros agentes (tanda 5, resuelto en la 6).** La arboleda de calle de la costa sale ahora de pino y acacia
  por la región `costa` de foliage.js. El pasto de las laderas toma `bioma.pasto` con el uniform `grassK` del
  suelo (datos: edición chica, anotada en AGENTES.md).
  - **Pinos de copa ancha y tronco en V.** Qué pasaba: el pino de plantación parecía un árbol seco, de copa
    ancha y tronco partido. Por qué: foliage.js tiene un solo tronco (`stem`), que abre cuatro ramas hacia arriba
    desde el 62 % del alto, y una sola forma de copa (tres matas alrededor del eje). Con la copa angosta y el
    tronco alto las ramas salían como púas por encima. Qué se hizo (foliage.js, edición chica): especie con
    `conifer` (el `pino`), con la copa en cuatro pisos en el eje que se achican hacia arriba, y un fuste recto
    aparte (`pole`, con muñones de ramas secas entre el 35 y el 60 % del alto). Lo usan los pinos y todo árbol
    de plantación (`t.plant` de campo.js: el eucalipto de plantación también va derecho). Es una malla más por
    celda de 256 m, sólo donde hay alguno. Cómo se comprobó: `tanda6c/pinares.jpg` y `tanda6c/carilo.jpg`.
    Ojo: `node --check` no avisa si una declaración `const a = …, b = …` se corta con `;` (quedó `r = …` sin
    declarar). Recién falló en el navegador, sin auto, con "Cannot set properties of undefined" en main.js.
  - **Pasto de Corrientes como césped.** Qué pasaba: verde chillón y saturado. Por qué: en el campo, el piso
    es la foto Sentinel-2 tal cual (el mosaico s2maps es muy saturado). Los parches de pasto de OSM y el pasto
    de las laderas usan el verde de `lawn` con un tinte fijo. Qué se hizo: `bioma.pasto` (Iberá y Campos
    0x93965a, Chaco húmedo 0x8f965a, serrano 0x9a9468) da un tinte respecto del verde de siempre 0x81965a
    (`grassTint` en world.js). Se aplica a lo verde de la foto (y lo desatura), al pasto de las laderas y, con
    `coverMat`, a los parches de OSM. Además salen más manchas secas cuanto más amarillo es. Con el verde de
    siempre el tinte es (1, 1, 1, 0) y nada cambia. Cómo se comprobó: `tanda6c/pinares-alto.jpg`.
  - **Pindó flotando.** Qué pasaba: las hojas de la palmera se veían sueltas en el aire. Por qué: el segundo
    tramo de cada hoja se trasladaba con seno y coseno cambiados y quedaba despegado del primero. Qué se hizo:
    el segundo tramo arranca en la punta del primero y cae. Son 16 hojas, la mitad más paradas, y el penacho
    baja 30 cm sobre el tronco. Con las hojas más paradas (de 20° a 43° desde la vertical) el penacho era una estrella de hojas sueltas;
    quedó de 31° a 52°. Cómo se comprobó: `tanda6d/pinares.jpg`.
  - **Pergamino sin molinos ni vacas.** Por qué: salían sólo en píxeles de pastizal, y WorldCover pone casi
    toda la pampa agrícola como cultivo (las pasturas de rotación también). Qué se hizo: también en el cultivo,
    a la mitad y lejos de la calle (donde no hay surcos dibujados). Cómo se comprobó: Pergamino da 3 molinos y
    75 vacas (antes 0 y 0).
  - **Calles de Pinamar.** Los árboles de vereda que pone mapa pasan por `measuredTrees`, que sortea la especie
    por región. Se sumó la región `costa` (de -36,9 a -37,45 y de -57,15 a -56,6: Pinamar, Cariló, Gesell,
    Mar Azul), con pino, acacia y tamarisco. Así no hizo falta tocar lo de mapa.
  - **Punto de Montecarlo.** Qué pasaba: el punto caía en el pueblo y después, pasado por
    `ruta-cercana.mjs`, en un camino de tierra a 250 m de la RN 12. Por qué: `ruta-cercana.mjs` da la calle más
    cercana de cualquier clase. Las teselas con más plantaciones (14 `landuse=forest`) no tienen la ruta: pasa
    por las de al lado. Qué se hizo: `biomas-bosques.mjs` lista ahora los puntos de rutas `trunk`, `primary` y
    `secondary` de la tesela más cerca de una plantación, con la distancia. El punto quedó en la RN 12 a 16 m de
    un lote (-26,5378, -54,7241, rumbo 42), confirmado con `ruta-cercana.mjs` (0,03 m).
  - **Espaldera.** Qué pasaba: las hileras de vid eran la mata gruesa de foliage.js estirada. Qué se hizo
    (sólo en los oasis; la yerba de Misiones sigue con la mata): tres planos verticales a lo largo de la hilera,
    con su propia textura. Lleva hojas de cinco lóbulos de 10 a 15 cm, con huecos y sarmientos, y racimos
    abajo, a la altura del alambre de fruta: 3 de cada 4 de uva negra y el resto blanca. Cada tramo de 6 m varía
    el tono y 1 de cada 7 amarillea (cepas distintas, otoño). Sin mipmaps, por lo mismo que las matas.
  - **Surcos desde arriba.** Qué pasaba: rayas cortas sueltas. Por qué: cada píxel ponía sus hileras corridas
    desde su centro, y las del vecino caían en otras líneas. Además, la mata de tres planos estirada deja de
    canto, vista desde arriba, el plano que va a lo largo, y los otros dos girados se ven como rayitas. Qué se
    hizo, sin costo extra: las hileras van en una grilla común del lote (cada 9,4/7 m, contada desde el origen
    a lo ancho del rumbo), así que las de píxeles vecinos caen en la misma línea. La geometría es un plano
    vertical más uno acostado arriba (dos planos en vez de tres), de 9,8 m de largo.
- Las capturas rotas de la tanda 7 (árboles sin hojas, casas negras, sin foto) eran el contexto WebGL perdido:
  Skia subía los lienzos 2D a la GPU (lo arregló rendimiento con lienzos.js y `survey/turno-gpu.mjs`).
- **Tanda 8: Montecarlo, Agrelo y la calle de tierra del conurbano.**
  - **La RN 12 en Montecarlo sin pinos.** Qué pasaba: al costado de la ruta había selva y la plantación de al
    lado no tenía árboles, aunque la tesela llegaba al tope (6.001 árboles de plantación). Por qué: los lotes se
    plantaban en el orden de la grilla, de norte a sur, y el tope de 6.000 se llenaba con los de los caminos de
    tierra de arriba de la tesela. Qué se hizo: los píxeles de plantación se juntan y se plantan después, primero
    los que están a menos de ~75 m de una ruta (motorway, trunk, primary, secondary; un segundo mapa de distancia
    sólo con esas) y después el resto por la distancia a cualquier calle (`roadsideFirst` en biomes.js, con su
    prueba). Cómo se comprobó: `plantacionRuta` en las stats pasa de 0 a 4.030. `tanda8/montecarlo.jpg` muestra
    el lote de pinos cónicos en hileras a la derecha de la ruta. La pinocha era un damero naranja visto desde
    arriba: ahora es más oscura y se dibuja hasta 900 m (eran 450).
  - **Agrelo sin viñedos.** Qué pasaba: de los viñedos de alrededor sólo salían dos lotes chicos, lejos de la
    calle, en verde lima. Por qué: WorldCover casi nunca da los viñedos de Cuyo como cultivo (los da como
    arbusto, pasto o suelo desnudo), y las hileras tenían el mismo problema del tope (12.001 hileras, todas al
    norte de la tesela). Qué se hizo: world.js pasa también los `landcover` farmland/vineyard de OSM (21.459
    píxeles en Agrelo), que en los oasis pasan a cultivo si eran arbusto, pasto o suelo. Las hileras se ponen
    en el mismo orden que las plantaciones. Las hojas son más oscuras (luz 19-33 % en vez de 26-44 %), porque
    vistas desde arriba, con la normal hacia arriba, salían verde lima. El punto `agrelo` pasó a la ruta
    asfaltada, junto a un viñedo a 7 m (`SUB=vineyard node survey/biomas-bosques.mjs`, con `CLASES` para las
    clases de calle). Cómo se comprobó: `tanda8b/agrelo.jpg` y `-alto.jpg`, con el viñedo pegado a la ruta.
  - **Comparación con foto (Panoramax, enero de 2025, Cipolletti, -33,04215 -68,90775).** En la foto hay una
    cortina de álamos detrás del pasto seco pajizo y de los postes del alambrado. En el juego hay árboles de
    vereda de copa ancha, arbustos y casas. Las cerca de la RN 40 (-33,1206 -68,8798) muestran la banquina seca con
    jarillas, sin viñedos pegados a la ruta. `tanda8c/agrelo-alamos.jpg`.
  - **Calle de tierra del conurbano marrón rojiza.** Qué pasaba: en Escobar (Horacio Quiroga) la calle salía con
    la `tierra` de la pampa (0x6e5d4b, la tierra negra del campo), y en la foto es de tosca: beige grisácea, con
    huellas y piedritas. Qué se hizo: los biomas pueden tener `calle`, el color de la calle de tierra en una
    tesela urbana. La pampa tiene tosca (0x85796a); la tierra colorada de Misiones y los demás biomas siguen con
    su `tierra`. En `pave` (world.js) van además dos huellas un 14 % más oscuras, a ±0,85 m del eje, en el mismo
    lote (sin draw calls de más). El lote de la calle aclara el color ~1,3 veces: con 0xa39885 salía casi
    blanca. Cómo se comprobó: `tanda8c/tierra-escobar-2.jpg` (antes `survey/cache/t5/`), con prueba en
    biomes.test.js.
- **Tanda 9 (cortada por el cierre: diagnósticos hechos, cambios sin aplicar).**
  - **Las cuñas beige planas de Montecarlo.** (La causa era otra: ver "Tanda 10".) Qué pasaba: en la loma de la derecha de `tanda8b/montecarlo.jpg`
    se veían triángulos lisos beige, sin textura. Por qué: no son una calle de tierra. Con `rayo.mjs` (píxeles
    760,390, 900,450 y 1000,520) el primer impacto es `Mesh<roadside`, Lambert sin textura y con color de
    vértice ≈ 0x938c68: la banquina de la RN 12 de roadside.js (rutas). Está 0,6 m por delante del suelo
    (`suelo0s`) a lo largo del rayo. Cada cuadrilátero es plano y cubre 6 m de la cadena, así que, en la loma,
    donde el terreno se curva queda despegado y se lee como una cuña. El píxel 895,412, que cae entre dos
    cuñas, da primero el suelo. Qué se hizo: aviso a rutas en AGENTES.md (apoyar la banquina en tramos más
    cortos o sobre el relieve, darle textura y en Misiones el color de `bioma.banquinaRuta`). Cómo se
    comprobó: `survey/cache/biomas/tanda9/rayos.txt` y `rayo-montecarlo.jpg`.
  - **La línea verde recta de Agrelo: sin identificar.** Los rayos desde la vista alta (`ALTO=1` en
    `rayo.mjs`) pegan en objetos `MeshBasicMaterial` a distancia 0 (lo que está pegado a la cámara), así que
    no sirven para eso. El listado de las mallas visibles de más de 700 m de largo y menos de 60 m de ancho
    (`INFO` con `globalThis.__scene.traverse`) se cortó dos veces con una excepción de node antes de
    imprimir. Queda para retomar.
  - **Rayos desde arriba.** `rayo.mjs` acepta `ALTO=1` (H, F y la rueda, como `biomas-capturas.mjs`) y
    `SALIDA_ALTO=archivo.jpg`. Ojo: desde ahí, los rayos del centro de la pantalla pegan primero en lo que
    tiene la cámara pegado (d = 0). Hay que mirar el segundo impacto o usar `INFO`.
  - **Lo que quedó preparado sin aplicar** (por el cierre, sin probar en captura). En Misiones: la pared de
    selva en el borde de la ruta (planos con textura de hojas, lianas y helechos, girados hacia la ruta con
    el gradiente de la distancia), palmitos y más matas en el borde. Pinos en grilla de 3 × 4 m. La banquina
    roja por `bioma.banquinaRuta` (0x9a4c2e/0xa3563a), que pasa world.js a roadside.js. En Cuyo: álamos en
    columna (`column` en `SPECIES.alamo`) en hileras sobre los bordes de los lotes, y piedritas con jarillas
    en la banquina (`pedregoso` en el monte). La tierra colorada de los caminos de tierra ya estaba
    (`tierra` 0xa44a2c, cuneta 0x8e3f24); el polvo no tiene color por bioma.
  - **Pendiente.** En Agrelo hay una franja de suelo casi negro (píxel 0, 27, 3) entre la vereda y el viñedo, y
    en Montecarlo hay manchas verde oscuro sobre el pasto. En Agrelo, al esconder los materiales de a uno
    (`survey/_tmp_hide.mjs`), el píxel no cambia: no es una malla de campo.js, sino el suelo o más de una capa
    (datos). Las de Montecarlo no se midieron.

## Rendimiento

Medido con `survey/rendimiento.mjs` en esta PC (GPU integrada Intel 0x7D45 por ANGLE/D3D11, ventana de 1280x720, sin vsync), en Escobar, Córdoba centro y el Obelisco: carga, 40 s manejando a 16 m/s por un recorrido fijo que sigue las calles, y una foto de draw calls, triángulos y memoria.

```
npx vite --config survey/vite-medir.config.mjs        # servidor sin recarga en vivo, puerto 5197
node survey/rendimiento.mjs todos --gpu --puerto 5197 --segundos 40 --json salida.json
node survey/rendimiento.mjs escobar --gpu --puerto 5197 --perfil manejo   # + perfil de CPU por función
node survey/huella.mjs 5197 -34.3489646 -58.7904623   # suma de lo armado: comparar dos versiones
```

Imprime por lugar: primer cuadro y barrio armado (ms), cuadros de más de 50 ms y tareas largas durante la carga y manejando, fps con p50/p95/p99, ms de CPU de `render` con y sin redibujar la sombra, draw calls y triángulos del último cuadro (con la sombra), triángulos por dueño (tesela, árboles, barrio, casas…), las 12 mallas visibles más pesadas, celdas armadas (cuántas, ms, la peor) y memoria de geometrías y texturas. Fija `?calidad=alta` (si el juego baja solo a `low` en medio, cambia la distancia de dibujo y no se puede comparar; `--calidad auto` lo deja).

### Presupuesto

Para quien agregue polígonos o efectos (números de esta PC en calidad alta, que es la que tiene que andar):

| | Hoy (Escobar / Córdoba / Obelisco) | Presupuesto |
|---|---|---|
| Draw calls por cuadro (con la sombra) | 930-1230 / 970-1220 / 420-611 | 1000 |
| Triángulos por cuadro (con la sombra) | 5,7-6,4 M / 6,8-7,4 M / 1,0-2,2 M | 5 M |
| CPU de `render` por cuadro (con post.js), p50 | 7-10 ms sin redibujar la sombra, 11-19 ms redibujándola | 10 ms |
| `World.cull` (con el armado de celdas), p50 / p95 | 0,6-0,8 / 1,6-10 ms | 1 / 6 ms |
| Armado de celdas por cuadro | 4 ms (`BUILD_MS`) + las de menos de 140-150 m | 4 ms |
| Etapa de armado de una tesela (cuadro largo) | 0,5-1,5 s (la peor: `pave`) | 0,3 s |
| Geometría / texturas en memoria | 160-200 MB / 300-430 MB | 250 / 400 MB |

Lo que más pesa hoy, para atacar después:

- **La sombra** (main.js, dos cascadas): cuando se redibuja suma 4 a 9 ms de CPU al cuadro (p50 de `render` 11-19 ms contra 7-10 ms) y duplica los draw calls. Cuando se redibujaba en cada cuadro, `WebGLShadowMap.render` era 10 de los 31 s de CPU del recorrido de Escobar; gráficos ya la redibuja cada tres cuadros o al moverse 1,5 m (en la última medición, 4 de cada 10 cuadros). Queda: sacar `castShadow` a lo chico y lejano.
- **Autos estacionados** (models.js, `parkedMeshes`): unos 6.700 triángulos cada uno, hasta 94.000 por malla instanciada; en Escobar las 12 mallas visibles más pesadas eran todas de autos estacionados a más de 700 m (y "barrio", que son casi todo autos, sumaba 2,1 M de triángulos). Les falta un LOD de lejos (una caja con textura alcanza a más de 80 m).
- **Celdas de casas lentas**: en Córdoba una sola celda de suburb.js tardó 1,4 s en armarse (la peor de las demás, 80 ms); el reparto por cuadros no parte una celda: hay que ver qué la hace tan cara.
- **El relieve de relieve.js** (de "datos") era lo más caro de cargar una tesela manejando (5 a 13 s de CPU en 30 s por Córdoba). Desde la tanda 5 va en pasos de 8 ms (ver "El relieve en pasos de 8 ms"): ya no hace tirones, pero sigue siendo CPU que se reparte entre cuadros. Lo que quedó de los cuadros de más de 100 ms manejando: shaders lambert que se compilan tarde (1,1 a 1,6 s cada uno con la PC cargada; `survey/rendimiento.mjs` ahora dice de qué malla son, en `owners`, y lista las tareas largas con sus funciones en `largas`) y alguna celda de casas de suburb.js (hasta 975 ms en la celda -64,-64 de Córdoba).
- **Shaders que se compilan al primer uso**: después de `precompile` (main.js) quedan los de la sombra (`depth`), el PMREM del cielo y las pasadas de post.js, todos en la carga detrás del cartel; manejando, uno o dos por recorrido (ver "Shaders precompilados para el destino equivocado").

### Lecciones

- **Durmientes de las vías en una sola malla.** Qué pasaba: en el Obelisco se dibujaban 1,5 M de triángulos aunque se viera poco. Por qué: los durmientes de una tesela eran un `InstancedMesh` de 50.000 cajas (632.000 triángulos), y three.js recorta una malla instanciada con una sola esfera para todas las instancias: si se ve un pedazo, se dibujan todas (también en la sombra). Qué se hizo: `instancing.js` (`zonedInstances`) parte las instancias en zonas (512 m, 192 m los durmientes) con su esfera cada una, `World.cull` las apaga por distancia (`userData.cull`) y los durmientes no se dibujan a más de 300 m (`far`); lo usan rail.js, signals.js y furniture.js. Cómo se comprobó: Obelisco de 3,75 M a 2,2 M de triángulos por cuadro y de 1,54 M a 0,89 M en calidad automática.
- **Celdas armadas todas en el mismo cuadro.** Qué pasaba: tirones de 0,5 a 6 s al llegar y al manejar. Por qué: barrio.js armaba en un solo `update` todas las celdas que entraban en 305 m, y suburb.js todas las de su radio (más de 100 al llegar); al llegar la ortofoto, `applyOrtho` y `barrio.invalidate()` las desarmaban todas y se volvían a armar juntas. Qué se hizo: `World.cull` les da `BUILD_MS` = 4 ms por cuadro; se arma de la más cercana a la más lejana y lo que está a menos de 140 m (barrio) o 150 m (casas sin armar: sus paredes son las de los choques) se arma igual. Invalidar ya no desarma: marca la celda vieja (`stale`) y se ve la anterior hasta que está la nueva. Una celda de casas sin casas queda `built` (antes, sin mallas, se volvía a armar en cada cuadro). Cómo se comprobó: la peor celda de barrio pasó de 148-521 ms a 20-60 ms (el tiempo de una celda, no de todas), la peor tarea manejando en Escobar de 6 s a 0,5-1 s.
- **Armado de una tesela de corrido.** Qué pasaba: cada tesela nueva congelaba el juego de 2 a 25 s (Obelisco, con la red lenta: 25 y 22 s seguidos). Por qué: `World.load` esperaba la red y después armaba todo sin soltar el hilo, y la ortofoto rearmaba calzadas, árboles y celdas en el mismo `.then`. Qué se hizo: `breathe()` deja pasar un cuadro entre ocho etapas del armado (mapa base, calles, mobiliario, casas, calzadas, edificios, árboles) y en el `.then` de la ortofoto (calzadas, después el resto); las calzadas nuevas se arman aparte y se cambian de una vez. En la carga del viaje (`stream(…, true)`, con la pantalla de carga) no hay pausas: cada pausa espera un cuadro y con SwiftShader un cuadro es casi un segundo (verify.mjs no llegaba a ver las coordenadas en 30 s). Lo armado es lo mismo: cada tesela tiene su azar propio y lo compartido entre módulos (materiales, plantillas) se arma al empezar. Cómo se comprobó: peor tarea de carga en el Obelisco de 25 s a 4,5 s. Que lo armado no cambia (esto y lo de las celdas): `survey/huella.mjs` en Escobar, con dos copias congeladas del mismo momento (con y sin los cambios, cada una con su servidor), da la misma suma de posiciones, colores e instancias en la tesela, los árboles, el barrio y las casas. El relieve de los frentes (`casas-detalle`) cambia de una corrida a otra también sin los cambios (56.864 y 57.476 vértices), igual que la tesela si la ortofoto llega en otro momento: para comparar hay que correr cada versión dos veces.
- **`Batch.tri` y `mark` armaban texto y objetos por triángulo.** Qué pasaba: en el perfil de carga del Obelisco `Batch.tri` eran 1,9 s y `mark` 0,85 s. Por qué: `push(...a, ...b, ...c)`, un `new T.Color` y una clave de texto de la parte (320 m) por triángulo; `mark` armaba 25 claves de texto por cada 6 m de pared. Qué se hizo: colores lineales guardados por hex, sin `...`, la última parte recordada y clave numérica en `occupied`. Mismos números (los mismos valores en el mismo orden).
- **Shaders compilados al dibujar.** Qué pasaba: el primer cuadro con una tesela nueva tardaba hasta 3 s (`getUniforms`/`onFirstUse` en el perfil). Por qué: three.js compila y enlaza el programa al primer uso, sincrónico. Qué se hizo: main.js pone `next.compile = renderer.compileAsync(...)` y `World.stream` lo espera antes de agregar la tesela a la escena (en paralelo con `KHR_parallel_shader_compile`).
- **Matrices de lo quieto.** `updateMatrixWorld` era el 9 % de la CPU manejando: lo de las teselas está en el origen y no se mueve; las mallas de `Batch`, las instancias por zona y las celdas llevan `matrixWorldAutoUpdate = false` (las celdas, después de calcular sus matrices una vez). Quien mueva algo de eso tiene que llamar a `updateMatrixWorld()` a mano.
- **Medir con la página quieta.** Con el servidor de siempre (5194, recarga en vivo) cada archivo que guardaba otro agente recargaba la página en medio de la medición: por eso `survey/vite-medir.config.mjs` (5197, sin recarga). Sin `--disable-gpu-vsync --disable-frame-rate-limit` los cuadros salen de 16,7 ms aunque cuesten 5. Sin `?calidad=alta` el juego baja solo a `low` a mitad de la medición y no se puede comparar. Y la PC la comparten otros agentes: entre dos corridas iguales los fps cambian el doble; para comparar, alternar versión vieja y nueva (una copia sin el cambio en otro puerto) y mirar los cuadros peores, no un promedio.
- **Autos estacionados lejos: el modelo hasta 70 m, una caja después.** Qué pasaba: en Escobar "barrio" eran 1,8 M de triángulos quieto y 2,3 M andando, casi todo autos estacionados (5 a 6,7 mil triángulos cada uno, hasta 94 mil por malla) a cientos de metros. Qué se hizo: `parkedMeshes` (models.js) arma por modelo dos `InstancedMesh` con las mismas matrices y colores: el modelo y una caja de 22 triángulos (carrocería con `instanceColor`, cabina más chica con vidrios oscuros, sombra de contacto) sin `castShadow`. `parkedLod` reparte las instancias por auto según la distancia (barrio.js lo llama cada 4 m que se mueve el jugador), así no hay salto de celda. Cómo se comprobó: `node survey/rendimiento.mjs escobar --gpu --puerto 5197 --cerca 1e9|70` (1e9 = como antes): barrio 1,82 M → 0,20 M triángulos quieto y 2,35 M → 0,13 M andando; total de la escena 5,75 M → 3,08 M. Los fps no sirven de comparación en esa tanda (otros agentes usando la PC). Trampas de la caja: (1) three multiplica `instanceColor` en todos los vértices y los vidrios salían de un rojo o azul casi negro, una cabina negra que de lejos era lo que más se veía: el material (Lambert) aplica la pintura sólo donde el color por vértice pasa 0,5 (la carrocería) y los vidrios quedan grises. (2) Las caras a la sombra quedaban negras (con Standard o Lambert, la luz del cielo sola no alcanza sin las texturas del modelo): un relleno de 0,3 de su color (menos de noche) las deja en (64, 0, 29) en un auto rojo, contra casi 0. (3) Las caras van armadas hacia afuera (`computeVertexNormals`) y alcanza con una sola cara. Para mirarla de cerca: `CERCA=5 GPU=1 PUERTO=5197 node survey/captura.mjs ...`. Una caja blanca alta en la Sierra (copina5, -31.564239 -64.700257) no era esto: ahí no hay estacionados (`parkedLod` ni corre) y el rayo da en una malla Lambert de 16 triángulos de las casas; al aparecer en Escobar el auto en caja más cercano está a 69 m de la cámara y el modelo más lejano a 70. Para verla de cerca: `CERCA=5 GPU=1 PUERTO=5197 node survey/captura.mjs ...`.
- **`pave` repartido entre cuadros.** Qué pasaba: armar las calzadas era una tarea de 1 a 1,5 s por tesela, y otra igual al llegar la ortofoto (el re-pave). Qué se hizo: `pave` es async; cada `PAVE_MS` (8 ms) de armado hace una pausa (`breathe`, o ninguna en la carga del viaje) entre calle y calle, y otra antes de juntas, esquinas y narices. Cada calle se arma entera, así `seg.walk`/`seg.curb` quedan coherentes; no se tocó `pt` ni `gradeRoads` (cruces). Después de la pausa se revisa `group.userData.dead`. Cómo se comprobó: `npm test` pasa; falta medir el peor cuadro de la carga.
- **Celdas lentas de suburb.js (Córdoba).** Qué pasaba: una celda de casas tardaba 1,4 s. Ahora la peor es de 70 a 180 ms, y no por tamaño: la de 180 ms tiene 62 casas y 297 vértices de planta (el polígono más grande, 8). `survey/rendimiento.mjs` lista en `lentas` las de más de 100 ms con esos datos. En el perfil manejando (30 s), `Chunk.add` era la función propia más cara del armado (0,5 de 1,2 s): creaba un `T.Color` y hacía `push(...v)` por cara. Ahora usa un caché de colores y push directo (misma salida, `npm test` pasa). Lo que sigue pesando manejando por Córdoba no es de las celdas: `load` de teselas 4,8 s, `pave` 3,5 s (repartido), y las alturas de relieve.js (`at` 1,9 s, `mesh` 1,3, `decide` 1,2).
- **Calidad automática con la GPU.** Qué pasaba: con GPU=1 (Intel integrada, `--calidad auto`) Escobar y Córdoba bajaban siempre a la calidad baja mientras cargaban (a los 10 s), aunque manejando la mediana era de 9 a 14 ms; y como no vuelve a subir, quedaban en baja para siempre. Por qué: se miraba el promedio de 3,2 s, y la carga (tirones de 1 a 12 s, celdas y calzadas armadas de a 4-8 ms en cada cuadro) es CPU, no GPU. Probado y descartado: sacar los cuadros de más de 250 ms (seguía bajando) y la mediana (bajaba al llegar la foto). Qué se hizo (main.js): se mira el cuadro del 20 % más rápido de cada ventana, no se mide mientras hay teselas cargando (`world.pending`) y hacen falta dos ventanas lentas seguidas. Cómo se comprobó: `node survey/rendimiento.mjs escobar|cordoba --gpu --puerto 5197 --calidad auto` (ahora muestra `limites`, la distancia de dibujo que pidió main.js, y `ventanasCalidad`): las dos quedan en alta; el cuadro rápido de cada ventana manejando es de 6 a 10 ms (en Córdoba hubo una ventana de 40 ms, sola, que ya no baja). Trampa: con `clock = 0` (cargando) la condición `now - clock > 3200` daba verdadera en cada cuadro y volvía a juzgar la ventana vieja: va `clock &&`.
- **Shaders de las celdas al viajar.** Las celdas de alrededor (cercos, veredas, estacionados y su caja, casas) se armaban en el primer cuadro y sus materiales se compilaban ahí, uno por uno. Ahora `travel` (main.js) hace un `world.cull` y un `renderer.compileAsync(scene, camera)` antes de sacar el cartel de carga. Los autos del tránsito y los camiones usan el mismo programa que los estacionados (`model-atlas` con instancias y color), así que quedan compilados con ellos. Manejando por Córdoba sigue habiendo `getProgramInfoLog` (0,46 s en 30 s): son las teselas nuevas, que ya pasan por `compileAsync` en `stream`; no se llegó a ver cuál falta.
- **Memoria al viajar.** `node survey/memoria-viajes.mjs [puerto] [segundos]` (con `RUTA=escobar,cordoba,...` para otro recorrido) viaja en la misma página e imprime geometrías, texturas, programas, mallas y heap después de cada viaje. En Escobar → Córdoba → Bariloche → Obelisco → Escobar, geometrías 449 → 421 y texturas 55 → 72 (la GPU se libera bien). El heap de JS pasa de 450 a 1658 MB, pero yendo y viniendo (Escobar, Córdoba, tres veces) da 442, 638, 964, 763, 875 y 1062: sube y baja, así que son cachés por zona (los JSON por tesela z11 de osm-details.js, roadside.js y villa.js y los parquet de gba.js no se vacían nunca), no una pérdida que crezca en cada viaje. Por las dudas, `World.dispose` ahora vacía `tiles` (que no queden las teselas si algo sigue apuntando al mundo viejo).
- **Memoria de video y contexto perdido (tanda 5).** Los atlas de 2048 de cada auto y moto livianos eran 15 de
  las 65 texturas de la escena y 320 de sus ~450 MB: ahora son de 1024 (`ATLAS_LOD`), y las texturas de Escobar
  bajaron a ~230 MB. Pero lo que perdía el contexto WebGL no era la memoria, eran los lienzos 2D en la GPU (detalle
  en "Verificación"). Para medir: `GPU=1 PUERTO=5197 node survey/memoria-gpu.mjs lat lon [s]` termina con un
  inventario por dueño (malla y material de cada textura, sombra, post.js, renderbuffers del MSAA). Ojo: después
  de perderse el contexto las cuentas no sirven, porque three vuelve a subir todo y lo viejo no se resta.
- **Atlas de 1024 de cerca: no se nota (tanda 6).** `GPU=1 PUERTO=5197 [ATLAS=2048] [DIST=3] node
  survey/auto-cerca.mjs salida.jpg lat lon` pone la cámara a 3 m del estacionado con textura más cercano (models.js
  lee `globalThis.__atlasLod`). En Escobar (-34.34962, -58.79316, un Renault 12 de 4.564 triángulos), las capturas
  con 1024 y con 2048 dan en el auto una diferencia media de 0,13 sobre 255 y máxima de 10, sin ningún píxel de más de
  8: queda en 1024, sin LOD por distancia.
- **Tirones manejando a 120 km/h (tanda 6).** Qué pasaba: en Córdoba a 33 m/s, 45 s, p95 de 86 a 116 ms y 50 a 56
  cuadros de más de 100 ms. Cómo se midió: `survey/rendimiento.mjs --perfil manejo` ahora guarda en `perfil.tareas`
  cada tarea larga del manejo con las funciones de las muestras que caen adentro (y `PERFIL_CRUDO=archivo` el perfil
  entero). Por qué, de lo que salió: (1) ortho-analysis.js `calibrateSurfaces` ordenaba todos los ejemplos por
  cada tramo (`filter` + `map` + `sort`), 0,4 s de un tirón al llegar la ortofoto; (2) en `load`, `streetProps`,
  `streetDetails`, `alignHouses` + `refineHouses` y `Neighborhood` iban en la misma etapa (tareas de 0,75 a 1,1 s),
  y en `refineHouses` cada pedazo se comparaba con `touches` contra todas las medias sombras y cajas cercanas; (3)
  la sombra del faro de noche y la lluvia cambiaban la clave de todos los programas. Qué se hizo, sin cambiar lo
  armado: `calibrateSurfaces` guarda los K más cercanos en un arreglo chico (comparado con el de antes en 53.699
  consultas al azar, con empates: 0 distintas; 6.000 tramos: 38,7 s → 1,1 s en node); tres pausas más en `load`
  (mismo orden de los pasos); `refineHouses` descarta por caja antes de `touches`; main.js `precompileVariants`
  compila al viajar con la sombra del faro de los dos lados y la lluvia visible (three guarda los dos programas).
  Cómo se comprobó: la peor tarea de `load` bajó de 1.109 a 519 ms. El resto no se pudo separar del ruido: la PC
  tenía dos Chromium de otros agentes con la GPU, y entre corridas iguales fps y p95 van de 20 a 25 fps y de 86 a
  116 ms. No se llegó a "sin cuadros de más de 100 ms". Lo que queda, por tamaño: `pave` → `joints` y
  `roundCorners` (0,2 a 0,4 s sin pausa, `level` → `surfaceAt` → relieve.js `eval`); dem.js `conditionDem` (0,4 s
  de un tirón por tesela, de datos); 1 a 3 programas lambert por recorrido que se compilan al dibujar (materiales
  de celdas que aparecen por primera vez lejos de donde se viajó, con `onBeforeCompile` de `weathered`) y los `depth`
  de la sombra, que `compileAsync` no cubre. Se probó y se volvió atrás: un presupuesto por cuadro compartido por
  todas las cargas (`breathe` las soltaba de a una hasta 12 ms). Daba 40 fps, p50 17 ms y p95 44 ms, pero al final
  del recorrido había 1 tesela cargada contra 2 a 4: el mundo no llegaba a armarse a 120 km/h. Cuadros más cortos a
  costa de que falte el mundo no sirven; para retomarlo, el presupuesto tiene que crecer cuando hay teselas por
  armar cerca del auto.
- **Una herramienta de medición rota parece un error del juego.** Qué pasaba: tres corridas seguidas terminaban
  en "No se pudo cargar la zona". Por qué: el código que survey/rendimiento.mjs inyecta en la página (el
  `render` envuelto) usaba `process.env`, que en el navegador no existe; world.js atrapa el error con
  `console.warn` y la página no tira ningún `pageerror`. Qué se hizo: si la página no carga, rendimiento.mjs
  imprime el cartel y los `console.warn` con su pila; así se vio en la primera corrida. Regla: lo que corre en
  la página no lee nada de node; se le pasa como argumento.
- **Shaders precompilados para el destino equivocado.** Qué pasaba: después de `travel`, el primer cuadro compilaba
  igual 55 programas (lambert, depth, nubes, physical) y tardaba 3 a 10 s. Por qué: post.js dibuja la escena en
  `post.color`, un destino lineal, y la clave de cada programa de three incluye el espacio de color de salida;
  `compileAsync(scene, camera)` sin destino armaba los programas para el lienzo (sRGB), que después no se usaban.
  Qué se hizo: `precompile(object, target)` en main.js pone `post.color` como destino mientras llama a
  `compileAsync` (para las teselas nuevas y para la escena entera al viajar). Cómo se comprobó:
  `survey/rendimiento.mjs` lista en `tarde` los programas que se crean dentro de `render` (con su clave): Córdoba
  55 → 23, y manejando 30 s a 120 km/h quedan 2 (un lambert de 0,6 s y un depth de 0,1 s). Lo que queda en la
  carga (detrás del cartel) no lo cubre `compileAsync`: los `depth` de la sombra (9), el PMREM del cielo (3) y las
  pasadas de post.js.
- **`getProgramInfoLog` en producción.** three lee el registro de cada programa para avisar errores
  (`renderer.debug.checkShaderErrors`): 0,5 a 0,66 s de CPU propia en 30 s de Córdoba, porque obliga a esperar
  la compilación en paralelo. main.js lo deja sólo con el servidor de desarrollo (`import.meta.env.DEV`): con
  `vite-medir` (que es de desarrollo) se sigue viendo en el perfil.
- **Costo de rigid.js.** `globalThis.__rigid` (main.js) suma el tiempo de `drive` y los pasos. Córdoba a 120 km/h,
  30 s: 82 µs por paso, 2.364 pasos, 9,9 ms por segundo de juego (con la PC al 100 % por otros agentes había dado
  141 µs y 17 ms por segundo). Es poco al lado de `render` (12 ms por cuadro de p50).
- **Tirones de la carga a 120 km/h.** `node survey/rendimiento.mjs cordoba --gpu --puerto 5197 --vel 33 --perfil
  manejo`: p50 26 ms, p99 618 ms, peor cuadro 2,7 s y 40 cuadros de más de 100 ms en 30 s; no se llega a "sin
  tirones". De `load` (8,6 s de CPU incluida): relieve.js `eval` 3,5 s (sobre todo desde `height` en `pave`),
  `mesh` 2,7, `decide` 2,5, `sampleCell` 1,7, `fromLayers` 1,0; `pave` 3,3 (ya en tramos de 8 ms);
  `refineHouses` 0,8. Qué se hizo, sin cambiar lo armado: (1) world.js deja pasar un cuadro entre
  `relief.fromLayers` y `relief.mesh` (eran una sola etapa; `mesh` no cambia nada de lo que lee `at`, y
  `relief.stats.ms` no cuenta la pausa); (2) `endKey` de world.js es un número y no un texto "x,z" (0,6 s de CPU
  propia en 30 s: se arma cientos de miles de veces por tesela en `foreign` y las uniones; los mapas iteran en
  orden de inserción, así que da lo mismo). Lo que falta es de "datos" (aviso en AGENTES.md): llevar
  `mesh`/`decide`/`sampleCell` a un worker o partirlos cada 8 ms como `pave`. El recolector de basura es el
  otro grande (2 a 11 s propios en 30 s según la corrida): lo que más ayuda es no armar arreglos y textos por punto.
- **Cachés por zona con tope; el mundo viejo no se soltaba.** Qué pasaba: el heap de JS subía en cada viaje (450 →
  1.658 MB en cinco). Primero: las teselas z11 de osm-details.js, roadside.js y villa.js se guardaban para
  siempre; ahora pasan por `remember` (lru.js, las 8 últimas de cada una; gba.js ya tenía tope de 60 grupos). Con
  eso, Escobar → Córdoba → Bariloche → Obelisco → Escobar da 431 → 1.182 MB (antes 1.658), con geometrías y
  texturas de la GPU estables (650 → 662, 64 → 80). Pero ida y vuelta Escobar ↔ Obelisco sigue subiendo unos
  550 MB por vuelta (437 → 1.007 → 1.560): no son cachés. Contando objetos por prototipo
  (`Runtime.queryObjects` de CDP, después de `gc()`) quedan vivos todos los `World` (1 → 2 → 3), sus `Barrio` y
  `Neighborhood` (3 → 6 al volver a Escobar) y los objetos `BufferGeometry` y `Mesh` (1.387 → 4.488 y 3.256 →
  10.717), aunque `dispose` ya libera la GPU y vacía `tiles`: algo de afuera sigue apuntando al mundo viejo o a
  sus teselas. A ese ritmo, con el tope de unos 4 GB de heap por pestaña, seis o siete viajes alcanzan para que
  Chromium cierre la página. Por qué: una instantánea del heap (CDP `HeapProfiler.takeHeapSnapshot`, camino más
  corto desde la raíz hasta cada `World`) dio `window.sidesAt[0]` → una función → su contexto → `this` = el
  `World` viejo. Era una ayuda de consola de world.js (`globalThis.sidesAt.push(...)` por tesela) armada adentro
  de `load`: en V8 todas las funciones de un mismo alcance comparten un solo contexto, así que cada una retenía
  todo el armado de su tesela (calles, lotes, `Batch`, mallas) y el mundo. También se quedaban las teselas que
  se descargan manejando. Qué se hizo: `sidesNear(roads, ll)` afuera de `load` (con `this.ll.bind(this)`, no una
  flecha, que también capturaría el contexto), guardada en la tesela, y `globalThis.sidesAt(lat, lon)` busca en
  las teselas del mundo actual. Cómo se comprobó (sin ventana, 25 s después de viajar y con `gc()`): Copina →
  Córdoba, 2 → 1 `World` vivo y heap 228 → 155 MB; Escobar → Copina y Escobar → Obelisco, 1 `World`. Regla:
  nada que se cuelgue de `globalThis` (o de un módulo) puede ser una función armada dentro de `load`. Con
  ventana (tanda 5): Escobar → Obelisco da 1 `World` desde que llega hasta los 90 s (un `WeakRef` al viejo ya
  está vacío a los 0 s: no quedaba trabajo en vuelo), y la ruta de cinco viajes (`node survey/memoria-viajes.mjs
  5197 60`, que ahora imprime `mundos`) da 1 en cada parada, con heap 461 → 380 → 411 → 780 → 542 MB. El "3
  `World`" de una corrida de 20 s de la tanda 4 no se repitió en estas dos corridas con ventana (no se supo
  por qué dio 3 aquella vez; quizás la página tenía todavía el world.js de antes del arreglo). Tanda 6, con
  ventana y 60 s por parada: 1 `World` en las cinco paradas y heap 462 → 381 → 411 → 788 → 552 MB (geometrías 653 →
  570 → 390 → 538 → 671, texturas 65 → 68 → 71 → 91 → 81).
- **El relieve en pasos de 8 ms.** Qué pasaba: armar el relieve de una tesela (relieve.js `fromLayers` y `mesh`)
  eran dos tareas sin soltar el hilo; medidas en node con las teselas exportadas (y la PC ocupada por otros
  agentes): `setRoads` 0,1 s en Copina y 0,7 s en Cosquín, `mesh` 0,2 s en Miranda, 1,1 s en Uspallata y 2,7 a
  6,6 s en Cosquín y Mar del Plata. A 120 km/h entra una tesela nueva cada pocos segundos. Por qué: son bucles largos de cálculo puro: la membrana (160 + 120
  vueltas sobre todos los nudos), el límite de pendiente (hasta 2.000 vueltas sobre las aristas), y en `mesh` la
  grilla de 129 × 129 alturas y `decide`, que muestrea 25 u 81 puntos por celda tocada (Cosquín: 500.000
  triángulos). Qué se hizo: cada uno tiene su versión generador (`membraneSteps`, `limitGradesSteps`,
  `setRoadsSteps`, `fromLayersSteps`, `meshSteps`) que hace `yield` entre vueltas, filas o celdas; las de siempre
  (`mesh()`, `setRoads()`…) los corren de un tirón con `finish`, así que los tests y survey/ no cambian. world.js
  `stepped` los corre en `load` con una pausa (`breathe`) cada `PAVE_MS` como `pave`, y `relief.stats.ms` no
  cuenta las pausas. Es seguro partirlo: el relieve de una tesela sólo lo lee su propia carga hasta que se
  publica en `tiles` (no hay otra tarea en vuelo que llame a `height` en ese tramo). Se descartó el worker: no
  hizo falta (cada paso es de décimas de ms) y habría que pasar de vuelta todo lo que usa `at` (tramos, índice,
  máscaras). Cómo se comprobó: (1) la malla es idéntica byte a byte (`mesh` de antes contra `meshSteps` en las
  seis teselas exportadas de datos/cache/teselas: Copina, Cosquín, Mar del Plata, Miranda, Portezuelo,
  Uspallata); (2) `node survey/alturas-grilla.mjs` (alturas de `World.height` en una grilla de 121 × 121 puntos
  cada 25 m) antes y después: Copina 12.123, Cosquín 14.641 y Escobar 11.907 puntos iguales, ninguno distinto;
  (3) el paso más largo entre dos `yield` es de 129 llamadas a `eval` (una fila de la grilla, unos 0,1 ms); los
  pasos de más de 8 ms que se ven medidos en node son la PC ocupada o el recolector, no el código.
- **La caja blanca de copina5 no era un estacionado.** La geometría de 1,63 × 2,08 × 1,84 m que se veía cerca es
  `clump` de foliage.js (8 tarjetas, 16 triángulos, material `leaves` con `alphaTest`), que usan las copas y los
  arbustos de campo.js; las cajas de los estacionados no tienen textura y son de 22 triángulos. Reproducido tres
  veces en el mismo punto (para los dos lados de la calle), ya no aparece; lo más probable es una mata dibujada
  opaca mientras biomas cambiaba su textura esa noche.
- **Sombra de lo chico y lejano: no se hizo.** El mapa de sombras del sol (post.js, dos cascadas hasta 300 m en alta) se dibuja entero cada 3 cuadros. Lo chico (postes, carteles, mobiliario) son `InstancedMesh` repartidos en zonas de 512 m (instancing.js): sacarle `castShadow` según la distancia es por zona entera, y una zona de 512 m casi siempre toca los 60 m de alrededor. Hacerlo bien pide zonas más chicas sólo para la sombra (más draw calls) o una copia en caja como la de los estacionados. Queda para gráficos (dueño de la sombra): `WebGLShadowMap.render` fue 2,5 s de 30 manejando por Córdoba, el 8 %.

## Cruces, rulos y bajadas de autopista

Alturas de calzadas, ramas y puentes en `rasante.js` (bridges.js lo reexporta y dibuja lo de abajo); el inglete de
las curvas en el `pt` de `pave` (world.js, `miterOf`). Lugares de revisión (distribuidores, tréboles y entradas a
ciudades; `survey/distribuidores.mjs lat lon` lista los nudos de ramas de una zona):

| nombre | lugar | lat, lon |
|---|---|---|
| esc1 | Trébol de la Panamericana y la RP 25, Escobar | -34.356891, -58.798151 |
| terra | Panamericana sobre la RP 25 (25 de Mayo), Escobar: estribos | -34.357086, -58.798398 (rumbo 28) |
| gp | Gral. Paz y Panamericana (Puente Saavedra) | -34.544534, -58.489301 |
| pil | Panamericana ramal Pilar, km 50 | -34.449548, -58.905658 |
| lp | Autopista Bs. As.–La Plata, entrada a La Plata | -34.876378, -57.969607 |
| cba1 | Circunvalación de Córdoba y autopista a Rosario | -31.396180, -64.127304 |
| cba2 | Circunvalación y salida a Carlos Paz | -31.431818, -64.264780 |
| ros | Circunvalación de Rosario (A008) | -32.888105, -60.715469 |
| mdp | Entrada a Mar del Plata (RN 2) | -37.994720, -57.594136 |
| can | Rotonda de Cañuelas (RN 3 / RN 205) | -35.022065, -58.747410 |
| are | San Antonio de Areco (RN 8) | -34.244449, -59.438754 |
| luj | Luján (Acceso Oeste) | -34.556169, -59.099917 |
| zar | Zárate (RN 12 / RN 9) | -34.118928, -59.019351 |

Herramientas (en `survey/`): `vistas.mjs nombre lat lon [radio] [vistas] [rumbo]` (ortofoto y juego desde arriba
lado a lado, oblicuas n/e/s/o, bajas bn/be/bs/bo, y `capo`/`atras` con la cámara del juego; escribe
`survey/cache/cruces/`), `volcar-calles.mjs nombre lat lon` (las calles de las teselas con sus alturas, a JSON) y
`alturas-ramas.mjs nombre...` (sobre ese JSON: jorobas en la autopista puestas por una rama, pendientes de más del
8 %, tramos en V, quiebres de pendiente y escalones en los nudos), `recorrer.mjs nombre lat lon [radio]` (recorre en
el juego cada rama y puente metro a metro con `world.nearest`, como el auto, y un rayo contra las mallas: saltos,
calle equivocada, flotar o hundirse).

- **Autopistas con joroba por una rama.** Qué pasaba: en Gral. Paz y Panamericana la autopista subía casi 1 m donde
  se le juntaba una rama, y en La Plata (-34.8815, -57.9574) 5,6 m. Por qué: todas las calles se graduaban juntas con
  "conos" (cada nudo, a lo sumo a la altura del vecino menos la pendiente); una rama corta que sale de la punta de un
  puente levantaba su otra punta, que es un nudo de la autopista, y con él toda la autopista alrededor. Qué se hizo:
  `rasante.js` gradúa en fases. 1) Las calles que no son ramas, solas. 2) Las ramas: sus puntas en una calle
  principal (autopista, autovía, primaria, secundaria) quedan fijas, en una menor la pueden levantar; y un techo
  (Dijkstra desde los nudos fijos) no las deja subir más de 10 %. 3) Las V. 4) Las curvas verticales. Además la
  cadena de nudos de las V no pasa de rama a calle (eso era lo de La Plata). Cómo se comprobó:
  `alturas-ramas.mjs` en los 12 lugares: jorobas de 1 (gp) y 2 (lp) a 0; `rasante.test.js` ("una rama corta que
  sale de un puente no levanta la autopista").
- **Bajar en V entre dos puentes cercanos.** Qué pasaba: entre dos puentes a 100–200 m por la misma calle la calzada
  bajaba al piso y volvía a subir (11 tramos en V en gp). Por qué: cada punta de puente sólo levantaba su cono.
  Qué se hizo: `fillDips` sube los nudos de una cadena de dos tramos hasta la recta entre dos altos a menos de
  250 m, y `rise` no hace la "carpa" en un tramo con las dos puntas altas y menos de 250 m. Cómo se comprobó: 0 V en
  los 12 lugares; prueba "dos puentes a 150 m".
- **Quiebres de pendiente de golpe.** Qué pasaba: al pie y arriba de cada rampa la pendiente pasaba de 0 a 7,2 % en
  un metro (el auto saltaba al llegar arriba; 115 quiebres de más de 5 % en gp). Qué se hizo: curvas verticales
  parabólicas: en cada nudo de dos tramos una corrección `k(D−s)²/4D` en los dos (D hasta 20 m), y en el pie de la
  carpa dentro del tramo (D hasta 12 m); pendientes por clase (5,5 % autopista y autovía, 6,5 % ramas, 7,2 % el
  resto). Cómo se comprobó: 4 quiebres de más de 5 % en gp (ramas de 30 m entre dos alturas fijas), 0 en el resto;
  prueba "quiebre de pendiente redondeado" (la pendiente no cambia más de 1 % por metro).
- **Rulos y curvas dentadas.** Qué pasaba: en los rulos (Escobar, gp) el asfalto, las defensas, las barandas y los
  taludes eran rectángulos de 6 m girados: una cuña afuera de cada quiebre y un pisado adentro, que de lejos se
  veía como un serrucho. Qué se hizo: inglete en `pt` de `pave`: en el primer y el último trozo de un tramo cuyo nudo
  tiene sólo otro tramo de ancho parecido, cada punto se corre a lo largo del tramo `o·tan(θ/2)` (hasta la
  bisectriz del quiebre, tope ±0,6 por metro de costado); la altura sigue usando el t sin correr. En los cruces
  siguen los discos de `joints()`. Cómo se comprobó: cuenta a mano del corrimiento (los dos lados caen en el mismo
  punto con el tramo en cualquier sentido) y las vistas `esc1-*` contra `esc1d-*`.
- **Estribo de hormigón y talud cortado (Panamericana sobre la RP 25, terra1–5 de mapa).** Qué pasaba: bajo la
  punta del puente un muro gris del piso a la losa y, al lado, el talud del costado de la rampa terminaba cortado en
  seco: de cerca, una pared verde. En la foto el terraplén envuelve la punta con un cono de talud (cono de derrame)
  hasta la vereda, y del estribo sólo se ve la pared en sombra. Por qué: `span()` ponía un muro lleno con aleros en
  cada estribo; mapa probó un estribo abierto, pero el pie del talud siempre pisaba la RP 25 y volvía al muro. Qué
  se hizo: a cada lado de la punta, un cuarto de cono 1:1,7 (ocho gajos) que gira del talud del costado hacia
  adentro del puente; cada radio se acorta mientras su pie quede a menos de 1 m de una calle de abajo
  (`overlaps(x, z, pad, ignora, below)`: sólo calles a menos de la mitad de la altura del puente), y donde se acortó
  un murito cierra hasta el piso. Bajo la losa, si el talud entra 1,5 m o más, estribo abierto (cabezal de 0,8 m,
  talud y murito al pie); si la calle pasa pegada, la pared, ahora del gris claro (con el oscuro, a la sombra de la
  losa salía casi negra). El tono del cono cambia pendiente abajo y no por gajo (si no, desde arriba se ve un
  abanico). Cómo se comprobó: prueba "estribo con conos de talud" en bridges.test.js (nada bajo 2 m a menos de 0,8 m
  del borde de la calle de abajo, ninguna cara de hormigón de más de 5 m); capturas `terra6-*`.
- **Losa que no coincidía con el auto sobre los puentes.** Qué pasaba: `recorrer.mjs` en Gral. Paz daba saltos de
  1,1 a 1,4 m de un metro al siguiente sobre las ramas en puente, y `sondear.mjs -34.545460 -58.494192` mostraba el
  asfalto dibujado hasta 1,17 m arriba de donde iba el auto (el auto se hundía en la losa). Por qué: la losa iba a
  6,2 m sobre el terreno punto a punto, y bajo un puente el relieve (relieve.js) tiene el desmonte, las cunetas y
  los taludes de la calle de abajo: el auto, que lee la altura metro a metro, bajaba y subía con ese pozo; la malla,
  con vértices cada 6 m y en los bordes, no. Qué se hizo: cada cadena de tramos de puente seguidos lleva una base
  lisa, la recta entre el suelo de sus dos puntas (partida donde el suelo de un nudo del medio sobresale más de
  2 m); `r.base` y `r.ground` en el tramo, `baseAt` en rasante.js. `deckAt` devuelve la altura sobre el terreno
  que corresponde a esa base (así el auto, el tránsito de city.js y `nearest` no cambian), el `pt` de `pave` y
  `surfaceAt` dibujan sobre la base, y lo que tiene que llegar al piso (pilas, pared del estribo, pie de los
  taludes) usa `pt(t, o, h, true)`, altura sobre el terreno del lugar. Cómo se comprobó: npm test; `sondear.mjs` en el punto del
  salto: el tablero baja liso 2 cm por metro y el dibujo coincide con el auto (0,00-0,01 m); `recorrer.mjs gp` con el
  relieve nuevo: el peor salto de las 8 ramas elevadas del rulo es 0,09 m por metro (antes 1,1-1,4).
- **Saltos que eran de la prueba (recorrer.mjs).** Qué pasaba: `recorrer.mjs gp` daba saltos de 1,1 m en 5 ramas, todos
  "lift 0 → 1,14". Por qué: la cadena entra y sale de las teselas cargadas; al volver a una, el recorrido seguía con
  la altura de antes del hueco (o 0), y a mitad de una rama (lift 1,1 m) `nearest` elegía la calle de abajo que
  pasa a 10 m, la de altura parecida. Qué se hizo: después de un hueco (fuera de tesela o sin calle) no se compara
  con el punto anterior y `nearest` elige sin altura previa; `jumpAt` dice además el lift de antes y de después.
  Cómo se comprobó: mismas cadenas, de 1,14 a 0,08 m. Queda una rama corta a nivel con 0,53 m (lift 0 → 0, un
  escalón del terreno entre dos calzadas a nivel, -34.546111,-58.492300) y debajo de los puentes el rayo toca un
  tablero a 2,4 m del auto en tres ramas (sinkAt), sin revisar.
- **Draw calls en el rulo de Gral. Paz** (`rendimiento.mjs -34.544534,-58.489301 --gpu --puerto 5197`, calidad alta,
  con la PC cargada): 685 draw calls y 2,3 M triángulos, dentro del presupuesto (1000 / 5 M); no hizo falta juntar
  nada. La memoria sí se pasa (geometría 322 MB, texturas 607 MB), pero lo pesado son las teselas y las casas, no
  los cruces.
- **Rotondas: ceda el paso en cada entrada.** Qué pasaba: las rotondas (Escobar, Pilar) tenían corona, cordón
  blanco e isleta, pero ninguna entrada tenía línea ni cartel de ceda el paso, salvo que OSM marcara el nodo (casi
  nunca). Qué se hizo: `ringArms(ring)` (world.js) busca los brazos que entran al anillo (los de mano única que
  salen no); `rings()` pinta en cada uno la línea de ceda el paso (trazos de 50 cm cada metro, 30 cm de ancho, de
  través 0,4 m afuera de la corona, sobre la mano que entra) y `ringYields` agrega un CEDA EL PASO a 8 m del anillo
  como si viniera de OSM, que pone signals.js (si no hay uno de OSM a menos de 20 m). Trampa: `ends`/`endKey` se
  arman más abajo en `load` (`const`): llamarlos desde algo que corre antes (los carteles) es un error de "zona
  muerta"; `ringArms` busca los brazos por distancia a los nudos del anillo.
- **Carril de aceleración y de desaceleración.** Qué pasaba: donde una rama corre pegada a la autopista, la línea de
  borde de la autopista se cortaba (cae sobre otra calzada) y entre la rama y el primer carril no quedaba ninguna
  línea. Qué se hizo: en ese corte, si lo que tapa el borde es una rama a nivel casi paralela (`merging`, menos de
  25°), la línea va a trazos de 2 m cada 4 m y 30 cm de ancho, como en la Panamericana.
- **Talud hasta el pie en vez de muro gris (terra y todo el país).** Qué pasaba: en la RP 25 bajo la Panamericana
  (Escobar, `survey/cache/cruces/terra.jpg`) a la derecha del puente se veía una pared de hormigón oscuro de
  toda la altura (rayo.mjs: color 0x83827c, el muro de contención del terraplén) donde la foto tiene pasto hasta
  el cordón. Por qué: el terraplén miraba sólo dos puntos (el pie a 1,7·h y la mitad); si cualquiera caía a menos
  de 0,5 m de otra calzada, todo el costado era muro. Qué se hizo (bridges.js `span`): se mide cuánto lugar hay
  de costado (cada 0,5 m) y el talud baja 1:1,7 si entra; si no, más parado, hasta 1:1, y sólo lo que a 1:1 no
  llega al piso es muro, al pie. Lo mismo en los conos del estribo (cada gajo a su pendiente, murito sólo si a
  1:1 no llega) y bajo la losa (estribo abierto si el talud entra a 1:1). El lugar se mide en cada punta del
  trozo de 6 m (a 0,8 m del borde de la otra calzada) y cada punta baja con el suyo: medido sólo en el medio, con
  la RP 25 en diagonal el pie de una punta caía sobre el asfalto (terra2); con el mínimo de las tres, el trozo
  pegado al estribo volvía a ser muro (terra3). Cómo se comprobó: tests "Terraplén con una calle al lado" y
  "Terraplén con la calle de abajo en diagonal" (bridges.test.js) y `comparar.mjs terra4`: pasto que baja en
  diagonal hasta la vereda, con una cuña de muro sólo donde la calle pasa pegada al estribo.
- **Talud con textura de pasto, vereda con cordón amarillo al pie y más parado (terra5, terra6).** Qué pasaba
  (terra4 contra la foto): el talud eran polígonos verde liso; la RP 25 no tenía vereda bajo la autopista (la foto:
  baldosa y cordón amarillo hasta el pie del talud) y quedaba una pared gris de ~2 m al pie. Qué se hizo:
  (1) `span` recibe un lote `green` y en world.js es el de pasto (`grass`, con `roadMat`): el sombreador de la
  calle le pone la textura de pasto con manchas secas a todo color verde (taludes de costado, conos y talud bajo la
  losa; la banquina de arriba también). Ya no hacen sombra (sólo `flat` la hace); el tablero sí. (2) `bankWalk`
  (world.js): en una tesela urbana, el trozo de calle (de barrio a troncal, a nivel) que tiene a 3 m del cordón el
  talud de un terraplén de más de 1 m lleva vereda de baldosa entera y cordón amarillo de ese lado, aunque
  `sideWalk` diga que no (la ortofoto mide "pasto": es el talud). `bankOverlaps` (lo que se le pasa a `span`)
  cuenta esa vereda (2,9 m desde el borde) como lugar ocupado, así el pie del talud queda detrás. (3) Si el talud
  no entra a 1:1,7 baja hasta 1:0,8 (`STEEPEST`, antes 1:1) antes de dejar muro. Lo que queda (terra5): el muro
  sigue, porque no hay lugar. El puente de OSM sobre la RP 25 (16,8 m de ancho) termina a 9,8 m del eje de la
  25 de Mayo (mano de 7,6 m): entre la vereda y el estribo quedan ~3 m, y un cono de 6,2 m pide 10,5 a 1:1,7 u 8
  a 1:0,8 de pared casi. En la realidad el puente es más largo que lo marcado (OSM marca puente sólo sobre la
  calzada). Pendiente general: alargar el puente (o tratar como viaducto el trozo de terraplén pegado al estribo)
  hasta que el cono entre; hoy `rise` y el armado de tramos no lo permiten sin partir tramos. Cómo se comprobó:
  `comparar.mjs terra5/terra6`, npm test (los tests de bridges.test.js pasan sin `green`, que cae en `solid`).
- **El auto andaba por la copia de la tesela vecina (gálibo de 2,4 m en Gral. Paz).** Qué pasaba:
  `recorrer.mjs gp` marcaba asfalto 2,4 m sobre el auto (sinkAt -34.545501,-58.490897). `sondear.mjs` mostraba dos
  ramas casi encima (0,2 m) a 1,5 y 4,0 m. Por qué: no son dos ramas, es la misma: cada tesela trae las calles de
  la vecina hasta 64 unidades (~31 m) pasado el borde y las gradúa por su cuenta (`survey/cruces-sin-nudo.mjs` y
  el volcado: una tesela la sube de 1,44 a 5,41 y la otra la baja de 4,60 a 1,88). `pave` sólo dibuja lo de su
  tesela (±3 m), pero `World.nearest` aceptaba las dos copias y, siguiendo la altura que traía, el auto se
  quedaba en la que no se ve. Qué se hizo: `nearest` descarta lo que cae fuera del área de su tesela más 3 m,
  salvo que la tesela del punto no esté cargada. Cómo se comprobó: `recorrer.mjs gp` ya no marca el asfalto
  2,4 m arriba, pero ahora el auto pisa el escalón que se dibuja en el borde de las teselas: 1,12 m en
  -34.546441,-58.491275 (lift 10,11 → 8,99) y 0,52 m en -34.545620,-58.491178. Pendiente: que las dos teselas
  gradúen igual la franja compartida (hoy cada una toma de semilla, en la punta de la franja, la vecina graduada
  sola, sin su propia semilla; habría que graduar la red propia junto con la de la vecina). Pilar
  (`recorrer.mjs pil`, Ruta 8 y Panamericana): todo bajo 0,04 m.
- **Escalones del terreno entre dos calzadas a nivel (aviso a relieve).** `recorrer.mjs` en Escobar (-34.357383,
  -58.798824) y en Gral. Paz (-34.546111,-58.492300) marca saltos de 0,5-0,65 m con lift 0 de los dos lados:
  `sondear.mjs` muestra que el terreno (`w.height`) pega el salto en un metro (25,86 → 26,51) y el trozo de 6 m
  del asfalto queda 0,69 m sobre el auto. Son las camas de dos calles que el relieve aplana a distinta altura sin
  rampa entre ellas (relieve.js, no es de las alturas de las calles).
- **Escalón en el borde de las teselas: las dos gradúan igual la franja compartida.** Qué pasaba: con `nearest`
  filtrando por tesela, el auto pisaba el escalón entre lo que dibuja una tesela y lo que dibuja la vecina (1,12 m
  en -34.546441,-58.491275 y 0,52 m en -34.545620,-58.491178, rulo de Gral. Paz). Por qué: cada tesela graduaba
  sus calles (que llegan ~31 m pasado el borde) con una semilla en la punta cortada sacada de la vecina graduada
  sola; la vecina, graduada sin la red de este lado, daba otra rasante (la misma rama, 1,44 → 5,41 en una y
  4,60 → 1,88 en la otra), y el resultado dependía de qué se veía de cada lado. Qué se hizo: `load` (world.js) ya
  no gradúa la vecina aparte: junta lo propio con las calles de las vecinas por donde sale alguna calle (todas las
  clases, no sólo autopistas; a menos de 600 m del borde, en orden de vecina) y gradúa todo junto
  (`withNeighbors` en rasante.js). Así las dos teselas ven la misma red cerca del borde y les da la misma
  rasante, sin importar el orden de carga. Trampas: (1) la punta cortada no es un vértice de OSM: la tesela la
  redondea a su unidad (~0,5 m) y queda hasta 0,35 m al costado de la línea de la vecina (en terra, una copia
  quedó suelta a 0 m mientras la vecina subía a 6,2): el tramo de la vecina se parte en la punta propia si pasa a
  menos de 0,6 m y es de la misma clase. (2) Lo de la vecina que ya está en lo propio (misma clase, paralelo, a
  menos de 0,6 m en las dos puntas y el medio) no se suma: un nudo de tres tramos corta las cadenas del relleno
  de V y de las curvas verticales. (3) Los nudos se juntan a 5 cm por grilla, no por clave redondeada (dos
  coordenadas del mismo nudo pueden caer a los dos lados de un redondeo). Cómo se comprobó: test "Dos teselas
  vecinas dan la misma rasante en la franja que comparten, en cualquier orden" (rasante.test.js: autopista con dos
  puentes a 170 m, uno de cada lado del borde, puntas cortadas corridas 0,3 m; las dos vistas dan lo mismo a
  ±0,01 m de 970 a 1030 m, con las vecinas en un orden y en el otro); `recorrer.mjs gp`: el peor salto de las
  ramas elevadas pasa de 1,12 m a 0,11 (queda sólo el escalón del relieve de 0,51 m con lift 0 → 0, de abajo); el
  volcado de terra da la misma altura en las dos copias de cada rama (antes de la tolerancia de 0,6 m, la copia
  de una quedaba a 0 m y la otra subía de 2,68 a 6,2).
- **Pilar (Ruta 8 y Panamericana): no es el relleno ni un puente falso.** Qué se miró: la foto pil2 (100 m al oeste
  del cruce, -34.449808,-58.906732) se ve a nivel y el juego parecía 5-6 m arriba. `sondear.mjs` en ese punto: la
  Panamericana va a 2,7 m (lift 2,53-2,69), en la subida al puente sobre la Ruta 8 (6,2 m a 60 m); el volcado
  (`pil-calles.json`) da el tramo -310 → -39 con start 0 y end 6,2 (no hay relleno de V: `FILL` no actúa) y el
  puente de 64-70 m marcado en OSM sobre la Av. Tratado del Pilar / Pueyrredón (de un tramo largo sólo es puente
  lo que pasa sobre la avenida: no es un `layer` suelto que marque de más).
  El terreno es plano (23,1-23,2 m bajo el puente y en la foto): el DEM de 30 m no ve que la Ruta 8 pase en
  trinchera, si es que pasa. En la captura del juego la cámara va rolada por la pendiente y del lado del cantero
  hay New Jersey en vez de pasto con defensa (eso lo decide la ortofoto). No se cambió nada: con la foto desde el
  costado de la autopista, 2,7 m de terraplén no se distinguen de "a nivel" (el barrio a 80 m queda ~3° bajo el
  horizonte en los dos casos). Si se confirma que la calle de abajo va en trinchera, lo general sería bajar la
  calle de abajo y no el puente (hoy `rise` no baja de 0).
- **Estribo corrido: el puente de OSM es más corto que el real (terra7).** Qué pasaba: en terra6 quedaba un muro
  gris de toda la altura junto a la vereda de la RP 25. Por qué: OSM marca puente sólo lo que pasa sobre la
  calzada de abajo; el estribo quedaba a ~3 m de la vereda y el cono de 6,2 m pide 10,5 m a 1:1,7. Qué se hizo:
  `stretchAbutments` (bridges.js, se llama en world.js antes del primer `pave`, con `bankOverlaps`) mide desde
  cada estribo hacia adentro del puente, en el eje y en los dos bordes, cuánto lugar hay hasta lo que pisaría el
  cono; si no alcanza, el tramo de terraplén que sigue (misma clase, a menos de 25° del puente) se dibuja como
  tablero en los metros que faltan (`r.viaduct`, a lo sumo 40 m y dentro de ese tramo) y el estribo con sus
  conos va al final (`r.abut`); el puente pierde su `abutA`/`abutB`. `span` parte el trozo en lo que es tablero
  y lo que es terraplén (`piece`). Las alturas no cambian: el auto, `nearest` y el tránsito siguen igual. Cómo se
  comprobó: test "Puente de OSM corto: el estribo se corre al terraplén hasta que entra el cono" (bridges.test.js:
  se corre 11 m, hay losa en lo corrido, los conos no pisan la calle ni su vereda, ningún muro de más de 3 m);
  `comparar.mjs terra7`: el pasto del cono baja hasta la vereda y no queda pared.
- **Defensa en el aire y franja negra en el talud (terra6).** La defensa metálica de las autopistas iba a 1,3 m
  del borde, pasada la banquina de 0,6 m: en terraplén caía sobre el talud y quedaba flotando con postes que no
  llegaban al pasto. Ahora, si el trozo va alto (más de 0,3 m), va a 0,4 m del borde, sobre la banquina, y no va
  en lo dibujado como tablero (ahí está la defensa del puente). La franja negra en diagonal era el asfalto de la
  rama pegada a la autopista visto de abajo (la calle es de dos caras): el talud de cada una se cortaba contra
  la otra y entre las dos quedaba un hueco. Ahora el talud no se corta contra una calzada más alta que él en ese
  punto (`overlaps` con `below` = la altura del talud 1:1,7 ahí): pasa por debajo, dentro del terraplén de la
  otra. Lo mismo arregla las dos manos de una autopista en terraplén con un cantero angosto (Pilar). Cómo se
  comprobó: terra7, sin defensa en el aire ni franja.
- **Viga del puente por tipo, faroles y gálibo (terra7 contra la foto).** En la foto el puente de la
  Panamericana sobre la RP 25 tiene viga metálica pintada de azul y faroles arriba. `girder(r)` (bridges.js)
  elige por el nombre del camino (todos los tramos del mismo puente igual) una de cada tres metálica, en un azul o
  un verde de obra vial, de 1,5 m con el ala de abajo más oscura; las demás, hormigón gris de 1,1 m. Sólo en
  autopistas, troncales y primarias (la Aramburu sale azul, la Gral. Paz de hormigón). Sobre la defensa, columnas
  de luz de 9 m cada 30 m (un lado corrido 15 m) con el brazo hacia la calzada; en el medio de cada tramo de
  puente, el cartel de gálibo amarillo con franjas negras en las dos caras y dos luces rojas abajo. OSM no trae
  el material ni el nombre pintado: el nombre no se dibuja. Ojo: `n >> 4` con un hash sin signo de 32 bits da
  negativo y el índice salía `undefined`; va `n >>> 4`.
- **Peralte en las ramas y autopistas (rulos).** Qué pasaba: todo era plano de costado, también los rulos de
  radio ~40 m. Qué se hizo: `superelevate` (rasante.js, al final de `gradeRoads`): en cada nudo de dos tramos de
  mano única (ramas, autopistas, troncales) el radio sale del quiebre (R = largo medio / ángulo) y el peralte es
  12/R hasta el 8 % (Vialidad: 8 % hasta R ~150 m, 4 % en 300 m); sin peralte si R > 800 m o R < 20 m (quiebre
  de esquina) y en los nudos de tres tramos (la rama llega plana al empalme). Se guarda como pendiente hacia
  afuera en cada punta (`gA`, `gB`) y varía lineal: transición sin escalones. `bankAt` la aplica en el `pt` de
  `pave`, en `surfaceAt` y en `deckAt` (así el auto, `nearest` y el tránsito van sobre lo dibujado). Gira sobre el
  eje y sólo donde la calzada va alta (entra de 0 a 1 m de alto): a nivel el borde de adentro quedaba enterrado
  en la cama que el relieve aplana a la altura del eje. Radios medidos en el volcado del trébol de Gral. Paz y
  Panamericana: el rulo de la rama 166 tiene R mediano 37 m (el real anda en 35-45 m), la 128 entre 47 y 116;
  los vértices de OSM hacen que el radio salte de nudo a nudo (20-37 m en el mismo rulo), pero con el tope de
  8 % el rulo queda parejo. Cómo se comprobó: test "Peralte en un rulo" (rasante.test.js: afuera más alto, 8 %,
  plano en los empalmes y a nivel, nada en doble mano).
- **Pendiente (rulos, quedó a medias al cerrar la tanda 5).** Falta la captura del trébol contra foto: en
  Gral. Paz y Panamericana no hay panorámica 360 de Panoramax a menos de 70 m de los rulos; sí hay una secuencia
  de diciembre de 2025 sobre la calzada que pasa por el distribuidor (desde -34.545162,-58.489053, rumbo ~60°),
  para `comparar.mjs` con un rumbo que mire al rulo. Falta también pasar `recorrer.mjs` por los rulos con el
  peralte puesto (que `nearest` y lo dibujado sigan coincidiendo en los bordes) y revisar en la captura el cebrado
  de las bajadas (`gores` en world.js, ya existía y se apoya en `surfaceAt`, que ahora suma el peralte).
- **Lecciones.** Graduar las ramas aparte de las calles y fijar las puntas en las principales evita jorobas en
  toda la red; una cadena de relleno de V no tiene que pasar de rama a calle. Lo que dibuja cada 6 m no puede
  seguir un terreno que cambia en menos de eso (los pozos del relieve bajo los puentes): base lisa. Para ver qué
  malla tapa al auto, un rayo para abajo con el color del vértice (`sondear.mjs`). En Git Bash no hay `pgrep`.

## Tanda 10: uniones de ramas, banquina, charcos y sobrepaso

- **El tránsito rompía el cuadro al querer pasar a otro.** Qué pasaba: en la RN 12 (Montecarlo), un error por
  cuadro (`Cannot read properties of undefined (reading 'tile')`). Por qué: `clearAhead` (city.js) guardaba
  `const height = this.world.height` y la llamaba suelta, sin su `this`. La prueba no lo veía porque su mundo de
  mentira tenía `height: () => 0`, que no usa `this`. Qué se hizo: se llama por el mundo, y el de la prueba
  ahora usa `this`. Cómo se comprobó: con el bug puesto a propósito la prueba del camión falla; sin él pasa, y
  la captura de Montecarlo no da errores.
- **Cuña oscura entre dos ramas y ramas sin carriles** (Gral. Paz y Panamericana, -34.545162 -58.489053). Por
  qué: `gores` sólo unía rama con autopista; las ramas nunca llevaban divisiones, y las de la autopista se
  borraban todas si algo pisaba el eje, también un puente que pasa por arriba. Qué se hizo: `wedge` rellena
  también entre dos ramas o dos autopistas que salen de un nudo para el mismo lado (no entre las dos manos de
  una ruta que se abre, ni encima de una tercera calzada); las ramas con 2 carriles o más en OSM los llevan;
  cada línea se corta sola y sólo por calzadas a su altura (`sameDeck`, 2,5 m). Cómo se comprobó:
  `survey/cache/t10/a-gralpaz.jpg` contra `d-gralpaz.jpg`.
- **Las cuñas beige de Montecarlo, ahora sí.** Lo anotado antes (paños planos de 6 m despegados en la loma) no
  era la causa: partirlos no cambió nada. Por qué: la banquina iba 7,5 a 13 cm bajo `height` y el pasto del
  mapa base (`fill`, `pastoBioma`) a 4,5 con 5 de error, así que la tapaba y ella asomaba entre sus
  triángulos. Qué se hizo: va de 2 cm abajo (contra el asfalto) a 1,5 arriba, nunca por debajo del suelo que
  se dibuja (`drawnHeight`, relieve.js: la malla se aparta de `height` 10 cm o más), en paños que se parten
  sólo donde el relieve lo pide, con la textura de `roadMat` y teñida de laterita donde el bioma tiene
  `cuneta`. Cómo se comprobó: `rayo.mjs` y `a`/`g-montecarlo.jpg`; pruebas en roadside-tile y relieve.
- **Charcos que se ven = charcos que frenan.** rain.js (`wetHash`) y post.js (`ssrHash`) usan el hash sin seno
  de surface.js; surface.test.js falla si alguno cambia. Los tres tienen que ir juntos.
- **Faros del tránsito**: de 26 a 16 en daylight.js y rain.js. Falta verlo en una captura con autos de frente.
- **`conditionDem`** (dem.js): de 320-650 ms a 75-120 por tesela de 512 px, resultado idéntico byte a byte
  (pasadas por filas enteras en vez de una función por comparación). `joints` y `roundCorners` ceden cada 8 ms
  como `pave`. En el juego la mejora no se distingue del ruido: Córdoba a 120 km/h, 20 s, una corrida de cada una, 41 → 46 fps y 25 → 23 cuadros de más de 100 ms, pero otra corrida de la versión nueva dio 39 fps.
- **Herramientas.** `survey/capturas.mjs`: varios puntos con un solo Chromium (25 a 60 s cada uno contra 45 a
  170), corta ante un error de sintaxis y dice si faltó la ortofoto. `ORTO=segundos` en captura.mjs y rayo.mjs.
  Ojo: una comilla invertida en un comentario dentro de un shader corta el string y la página no arranca.

## Tanda 11: cosas sobre la calzada, sombra de los autos, el Ka y los tirones

- **Edificios en medio de la calle.** Qué pasaba: en Córdoba una torre de 15,6 × 19 m tapaba General Simón Bolívar.
  Por qué: `clipToRoads` (suburb.js) sólo cortaba si una *esquina* caía en la franja de la calle, y ésta la cruzaba
  con todas las esquinas afuera. Qué se hizo: también corta si una pared cruza el eje, y busca calles en todas las
  celdas de la planta. Las de servicio recortan sólo si queda el 75 %. Cómo se comprobó: plantas.test.js y
  `survey/paredes.mjs`, que ahora lista lo METIDO en la calzada aunque se vea y acepta varios lugares.
  **Falta:** plantas sobre calles de servicio (La Plata, Mendoza, Córdoba) y una pared en Pasaje Pedro Deza.
- **Paredes invisibles de 18 a 30 m (Tucumán, Mendoza y Asunción).** Por qué: el choque de un cerco de quinta iba de
  punta a punta del lote si una de las dos puntas estaba libre, aunque el cerco no se dibujara sobre la transversal.
  Qué se hizo: `stretches` (barrio.js), un choque por tramo dibujado. Tucumán pasó de 3 metidos y 2 invisibles a 0.
- **Postes en la calzada (Cerrito, Diagonal Norte).** Los semáforos, las chapas de esquina y las motos de los kioscos se
  ponían al costado de su calle sin mirar si ahí había otra. Se corren hacia afuera hasta 6 m o no van. **Falta** uno en
  Carlos Pellegrini (lo pone la tesela vecina, que no conoce esa calzada).
- **Autos que flotaban.** Por qué: los modelos no tienen piso y three dibuja la sombra con las caras de atrás: salía
  hueca. Qué se hizo: `shadowSide = DoubleSide` (models.js, vehicles.js, motos.js). Además el relleno era mucho (la
  sombra tenía el 40 % de la luz del sol): hemisferio 0,75 → 0,5 y cielo HDR 0,65 → 0,42 (`AMBIENT`, daylight.js).
- **El Ka andaba en una rueda.** Lo anotado antes ("ruedas fundidas con la carrocería") estaba mal: el glb trae una
  sola, en el origen, para copiarla en los ejes. `spreadWheel` (models.js, `loose`) la pone en los cuatro. También sus
  molduras y ópticas, que salían blancas, y la llanta del 208, que era un círculo negro.
- **Verdes azulados.** En unas 250 imágenes por lado (`survey/color-fotos.py` y los pares de comparar.mjs) el verde tenía
  croma 22 contra 17 y tono 123° contra 114°. `GREENS` (post.js) corrige sólo eso; los números salen de probarlo sobre
  las capturas viejas, no de volver a sacar los pares. **Lo que no sirvió:** apagar todo lo saturado, calibrado con dos
  fotos: dejaba los árboles grises y los autos rojos sin vida. Con la muestra grande el naranja ya coincidía (25 y 25).
- **Tirones.** Qué pasaba: los yuyos (barrio.js) y las matas (campo.js) compilaban su shader al dibujarse por primera
  vez, 472 y 434 ms. Qué se hizo: prepare.js (`Gate`) esconde la malla nueva con las capas en cero, la compila aparte
  y la muestra cuando está; y `refineSteps` reparte los 175 ms de `refineHouses`. Cómo se comprobó: en el recorrido de
  Córdoba ya no se compila ningún programa manejando. **Los cuadros largos siguen** (21 de más de 100 ms en 20 s, antes 23): son
  CPU repartida entre dibujar (sombras incluidas), relieve.js, `pave` y armar celdas; no hay un culpable único.

## Tanda 12: cinco agentes (choques, tirones, autos y luz, edificios, rutas y tránsito)

**Choques y calzada**
- Las motos "invisibles" de Salta y Mendoza y la pared de Pasaje Pedro Deza eran errores de `survey/paredes.mjs`
  (rayos a la punta de una moto en diagonal; `world.nearest` redondea la punta de un pasaje sin salida). Corregido.
- Plantas sobre calles de servicio: `yieldToService` (suburb.js). Las manchas de GBA ceden; las de OSM y los galpones se
  recortan si conservan 75 % / 60 %, y si no quedan enteras con un **paso abierto** de 4,4 m. En 8 ciudades, paredes sobre
  servicio 1.355 → 0 con 0,1 % menos de superficie.
- Los postes de OSM los pone sólo la tesela donde caen (`poleSpot`): la vecina no conocía la calzada (Pellegrini).
- Sobre un puente se atravesaba al tránsito: main.js no llamaba a `city.collide` con `lift >= 1`. Comprobado con
  `survey/choque-puente.mjs` (golpe de 15,8 m/s). Ojo: si elige un camión con semi, el auto aparece metido en el acoplado.
- Rejas de casa delante de locales: `shopLot` (barrio.js), y la vereda sigue hasta la vidriera.
- **Centro tomado por quinta (Luján).** Por qué: el satélite junta la cuadra en pocas manchas y la densidad daba de
  quinta; y la vereda de la plaza sí tiene poco edificado. Qué se hizo: `QUINTA.built` (0,25 del suelo) y, si un lado
  pasa, no lo es ninguno. Comprobado con `survey/quintas.mjs`: Horacio Quiroga (Escobar) sigue siendo quinta.
- Columnas de luz cada 32 m en la pampa: `poblado` (furniture.js) pide dos casas a 70 m.

**Tirones** (Córdoba, 120 km/h, 20 s, 4 y 4 corridas alternadas): cuadros de más de 100 ms, mediana 22 → 13; exceso
sobre 100 ms, 3,0 → 1,8 s. **El peor cuadro (0,5 a 0,8 s) no mejoró.** Qué se hizo: relieve.js con el mismo resultado en
menos cuentas; DEM, huellas y comercios en un worker (fondo.js, fondo.worker.js); `Turns` (24 ms de carga por cuadro) y
`Arrivals` (lo que llega solo a la escena espera su shader) en prepare.js. `survey/tesela-igual.mjs` compara byte a byte.
Propuestas: por pasos el constructor de `Neighborhood`, roadside.js, `streetDetails`, `streetProps`, campo.js.

**Autos y luz**
- Tabla `mats` por modelo (los glb traen paneles al revés y materiales sin color), patentes, alturas del Uno y la Hilux,
  taxi con el Corolla, silueta lejana de ~110 triángulos y luces en tres estados (estacionado, en marcha, frenando).
- El cielo reflejado era siempre el del mediodía: `SkyEnv` (daylight.js) lo hornea al cambiar hora o clima.
- `GREENS` a 0,30 / 0,27, medido de nuevo con 10 lugares: croma 21,1 → 18,8 (fotos 19,2), tono 122 → 116,6° (115,8).
- Motos: `plainWheels` (motos.js), las cubiertas salían del color de la chapa; estacionadas, sin luces.

**Edificios** (15 pares con fotos)
- cuadra.js y locales.js: planta baja escalonada con la vereda (antes, un zócalo de hasta 2 m), 12 frentes de local,
  bloques largos partidos en lotes, últimos pisos retirados. Ladrillo sólo donde la foto o la región lo dicen.
- `paintFromPhoto` leía la foto espejada respecto del horizonte: medía el color en la calle. Las fotos con cielo, calle o
  autos, o a más de 20 m, no se proyectan.

**Rutas y tránsito**
- `deckBase` y `joined`: la rama que entra a un puente llega a su altura y no la cruza una defensa (Circunvalación de
  Córdoba). Banquina asfaltada de 2,7 m en autopistas; bacheo rectangular.
- city.js parte los cruces sin vértice común (más de la mitad). En 7 lugares (`survey/transito-real.mjs`), antes → ahora:
  pisados 46 → 9, cruzados 68 → 18, aparecen a la vista 174 → 0, frenazos 8.327 → 4.316. **Empeoró:** tocan un sólido 28 → 38.

**Falta:** en Luján (-34.561772 -59.119974) un tramo de reja delante de locales y una pared 0,8 m adentro de Av. Nuestra Señora de Luján; el peor cuadro; autos que rozan estacionados en esquinas (Rosario); salto de 0,31 m en -31.397609 -64.127197;
algo dibujado sobre 5 ramas de Gral. Paz (-34.544464 -58.495669); talud de 51° de Gral. Paz; defensas metálicas sin choque;
isla de surtidores en Bariloche (-41.1335 -71.3103); alturas de San Isidro y Luján (una planta sale de dos o tres);
iglesia donde hay locales en Villa María; noche en Escobar muy clara en la calle; entradas graduales a pueblos.

## Tanda 13: sierras de Córdoba, cantidad de tránsito, asfalto y noche

**Sierras**
- *Bosque en Pampa de Achala.* La RP 34 a 2.200 m usaba el bioma del monte serrano, y las copas que mide la ortofoto (allá
  casi todas son sombras de rocas y matas) salían como fresnos de 12 m. Ahora hay un bioma `pastizal` arriba de 1.700 m
  (biomes.js, `copasFoto`: planta el 4 % de las copas) y en el monte serrano, lejos de las casas, la especie y el radio
  salen del bioma (molle, coco, espinillo).
- *Suelo naranja.* La foto satelital del pajonal seco saturaba: `photoSat` la limita a 0,42 en los dos biomas de sierra.
- *Vereda y arboleda en la ruta.* Alcanzaba con una casa cerca. `r.wild` (menos de 5 casas a 90 m en tres puntos del
  tramo) saca vereda, cordón y árboles de vereda. Comprobado con capturas en Achala, Copina, Traslasierra, El Cuadrado y RN 38.

**Tránsito**
- *Cantidad.* Era un auto cada 70 m de calle, hasta 28, igual en cualquier lugar y hora. Ahora sale de `flow` (clase,
  carriles, campo o ciudad) por `hourly`, con tope en 42 (20 en calidad baja). A las 14:30 pide: Achala 3, centro de Córdoba 10,
  Rosario 20, Palermo 24, Mendoza 41, La Plata 51, Gral. Paz 226 (queda en 42). Los valores son estimaciones, no conteos.
  `survey/transito-cantidad.mjs` los imprime para las 3, 8, 14:30 y 22 h.
- *Cupo por clase de calle* (`share`, `lack`). En Gral. Paz el juego tenía 42 autos y en la autopista no se veía ninguno: los
  de la autopista salen rápido de la zona y los de las calles se quedan. A los 40 s quedaban 6 en la autopista; ahora 15
  parado y 26 andando a 90. `survey/transito-vivo.mjs` cuenta los autos en el juego y saca la captura.
- *Campo o ciudad.* `countryside` (menos de 6 km de calle por km²): en el campo la primaria va a 100 y lleva más camiones.
- *Frenazos en la ruta.* La mira era de 55 m; a 100 km/h hacen falta unos 150. Crece hasta 180 m, y lejos sólo cuenta al que
  va para el mismo lado o está quieto. El colectivo que ve tarde la parada sigue de largo. Achala 570 → 62, Copina 47 → 0.
- *Colectivos.* Doblaban con los parámetros del auto y tocaban al que esperaba en la esquina: tienen su entrada en `DRIVE`.
- *Estacionados en las esquinas* (`byCorner`, barrio.js): a 8,4 m o más de la calle que cruza. Rosario pasó de 8 roces a 1.
- En 9 lugares, 180 s, con la cantidad nueva, antes → después de la mira y los colectivos: trabados 3 → 0, pisados 8 → 3,
  cruzados 14 → 5, sólidos 11 → 9, frenazos 2.639 → 2.263. Con el cupo por clase: 1, 6, 3, 11 y 2.939 (Gral. Paz pasa de 521 a
  1.229, con más autos entrando por las ramas). Una sola semilla por lugar.

**Asfalto y noche:** menos bacheo y junta de brea más fina, sin manchas azules de la foto satelital (Bariloche), farolas y
faros del tránsito recalibrados, reflejo del atardecer sin violeta.

**Falta** (ver también "Tanda 14"): frenazos al
ceder el paso en las ramas de Gral. Paz (748 en 180 s) y en La Plata; los puntos de Gral. Paz donde se rozan paredes (-123, -45 del volcado); lo de Luján y el resto de la
lista de "Tanda 12".

## Tanda 14: el tirón que era del medidor, incorporaciones y la pintura de noche

- **El peor cuadro (0,4 a 0,8 s) lo hacía en buena parte `rendimiento.mjs`.** Mide sin tope de cuadros; eso satura la cola de
  la placa (Intel integrada) y se traban dibujos con shaders ya usados. Con `--vsync`, como juega una persona, el peor
  cuadro es de 178 y 283 ms (Córdoba, 120 km/h, 20 s, dos corridas): 39 a 40 fps, 13 y 19 cuadros de más de 100 ms. **Para
  tirones, medir siempre con `--vsync`;** no se compara con los números de las tandas anteriores.
  `survey/programas.mjs` anota los shaders que nacen manejando y los dibujos lentos.
- **Shaders:** three no precompila el material de sombra y `compileAsync` espera sólo el último programa de cada material.
  `Shadows` y `allReady` (prepare.js) cubren las dos cosas. Sigue apareciendo tarde un material de sombra con recorte (18 ms).
- **Carga:** `Neighborhood` se arma en pasos (`steps`; eran 335 ms seguidos) y `r.wild` usa la grilla de `poblado` (la versión de
  la tanda 13 agregaba hasta 172 ms). Ya no salen en el perfil. Lo que queda en los cuadros largos es sobre todo espera de la placa.
- **Incorporaciones:** en cada empalme el que iba por la autopista "cedía el paso" al de adelante de su propia mano.
  `mustYield` ya no lo cuenta, y dos manos que se juntan usan `merge` (`joins`). Gral. Paz 1.229 → 604 frenazos. Sólo en rutas
  y autopistas: en la ciudad la misma regla empeoraba (tres semillas: Mendoza 561 → 732, La Plata 1.165 → 1.468).
- **Pintura negra de noche:** `pavement.onBeforeCompile = atlasGround` pisaba el gancho de `floorLamps`. Se aplica después
  (comprobado en la RN 38 a las 22 h, con y sin el cambio).

**Falta:** Gral. Paz, 531 frenazos por el auto de adelante al incorporarse; en 9 lugares y 180 s, 6 pisados y 10 roces con cosas
fijas; carga gráfica al llegar cada tesela; el faro propio deja el
asfalto casi blanco en Escobar (-34.3483 -58.7926, rumbo 330, 22 h); lo de Luján y el resto de "Tanda 12".

### Tanda 15: el modo libre (clima, choques, vuelcos y policía)

**Qué hay.** Teclas nuevas: `O` ajustes, `L` clima, `P` foto (Enter la guarda); también joystick. Los ajustes quedan en
`localStorage` ("libre"). Con `?clima=`, `?hora=` o `?calidad=` en la dirección (capturas y mediciones) el clima y la hora
quedan fijos, sin desenfoque (`&blur=0.6` lo prende) y sin policía (`&policia=1`).

- **Clima** (`weather.js`): despejado, nublado, llovizna, lluvia, tormenta y niebla, que se siguen solos; el día dura 48 min.
- **Desenfoque** (`post.js`, `motionShader`), **partículas** y **sacudida de cámara** (`effects.js`).
- **Choques** (`damage.js`, `models.js` atributo `dent`): se abollan el propio, el tránsito y los estacionados; un golpe
  fuerte saca motor y rompe faros. La cámara tiene inercia con un resorte (`sway` en `main.js`).
- **Vuelco** (`rigid.js`): sale solo de la física, la llanta muerde cuando el auto va muy de costado (asfalto desde ~50 km/h
  de velocidad lateral, tierra desde ~20) o pega de lado en un cordón.
- **Policía** (`police.js`, sin nada del navegador): patrullan como un auto más. Si ven a alguien muy por encima de la máxima
  (35 % más 20 km/h) o chocando, lo siguen; hasta 4 patrulleros y cortes de calle en el nivel 3. Se los pierde si ninguno
  tiene línea de vista (las casas tapan) durante 14, 22 o 32 s; detienen al que queda quieto 2,5 s con uno al lado.

**Lecciones.**
- *Aviso WebGL "two textures of different types use the same sampler"*: `floorLamps` leía la clave del programa después de
  cambiar `onBeforeCompile`, así que dos materiales distintos compartían programa. Se toma antes. Prueba en `libre.test.js`.
- *La abolladura salía corrida*: el golpe se calculaba con la posición del cuadro anterior. Se calcula después de ubicar el auto.
- *Un cordón en diagonal volcaba un Uno a 54 km/h*: el refuerzo del golpe de costado actuaba con cualquier ángulo. Ahora sólo
  si el golpe viene casi de lado (coseno > 0,75) y a más de 7 m/s.
- *Los patrulleros se pasaban en la esquina donde uno doblaba*: frenaban para la distancia pero no para la curva, que todavía no
  estaba en el camino. Ahora la velocidad sale de lo que falta (0,6 m/s por metro) y el camino termina en la posición prevista.
- *Se trababan siempre en el mismo poste*: la marcha atrás giraba siempre igual. Alternan de lado, esquivan lo fijo y, trabados
  tres veces y fuera de cámara, vuelven al medio de la calle.
- *Culpaban al que recibía el choque*: `city.collide` avisa quién se le fue encima a quién con las velocidades de antes.

**Cómo se comprobó.** `node survey/persecucion.mjs` (nueve ciudades sin pantalla, ~20 s): huyendo a 54 km/h lo tienen a la vista
el 68 % del tiempo y a 97 km/h el 60 %; con las dos hay veces que los pierde y veces que lo detienen. En pantalla,
`GPU=1 node survey/libre.mjs lat,lon,rumbo vuelco,policia,persecucion`. `manejo.mjs` da igual que antes (100-0 en 41,5 m).

**Pendiente.** Los patrulleros
son un Corolla pintado, sin inscripciones, y no vuelcan. En la niebla se ve una franja fina de sierras lejanas.

### Tanda 16: interfaz, mapa con viaje por satélite, talleres y escape

**Qué hay.**
- **Interfaz** (`index.html`, `style.css`, `menu.js`): HUD nuevo y un menú a pantalla completa (Esc) con mapa, garaje, taller,
  ajustes, controles y créditos. Garaje, taller y ajustes son `live`: el juego se ve atrás, en pausa, y la cámara gira.
- **Mapa** (`M`): satélite u ortofoto del IGN, buscador (API Georef: ciudades, o calle y altura), "Aparecer acá" y "Marcar ruta".
  `gps.js` sigue el camino marcado y avisa la próxima doblada.
- **Viaje** (`swoop.js`, `swoop-plan.js`, `swoop.worker.js`): sube desde el auto, cruza y baja sobre el destino en un solo zoom mientras
  se carga. Dibuja en un hilo aparte: el principal está armando calles. Lo lejano (z4 y z5) sale de `public/mapa/`. No aparece
  con `?clima=`, `?hora=` ni `?calidad=` (`&vuelo=1` lo fuerza); se apaga en Ajustes.
- **Talleres** (`taller-lote.js`, `taller.js`): un solo modelo; a lo sumo uno por tesela de ~2 km, en tres de cada cuatro, siempre en
  el mismo lugar (azar con semilla de la tesela). El lote es un `Forecourt`, como el de una estación, y las casas le dejan lugar.
  Busca calle asfaltada a nivel, terreno parejo y casas bajas. En el minimapa y el mapa, una T. Con `E` se entra y se repara.
- **Puesta a punto** (`tune.js`): motor, escape, peso, frenos, gomas, tracción, control de tracción, altura, dureza, caja, dirección,
  balance y color, con cinco armados (Calle, Pista, Picadas, Rally, Derrape). Se guarda por modelo (`localStorage` "puesta:gol").
  Sale una ficha nueva para `rigid.js`; de fábrica es el mismo objeto de `specFor`, así que la física de siempre no cambia.
- **Escape** (`escape.js`): el potenciado petardea al soltar, en los cambios y en el corte, cada vez con su llamarada; el sonido es más
  abierto y áspero, y el turbo silba y descarga (`sintesis.js`, `e.escape` y `e.turbo`). La ráfaga cae en múltiplos del intervalo entre
  encendidos, de a dos o tres y con huecos, pocos fuertes entre varios flojos. Cómo suena cada uno: "Motores grabados".
- **Carteles que se caen** (`knock.js`): los postes finos de menos de 3,3 m. Semáforos, columnas y árboles siguen sólidos.

**Medido** (Gol, `rigid.js` sin pantalla): de fábrica 0-100 en 11,1 s, 400 m en 17,8 s y 41 m de frenada; Pista 8,0 s, 32 m y 1,04 g en
curva (0,68 de fábrica); Picadas 5,8 s y 400 m en 14,1 s a 159 km/h. La ficha del menú es una estimación (`figures`) y da mejor.

**Lecciones.**
- *El Gol parecía chocado según el ángulo*: manchas grises en las puertas, sin ningún golpe. Las normales del modelo venían mal y ahí
  la chapa reflejaba cielo en vez de mostrar pintura. Con `smooth: true` (`models.js`) se rehacen. Se comprobó midiendo en cada modelo la
  normal contra la de su triángulo: 0 % de chapa mal en los autos y 6,8 % en el colectivo o405, que queda pendiente.
- *Bajar el auto metía la carrocería en el piso*: el centro de masa y los puntos de choque se movían dos veces. `ride` los separa.
- *Las slick casi no doblaban más*: el volante de teclado está limitado a 0,7 g. El límite ahora sigue a la goma (`turn`).
- *Crecían yuyos adentro del galpón*: `campo.js` no miraba los lotes (tampoco los de las estaciones). Ahora recibe `sites`.
- *El galpón, a oscuras de noche con los tubos prendidos*: lo de adentro brilla por posición en el sombreador, sin una luz de verdad.
- *Las motos daban NaN en la esfera de la malla*: `wheels: true` se leía como ruedas armadas por código. Ahora sólo con `wheels.track`.
- *Policía en Rosario a 97 km/h, 10 % a la vista*: los que quedaban a 200 m ocupaban el cupo. Ahora dejan el lugar a otro que sale adelante.

**Cómo se comprobó.** `swoop.test.js`, `knock.test.js`, `tune.test.js`, `taller.test.js`, `escape.test.js`. En pantalla (con `GPU=1`):
`survey/interfaz.mjs`, `survey/taller.mjs nombre,lat,lon`, `survey/derribar.mjs`, `survey/escape.mjs`.

### Tanda 17 (22/12): física, picadas, autódromos, rally, vida de ruta, defensas y tránsito

Cada mecánica es un módulo sin navegador con sus pruebas; main.js sólo la conecta. Cómo se juega y por qué, en `docs/DISENO-picadas.md`,
`docs/DISENO-autodromos.md`, `docs/DISENO-rally.md` y `docs/DISENO-vida-de-ruta.md`. En las capturas (`?hora=`, `?clima=`, `?calidad=`) van apagadas,
salvo `&vida=1`, `&picadas=1` y `&policia=1`.

**Física** (`gomas.js`, `aire.js`, `rigid.js`, `tune.js`)
- Gomas con temperatura por rueda (en su rango el agarre es exactamente 1; las comunes pierden hasta 3 % frías y 10 % recalentadas,
  las slick 12 y 18 %), desgaste opcional, rebufo (hasta 45 % menos de resistencia atrás de un auto, 72 % de un semi) y alerones.
  `p.rueda` = `{ agarre, arrastre, radio }` por rueda es el gancho para efectos de afuera (la goma pinchada).
- De fábrica no cambia: `manejo.mjs` da la misma salida y `rigid.js` viejo contra nuevo da diferencia 0 con las gomas en temperatura.
- **Derrape con teclas.** Qué pasaba: cada toque de tecla se pasaba para el otro lado y terminaba en trompo. Por qué: con la cola
  afuera y sin teclas el volante volvía al medio. Qué se hizo: contravolanteo solo (`contra`) y autoblocante (`lsd`), sólo con esas
  piezas. Seguir la deriva no alcanzó (10 trompos en 72); hubo que restarle el giro. Cómo se comprobó: 144 corridas, trompos 66 → 0 %.
- El autoblocante sacaba agarre en curva (0,85 → 0,74 g): lo despertaba la diferencia normal entre ruedas; con 3 rad/s de juego, 0,81.

**Tránsito y policía** (`city.js`, `police.js`; nueve lugares, 8 semillas)
- Frenazos 1.487 → 389; clavadas 148 → 38,5; Gral. Paz 693 → 37 por corrida. Pisados casi igual (3,0 → 2,9); cruzados 5,2 → 6,0.
- Causas: sólo se miraba lo más cercano (ahora manda la frenada más exigente, `ask`/`stopAt`); el IDM no sabía si el de adelante
  frenaba (`follow`, ACC de Kesting, Treiber y Helbing); los carriles que se juntan se veían ya a la par (`zip`); ceder tarde.
- `cutOff`: a veces un patrullero sale por la transversal de adelante. `struck`: a más de 40 km/h y de costado hace un trompo; a más
  de 68, vuelca. Conductores con carácter (`temper`), dejan pasar (`courtesy`), se arriman con la sirena y oyen la bocina (`honk`).
- **NaN en pausa.** Qué pasaba: el juego aparecía sin imagen en el Obelisco. Por qué: `c.acc` dividía 0/0 con dt = 0, y la bajada del
  viaje, el garaje y el taller tienen dt = 0. Qué se hizo: esas cuentas sólo con dt > 0, con prueba en city.test.js. Cómo se comprobó:
  `node survey/arranque.mjs "?destino=...&vuelo=1"`, cinco de cinco en cuatro ciudades. Todo lo que tenga `tick(dt)` se prueba con 0.
- Una semilla sola no sirve para comparar: `SEMILLAS=8`. Lo flojo de Mendoza en la persecución era eso (25 a 94 % según la semilla).

**Defensas, Luján, alturas y entradas** (`defensas.js`, `borde.js`, `osm-details.js`, `suburb.js`, `alturas.js`)
- Guardarraíles, muros y barandas chocan: cada pieza deja una cápsula con su altura y `World.obstacles(x, z, R, lift)` las suma sólo si
  se pasa `lift` (el tránsito no). `empalmar` une en diagonal las puntas de defensas distintas: las caras no coincidían por 10 a 50 cm
  y el auto se clavaba (Escobar, sale a 21,4 m/s en vez de 7,9).
- La avenida de Luján medía 14,2 m en una tesela y 10 en la de al lado: `matchLines` pedía una línea de OSM que cubriera el tramo
  entero. Vale la del punto medio si las puntas caen sobre otras paralelas. Obstáculos en la calzada, 2 → 0.
- Reja delante de locales: una foto subía la casa con el lote ya armado; ahora se rehace el lote (`onStorey`).
- Casas con pisos de más: `houseCut` sube el corte hasta dejar 60 % de una planta en teselas de casas bajas (San Isidro 36 → 60 %). El
  60 % es una suposición, no un dato censal.
- Entrada gradual (`urbanidad`): pasto, cordón con pasto y vereda lote por lote, columnas más espaciadas, tránsito a 80 y después a 60.

**Picadas, autódromos, rally y vida de ruta** (`picadas.js`, `autodromo*.js`, `rally*.js`, `vida*.js`)
- El rival de una picada es un auto de city.js al que se le cambian aceleración y largada. Perdía segundos porque `mustYield` le cedía el
  paso al propio jugador: se marca `c.committed`. Uno parejo en los papeles pierde casi siempre: se elige apenas más rápido.
- El juego no dibujaba `raceway` (no está en `WIDTHS`). En los cruces entre trazados no van líneas ni pianos sobre el asfalto del otro.
  Las calles se descartan por lo que pisan de la pista, no del acceso: se borraba la avenida donde empieza.
- La barrera del peaje no puede ir en `World.obstacles`: `profile` (city.js) guarda por dónde pasa cada carril y la tomaba por calle
  cortada para siempre. Va aparte, en `vida.solids`.
- Rally: `city.closed` saca el tránsito del tramo (de 2 autos en promedio a 0). En la largada la **E** es del rally, no de vida.js.
- Datos: OpenStreetMap (ODbL). Overpass contesta 406 al User-Agent "Mozilla/5.0"; con uno genérico anda.

**Pruebas en pantalla.** `survey/conductor.mjs` maneja con las teclas siguiendo su carril (o `globalThis.__objetivo`); lo usan
`vida.mjs`, `picadas.mjs` y `vuelta.mjs`. Sin conductor el auto terminaba en el campo y la prueba no valía.

**Pendiente.** Golpe de punta donde termina el puente en La Plata (-554, -315) y tres en Campana; cordón por lote en troncales (Tunuyán, de 0 a 85 % en 100 m); el cordón que desapareció en Metán;
medir el tránsito con las máximas de 80 y 60 (volver a volcar las calles); la Hilux de fábrica se va del camino en el tramo de
Ascochinga; mancha roja junto a los boxes de Termas y posible edificio doble en el Gálvez.

### Tanda 18 (22/12): gente, rutas con vida, lugares a mano y gráficos contra fotos

**Gente (`gente.js`, `gente-dibujo.js`).** Hasta 60 personas alrededor (30 en calidad baja) según zona, hora y lluvia: veredas, esquinas, paradas y plazas. Nunca se atropella a nadie, en tres capas: se corren al ver venir el auto, apuran si no llegan y, como último recurso, se las saca de adelante en el mismo cuadro; por eso `gente.tick` va después de la física. Andar por la vereda a la vista de un patrullero es infracción.
- *Costaba de más*: `Math.hypot` por persona y por auto pesaba; se compara al cuadrado. Son 0,3 a 0,6 ms por cuadro.
- *Los pisaba el tránsito al cruzar*: el que pisa la calzada tiene que mirar a todos los autos, no sólo a los de su carril.
- *Se amontonaban en veredas cortadas*: un carril de vereda necesita dos tramos libres seguidos para servir.
- Pendiente: avenidas con cantero (cruzan de un tirón) y peatonales vacías.

**Rutas con vida (`rutas-vida*.js`, `animales.js`, `caravana.js`).** Paradores con parrilla y semis, puestos según la región, altares (Gauchito Gil, Difunta Correa), garitas y rombos de "animales sueltos", fijos por tesela y a 220 m o más entre sí: uno cada 3,5 km en 280 km de mapa real. Una tropa cada 10,8 km de ruta de campo, avisada con tiempo para frenar; 0 contactos en 1.440 pasadas. Caravanas de tres o cuatro camiones cada 3 a 7 minutos.
- *Una caravana cada media hora*: en la ruta casi no salen autos nuevos (34 en 41 minutos). Van aparte del cupo y siempre por delante: detrás, más lentas que uno, no se veían.
- *Ningún lote en los Valles Calchaquíes*: la capa `park` del mapa son áreas protegidas enteras; ya no bloquea.
- *Arbustos en la entrada del parador*: el lote terminaba 3 m antes del asfalto; `yardEdge` llega hasta la calzada.
- *La playa corrida casi 1 m*: vértices en coordenadas del mundo en float32. Van en los ejes del lote.
- *El primer parador trababa el cuadro*: cada modelo de camión nuevo son unos 40 ms; se arma en pasos (`costadoSteps`).
- *La casa de al lado de un puesto se pintaba como local de estación de servicio*: suburb.js saltea también los `costado`.

**Lugares a mano (`hitos.js`, `hitos-kit.js`, `hitos-vista.js`, `hitos/`).** Una ficha liviana por lugar (dónde está, qué ocupa, con qué se choca) y el modelo aparte, que se baja y se arma al acercarse. Reservan su lugar como las estaciones (`sites`). Topes que comprueba `hitos.test.js`: 30.000 triángulos y 6 dibujos de cerca, 1.500 y 1 de lejos. `node survey/hito.mjs id` saca seis vistas en 2 s por software, sin la fila de la placa.
- *La cúpula del piloto salía dada vuelta*: `LatheGeometry` quiere el perfil de abajo hacia arriba. Se vio en la hoja (oscura arriba, y desde el techo se veía el interior).

**Peaje torcido (Hudson).** El auto se trababa contra las cabinas: la calzada gira 3 a 6° justo antes y los carriles quedaban corridos 0,8 a 1,2 m. `placeTolls` corre cada peaje al tramo recto más cercano (hasta 72 m). Comprobado en `vida.test.js`.

**Fotos pegadas en las paredes.** El usuario: "Aun hay paredes que son imagenes pegadas? Quedan feo".
- *Qué pasaba*: afiches borrosos sobre las casas, con autos, postes y copas aplastados contra el frente; y en la 9 de Julio, donde arranca el juego, ocho fachadas oscuras con taxis y semáforos.
- *Por qué*: `panorama.js` proyectaba las panorámicas de Panoramax sobre los frentes, y `avenue.js` tenía fotos de KartaView de 2018 en planos propios, con el distrito salteando esa cuadra.
- *Qué se hizo*: las fotos ya no se pegan; se siguen usando para medir altura, color y árboles (`?fotos=1` vuelve a lo de antes). La cuadra de la 9 de Julio la arma district.js con sus nueve edificios relevados. Ya no corren el estéreo ni las texturas de 3.584 px.
- *Cómo se comprobó*: tests, arranque en el Obelisco y capturas en `survey/cache/paredes/`.

**Agua (`agua.js`, `agua-vista.js`).** Nivel por cuerpo de agua, playa con rompiente, murallones, juncos y puentes bajos con el cauce abierto; `chapuzon` hunde el auto y lo devuelve a la calle a los 5,5 s.
- *Escalones de hasta 2 m entre teselas (Tigre) y tierra más baja que el río*: cada tesela calculaba su nivel. Ahora es el promedio de las cotas entre el 20 y el 40 % más bajo de cada cuerpo, y si el río baja, sale del borde que las dos vecinas ven igual. En diez lugares, el corte máximo quedó en 0,05 m.
- *Las islas se pintaban de agua*: cada anillo se rellenaba aparte. La distancia con signo a la costa (`CampoAgua.orilla`) manda para fondo, tierra, islas y malla.
- *La rueda caía 2 a 3 m al llegar a un puente bajo*: el cauce abierto va sólo en lo que se dibuja (`Relief.alto`); lo que se pisa (`at`) sigue siendo el tablero.
- *Mar lejano pintado de pasto*: horizon.js, cota 0 o menos va de color agua.

**Gráficos contra fotos.** Fotos de Panoramax y Wikimedia Commons; hojas en `survey/cache/t16-fotos/`.
- *Sierras de Córdoba con suelo violáceo y banquina lima*: el pastizal empezaba en 1.700 m, el pasto de banquina era el mismo en todo el país y la niebla no dependía de la región. Pastizal desde 1.400 m con paja, matas y granito; `aire` por bioma; `regionUniforms.grassRegion` (daylight.js) lleva el color de la región a los materiales compartidos.
- *Verde vivo en la Puna y la estepa*: cinco biomas no tenían `pasto` y usaban el de la pampa.
- *Cardones como saguaros y fuera de lugar*: `prepuna` se leía de `o`, que no la trae, y no del bioma.
- *Una hilera de viñedo sobre la RN 9 en Maimará*: se probaba sólo el centro de la hilera (9 m); ahora también las puntas.
- *Asfalto azulado*: b* mediano de -5,3 a +7,8 (en las fotos, entre +3,8 y +6,1). Los pares de antes y después no son los mismos: orientativo.
- *Los faros propios quemaban el asfalto claro*: con decaimiento 1,6 el piso a 3 m recibía 137 veces la luz del de 20 m. Ahora es 0,7, con el cono más ancho y suave.
- Pendiente: banda pálida al pie de las sierras, cerros de media distancia casi blancos en Lipán y Purmamarca, Siete Lagos más amarillo que la foto. Las rocas no chocan.

## Sonido (`sound.js`, `public/sonido/sintesis.js`)

Antes había un solo oscilador triangular de 40 a 183 Hz que seguía la aguja de las rpm: el botón ♫ lo prendía y no sonaba nada más. Ahora todo se arma en **un solo AudioWorklet** (`public/sonido/sintesis.js`, un nodo más un volumen general): los motores, con grabaciones de verdad (abajo, "Motores grabados"); lo demás, sintetizado. `sound.js` decide qué tiene que sonar con el estado del auto y del mundo y se lo manda al worklet en cada cuadro (`estado`, más los golpes sueltos en `eventos`). El worklet suaviza todo muestra por muestra. Pruebas: `npm test` (`sound.test.js`, sin navegador) y, con el servidor, `node survey/sonido.mjs nombre [lat lon rumbo] --puerto 5197`, que graba la salida del juego manejando (escribe `survey/cache/sonido/<nombre>.wav`; con 5197, el servidor sin recarga de `survey/vite-medir.config.mjs`, la página no se recarga cada vez que otro agente guarda).

### Motores grabados (`public/sonido/motores.js`, `motores.bin`; 23/12)

**Qué pasaba.** "Los sonidos de los autos son malísimos, también los petardeos". Todos los nafteros eran el mismo motor (las medidas del Gol, el
208 y el R12 daban iguales), el sonido era una nota con cinco armónicos limpios, y cada petardeo, un clic: saltos entre muestras de hasta 1,29.
**Por qué.** Un tren de pulsos casi idénticos no tiene lo que tiene un motor: decenas de órdenes parecidos en fuerza, ruido que gira con el
cigüeñal, y un timbre que cambia con las vueltas y la carga.

**Qué se hizo**
- `motores.bin` (950 KB, se pide con el audio ya andando y se descomprime de a poco) trae ciclos marcados uno por uno de motores de verdad. La
  fase del motor del juego lee la grabación: un ciclo grabado ocupa un ciclo del auto. Si las vueltas se parecen sigue de corrido; si no, salta a
  otro parecido con un fundido de ciclos enteros y los cilindros alineados. Hay cuatro capas: ralentí, a fondo (dos tomas) y reteniendo.
- Cada auto tiene su receta en `AUTOS` (motores.js): tomas, tamaño, filtros, largo del caño, mecánica, admisión. `sound.js` manda `auto: p.spec.name`.
  Las grabaciones son de otros autos (Honda F20C, Lada 1500 y ralentíes y diésel de banco); el parecido con cada modelo es por receta, no por muestra.
- Los petardeos (`Estampido`) son una onda en N con los modos del caño, chasquido corto, cola y cuatro rebotes; no hay dos iguales.
- Sin AudioWorklet (http en la red local) corre el mismo sintetizador en un `ScriptProcessor`, con 85 ms de demora. El oscilador quedó de último recurso.
- Rehacer el banco: `python survey/sonido-banco.py <carpeta con los originales>` (nombres y tramos, arriba del archivo). Fuentes en `creditos.html`.

**Cómo se comprobó** (con medidas: nadie lo escuchó todavía)
- `node survey/sonido-autos.mjs` maneja cada auto 21 s y deja los WAV en `survey/cache/sonido/ahora` (los de antes, en `antes`). Ralentí de -27 a -31 dB, a
  fondo de -11 a -15, pico 0,83; el salto más grande entre muestras, 0,41 en un petardeo (antes, 1,29).
- `sound.test.js`: el encendido sigue las vueltas en los ocho autos, no hay lazo, no hay clics al cambiar, y los autos difieren entre sí.
- `node survey/sonido-camino.mjs`: los dos caminos cargan lo grabado y suenan igual de fuerte en Chromium.
- Costo (mediana): 8 % de un núcleo sin tránsito y 11 % con cuatro autos (antes 4 y 7). Sin AudioWorklet eso va en el hilo del juego.

**Lecciones**
- *Saltar entre dos momentos a las mismas vueltas sonaba a otro auto*: el micrófono y el pie cambian. `alisar` lleva cada banda a una curva suave de las vueltas.
- *Elegir el ciclo más parecido en forma de onda es peor*: se repite más y no limpia nada. Se elige al azar, sin los últimos cuatro.
- *La toma de lejos traía viento*: promediar cada ciclo con sus dos vecinos subió la relación armónicos/ruido de 6 a 14 dB.
- *El petardeo era puro subgrave* (30-49 % debajo de 150 Hz; en los de un Evo de rally grabado, hasta 4 %): el caño realimentaba casi en continua. Con un pasaaltos quedó en 2-32 %.
- *La prueba decía "sin chasquido" y el chasquido estaba*: la ventana de Hann vale cero donde empieza el golpe. Hay que centrarlo.
- *NaN sólo al acelerar*: al banco le faltaba `sr`, que sólo usan los encendidos sueltos (fuera de lo grabado). Probar cada capa sola lo mostró enseguida.

**Qué se oye**

- **Motor sintetizado (el respaldo: suena hasta que carga `motores.bin`, o si falla).** Cada encendido es un pulso de presión en el escape, `g(t) = (b·t)² e^(-b·t)`, con t medido en intervalos entre encendidos: el pulso ocupa siempre los mismos grados de cigüeñal. La fundamental es la frecuencia de encendido, rpm/30 Hz (28 Hz en ralentí, 200 Hz a 6000). Cada cilindro empuja un poco distinto (±7 %), así que aparece también el medio orden (rpm/120), el "ronroneo". Las rpm salen de `p.rpm` de `physics.js` (caja automática, embrague y cambios).
  - **Carga** (`p.throttle`): a fondo el pulso es más filoso (`b` de 7 a 20), la saturación más fuerte y se suma el soplido de la admisión. Suena 8 dB más fuerte y más ronco que sin carga.
  - **Al soltar arriba de 3000 rpm**: entre 1 y 4 petardeos suaves en 0,7 s y alguno suelto en retención.
  - **Cambio de marcha** (`p.shift`): la carga cae al 12 % los 0,28 s sin tracción, las rpm bajan con la física y se oye un "clonc" chico de la caja.
  - **Ralentí**: el intervalo y la fuerza de cada encendido tiemblan, más una ondulación de 1,7 Hz.
  - **Corte de inyección**: arriba de 6650 rpm a fondo saltea encendidos.
  - **Cámara**: desde el capó, el escape suena apagado; con la panorámica y la aérea, el auto propio se oye más bajo.
- **Cubiertas, según el piso** (lo mismo que dice el HUD):
  - **asfalto**: rumor que sube de tono con la velocidad;
  - **hormigón** (calles de losa, playas de las estaciones, la vereda): lo mismo, más una junta cada 4,5 m;
  - **adoquín**: un golpecito por piedra cada ~13 cm, que a 30 km/h es un "brrr";
  - **tierra**: grave y con algún crujido;
  - **ripio**: crujido denso y piedras que pegan en el piso del auto.
  
  OSM sólo dice "unpaved": las calles de tierra de las categorías de ruta (primaria a terciaria) se toman como ripio y las demás como tierra.
- **Chirrido.** Sale del deslizamiento de la física (`p.slip`). Pasando 1,2 m/s la goma chilla: un tono de 760-1000 Hz que vibra, más ruido angosto. Frenando a fondo con el ABS, chirría a tirones (9 por segundo). En tierra y ripio no chilla: se oye el "shhh" de la piedra que se corre.
- **Golpes.**
  - **Cordón**: al subir, un golpe seco con la fuerza que devuelve `curbHit`; al bajar, uno más blando (el escalón en `__stance`).
  - **Lomo de burro**: un golpe grave cuando la suspensión se comprime (`p.body.hit`, que `suspend` ya dejaba "para el sonido").
- **Choques.**
  - **Contra una pared, un poste o un auto**: la velocidad contra la normal que devuelven `collide.resolve` y `city.collide` da la fuerza. Se oye un golpe grave, chapa que se arruga (ruido cortado a tirones por tres resonancias de chapa al azar) y, contra un auto con más de 0,4 de fuerza, vidrios que tintinean.
  - **Toques de menos de 1,2 m/s**: un golpe sordo.
  - **Seguir pegado a la pared mientras se mueve**: roce de metal.
- **Viento.** Soplido estéreo que sube de tono con la velocidad. Crece con v² y tiene ráfagas: casi nada a 50 km/h y bien presente a 120.
- **Bocina** con **Q**: dos tonos (410 y 498 Hz, como las eléctricas de los autos) saturados, con la resonancia de la trompa.
- **Tránsito cercano.** Suenan los 4 autos de `city.js` más cercanos a la cámara, a menos de 90 m. Los que ya sonaban cuentan 20 % más cerca, para que las voces no salten entre dos autos.
  - **Motor**: los autos llevan un motor de nafta con las rpm de una caja automática tranquila. Los colectivos llevan un diésel de 6 cilindros con golpeteo, que gira entre 650 y 1700 rpm.
  - **Cubiertas**: rumor de rodadura según la velocidad.
  - **Espacio**: volumen por distancia, paneo según el lado de la cámara, pasabajos (más apagado lejos y detrás) y Doppler, según la velocidad relativa con 343 m/s.
  - **Bocinazos**: el auto que chocaste toca bocina enojado medio segundo después. Si te quedás parado delante de uno y él lleva más de 3 s parado detrás tuyo, te toca dos bocinazos cortos.
- **Ambiente, según dónde está el auto.** Una vez por segundo se cuentan las paredes de casas y cercos (`world.obstacles`, cápsulas de radio 0,1) y de edificios (0,15) a menos de 60 m, y los autos del tránsito a menos de 150 m, y se mira el tipo de la calle. Medido en el juego: barrio de Escobar 252 casas, Corrientes 348 edificios, 9 de Julio 39 edificios, Panamericana 0 (0,2-0,8 ms por consulta). Con eso, `zona()` reparte entre tres ambientes, que se cruzan en ~2,5 s:
  - **ciudad** (avenidas, el centro): rumor grave de tránsito lejano, bocinazos lejanos de vez en cuando y colectivos que pasan a lo lejos con el "psssh" de los frenos de aire;
  - **barrio** (calles chicas con casas): perros que ladran de a uno a cinco ladridos, gorriones, benteveo ("bien-te-veo"), chingolo, zorzal y torcazas;
  - **ruta** (sin casas): viento de campo, chicharras de diciembre que crecen y se apagan, teros y, muy de vez en cuando, una vaca.
  
  Desde la cámara del capó el ambiente se oye más bajo.
- **Arranque y pausa.** El sonido está prendido por defecto. Arranca con el primer clic o tecla, porque los navegadores no dejan sonar antes de un gesto. El botón ♫ lo apaga y la elección se recuerda en `localStorage` con try/catch. Con el mapa, las fotos o el editor de fachadas abiertos se calla de a poco, y con la pestaña oculta se suspende el contexto.

**Lecciones**

- **La 9 de Julio sonaba a campo.** Qué pasaba: en la primera grabación en el juego, la mezcla en la 9 de Julio daba 83 % ruta y 11 % ciudad: chicharras y teros frente al Obelisco. Por qué: se contaban las paredes a menos de 35 m, y la avenida tiene 140 m de ancho: a 35 m no había ni un edificio, sólo postes y canteros. Con eso, `centro` también quedaba en falso, porque pedía más de 10 paredes. Qué se hizo: se cuenta a 60 m, separando casas (radio 0,1) de edificios (0,15). Los edificios pesan más (20 alcanzan para lo urbano, contra 120 casas) y, si predominan, es ciudad aunque la calle sea chica. En autopista, mucho tránsito sin casas sigue siendo ruta. Cómo se comprobó: midiendo `world.obstacles` en cuatro lugares a 35, 60 y 90 m (los números de arriba); con esos números, las pruebas de `zona` en `sound.test.js`.
- **Grabar en SwiftShader: el audio va en tiempo real, el juego no.** Qué pasaba: los 19 s de juego de la secuencia de `survey/sonido.mjs` fueron 644 s de audio, porque el Chromium sin GPU dibuja un cuadro cada varios segundos. Qué se hizo: la telemetría (rpm, marcha, velocidad) se guarda con la hora del contexto de audio, no del juego, así cada ventana de la FFT se compara con las rpm que tenía el worklet en ese momento. Cómo se comprobó, en la 9 de Julio:
  - el pico más alto está en la frecuencia de encendido en 3617 de 3773 ventanas (96 %), de 850 a 6206 rpm;
  - las que fallan son un choque a 51 km/h (-10 dB RMS) y algunas a menos de 2000 rpm, donde el tránsito y el ambiente tapan al motor;
  - pico máximo 0,697 (el limitador está en 0,7), ningún NaN;
  - el salto máximo entre muestras, 0,157, es el golpe del choque; fuera de eso, 0,054 o menos.
- **Ruido lento sin normalizar.** Qué pasaba: en la primera versión, las ráfagas de viento, el temblor del ralentí y la vibración del chirrido no se notaban. Por qué: un pasabajos de un polo a 0,3 Hz sobre ruido blanco deja un desvío de ~0,003, porque la varianza baja con el ancho de banda (≈ a/6 con a = 2π·f/sr). Multiplicarlo "a ojo" por 10 no alcanzaba. Qué se hizo: `Vaiven` normaliza por √(6/a) y devuelve desvío ~1. Con lo mismo se calibraron los ruidos filtrados: el nivel de un ruido pasado por un filtro es proporcional a √(ancho de banda). Cómo se comprobó: con un script que mide RMS y pico de cada grupo (`mix`) en cada situación. Quedaron: ralentí -30 dB RMS, 3000 rpm a fondo -15,5, asfalto a 60 km/h -32 y a 120 -23, adoquín a 30 -26, ripio a 60 -23, chirrido a fondo -17, viento a 120 -24, ciudad -31, barrio -39 y ruta -40.
- **El costo estaba en las exponenciales, los iteradores y los paneos.** Qué pasaba: con todo sonando, el worklet era 10-18 % de un núcleo. Por qué:
  - tres `Math.exp` por muestra por motor (seis motores: el propio, cuatro voces y el colectivo lejano);
  - `for...of` en el bucle de muestras, que armaba iteradores y le daba trabajo al recolector (17 % del perfil);
  - el paneo de las voces con `cos` y `sin` por muestra.
  
  Qué se hizo:
  - el `e^(-u)` de cada pulso se lleva multiplicando por `e^(-du)` (serie de Taylor: du < 0,15), con una exponencial por encendido y no por muestra;
  - bucles por índice;
  - el paneo de las voces, una vez por bloque.
  
  Cómo se comprobó: 2-5 % de un núcleo según la situación (`node --cpu-prof`). La prueba "costo" de `sound.test.js` mide tiempo de CPU del proceso, no de reloj: con `node --test` corriendo los archivos en paralelo y la PC compartida, el reloj medía la espera y fallaba sin motivo.
- **El sonido no puede tirar abajo el cuadro.** Qué pasaba: `update` usaba `this.nodo.port` mientras el worklet todavía cargaba (`addModule` es asíncrono y el contexto ya estaba "running"). En el Chromium sin audio de las pruebas tiraba un error por cuadro, y eso rompía las capturas de los otros agentes. Qué se hizo:
  - `update` sale si no hay nodo;
  - todo el cuadro de sonido va en un try/catch que avisa una sola vez;
  - crear el contexto (sin dispositivo de audio) también va en try/catch;
  - sin AudioWorklet (http que no sea localhost) queda el zumbido de antes, que sigue las rpm.
- **Las pruebas del sintetizador, en node.** `sintesis.js` registra el procesador sólo si existe `registerProcessor`, y la clase `Sintetizador` recibe la frecuencia de muestreo y una semilla. Así `sound.test.js` la hace sonar y mide con una FFT:
  - el pico entre 0,75 y 1,3 veces la frecuencia de encendido está en ella, con ±2 % a 1500, 2500, 4000 y 6000 rpm, con y sin carga;
  - la fundamental sobresale 4 veces sobre la banda de al lado;
  - el medio orden está, más bajo;
  - subiendo de 1000 a 6000 rpm la frecuencia las sigue, ventana por ventana;
  - con carga suena 5 dB o más fuerte y con el centroide 15 % o más arriba;
  - el ralentí tiembla más que a 3000 rpm;
  - hay petardeo y "clonc" de cambio;
  - un salto brusco de rpm, carga, piso, velocidad o chirrido no hace un salto entre muestras mayor que 1,6 veces el normal de ese sonido (sin clicks);
  - todo junto, con tres choques fuertes, no pasa de 1, gracias a un limitador a 0,7 y un recorte suave arriba de 0,8;
  - el Doppler de una voz del tránsito corre la frecuencia lo que tiene que correrla.
- **Grabar el juego sin pérdida.** `survey/sonido.mjs` no usa MediaRecorder: el opus del webm ensucia el espectro. Cuelga del volumen general un AudioWorklet grabador, armado desde un Blob, que manda cada bloque de 128 muestras por el puerto. Su salida va a un volumen en 0, porque un nodo sin salida conectada puede no procesarse. Corre Chromium con `--autoplay-policy=no-user-gesture-required` y aprieta una tecla para el gesto.

## Rutas y entradas a pueblos

Lo que rodea las rutas fuera de las manzanas sale de `roadside.js` (lo dibuja) y `roadside-plan.js` (dónde va cada
cosa, sin three.js: lo prueban `roadside.test.js` y `roadside-tile.test.js`). World.load lo llama después de las
casas; `World.obstacles` y `World.hit` suman lo que choca (`t.roadside`) y las columnas de luz del acceso se prenden
de noche con las demás (`t.lamps`). `?rutas=0` lo apaga (para comparar).

Qué pone, y de qué datos:

- **Rutas y pueblos.** El `ref` de cada ruta (RN 8, RP 41, "RN9;RN34") viene de la capa `transportation_name` del
  mapa base (`matchLines`). Los tramos de motorway a tertiary se encadenan (`chains`: se sigue el que va más derecho,
  menos de 40°, de la misma clase o el mismo ref y la misma mano). Cada 25 m se cuentan las casas a 150 m
  (GlobalBuildingAtlas/Overture/OSM de la tesela; sin datos de edificios, la zona urbana del mapa base): desde 14 es
  pueblo (`townRuns`). Para los carteles de entrada y salida, los huecos de hasta 800 m son pueblo y del lado del
  campo tiene que haber 400 m sin casas.
- **Alambrado** de cinco hilos con postes de quebracho cada 10 m (instanciados) y paños con textura de alambre (una
  malla por tesela): a 24 m del eje en troncales, 20 en primarias, 15 en secundarias, 11 en terciarias, 32 en
  autopistas (del lado de afuera en las de dos calzadas) y a 4,5 m del borde en los caminos rurales. Se corta en los
  pueblos, en casas, estaciones de servicio, rotondas y puentes, y donde cruza una calle; donde cruza una huella, un
  camino de tierra o de servicio, **tranquera** abierta hacia el campo.
- **Banquina y cuneta** en las rutas de asfalto fuera de los pueblos (2,8 m troncales, 2,5 primarias, 2 secundarias,
  1,5 terciarias), con talud y zanja de pasto oscuro.
- **Mojones** de hormigón con el km en las dos caras: con los mojones mapeados en OSM (`highway=milestone`, 4.098 en
  el país) se ajusta la recta km = a + b·d sobre la cadena (`kmFit`: tiene que dar 1 km por km, ±20 %); sin mapeados
  y en las radiales de la Capital (RN 3, 5, 7, 8 y 9), km = distancia en línea recta a Congreso × 1,06 (`kmByFunction`:
  la misma función en todas las teselas, así los mojones no se pisan ni faltan en el borde).
- **Carteles de Vialidad**: al salir de un pueblo, velocidad de la ruta (OSM `maxspeed` o la ley: 130 autopista, 120
  autovía, 110 ruta, 100 el resto) a 120 m, escudo de la ruta a 300 m (escudo nacional o rectángulo provincial) y
  cartel verde de destinos a 550 m (`destinations`: hasta tres localidades adelante, a menos de 25-30° del rumbo, la
  próxima, una más grande y la ciudad más grande; distancia en línea recta × 1,08); escudo 180 m después de cada cruce
  con otra ruta. Al llegar: 80 a 400 m, cartel verde con el nombre de la localidad a 220 m, el de bienvenida del
  municipio (muro bajo con letras y cantero, retirado 9 m) a 90 m y 60 en el límite; en algunos accesos de una
  calzada que no son troncales, pórtico sobre la ruta ("BIENVENIDOS A…" / "GRACIAS POR SU VISITA"); columnas de luz
  cada 40 m en el último kilómetro (en el cantero si es de dos calzadas). "FIN DE PAVIMENTO" donde una calle de
  asfalto sigue derecho como camino de tierra.
- **Peajes** (OSM `barrier=toll_booth`, 315 en el país): isletas entre carriles con cabina, barrera y techo con el
  nombre, en todas las calzadas que cruza la perpendicular; avisos "PEAJE 1000 m" y "500 m" y velocidad 40 antes.
- **Controles policiales** (OSM `police=checkpoint` o comisarías "caminera/control/puesto"), **gomerías** (cubierta
  pintada en un poste y pila de cubiertas), **corralones** (montañas de arena y piedra, ladrillos), **paradores** y
  **talleres** a menos de 70 m de una ruta y fuera de lo muy construido: cartel y lo suyo.
- **Cementerios** (landuse=cemetery): muro blanco de 2,5 m con portón y cartel del lado de la calle más cercana y
  cipreses por dentro. **Silos** (man_made=silo, 20.146): cilindros con techo cónico, del radio del área mapeada.
- **Rotondas**: mástil con la bandera en la isleta de las de más de 9 m, si no hay un monumento mapeado.

Los datos de OSM que no trae el mapa base salen de `survey/rutas-osm.py` (extracto de Geofabrik con pyosmium,
`python -P -X utf8 survey/rutas-osm.py survey/cache/osm/argentina-latest.osm.pbf public/rutas`, media hora): un JSON
por tesela z11 en `public/rutas/` (4.985 archivos, 13,5 MB) y `public/rutas/lugares.json` (8.074 localidades con
clase y población). © colaboradores de OpenStreetMap, ODbL: los archivos derivados quedan bajo la misma licencia.
Todo lo demás (texturas de carteles, alambre, bandera) se dibuja en un canvas: no hay texturas bajadas.

Herramientas: `survey/entradas.mjs lat lon [radio] [ref]` (dónde cruza cada ruta un círculo alrededor de un pueblo,
con el rumbo para entrar), `survey/capas.mjs lat lon [filtro]` (capas y valores de una tesela del mapa base),
`survey/rutas-buscar.py tb|ms|sh|mo|si|ce [tipo] lat lon km` (qué hay en public/rutas cerca de un lugar),
`survey/rutas.mjs carpeta [nombres]` (capturas de las entradas de `survey/rutas.json`, `SIN=1` sin roadside,
`AEREA=1` también desde arriba) y `survey/rutas-sonda.mjs nombre` (cuentas de `__roadside`, errores y draw calls).

### Entradas de revisión (`survey/rutas.json`)

| nombre | lugar | lat, lon, rumbo |
|---|---|---|
| areco8 | RN 8 llegando a San Antonio de Areco | -34.226439, -59.492505, 113 |
| pilar8 | RN 8 (Panamericana, ramal Pilar) llegando a Pilar | -34.453381, -58.94072, 96 |
| mercedes5 | RN 5 llegando a Mercedes | -34.680174, -59.429257, 57 |
| chascomus2 | RP 2 (autovía) a la altura de Chascomús | -35.552408, -57.983778, 172 |
| dolores2 | RP 2 llegando a Dolores | -36.331645, -57.694995, 6 |
| campana9 | RN 9 (Panamericana) en Campana | -34.173755, -58.982596, 120 |
| junin7 | RN 7 llegando a Junín | -34.594482, -60.983954, 93 |
| tunuyan40 | RN 40 llegando a Tunuyán (Mendoza) | -33.593264, -69.015314, 1 |
| tresarroyos3 | RN 3 en Tres Arroyos | -38.378084, -60.307935, 43 |
| metan9 | RN 9/34 llegando a Metán (Salta) | -25.481637, -64.977121, 186 |
| peaje-solis8 | Peaje Solís (RN 8, autopista Pilar-Pergamino) | -34.283733, -59.367211, 108 |
| peaje-samborombon2 | Peaje Samborombón (RP 2) | -35.304488, -58.054325, 171 |
| peaje-espil7 | Peaje Villa Espil (RN 7) | -34.518158, -59.312123, 123 |

Capturas: `survey/cache/rutas/antes/` (con `SIN=1`; sólo quedó areco8: 185 draw calls, 710 mil triángulos) y
`survey/cache/rutas/despues/` (pendiente). La sonda de Areco antes de agrandar las celdas daba 347 draw calls con
roadside contra 158 sin él (unos 70 mil triángulos suyos); falta volver a medir con las celdas de 1024 m.

Pendiente: capturas de después y comparación con Panoramax de las 13 entradas; medir draw calls con las celdas
nuevas; ver si la banquina queda bien sobre la ortofoto del IGN (puede taparla) y si los carteles miran bien al
tránsito; palmeras en los canteros de los accesos y montes de eucaliptos o álamos (esto con gráficos/biomas).

### Lecciones

- **Draw calls.** Qué pasaba: con celdas de 256 m por material, roadside sumaba unas 190 draw calls en Areco (347
  contra 158). Por qué: cada celda de cada material es una malla aparte, y la ruta cruza muchas celdas. Qué se hizo:
  celdas de 1024 m en `Build` y en los postes (`zonedInstances` con `cell: 1024`). Cómo se comprobó: falta volver a
  medir con `survey/rutas-sonda.mjs`.
- **Capturas en blanco ("Cargando terreno y calles…").** Qué pasaba: esperar `tile(0,0)` no alcanza y vite recarga
  la página cada vez que otro agente guarda. Qué se hizo: `rutas.mjs` usa `listo`/`gameWait`/`intentos` de
  `survey/juego.mjs`; Playwright quiere la ruta del archivo como texto (`fileURLToPath`), no una URL. Cómo se
  comprobó: areco8 salió bien después de tres recargas.
- **Tranqueras que no aparecían.** Qué pasaba: el poste junto a la huella está bloqueado, así que nunca se miraba un
  paño que la cruzara. Qué se hizo: `fenceLine` recuerda el último poste y mira `roadsAcross` también a través de
  huecos de hasta 3 postes. Cómo se comprobó: prueba "alambrado" en roadside.test.js (tranquera en la huella y no en
  la secundaria).
- **Entradas falsas en medio de la ciudad.** Qué pasaba: un parque o una playa ferroviaria de más de 180 m sin casas
  partía la ciudad y daba carteles de salida y de "Bienvenidos" adentro. Qué se hizo: para los carteles,
  `townRuns(..., { gap: 800, min: 300, lead: 400 })`: una punta es entrada sólo si del lado del campo hay 400 m
  conocidos sin casas. Cómo se comprobó: prueba "entrada sólo con campo de verdad del otro lado".
- **Alambrado dentro del pueblo en el borde de la tesela.** Qué pasaba: lo que cae a menos de 60 m del borde no se
  sabe (las casas de la vecina no están) y el pueblo terminaba ahí: el alambrado entraba 60 m. Qué se hizo: un pueblo
  que llega a lo desconocido se estira por lo desconocido. Cómo se comprobó: `roadside-tile.test.js` (ningún poste
  del alambrado en x ≥ 1500, donde empieza el pueblo inventado).
- **Mojones que no coincidían entre teselas.** Qué se hizo: el km sale de una función de la posición (los mojones
  mapeados, o la distancia a Congreso × 1,06 en las radiales) y no de contar desde el borde, así cada tesela pone los
  mismos. Cómo se comprobó: en Areco dan el km 116 de la RN 8 como el real; prueba de `kmByFunction` con media cadena.
- **Pueblos por densidad de casas.** Sin `place` con límites confiables, la cuenta de casas a 150 m (14 o más) separa
  bien el casco de las chacras; las cadenas de menos de 150 m de casas (un casco de estancia) no son pueblo.

## Estilos regionales (`regional.js`, `regional-piezas.js`)

Estado: enganchado (tanda 2). Sin `ll` (pruebas de node, otro armador) todo queda como antes: `look` es null
y se usan `palette`, `roofs` y el sorteo de siempre.

- `regional(lat, lon)` devuelve la mezcla de estilos del lugar (`mix`, `main`), `caba` (polígono de la Capital),
  la calle mezclada (`calle.vereda`, `cordon`, `hedge`, `alto`, `colores`, `esculturas`), `chapa` ("caba" o
  "azul") y `arbolado` (especies de foliage.js más `pino`, que foliage.js todavía no tiene). Estilos: capital,
  conurbano, pampeano, costa, cordoba, rosario, litoral, cuyo, noa, quebrada, nea, patagonia, andino.
- Dónde: polígono de la Capital (se desvanece en 6 km pasando la General Paz), anclas por ciudad con radio
  pleno r0 y borde r1 (smoothstep), y una región de base por latitud y longitud con bordes de ~50 km.
- `houseStyle(region, seed)` elige el estilo de cada casa con la proporción de la mezcla (en el borde entre
  regiones las casas se mezclan); `houseLook(estilo, seed, info)` lo baja a color, techo, `pitched`, `steep`,
  `frontStrip`, `material` (piedra, colonial, adobe, chapa, madera, italiano) y galería, recova, balcón,
  cornisa, chimenea. `planes(casas)` marca `house.plan` en 8 o más casas iguales (área ±7 %, rumbo ±6°).
- `regional-piezas.js`: atlas de paredes regionales (15 franjas, misma distribución de aberturas que
  frentes.js para que el relieve de frontage.js caiga encima), `regionalWalls()` y piezas por cuadriláteros:
  `galeria` (también recova), `balcon` colonial, `cornisa`, `chimenea`, `escultura`.

Enganches (ediciones chicas, anotadas en AGENTES.md):
1. world.js: `neighborhood.ll` y `tile.barrio.ll` (= `this.ll`); `walk` (vereda de la región en el centro de la
   tesela) en lugar del 0xb3aea4 de las veredas de `pave` y de las esquinas; `streetSigns(..., dark)` con `enCABA`.
2. suburb.js `build(cell)`: `cell.region`, `planes` una vez por celda, `look = lookFor(region, seed, house)` por
   casa (null en iglesia, escuela, estación, caja, villa; con `house.paint` no cambia el material). `look.color`,
   `look.roof` (sólo sin techo medido), `look.pitched` (sólo sin caída medida), `look.steep` (subida del techo),
   `look.frontStrip`; las paredes con material regional van al Chunk `local` (`regionalWall`, salvo la planta
   baja de un local) con `regionalWalls()` y `userData.wall`; `regionalPieces` en las paredes que dan a la calle
   (galería sólo si a 5,2 m no hay calzada; recova si a 3,2 m no hay; columnas en `cell.edges`); `chimenea`
   sobre la cumbrera.
3. barrio.js `build(c)`: `c.region`; vereda, alto y color de los cercos y probabilidad de ligustro de la región;
   esculturas a 4 m de la esquina en Resistencia (con arista de choque). El cordón alto de Salta **no** está
   enganchado: la altura que pisa el auto sale de world.js (`curb`) y subir sólo el dibujo hundiría las ruedas.
4. streetnames.js: `streetSigns(roads, height, group, dark)`; donde `dark(x, z)` da true, chapa negra
   (#141516) con borde y letras blancas; la id de la chapa lleva `|n` para no mezclarla con la azul.
5. Comparar con survey/comparar.mjs donde hay panorámicas de Panoramax (Palermo -34.577828,-58.426830 rumbo 265;
   Caballito -34.630581,-58.437347 rumbo 79; Mendoza -32.888747,-68.843769 rumbo 280; Bariloche -41.132630,
   -71.306107 rumbo 269; Mar del Plata -37.987527,-57.568459 rumbo 215). Sin 360: Corrientes, Posadas,
   Resistencia y Comodoro tienen fotos planas en KartaView (survey/regiones-karta.mjs); Salta y Tucumán no
   tienen ni eso. Listar panorámicas: survey/regiones-panos.mjs.

Lecciones:
- **Vereda regional fuera de la rama de vereda.** Qué pasaba: la vereda de tierra de la Quebrada (0xa8987f) y la
  rojiza del NEA (0xb5a493) caían en la rama de tierra del shader de calles. Por qué: `roadMat` sólo toma como
  vereda un color con r > 0,2 y r < b × 1,4 en lineal (en sRGB, rojo/azul por debajo de ~1,17). Qué se hizo:
  colores corridos al gris (0xaea597, 0xb4aa9d); la tierra roja la pone la ortofoto. Cómo se comprobó: prueba
  "la vereda cae en la rama de vereda" de regional.test.js para todas las ciudades.
- **La mezcla tiene que sumar 1 después de recortar.** Qué pasaba: en el borde cordillera/Patagonia la mezcla
  sumaba 0,9997. Por qué: se normalizaba y después se tiraban los pesos chicos. Qué se hizo: recortar primero y
  normalizar después. Cómo se comprobó: grilla de todo el país en regional.test.js.
- **Capturas (tanda 2), en survey/cache/regiones/.** reg-palermo.jpg (Av. Santa Fe), reg-mendoza.jpg (Gerónimo
  Espejo), reg-bariloche.jpg (costanera, 12 de Octubre), reg-comodoro.jpg y reg-comodoro-sin.jpg (sólo juego, con y
  sin estilos), reg-mdp-juego-sinbarrio.jpg (sólo juego). Comodoro sale con casas bajas de colores y techos
  rojos y azules, como la ciudad; en Palermo, Mendoza y Bariloche la vista la dominan las fotos de la calle
  proyectadas (panorama.js) y las avenidas, así que el estilo casi no se nota. Para ver las casas hace falta
  una calle de barrio sin fotos proyectadas.
- **Punto de Caballito sobre la autopista.** La panorámica de Panoramax más cercana a Caballito
  (-34.630581, -58.437347) está sobre la Autopista 25 de Mayo: no sirve para mirar casas. Antes de comparar,
  ver qué calle es (comparar.mjs la nombra) y usar otra panorámica.
- **"Page crashed" en Mar del Plata y Comodoro.** Qué pasaba: con los enganches de suburb.js y barrio.js juntos,
  Chromium se cayó en 6 de 7 intentos en esas dos ciudades, y en ninguno con uno solo de los dos. Por qué: no
  quedó claro. `regional()` tarda 0,04 ms y barrio.js no agrega geometría en Comodoro (al contrario: cercos
  más bajos y menos ligustros). Además, la tesela de Comodoro sin estilos también tardó más de 280 s la primera
  vez. Qué se hizo: los enganches quedaron prendidos. En la tanda 3 se midió: no es una pérdida de memoria
  de los estilos (ver la lección "Page crashed" de la tanda 3, más abajo). Ojo: un error de la API de Panoramax (`features` undefined) también corta
  comparar.mjs; si pasa, usar survey/captura.mjs.
- **Lo medido manda.** `lookFor` sólo decide lo que no se midió: color de pared (sin `house.paint`), techo y
  caída (sin techo medido en la ortofoto) y frente. El material regional no se aplica a una casa con color
  medido, ni a la planta baja de un local.
- **"Page crashed" (tanda 3): medido, no lo causan los estilos.**
  - Qué pasaba: en la tanda 2, Mar del Plata y Comodoro se caían casi siempre con los dos enganches prendidos.
  - Qué se midió: survey/regiones-memoria.mjs (servidor 5197, sin recarga, GPU) mide cada 10 s el heap, las
    geometrías, las mallas y los vértices de las paredes regionales. Con y sin estilos (`SIN=1` pone
    `globalThis.__sinRegion`, que leen suburb.js y barrio.js):

    | Lugar | Duración | Heap | Geometrías | Paredes regionales |
    |---|---|---|---|---|
    | Mar del Plata, con estilos | 127 s | 650-700 MB | 751 | 50 mil vértices (de 8 millones) |
    | Mar del Plata, sin estilos | 60 s | 830 MB | 744 | 0 |
    | Comodoro, con estilos | 94 s | 600 MB | 547 | 55 mil vértices |

    Nada crece después de armar: una malla regional por celda, no una por casa, y barrio.js no deja nada sin
    liberar. Ninguna de estas corridas se cayó.
  - Por qué se caía: las cargas lentas de esas teselas en el servidor 5194, que recarga con cada cambio de
    cualquier agente (Comodoro sin estilos también pasó los 280 s una vez), más el límite de memoria de
    Chromium. Una carga que no termina se ve como "Timeout 150000ms" en captura.mjs.
  - Cómo se comprobó: survey/regiones-pausa.mjs pausa el hilo con el depurador. La página estaba dibujando,
    no trabada en un bucle, y a los 90 s ya tenía las coordenadas.
  - Para medir: 5197 y GPU=1.
- **Teja medida como losa.** Qué pasaba: en Mar del Plata los chalets de piedra salían con losa plana. Por qué: la
  caída medida en la ortofoto mandaba aunque el techo medido fuera rojo de teja. Qué se hizo: en una región de
  techos inclinados (`look.pitched`), un techo medido plano, rojizo (r > 0,3 y r > b × 1,35), de cuatro lados y
  bajo pasa a dos aguas. Cómo se comprobó: falta. reg3-mdp-playagrande.jpg es de antes de la regla, y las dos
  capturas posteriores cortaron con "Timeout 150000ms" (carga lenta, sin caída). Hay que volver a capturar en
  -38.0262, -57.5405 rumbo 0. `npm test` pasa.
- **Salta demasiado naranja.** Qué pasaba: en reg3-salta-centro.jpg el centro salía ocre y naranja. Por qué: con la
  luz cálida, el ocre 0xe4c58f y el terracota 0xcf9468 pesaban demasiado. Qué se hizo: más blancos y cremas en la
  paleta del NOA. Cómo se comprobó: la segunda captura sale blanca y crema, con el balcón de madera y su tejaroz.
- **Chalet marplatense (tanda 4).**
  - Qué pasaba: en Los Troncos salían cajas de dos pisos con losa plana y todo el frente de piedra.
  - Por qué:
    - El alto de la casa (6 m en GlobalBuildingAtlas o estimado) llega a la cumbrera, pero suburb.js
      levanta la pared entera hasta ese alto y pone el techo encima.
    - Sin techo medido, sólo el 75 % iba inclinado.
  - Qué se hizo:
    - `chalet` en el estilo (costa 0,8, andino 0,6). Vale para una casa baja de cuatro lados de menos de
      320 m².
    - suburb.js baja la pared a un piso (`hData / pisos`) y fuerza el techo inclinado: a dos aguas, o a
      cuatro aguas una de cada tres.
    - Lleva chimenea seis de cada diez veces.
    - Material nuevo `mixta`: revoque blanco con zócalo, esquineros trabados y marcos de piedra
      (franjas 15 y 16 del atlas).
    - Lo medido manda: `chaletRoof` deja pasar sólo un techo sin medir, uno medido inclinado o uno
      medido plano pero rojizo. Una losa gris medida sigue siendo losa.
  - Cómo se comprobó: reg4-troncos-a.jpg (antes, casas de 6 m sin techo medido) contra reg4-troncos-b.jpg
    (una planta con teja roja). Las casas de adelante tienen color medido (`house.paint`), así que siguen
    sin piedra.
- **Ventanas coloniales como puertas enormes (tanda 4).**
  - Qué pasaba: en Salta, las ventanas del piso alto se veían como puertas marrones.
  - Por qué: la franja 3 del atlas tenía aberturas de 1,3 × 2,8 m con media hoja de madera maciza. Las de
    planta baja eran tablillas cerradas del ancho entero.
  - Qué se hizo: `colonialAt` dibuja vidrio repartido en paños con postigos angostos abiertos a los
    costados. Arriba van balconeras de 1 × 2,2 m con baranda de hierro.
  - Cómo se comprobó: reg4-salta-a.jpg.
- **Pasto en la vereda de Salta (tanda 4).**
  - Qué pasaba: la vereda del centro salía con franja de pasto, y a veces toda de pasto.
  - Por qué:
    - Con `rayo`, el color por vértice dio 0x6e8a4a: es la franja de pasto (`lawnStrip`) de `pave` en
      world.js, que va en las calles de barrio fuera de la Capital donde no hay casa sobre la línea.
    - En el centro de Salta los datos no siempre traen las casas pegadas a la línea.
    - No era el color de vereda del NOA, que sí cae en la rama de vereda del shader (test).
  - Qué se hizo:
    - `calle.pasto` en regional(): falso en las anclas de Salta, Jujuy y Tucumán.
    - Lo leen `lawnStrip` en world.js y la franja junto al cordón de barrio.js.
  - Cómo se comprobó: test, y la captura reg4-salta-b.jpg (la vereda de la derecha es de baldosa hasta el
    cordón).
  - Queda: la vereda de la izquierda sale verde azulada. Ahí no hay vereda: el rayo pega en el terreno
    (Lambert con la textura de la ortofoto, sin color por vértice), así que `sideWalk` no la puso de ese
    lado. Es de mapa/datos (`seg.sides` medido o la estimación).
- **Capturas que no cargan.**
  - survey/regiones-captura.mjs espera hasta 7 minutos. Si la página avisa "No se pudo cargar la zona",
    aprieta M (hasta 3 veces).
  - Con píxeles x,y, tira rayos: objeto, color por vértice y la casa más cercana (alto, frente).
  - Con el 5197 ocupado por otros agentes, una ciudad nueva tardó de 324 a 383 s; captura.mjs corta a los
    150 s.
  - Una carga a medias (edificios negros, sin veredas) no sirve para juzgar: repetir.
  - En Bariloche, -41.1440, -71.3120 da "No se pudo cargar la zona" en 40 s, cuatro veces seguidas: son los
    datos de esa zona, no la espera.
- **Tucumán y Córdoba centro (reg4-tucuman.jpg, reg4-cordoba-guemes.jpg).** En las calles comerciales del
  centro el estilo casi no se nota. El material regional va sólo en casas de hasta dos pisos, y esas casas
  traen color medido (`house.paint`, la foto manda). Lo que se ve, edificios de 3 a 5 pisos con locales
  abajo, es correcto para los dos centros. Para ver la casa chorizo de Córdoba o la colonial baja de
  Tucumán, hay que capturar en un barrio de casas, no en el centro.
- **Color medido de piedra o ladrillo (tanda 5).**
  - Qué pasaba: una casa con color de pared medido en la foto (`house.paint`) perdía el material
    regional y salía de revoque liso, aunque el color medido fuera el de la piedra o el del ladrillo
    (las casas de adelante en Los Troncos).
  - Qué se hizo:
    - `paintKind` clasifica el color medido:
      - ladrillo: rojo anaranjado;
      - piedra: beige u ocre apagado, sólo en regiones con piedra (costa, andino);
      - si no, revoque.
    - Si es piedra o ladrillo, `lookFor` deja el material de esa franja (franjas nuevas 17 a 19 de
      ladrillo visto, con dintel de hormigón).
    - La franja se tiñe con `tintFor`: el cociente entre el color medido y el color medio de la franja
      (`MEDIO`), aplanado a la mitad hacia el blanco y sin pasar de 1. `regionalWall` usa `look.tint`.
    - El frente queda en la distribución 1 de frentes.js, la misma de las franjas: el relieve cae sobre las
      aberturas pintadas.
    - Si se cambian los colores del atlas, hay que actualizar `MEDIO`.
  - Cómo se comprobó: test. La captura queda pendiente: en la tanda 5 todas las capturas con GPU=1 perdieron
    el contexto WebGL por memoria de video.
- **Córdoba y Tucumán (tanda 5).**
  - Córdoba: más frentes de casa chorizo (4 de 10, antes 2), frente italianizante 3 de 7 y cornisa 0,45
    (Alberdi, San Vicente, General Paz).
  - Tucumán: la mezcla del ancla pasa a NOA 0,6, Rosario 0,25 y conurbano 0,15, para tener casas bajas
    coloniales e italianizantes.
- **"Context Lost": capturas con paredes negras.**
  - Qué pasaba: con varias capturas con GPU=1 a la vez (de varios agentes), salían paredes negras,
    árboles sin hojas y el suelo azul o rojo plano.
  - Por qué: la consola dice "THREE.WebGLRenderer: Context Lost" y después "Context Restored", con cientos de
    "object does not belong to this context" (o "Shader Error 1282"). Es la memoria de video, no el
    código del estilo. Al recuperar el contexto las texturas no vuelven.
  - Qué se hizo: survey/regiones-captura.mjs escucha la consola y marca la captura "NO SIRVE". Una captura
    así no se juzga ni se corrige: se anota como pendiente. Las herramientas con GPU=1 empiezan con
    `import "./turno-gpu.mjs"` (a lo sumo dos Chromium a la vez).
  - Cómo se comprobó: survey/consola.mjs en Rosario.
- **KartaView rechaza radios de más de 500 m** (HTTP 400 VALIDATOR) y no avisa si no se mira `result`:
  regiones-karta.mjs recorta el radio y tiene un modo grilla (radio 0).
- **Echesortu en cajas lisas (tanda 6).**
  - Qué pasaba: las casas de Rosario salían como cajas lisas, sin frente ni techo.
  - Por qué: al conservar un material que se pinta (colonial, italiano, chapa) con color medido, `lookFor`
    llamaba `tintFor(paint, MEDIO[kind])` con `kind` nulo. Eso tiraba un error y la celda del barrio no se
    armaba.
  - Qué se hizo: el tinte se pone sólo si el material quedó en el del color medido
    (`look.material === kind`). Los materiales de `TINTED` conservan el color medido como pintura.
  - Cómo se comprobó: test que recorre todas las `CIUDADES` con colores de ladrillo, piedra, beige y
    blanco sin que tire, y captura reg6-echesortu-c.jpg: ladrillo visto e italianizante.
- **Ladrillo de medio metro (tanda 6).**
  - Qué pasaba: en Alberdi, el ladrillo visto se veía enorme.
  - Por qué: las franjas 17 a 19 dibujaban ladrillos de 46 × 8 px; con 512 px por unos 10 m de pared, eso
    da casi un metro por ladrillo.
  - Qué se hizo: hiladas cada 6 px y ladrillos de 22 × 4,5 px a 24 px de paso, más o menos el ladrillo
    común de 25 × 6 cm con junta.
  - Cómo se comprobó: captura reg6-alberdi-c.jpg.
- **Bariloche con techos planos (tanda 6).**
  - Qué pasaba: muchos chalets de Melipal salían con losa.
  - Por qué: la regla de `chaletRoof` lee como losa un techo oscuro sin pendiente medida. En Bariloche la
    chapa negra o gris oscura es lo más común.
  - Qué se hizo: `losaRara` en el estilo andino. Ahí se fuerza el techo inclinado salvo que la pendiente
    medida sea de bóveda o diente de sierra (4 o más).
  - Cómo se comprobó: test de `chaletRoof` para andino y costa, y captura reg6-melipal-b.jpg.
- **Melipal mirando al lago.** La primera captura (rumbo al norte) mostraba el lago y la costanera, no las
  casas. Para capturar un barrio hay que elegir el rumbo a lo largo de una calle de casas: el script
  imprime la casa más cercana a cada rayo, así se sabe si se le está apuntando a un barrio.
- **Tejas naranja flúor (tanda 7).**
  - Qué pasaba: los techos de teja de Los Troncos eran caras lisas de un naranja vivo.
  - Por qué: el color medido en la ortofoto viene con el sol de la foto, y suburb.js todavía lo sube
    (×1,12). Además el techo no tenía nada que dijera "teja": ni hileras, ni relieve, ni variación.
  - Qué se hizo:
    - `tejaColor` (regional-piezas.js) lleva el color a terracota apagada: tono pardo rojizo, saturación
      HSL de 0,28 a 0,46, brillo de 0,24 a 0,46, más un poco de variación entre casas.
    - `isTeja` decide qué techo es de teja: rojizo en sRGB (r > 1,25 g y r > 1,45 b). En la Patagonia y la
      cordillera el rojo es chapa pintada.
    - Las tejas las dibuja `tejado(material)`, en el sombreador del `solid` de suburb.js:
      - canales de 25 cm a lo largo de la pendiente;
      - hiladas de 33 cm, con el labio claro y su sombra;
      - tono propio por teja, musgo y mugre;
      - relieve en la normal, que responde al sol.
    - Lejos, el dibujo se promedia y queda una variación de unos 2 m.
    - Lo que marca la teja es el color de la cara inclinada: rojizo, con saturación HSV de 0,64 como
      mucho. `tejaColor` da 0,63 como máximo; la chapa roja de la Patagonia da 0,70 y queda afuera.
    - Vale para todo el país, con región o sin ella.
    - Se descartó una malla aparte con textura: suma un draw call por celda (dos con la sombra), y el
      presupuesto ya está justo. El sombreador no suma mallas, triángulos, draw calls ni texturas.
  - Cómo se comprobó:
    - test: el naranja de la foto y los colores de teja de los estilos quedan apagados y marcados; la
      chapa roja, no;
    - rayo en Los Troncos: el techo sale con color (0,32; 0,10; 0,05) lineal, sRGB (154, 88, 65), y el
      programa `|muros|tejas` compila sin errores;
    - la captura quedó pendiente: la página no terminó de cargar ("Cargando terreno y calles", con el
      5197 ocupado) y se cerró la tanda.
- **Franjas verde lima en la vereda (Los Troncos).**
  - Qué pasaba: junto al cordón, una franja verde lima lisa que parecía una ciclovía pintada.
  - Por qué: el rayo da en la franja de pasto de barrio.js (`0x77804b`), que va en el material `metal`:
    Lambert liso, sin textura. Con el sol fuerte ese oliva sale lima plano. La franja de world.js
    (`0x6e8a4a`) entra en la rama de pasto del sombreador de calles, con textura; ésta no, porque
    g/r es 1,08 y la rama pide 1,2.
  - Qué se hizo: nada en código; es de mapa (barrio.js) y se le avisó.
  - Cómo se comprobó: survey/rayo.mjs en -38.0160, -57.5590, rumbo 90, píxel 750,440: malla del grupo
    del barrio, color por vértice (0,184; 0,216; 0,070) lineal, sin textura.
- **Frentes de losa que eran cajas (Echesortu, tanda 7).**
  - Qué pasaba: los frentes de revoque de dos pisos eran planos, con las ventanas pintadas.
  - Qué se hizo:
    - `molduras` por estilo (Rosario 0,9, Capital 0,6, Córdoba 0,5, litoral 0,4), en casas de losa;
    - en la malla de la celda: pilastras de 40 cm en las puntas, imposta entre pisos, zócalo de 0,85 m y
      cornisa siempre;
    - de cerca (con el relieve de frontage.js, a menos de 168 m): guardapolvo, alféizar y jambas en las
      ventanas de los pisos altos, en las posiciones de la franja (`VENTANAS_ALTAS`: la italianizante 12
      y la 6 de suburb.js); suburb.js los arma con `moldurasCerca`;
    - Rosario pasa a 7 de cada 10 frentes italianizantes y cornisa 0,75.
  - Cómo se comprobó: test (caras dentro del frente; tres ventanas por 8 caras, en el piso de arriba). La
    captura de Echesortu quedó pendiente (cierre de la tanda).
- **Zaguán de la casa chorizo que no se leía de lejos (tanda 7).**
  - Por qué: la puerta era pintada, del alto de una puerta común. El relieve de frontage.js (jambas,
    rejas planas) sólo existe a menos de 168 m.
  - Qué se hizo:
    - `zaguan` arma, en la malla de la celda, para la franja 2 (de revoque o italianizante; la colonial y
      la de adobe pintan la suya):
      - hoja de dos paños oscura casi del alto del piso;
      - banderola vidriada con su travesaño;
      - portal claro de jambas y dintel salientes;
      - zócalo símil piedra;
      - rejas que salen 24 cm sobre las dos puertas-ventana.
    - Son unas 55 caras por módulo de 11 m.
    - `house.zaguan` le avisa a frontage.js que no ponga alero, aire acondicionado ni rejas planas encima.
  - Cómo se comprobó: test (zaguán en la chorizo de revoque; no en la colonial ni con techo inclinado;
    caras dentro del frente y del piso). La captura de lejos (Alberdi o Echesortu) quedó pendiente.
- **Una captura con "ok" puede no servir.** reg7-troncos.jpg salió "ok" pero mostraba la pantalla de
  carga: el script da por cargada la página cuando aparecen las coordenadas, y eso no garantiza que el
  barrio esté armado. Hay que mirar cada captura antes de juzgarla.

### Pueblos por zona contra fotos (24/12)

El pedido: "arquitectura procedural que se parezca a la de cada zona", comparando con los lugares reales. Fotos de calle de Panoramax (Villa
Unión, Chilecito, La Rioja, San Martín, La Angostura, El Bolsón, Esquel, El Chaltén, Gaiman, Trelew) y de Wikimedia Commons (Quebrada, Puna,
Cachi, Molinos, San Ignacio, Areco, Ushuaia), sólo para mirar.

- **Tres estilos nuevos**: `calchaqui` (Cachi, Molinos, Cafayate, San Carlos: muros de cal largos, aberturas chicas, puertas coloniales, faroles),
  `riojano` (La Rioja, Chilecito, Villa Unión, Barreal: revoque gris y de cal, una planta, parral adelante) y `gales` (Gaiman, Dolavon, algo en
  Trelew, Rawson, Madryn y Trevelin: ladrillo rojo con dinteles, esquinas y marcos claros, chapa a dos aguas). Entre estilos se mezcla casa por casa.
- **Materiales nuevos** (franjas 23 a 31 de regional-piezas.js): `encalada` (cal que se tiñe con el color de la casa, barro salpicado abajo, zócalo de
  piedra, distribución 6 de frentes.js), `campo` (ladrillo de campo con pilastras y arco rebajado, Areco) y `gales`. Piezas: `farol` y `parral`.
- **La calle también es del estilo**: `regional(lat, lon).calle` trae `amarillo` (cordones pintados), `raya` (línea central), `banquina` (lotes sin vereda),
  `abierto` (frente sin cerco), `valla` (varas de madera) y `franja` (color de la tierra junto al cordón).
- `familia(estilo)` lleva los estilos nuevos a los modelos de iglesia, municipio y plaza que ya había. Ushuaia caía en los de la pampa.

Lecciones:
- **Toda la Quebrada era un bloque tostado.** Qué pasaba: adobe a la vista en todas las casas, con el zócalo de piedra y la puerta repetidos en el
  segundo piso, aire acondicionado y vidrieras de piso a techo. Por qué: una sola franja servía para abajo y arriba, y el comercio y el relieve no
  miraban la región. Qué se hizo: 2 de cada 3 casas encaladas (cal, salmón, ocre), franja alta propia, `rustico` (sin aire) y `vidriera` (el
  comercio es la casa de siempre con un letrero). Cómo se comprobó: capturas antes y ahora de Purmamarca, Tilcara, Humahuaca y Molinos.
- **Casas de dos pisos que no existen.** El alto del satélite cuenta el pretil y los árboles: Molinos y La Rioja salían de dos pisos. `bajo` dice qué
  parte de las casas de 4,4 a 7,6 m es en realidad de una planta (sólo quebrada, calchaqui y riojano).
- **El relieve no caía sobre las aberturas pintadas** en las casas de adobe: rejas más grandes que las ventanas. Las dibuja la misma tabla (`FRONTS[6]`).
- **Doble amarilla y cordón amarillo en calles de pueblo.** En las fotos de la Quebrada, los valles, Chilecito y Gaiman no hay pintura en el eje. Las
  troncales y primarias la conservan.
- **Trelew y La Rioja eran casi iguales.** Los dos tenían revoque claro, ladrillo y chapa. La prueba "no comparten materiales, colores ni techos" pide
  menos de 35 % en común.

- **Una pasarela de autopista en El Chaltén.** Las tablas de una senda (`bridge=yes`) que cruza calles de barrio salían como losas de hormigón a más de
  5 m de alto. Ahora world.js pide que crucen una autopista, troncal, primaria o secundaria.
- **"RESTAURANTE" de vidrio en Tilcara, aun sin vidrieras.** Eran los comercios con rubro de OSM (`house.shop`), que van por otro camino que
  `storefront`. En los estilos sin vidriera el rubro pasa al letrero (`rubro` en suburb.js); los bancos conservan su frente.

Costo en Alta, antes → ahora (cada versión sola, en orden A B B A). Humahuaca: 749 → 714 dibujos, 3112 → 3195 mil triángulos (+2,7 %), 302 → 303 MB de geometría.
San Martín: 653 → 630 dibujos, 2239 → 2330 mil triángulos (+4 %, pero la misma versión de antes varió entre 2065 y 2412), 216 → 205 MB. Gaiman: 830 → 798 dibujos,
2515 → 2330 mil triángulos. Tiempo por cuadro, alternando 14 pares de muestras vecinas: Humahuaca -9 % y Areco -16 % de mediana, con mucho ruido de otros
programas: alcanza para decir que no sube, no que baja. El atlas de paredes crece 9 franjas de 512 × 128.
- **La página que carga segunda siempre daba menos geometría.** Qué pasaba: con las dos versiones abiertas, "ahora" parecía bajar 10 %; al invertir el orden, subía. Por qué:
  la segunda termina de cargar con la primera andando y le faltan teselas. Qué se hizo: `pueblos-costo.mjs` carga una sola a la vez y espera a que la cantidad de
  geometrías quede quieta. Así se vio que la arboleda de Gaiman pasaba el tope de 3 % y se bajó de 1,15 a 0,7.

Herramientas: `survey/calle-cercana.mjs lat lon` (calle con casas para comparar), `ALINEAR=1` en comparar-lote.mjs (la cámara toma el rumbo de la
calle), `survey/region.mjs salida.jpg [regiones]` (una cuadra de muestra por región, por software) y `survey/pueblos-costo.mjs` (dos servidores,
cada uno solo). Pruebas: pueblos-region.test.js.

## Barrios populares (`villa.js`)

Los barrios del RENABAP (Registro Nacional de Barrios Populares, datos.gob.ar: 6.467 villas, asentamientos y conjuntos con su polígono, década de origen y viviendas aproximadas) están en `public/villa/`, un JSON por tesela z11 (818 archivos, 3 MB), armados con `survey/villa-datos.py` desde el GeoJSON (`datos/renabap/`). Adentro de un barrio:

- **Casas** (`villaHouses`, al cargar la tesela, y `villaHouse` desde `Neighborhood.build` de suburb.js): cada planta se parte en lotes (villa: 4 a 7 m de frente y 9 de fondo; asentamiento: 8 a 10 m y 12) y cada lote tiene sus pisos de 2,7 m, sorteados por tipo, densidad y edad del barrio y pesando un tercio la altura de GBA. Ladrillo hueco a la vista con la viga y las columnas de hormigón, revoque grueso o pintado en la planta baja, almacén o kiosco con cartel pintado en uno de cada catorce lotes sobre la calle, portón de chapa, escalera exterior al primer piso, losa con los hierros esperando el piso siguiente, tanque negro o celeste, ropa tendida y, donde la ortofoto mide chapa (o sin dato, en parte de las de una planta), techo de chapa con piedras encima.
- **Calle** (`villaStreet`, desde `Barrio.build` de barrio.js): sin cordón, vereda de baldosa, rejas de jardín ni autos estacionados; postes de madera algo torcidos con transformador en alguno, cables de media y baja colgados distinto y de 5 a 10 acometidas por poste a las paredes de los dos lados (sólo donde hay una pared a menos de 9 m). En asentamientos y conjuntos, los lotes sin casa sobre la línea llevan alambrado con postes de madera, media sombra verde o chapa. La calle de tierra sigue saliendo del `surface` de OSM (world.js), no del barrio.
- Todo sale de semillas por posición (`trait`): se arma igual en cada PC. `villa.test.js`: un punto dentro de un polígono del RENABAP (Villa del Parque, Luján) da barrio popular, una mancha se parte siempre igual y cubre la planta, y los pisos y terminaciones siguen al tipo de barrio.

Licencia: el RENABAP se publica como dato abierto del Estado nacional (datos.gob.ar, cita de la fuente).

### Lecciones

- **Casi no hay fotos de calle adentro de las villas.** Qué pasaba: para comparar hacía falta una foto real en la Villa 31, la 1-11-14, La Cava, Itatí o los barrios de Escobar y Garín. Por qué: Panoramax y KartaView no tienen ni una foto adentro de esos polígonos (los autos con cámara no entran; Mapillary pide una clave). Qué se hizo: recorrer Panoramax en grilla contra los polígonos del RENABAP (`panoramax_barrios.py` del informe); en el AMBA aparecen Villa del Parque y Lanusse (Luján, 2025, cientos de 360°) y Lamadrid (La Boca). Cómo se comprobó: comparación vp1 (`survey/comparar.mjs vp1 -34.5666622 -59.0791531`). Además la Villa 31 y la 1-11-14 están en la zona del centro porteño (district.js), donde no corre suburb.js: ahí villa.js todavía no llega.
- **Ladrillo hueco naranja de juguete (Villa del Parque, foto vp1).** Qué pasaba: las paredes salían naranja vivo. Por qué: el color "de fábrica" del hueco (#c96d42) con el sol y el tone mapping del juego se ve saturado; en la foto, a la intemperie y nublado, es rojo ladrillo tirando a marrón. Qué se hizo: ladrillos de #743c2a a #8a503b con junta #6f675e, revoque #97938a. Cómo se comprobó: vp1d, las casas de la derecha quedan del tono de las de la foto.
- **Vite sirvió un barrio.js viejo.** Qué pasaba: "villaStreet is not defined" en el juego aunque el import estaba en el archivo. Por qué: dos ediciones seguidas (la llamada y, un segundo después, el import) y vite se quedó con la transformación de la primera. Qué se hizo: tocar la fecha del archivo (`os.utime`). Cómo se comprobó: `curl localhost:5194/barrio.js` muestra el import y la comparación sale sin errores. Conviene editar primero el import y después la llamada.

### Pendiente

- Villa 31 y 1-11-14: llevar villa.js a la zona del centro (district.js).
- Pasillos (OSM `footway`/`path` adentro del polígono), canchitas de tierra con arcos, Gauchito Gil, motos, zanjas cavadas en el relieve para las calles de tierra urbanas (relieve.js sólo las cava en zona rural) y la transición asfalto, mejorado (broza) y tierra con el `surface` detallado de OSM (el mapa base sólo dice paved/unpaved).
- Barrios humildes de fuera de la provincia de Buenos Aires (Rosario, Córdoba, Tucumán): falta el dato del censo por radio; en la provincia ya está (abajo).
- En vp1 la casa de la izquierda sale de dos plantas y revocada, y la vegetación de la foto (yuyos, arbustos sobre los alambrados) falta.

## Datos públicos y terreno conducible (`relieve.js`, `dem.js`, `cobertura.js`, `datos/`)

- **Autos hundidos en la 9 de Julio, donde arranca el juego (21/12/2026).** Qué pasaba: al aparecer en Buenos
  Aires, el tránsito relevado de la 9 de Julio (traffic.js) iba con el techo apenas asomando del asfalto, y la
  avenida tenía parches más oscuros a otra altura. Por qué: el centro porteño está nivelado a 22 m (world.js
  `rawHeight` con `capital`), pero el relieve decide por la máscara urbana (`urban`: landuse y edificios a menos de
  40 m) si una calle lleva terraplén de ruta. En el medio de la 9 de Julio, con 140 m de ancho y los edificios
  relevados fuera de la cuenta, la máscara daba campo y la trunk subía 1 m de terraplén más el bombeo: calzada a
  22,6-23,3 m, con la plaza, el Obelisco y los autos relevados a 22 m (fijos en coordenadas del Obelisco). Qué se
  hizo: en las teselas de `capital` el relieve es todo ciudad (`relief.allUrban`, `urban()` da 1), y el tránsito
  relevado sigue la altura de la calle (`Traffic.tick` recibe `ground`, que World pasa con `height`), así no
  vuelve a quedar enterrado si la calle cambia. Cómo se comprobó: `survey/hundidos.mjs` (nuevo: cada auto del
  tránsito contra lo que se dibuja debajo) en la aparición de siempre: antes 34 de 62 autos fuera de -0,25..0,6 m
  (los 21 relevados entre -0,5 y -1,1 m); después ninguno hundido (los dos que marca tienen una copa o una fachada
  arriba). Captura con GPU en `survey/cache/obelisco/despues.jpg`. Regla: un objeto puesto a mano a una altura fija
  tiene que leer la altura del relieve, o el relieve tiene que respetar esa altura en toda la zona.
- **Paredes en el medio de las calles del centro (21/12/2026).** Qué pasaba: manejando por el microcentro el auto
  se clavaba contra "paredes invisibles" en calles angostas (Libertad, Suipacha, Esmeralda, Bartolomé Mitre). Por
  qué: los edificios del centro (district.js, `public/nueve/blocks.json`) son huellas de GlobalBuildingAtlas,
  sacadas de imagen satelital: el techo de los edificios altos sale corrido por la inclinación de la foto y con
  calles de 7 m la huella se metía en la calzada, a veces de vereda a vereda. Desde la calle, con la cámara
  detrás, la pared quedaba fuera de cuadro o parecía la fachada de la otra cuadra. Qué se hizo: World le pasa a
  District las calles a nivel de cada tesela que carga (`District.roads`; sin service, sendas ni puentes) y el
  worker corre cada vértice que pisa la calzada más la vereda (medio ancho + 2,6 m) hasta el borde, hacia el
  lado del centro del edificio (`footprint.js clipRing`, con las caras que cruzan partidas cada 2 m); si el
  centro cae sobre la calle, ese edificio no se dibuja. Las paredes del choque salen de la misma huella, así que
  lo que se ve y lo que choca coinciden. Cómo se comprobó: `survey/trancas.mjs` (nuevo: el auto propio maneja
  solo por tramos al azar y anota cada frenada de más de 9 km/h en 0,3 s con el acelerador apretado, con la
  causa y capturas de frente y desde arriba): en el Obelisco, 13 trancas en 60 tramos, todas contra paredes del
  centro; después 0 en 80. `survey/paredes.mjs` (nuevo: lo sólido que toca la calzada y si hay algo dibujado):
  paredes del centro a menos de 1 m de la calzada, de 143 en 200 m a 34 en 300 m, ninguna invisible.
  `footprint.test.js`. Regla: una fuente de edificios que no sale del mismo mapa que las calles se recorta contra
  las calles antes de dibujarla.
- **Rebote en el borde de lo cargado (21/12/2026).** Qué pasaba: a alta velocidad, al llegar a una tesela que
  todavía bajaba, main.js deshacía el paso y daba vuelta la velocidad al 19 %: otra pared invisible, en el medio
  de la ruta. Qué se hizo: World.stream pide también la tesela del punto que va a estar en 40 s (hasta 1300 m,
  para que el borrado a 1450 m no la saque), y si la de adelante está bajando (`World.loadingAt`) el auto espera
  quieto con la velocidad que traía y el cartel "Cargando el camino…", y sigue cuando llega. Si no se pudo
  cargar, rebota como antes. Cómo se comprobó: `survey/borde.mjs` (nuevo) lo pone a 60 m de una tesela sin pedir,
  hacia ella: esperó en el borde con el cartel y siguió al cargar, sin dar vuelta. Además, un auto del tránsito
  sin lugar en fleet.js (no se dibuja) ya no choca (city.js `collide`).

| Fuente | Qué da | Uso |
|---|---|---|
| Mapterhorn z12 (Copernicus GLO-30, WebP Terrarium 512 px) | alturas, 30 m | DEM del juego (`?dem=terrarium` vuelve al de antes) |
| Terrarium 256 px (AWS) | alturas, mezcla | respaldo si Mapterhorn no responde |
| ESA WorldCover 10 m (Planetary Computer) | cobertura del suelo | material del piso (`cobertura.js`) |
| IGN MDE-Ar, Copernicus en AWS | alturas | sólo para comparar (`datos/comparar_dem.py`) |

- **DEM.** Pasaba: las calles subían y bajaban 2-5 m cada 30 m (casas y árboles del DSM). Se compararon las fuentes con la
  curvatura de los perfiles de las calles (`datos/comparar_dem.py`, rms en 8 zonas): Mapterhorn ganó en 7 (Escobar 2,6
  contra 4,0 del Terrarium; la quebrada 7,2 contra 9,3). El IGN 5 m anda bien en Escobar pero en Córdoba y Mendoza tiene un
  corrimiento de +4 a +6 m. Se decodifica con `colorSpaceConversion: "none"` (si no, el navegador corre los colores y
  la altura salta metros).
- **Rasante.** Las calles son un grafo de nudos cada pocos metros; la altura sale de una membrana (rigidez por clase,
  dato = DEM + terraplén rural, peso que baja donde el dato se aparta mucho: arboledas, galpones). Después se acota cada
  nudo al DEM ± un desvío que crece con la ladera (hasta 10 m: en una sierra el DEM de 30 m mezcla la calzada con el
  cerro) y se **limita la pendiente por clase** (`GRADE`: 6 % autopista … 12 % terciaria, 18 % huella) proyectando las
  aristas y suavizando con una membrana corta. Las calles que se tocan sin compartir nudo (T sin vértice) se atan con una
  arista corta: si no, cada una iba por su lado y en el cruce quedaba un escalón.
- **Borde de la tesela.** Cada tesela calcula su relieve sola; junto al borde la rasante vuelve al DEM **promediado en
  ±40 m** (no al crudo: en la sierra el crudo sobre el eje sube y baja 2-3 m cada 30 m y la franja anclada quedaba al 25 %).
  Sólo los nudos a menos de 3 m del borde quedan fijos.
- **Sección.** Corona plana, banquina al 4 %, terraplén o desmonte hasta el terreno y cuneta en V; las puntas de un tramo
  que sigue en otro no cuentan (las tapas mezclaban alturas y dejaban lomos). En la ciudad (máscara de usos del suelo +
  edificios) sin terraplén ni cuneta. Arroyos con nivel que nunca sube aguas abajo; lagos planos.
- **Malla.** Celdas de 16 m que se subdividen hasta 2 m donde el error bilineal pasa la tolerancia, sin grietas y con
  faldón. Pasaba (Copina): el suelo tapaba la calzada en las sierras porque casi todas las celdas se subdividen, la tesela
  pasaba los 220 000 triángulos y la tolerancia subía para todas. Ahora en las celdas con calzada la tolerancia es 0,1 m y
  sólo sube (hasta 0,3 m) si el campo ya llegó a 1 m y no alcanza.
- **Cómo se comprobó.** `relieve.test.js` (perfil sin escalones, sección, borde, cruce, arroyo, lago, malla, pendiente
  máxima en una ladera del 16 %). Sin navegador, con teselas reales: `datos/exportar_tesela.py nombre lat lon` y
  `node survey/relieve-tesela.mjs nombre [x z]` (pendiente, quiebre, aire, ladeo y puntos tapados por clase, antes/después).
  Altas Cumbres (Copina, terciaria): pendiente 27,8 % → 13,5 %, quiebre 12,6 → 7,1 %/10 m, tapada 7 de 6360 puntos (todos
  junto al borde de la tesela). Cuesta de Miranda: 10,5 → 6,3 %, 0 tapados. En el juego: `survey/terreno.mjs` y
  `survey/terreno-punto.mjs`.
- **Cruces sin nudo (Cosquín).** Pasaba: quiebres del 25 %/10 m en las calles del pueblo. Por qué: la RN 38 cruza calles
  sin nudo ni puente en el mapa base; cada una tenía su rasante (4,7 m de diferencia) y la superficie mezclaba las dos:
  un pico de 2,4 m en el medio de la calle. Se atan también los cruces en X sin nudo (arista corta entre los nudos más
  cercanos; no si alguno es puente). Quiebre de las calles 25,2 → 11,7 %/10 m, RN 38 22,8 → 3,5, metros "en el aire"
  6 → 0 (`survey/relieve-tesela.mjs cosquin`). En el pueblo el desvío extra por la ladera no corre (máscara urbana):
  la calle va con las casas.
- **Suelo negro en manchas (Misiones, Agrelo, Pinamar).** No era la foto ni las normales (la malla del relieve tiene
  todos los triángulos hacia arriba): era sombra. `survey/suelo-pixel.mjs lugar "x,y"` dice qué hay en un píxel, qué
  tapa el sol y, con `SINSOMBRA=1`, `OCULTAR=far` o `SOMBRAOFF=<clave>`, cambia una cosa por vez; `survey/brillo.mjs`
  da el brillo de un rectángulo de la captura. Sin sombra de las matas (campo.js, `leafDepth` de foliage.js) el suelo
  pasaba de brillo 16 a 40: en la cascada lejana el refuerzo de alfa por derivadas crecía sin tope y cada tarjeta hacía
  sombra entera. Con tope 2,3: 39,7. El resto de lo oscuro es el Sentinel de la selva, que es así.
- **Pergamino "liso".** La imagen sí carga (Sentinel z14, 256 px: 8 m por píxel); sin vuelo del IGN no había grano y un
  lote entero era un solo verde. Ahora con sólo el Sentinel el suelo lleva el grano del pasto y manchas suaves.
- **Laderas y taludes.** La foto se proyecta desde arriba: en una pendiente se estira y en el desmonte quedaba la franja
  oscura del borde de la calzada. En el sombreador del suelo (world.js), pasando ~28° va la tierra del bioma
  (`bioma.tierra`: roja en Misiones) con grano triplanar, pasto arriba según la pendiente (hasta ~40°) y roca pasando
  ~46°. Umbrales medidos, no a ojo: `datos/pendiente_cobertura.py` cruza ESA WorldCover (10 m) con la pendiente del
  DEM en Copina, Uspallata y Bariloche. Hasta 40° hay pasto, arbustos o bosque en más del 75 % de los puntos (Copina
  35-40°: 68 % pasto y 30 % arbusto; Bariloche: 73 % bosque); el suelo desnudo pasa al 93 % recién arriba de 40°
  (Uspallata). Con los umbrales viejos (tierra desde ~18°, pasto sólo hasta ~30°; `steep` es 1 − cos de la pendiente) las
  laderas serranas salían peladas. Los polígonos de pasto o monte del mapa base (`fill`) se apoyan en el relieve partiendo los triángulos donde
  el relieve se aparta del plano (antes, con vértices a cientos de metros, quedaban en el aire sobre el desmonte).
- **Relieve lejano (horizon.js).** Pasando la última tesela el piso era el pie liso de las sierras. Ahora una malla de
  ±7 km cada 120 m con el mismo Terrarium z9 del horizonte, con curvatura, color por pendiente y nieve; adentro de las
  teselas cargadas el fragmento se descarta (rectángulos por uniforme) y la bruma es la de la escena hasta ~1 km y
  después la de las sierras (no tapa todo). No la tocan los rayos (`raycast` vacío). Costo medido con
  `URL_EXTRA=lejano=0 node survey/rendimiento.mjs "-33.0005,-68.8805" --gpu` (`?lejano=0` la apaga): +2 llamadas de
  dibujo y +27 mil triángulos (1,5 % del cuadro en Mendoza); el tiempo por cuadro no se separa del ruido con la PC
  cargada (dos corridas iguales dan 23 y 44 fps).
- **Calle tapada por el suelo (Cosquín, Mar del Plata).** Tres causas, cada una medida con
  `survey/relieve-tesela.mjs` (cuenta también los puntos con la malla más de 5 cm arriba de la calzada, los que se ven)
  y en el juego con rayos verticales (malla del suelo contra asfalto):
  1. La superficie de cada calle pesaba por la distancia al eje: junto a una calle angosta paralela a la RN 38 ganaba
     la del eje más cercano y aparecía su cuneta sobre la ruta (zanjas de 2 m). Ahora pesa la distancia al borde de la
     calzada (`d - hw`).
  2. Dos nudos de calles distintas a menos de 0,5 m no se ataban ("son el mismo"): en Mar del Plata quedaba un escalón
     de 4,5 m en un cruce (pendiente de las calles 58 → 28 %/10 m). Y una calle que termina hasta 4 m antes del borde
     de la avenida (el mapa base las corta) ahora también se ata.
  3. El relieve se armaba con el ancho del mapa base (12 m) y después world.js ensanchaba la calzada por los carriles
     de OSM (14,2 m): los bordes del asfalto, que se apoyan en el relieve, caían en el talud y la avenida entera quedaba
     0,47 m bajo el suelo (la ortofoto encima: "calle verde"). Ahora world.js calcula el ancho por carriles antes
     (`r.ancho`) y el relieve usa el mayor.
  Puntos visibles: Mar del Plata calles 108 → 45, Cosquín RN 38 73 → 68, Uspallata secundarias 36 → 18.
- **Pendiente.** Uspallata: la RN 7 queda con pendiente ≤ 8,1 % (el tope de la clase), sin metros en el aire, y el
  peor quiebre (5,4 %/10 m) está en la franja anclada al borde de la tesela.
- **La foto del suelo estaba espejada norte-sur (Cariló, tanda 7).**
  - Qué pasaba: manchas celestes pálidas en el suelo del bosque de Cariló, "como agua o hielo".
  - Por qué: la foto (Sentinel y la ortofoto del IGN) llega como `ImageBitmap`, con el norte en la fila 0. WebGL
    sube un `ImageBitmap` sin darlo vuelta: `UNPACK_FLIP_Y` no corre para ellos y three ni lo pide
    (`WebGLTextures.js`, `isImageBitmap`); `texture.flipY` no hace nada. La malla del suelo tiene `v = 1` al norte
    (`PlaneGeometry` y relieve.js), así que cada punto mostraba el del otro lado de la tesela. Lo claro del sur
    caía sobre el pinar del norte.
  - Cómo se encontró:
    - sin pileta cerca (OSM) y con `?lejano=0` el color era el mismo;
    - pintando de rojo los materiales `suelo*` el píxel salía rojo, así que era la foto del suelo;
    - el téxel del píxel con la v dada vuelta coincidía con lo que se veía;
    - con `repeat (1, -1)` y `offset (0, 1)` en el mapa, el píxel pasó de (161, 198, 167) a (69, 87, 12);
    - prueba de WebGL sola: un `ImageBitmap` sube igual con `UNPACK_FLIP_Y` en true o en false, y un canvas se da
      vuelta.
  - Qué se hizo: `groundTexture()` en world.js da vuelta la v con la transformación de la textura (`repeat`/`offset`,
    que `map_fragment` aplica) para las dos fotos. No se da vuelta la imagen: el análisis de la ortofoto
    (ortho.worker.js) la lee con la fila 0 al norte y pone bien los árboles y las piletas, que hasta ahora no
    coincidían con la foto de abajo.
  - Para quien suba otro `ImageBitmap` a una textura: `imageOrientation: "flipY"` al crearlo (como panorama.js) o
    la v dada vuelta. `texture.flipY` no sirve.
- **Agua oscura con reflejo (Nordelta, tanda 7).** Los espejos de agua y los cauces se dibujaban en el lote de la calle
  con 0x43879e, que en `roadMat` cae en la rama del asfalto: tiene azul y poco rojo. Salían como un plano gris
  celeste. Ahora usan un color marca (`WATER`, 0x1f4552) que el sombreador reconoce. El agua es oscura y refleja el
  color de la niebla (el cielo cerca del horizonte) con Fresnel y ondas quietas en la normal. Desde el auto, cerca
  se ve oscura y lejos casi espejo. La orilla es la del relieve (el espejo va 12 cm abajo del nivel).
  - Las piletas siguen con el color de antes.
  - Comprobado con `survey/cenital.mjs` en Nordelta: las lagunas caen donde las marca la ortofoto. Esta herramienta
    ahora respeta `PUERTO`.
- **Pasto turquesa con la ortofoto del IGN (Escobar, tanda 7).** El suelo verde turquesa no venía del tinte
  `grassK` (es neutro en Escobar y ponerlo en 1, 1, 1, 0 no cambia el píxel) ni de `photo`. Venía de la ortofoto:
  en los vuelos del AMBA (2013 y 2015) el pasto y las copas tienen tanto azul como rojo (media 58, 71, 61 alrededor
  de -34.3182, -58.7602). Se baja el azul hasta un 50 % en lo verde, sólo con la ortofoto. Comparando el mismo cuadro,
  lo que cambia da 89, 114, 58 (verde amarillento).
- **Suelo liso con sólo Sentinel (Chubut, tanda 7).** A 8 m por píxel, cerca de la cámara un píxel tapa el cuadro y la
  estepa salía de un ocre liso. Hasta ~150 m, donde la foto no es verde, se suman manchas de la tierra del bioma con
  grano, a la luminancia de la foto: no cambia el brillo. Captura con SwiftShader en -44.01, -65.36: el suelo cercano
  tiene manchas y grano. Todavía sale más amarillo que la estepa gris de las fotos; viene de la foto (media 86, 77, 44).
- **Escalones en cruces sin nudo (Gral. Paz y Panamericana, Escobar, tanda 7).** Dos calzadas a nivel que se cruzan
  sin nudo se ataban con una arista entre sus nudos más cercanos. Esos nudos están hasta 5 m del cruce (rasante cada
  10 m) y la tolerancia era la pendiente de la clase, así que las dos camas quedaban hasta medio metro distintas.
  `w.height` saltaba de 0,4 a 0,65 m en un metro. Ahora `splitCrossings` (relieve.js) parte las dos calzadas en el
  punto del cruce, con las mismas coordenadas, y `setRoads` les da un solo nudo. Cortes a menos de 1 m de una punta
  o de otro corte quedan con la arista de antes.
  - **El de Escobar no era un cruce: era el borde de un z12 del DEM.** Midiendo `w.height` metro a metro en las
    calzadas a nivel, ±25 m alrededor del punto, el escalón era una recta de 0,65 m justo en el borde entre las
    teselas 5515 y 5516 (5516 = 4 × 1379: otro z12). Cada tesela z14 estiraba el borde de su propio DEM z12, filtrado
    por su cuenta. El promedio de ±40 m de `ref` (la rasante anclada en el borde) daba otra altura de cada lado.
  - Se probó apagar el terraplén rural en la franja anclada, porque `rural` sale de la máscara de cada tesela: bajaron
    los dos lados y el escalón siguió igual. Se volvió atrás.
  - Ahora las teselas del borde de un z12 piden también los DEM vecinos (`load`, mismo caché, tope 16) y
    `sampleDemAcross` (dem.js) lee del otro lado en vez de estirar. Peor salto ahí: 0,65 → 0,20 m, y el que queda
    es entre la primaria y la autopista de al lado, en 2 m. Prueba en dem.test.js.
- **Primaria y autopista a la par (Escobar, tanda 8).** Pasaba: quedaban 0,20 m de escalón entre la primaria y la
  autopista de al lado, en 2 m. Por qué: en `eval` (relieve.js) cada calzada funde su cama con lo de afuera en 1,5 m
  fijos. Dos camas pegadas a distinta altura se cortan en el medio con un escalón. Qué se hizo: el ancho de la fusión
  sale de la diferencia con la calzada más cercana que no sea un tope (`href`), a 6 % de pendiente, entre 1,5 y 8 m. Los
  topes (`cap`) quedan con 1,5 m, porque si no la prueba de la sierra falla. Cómo se comprobó: midiendo `w.height` metro
  a metro en las calzadas a nivel, ±25 m. En Escobar queda una rampa de 25,98 a 26,27 m en 6 m, con un salto máximo de
  0,10 m/m. En Gral. Paz, 3 tramos de 0,10–0,11 m/m: rampa, no escalón. `npm test` 220/220.
- **Lagos blancos con el Fresnel entero (Melipal, tanda 8).** Captura con GPU en la costanera de Bariloche: el Nahuel
  Huapi salía casi del color de la niebla. Se pone un tope de 0,5 al Fresnel del agua (roadMat) y el reflejo va más
  azul (niebla × 0,72, 0,86, 1,05). Las zanjas angostas de Escobar, que se veían como franjas celestes, bajan con lo
  mismo. Sin comprobar todavía con captura.
- **Comprobado con GPU (tanda 8).** Escobar (-34.318225, -58.760202, rumbo 69): el pasto ya no sale turquesa.
  Melipal (-41.13, -71.346): el pasto de la costanera sale pajizo y los árboles caen sobre la vereda arbolada.
- **Pendiente para la próxima.**
  - Mirador en el Circuito Chico (calzada en -41.05405, -71.53556; `comparar.mjs` no tiene panorámica ahí: usar
    `captura.mjs`).
  - Bruma de las sierras en horizon.js. La malla cercana (`farF`) llega a 50–64 % de niebla pasando 1,5 km. Las capas
    de 8 a 90 km llevan menos (0,12 + 0,6·(1 − e^(−d/45 km))). Están desparejas: la sierra a 5 km sale más lavada que
    la de 30 km.
  - Agrelo, franja verde casi negra: no es campo.js. Probar con `survey/rayo.mjs` si es el suelo (Sentinel verde a la
    sombra de los álamos) o una franja de `roadMat`. En el bioma monte `pasto` no está definido, así que `grassK` es
    neutro.
  - Agrelo, horizonte plano al oeste. Montecarlo, manchas verde oscuro.
  - Chubut: balance de la estepa (en el bioma estepa no hay `pasto`, así que el amarillo viene de la foto).
- **Para pedir al usuario.** MDE 5 m del IGN completo (se pide por mail), Dynamic World (cuenta de Earth Engine), clave
  de OpenTopography (opcional).

## Tanda 19 · repaso con capturas del usuario (22/12)

- **Árboles y semáforos en la calle en el Obelisco.** `avenue.js` ponía a mano 36 árboles, 11 columnas, 4 semáforos y un tránsito propio
  (`traffic.js`), copiados de una foto y nunca comparados con las calles → se sacó: esa zona usa OSM, `signals.js`, `furniture.js` y `city.js`.
  Las columnas de OSM que caen en la calzada se corren a la vereda. Comprobado con `survey/en-calzada.mjs`: 8 ciudades, 0 en calzada.
- **Edificios encimados en todo el centro, y un taller tapado.** Un elemento `building` del mapa trae muchos anillos y se miraba sólo el
  primero para saber si lo dibuja `district.js` → se decide anillo por anillo (`survey/doble.mjs`: de 85.572 vértices encimados a 348). Es la
  misma trampa que el techo del peaje: **todo `each(...)` recibe varios anillos**.
- **El distrito no conocía los lotes de talleres y estaciones** → `District.terrenos` + `sinLote` (footprint.js) cortan el edificio por una
  recta. Empujar vértices de costado (`clipRing`) no alcanza con uno que viene de atrás. El tanque de la azotea va al medio de lo que quedó.
- **Rendijas entre edificios del centro.** El costado de una torre que sobresale del vecino no se dibujaba: `tramos` medía si estaba tapado
  en un solo punto → también en las puntas (+3 % de triángulos). Además `pegada` estira el frente hasta el vecino cuando hay hasta 7,5 m de
  aire. Para reproducirlo en node: `survey/calles-centro.mjs` baja las calles y lotes que recibe el worker.
- **Cuadrado negro con halo blanco.** `pow(1.-abs(dot))` con el producto en 1,0001 da NaN y el bloom lo agranda → `max(0., …)`
  (centro-muros.js). `survey/negros.mjs` busca por bisección qué malla lo pinta.
- **Franja verde que cruzaba la 9 de Julio desde arriba.** El relieve lejano se recortaba 1 m adentro de cada tesela: en la junta de dos
  quedaban 2 m a la vista → recorte justo al borde (horizon.js; `survey/franja.mjs`).
- **Suelo casi negro entre calzadas.** La foto aérea trae la sombra de los edificios → en el centro lo oscuro va de cemento (`centroK`) y el
  césped del mapa no se saca al llegar la foto (vuelo de 2013). El alambrado de campo no va donde dibuja `district.js`.
- **El marcador del mapa no caía donde se hacía clic.** `rotate` en el mismo elemento que Leaflet ubica con `transform` rota también la
  posición → el giro va en un hijo (`survey/clic-mapa.mjs`).
- **Ruedas de la van bailando.** El modelo viene con las delanteras dobladas 22° → si son mucho más anchas que la trasera, va una copia de esa.
- **Persiana del taller**: abre a 17 m de la boca y baja a 21 (`Workshop.abrir`); mientras no subió lo que mide un auto, choca.
## Tanda 20 · manejo, tierra, cámara y GPS (22/12)

- **Banco de manejo.** `survey/sensacion.mjs` hace las mismas maniobras con los nueve autos en asfalto, mojado, tierra y pasto, y marca lo que se
  sale de lo esperado (`sensacion.test.js` lo fija). Al lado: `derecho.mjs` (acelerar sin tocar el volante), `ladera.mjs` (calle caída de
  costado) y `cordones.mjs`. **Medir los nueve**: casi todo lo que andaba mal era de uno o dos.
- **Freno de mano = trompo de 180° en los nueve.** Con teclas nadie contravolantea a tiempo → contravolanteo de fábrica (`contra` 0,9), ×0,45 con
  la mano apretada, y un freno del giro sólo cuando la cola se abre. Quedó en 26-37° y vuelve; manteniéndola, la vuelta en U sigue saliendo.
- **La ayuda no tiene que anular vuelcos ni roturas.** Se apaga cruzado más de 80°, ladeado, con ruedas en el aire, pinchado o con la rueda torcida:
  tres pruebas (`libre`, `rigid`) lo cuidan y las tres fallaron alguna vez.
- **Se iba solo del camino.** Parecía un derrape y era la calle caída de costado: 2 m cuesta abajo en 6 s, sin forma de sostenerlo con teclas →
  suelto el volante, guarda el rumbo (`p.recto`) y lo corrige de a poquito. En tierra nadie se corre más de 13 cm en 8 s.
- **La Hilux a 28 km/h a los 8 s en ripio.** A fondo patinaba → en lo suelto y derecho el pie afloja solo (`suave`); doblando no. Ahora 64 km/h.
- **«DERRAPE» en línea recta.** `p.slip` cuenta también el patinar para adelante → además tiene que ir de costado.
- **Sombra trabada.** El mapa de sombra se dibujaba cada tantos cuadros y el auto ya no estaba ahí → la cascada cercana va en todos los cuadros con
  el auto en movimiento y la entera cada 6 (`soloCerca`, post.js). `survey/estela.mjs` cuenta: 90 de 90.
- **La cámara atravesaba edificios** → `camara.js` acorta el brazo con tres rayos contra las paredes. `survey/mirar.mjs` lo controla con un rayo
  contra las mallas dibujadas, no contra lo mismo que usa la cámara: 0 tapadas de 12.
- **Lomas de burro invisibles desde siempre.** Los triángulos miraban para abajo: se sentían y no se veían. Una prueba de física no lo
  encuentra; hay que mirar la foto. Además entran las dibujadas como línea, los badenes y las bandas sonoras (`survey/osm-lomos.py`: 12.742, 1.949
  y 1.594 en el país) y las calles rotas (`smoothness`).
- **Pozos.** En tierra salen de la misma cuenta en la física (`crater`, surface.js) y en el sombreador (`tierraMat`): si se toca una, tocar la
  otra. En asfalto son una lista por tesela (`World.pozo`), más donde OSM dice que la calle está rota y por zonas en los barrios.
- **Calles de tierra como alfombra**: cinta lisa, borde recto y dos barras → material propio con huellas, lomo de pasto, piedra suelta y borde
  deshilachado. El color medido en la foto trae pasto (salía oliva): mitad foto, mitad región.
- **Corte de color recto en el suelo (Dina Huapi).** Un solo bioma por tesela → el color sale de las cuatro esquinas, que las vecinas comparten.
- **GPS de contramano.** Usaba el buscador de la policía, que ignora las manos → `camino.js`. `survey/manos.mjs` compara las manos con OSM en 12
  ciudades: 6.477 tramos bien, 0 al revés; 3.600 viajes, 0 de contramano.
- **Giros prohibidos.** El mapa base no trae las relaciones de giro de OSM → `survey/osm-giros.py` (17.092 en `public/osm-giros/`) y `giros.js`, que las
  ubica por posición y rumbo. El estado de la búsqueda es arco + sentido + prohibiciones vivas: con un solo costo por arco, el que llega primero
  con la prohibición tapa al que podía seguir. Un giro prohibido cuesta 3600 s, no infinito: siempre queda un camino. 3.600 viajes, 0 prohibidos.
- **Indicaciones que saltaban o avisaban de más.** Salían de la forma de la línea → salen de los nudos donde hay otra salida (`maniobras`,
  camino.js) y el camino sólo se rehace al salirse de verdad. Las teselas llegan en cualquier orden: para comparar viajes hay que ordenarlas.
- **Lo casi negro de la foto pasa a cemento en toda la ciudad** (`centroK`), no sólo en el centro porteño: es la sombra de los edificios.
- **Ventanas de noche cortadas al medio.** La luz se sorteaba con una grilla de 3 m que no coincidía con la textura → por módulo y piso de la
  textura (`pisos`, `modulo` de `weathered`, walls.js), con cortinas y el techo más claro.
- **Medir la generación entera.** `survey/en-calzada.mjs` miraba sólo troncos y postes contra la calle MÁS CERCANA por eje: un árbol en medio de
  una avenida ancha con una calle angosta al lado no contaba. `survey/auditoria.mjs` compara todo lo dibujado con la calzada de todas las calles en
  una muestra fija del país.

## Pasos bajo nivel, veredas y anchos parejos (`bajonivel.js`, `continuidad.js`, 22/12)

`survey/osm-vias.py` vuelca una vez las calles y vías del extracto (2,5 min) y `survey/osm-calles.py` saca de ahí tres claves de
`public/osm/`, sin tocar las demás: `bn` (bajo nivel), `nc` (carriles corregidos) y `sw` (veredas de OSM). `survey/coherencia.mjs` mide.

- **No se podía cruzar la vía en Lomas** (71 de 300 viajes sin camino). Se descartaba todo `brunnel=tunnel`, y los sapitos del conurbano son túneles
  de 25 a 125 m → la calle baja en trinchera con muros, pasa bajo la vía y vuelve a subir. En el país: 207 en trinchera, 285 a nivel (sin
  lugar para la rampa o sin nada arriba); no van los de más de 300 m ni los que a nivel cortarían una autopista.
- **El terreno queda a nivel y lo que baja es la calle**: `rise` negativo (rasante.js), como un puente al revés. Con eso el auto, el tránsito, el
  GPS y los choques anduvieron sin tocarlos. Bajar `World.height` hundía también las vías y las casas de arriba.
- **La rampa sale de la red entera y no de la tesela**: el túnel de OSM es sólo el pedazo tapado, y la bajada llega hasta la esquina, muchas veces en
  la tesela de al lado. Precalculada, las dos teselas arman lo mismo.
- **Vías sin durmientes de a pedazos.** El relieve le ponía cordón y cuneta a la calle tapada, encima de la losa, y los durmientes quedaban
  bajo el balasto → la parte tapada no entra en el relieve y va derecha entre sus dos bocas (`r.base`).
- **El suelo tapaba la trinchera**: hay que abrir la malla (`Huecos`) y también los lotes de pasto y manto, que van 2 cm más arriba.
- **La vereda cortada a mitad de cuadra.** Cada tramo decidía con lo que la foto medía a su costado, y una copa o una sombra dan "pasto" (Lomas
  centro: vereda en el 30 % del frente) → se decide por calle, juntando 200 m para cada lado, con las paredes sobre la línea municipal
  como segundo testigo; `sidewalk` de OSM manda. `width` de OSM no se usa: el 0,3 % de las calles, y mezcla calzada con línea municipal.
- **Avenidas que cambian de ancho en cada esquina.** `lanes` está en unos tramos sí y en otros no, y `narrowDuals` angostaba por pedazo de OSM →
  carriles continuos por calle (`nc`) y angostamiento por la calle entera. Donde cambia la categoría, de a 0,45 m por tramo.
- **Una pared oscura en el medio del asfalto** (Carlos Paz, Nueva Córdoba, Lomas, Gral. Paz). La rama bajaba con su pendiente y la principal
  subía al puente con la suya mientras todavía compartían calzada → `enrasar` (rasante.js): donde los bordes quedan a menos de 1,5 m, la de menor
  rango (puente, calle, rama; después clase) toma la altura de la otra y al separarse vuelve a la suya. Queda en `r.corr`, que suma `rise`.
  Tres trampas: una diferencia grande sólo vale si creció de a poco desde un nudo común (si no, levantaba 6 m la calle que cruza por debajo);
  la pendiente se acota al 12 % con las dos envolventes; y las cadenas siguen más allá de la zona alta, o el cambio termina en un salto.
  Queda muro donde no hay lugar para bajar: rampas de Gral. Paz pegadas 70 m, una subiendo y la otra bajando.
- **Árboles, semáforos y carteles dentro del asfalto (22/12).** Qué pasaba: en las esquinas y uniones quedaban troncos y postes sobre la calle. Por qué: todo se
  ubicaba contra el ancho del tramo (`overlaps`), y las ochavas y ensanches se dibujan más grandes. Qué se hizo: `Pavimento` (ground.js) guarda en celdas de
  medio metro lo que `pave` dibuja; `overlaps` lo consulta, y los postes se arman después de pavimentar. Comprobado con `survey/auditoria.mjs`: 0 troncos y
  0 postes en 23 zonas (1,8 km² de calzada).
- **Pedazos de mapa sin suelo (Carlos Paz, 880 × 745 m).** Las alturas no eran números. Por qué: el difuminado de la máscara urbana restaba en los bordes
  muestras que nunca había sumado; la máscara daba negativo, el factor de ladera 1,8 en vez de 0 a 1, el peso del nudo negativo y la rasante explotaba. Se
  corrigió la ventana, y un valor malo ya no puede dejar un agujero (`climbSteps`). Prueba en relieve.test.js; `survey/huecos.mjs lat lon` busca otros.
- **Bancos, surtidores, cruces de vías y baldíos sobre la calle.** Los bancos seguían el anillo del parque, que a veces incluye una calle (`libre` en `plazas`);
  las estaciones de servicio se corren enteras lo mínimo para salir (`despejar`, world.js); la cruz de San Andrés sale hacia afuera; el fondo del baldío
  pregunta antes de poner yuyos y escombro.
- **Auditar sin placa ni recargas.** Una copia del juego servida aparte (vite con `watch: null` y `hmr: false`) y `render` anulado: 45 s por zona. Contra el
  servidor compartido, cada archivo guardado por otro recargaba la página y la medición fallaba por tiempo.

## Perfiles gráficos (`graficos.js`, `graficos-panel.js`, `sombra-pie.js`, 22/12)

**Qué hay.** Ajustes > Gráficos: Automática, Muy baja, Baja, Media, Alta (la de siempre) y Ultra, y doce opciones sueltas que pasan a Personalizada. La tabla y
su lógica están en `graficos.js`, sin three.js y con pruebas; `main.js` usa `G` (los ajustes vigentes) donde antes preguntaba por `low`. Se guarda en
`localStorage` ("graficos"); lo roto o viejo cae en los valores de siempre. `?calidad=alta|baja` fija el perfil y no guarda nada.

Fps a 1280x720 en la Intel integrada, sin vsync, auto quieto. Mínimo y máximo de dos vueltas (Alta, dos veces por vuelta):

| | Muy baja | Baja | Media | Alta | Ultra |
|---|---|---|---|---|---|
| Almagro, 14 h (con otra medición al lado) | 60 a 89 | 40 a 44 | 36 a 49 | 33 a 39 | 24 a 26 |
| Panamericana, 14 h (con otra al lado) | 65 a 108 | 70 a 74 | 61 a 62 | 34 a 53 | 24 a 26 |
| Pueblo (-34.9,-60.03), 14 h | 116 a 119 | 71 a 83 | 63 a 65 | 46 a 50 | 25 a 28 |
| Ruta (-27.0505,-55.2505), 14 h | 170 a 172 | 106 a 116 | 85 a 97 | 60 a 74 | 27 a 32 |
| Almagro, 22 h | 136 a 139 | 76 a 78 | 81 a 83 | 48 a 56 | 29 a 30 |
| Pueblo, 22 h (una vuelta) | 100 | 69 | 53 | 38 | 22 |
| Ruta, 22 h | 181 a 183 | 121 a 128 | 99 a 103 | 67 a 76 | 32 a 34 |

Manejando (`survey/rendimiento.mjs`, Alta), antes 48 a 52 fps en Almagro y 56 a 57 en el pueblo; ahora 43 a 54 y 55 a 57. Hasta poder manejar
(`survey/espera.mjs`), 14 a 17 s en las dos versiones. Hojas en `survey/cache/graficos/perfiles/`.

Se repite con `GPU=1 PUERTO=5197 node survey/graficos.mjs carpeta nombre:lat,lon,rumbo,hora ...` (fps, dibujos, lo que traba cada cambio y fotos).

**Lecciones.**
- **El reloj de pared no sirve para comparar opciones** con otro programa en la placa: la misma opción daba de -30 a +24 ms. Con
  `EXT_disjoint_timer_query_webgl2` (lo que tardó la placa) y el tiempo de `frame()`, alternando con y sin, el rango baja a 1 o 2 ms. En el pueblo, sobre 22 ms de
  placa: resolución al 60 %, -4,5; Máxima, +8,5; sin suavizado, -3,2; ×8, +2,4; oclusión, resplandor y reflejos, menos de 1. La distancia y las sombras se pagan
  en el procesador (dibujos: 1110 a 500 con 340 m).
- **Más de la mitad de los dibujos lejanos no se cortaban.** `World.cull` mira los hijos directos de la tesela y las calzadas y lo del costado de la ruta van en
  grupos adentro. `cullDeep` los corta donde ya los tapa la niebla. En Alta y Ultra no se usa: se verían desaparecer.
- **Sin sombras el piso queda quemado:** el sol da en todos lados. En Muy baja el sol va a 0,62 y los autos llevan una mancha abajo (`sombra-pie.js`).
- **Borde azul punteado en las hojas, de noche.** Sin `post.js`, `alphaToCoverage` deja alfa menor que 1 en el lienzo y se sumaba el fondo de la página. `#view`
  va con fondo negro.
- **"Cannot read properties of undefined (reading 'toArray')" al cambiar de calidad.** Estaba desde antes. Los cuadros que redibujan sólo la cascada cercana
  (`soloCerca`) decían "una cascada" también cuando three arma las luces; si justo cambiaban, recortaba la lista a una y los programas piden dos. Ahora vale para una
  sola pasada de sombras.
- **Rayado de los techos con mapas de 4096.** El margen de `PASO_SOL` sale del texel, que en Ultra es la mitad: hace falta un mínimo mayor (`normalBias` 0,13).
- **Cambiar sin congelar.** Sólo cuatro cosas obligan a compilar (`clave`): dibujar directo o por `post.js`, sombra del sol, sombra del faro y rebote. El resto entra en
  el cuadro siguiente. Lo demás se compila de a tres mallas con el juego andando y se aplica cuando está todo: 2,5 a 8 s en segundo plano, según el lugar.
- **El suavizado al dibujar directo es del lienzo** y se elige al crearlo: es lo único que pide recargar, y Ajustes lo dice y ofrece el botón.
- **Automática** baja primero la resolución (100, 87, 75 %); si no mejora un 5 % es el procesador, la devuelve y baja de perfil. No reintenta lo que ya falló.
- **Baja elegida en Ajustes no es igual a `?calidad=baja`:** la de la dirección no corta calles, para poder comparar con las capturas viejas.

**Cómo se comprobó.** Con `?calidad=alta`, antes y ahora: mismos dibujos, triángulos, niebla y sombras, y fotos con menos diferencia que dos corridas de la versión
vieja (Almagro, pueblo de día y de noche). `graficos.test.js`: perfiles, guardado y valores rotos.

**Falta.** El detalle de las fotos satelitales no tiene opción (la ortofoto se arma a tamaño fijo). Ultra cerró la pestaña de Chromium tres veces en las
primeras pruebas, con la PC con poca memoria libre; no volvió a pasar y no se encontró la causa.

## Mapa, aparición y menú más fluidos (22/12)

`survey/fluidez.mjs` mide los cuadros por fase (mapa, viaje, manejo, menú): `PERFIL=1` agrega el perfil de CPU, `SHADERS=1` los programas,
`FOTOS=carpeta` los cuadros y `BAJAR=1` el cambio de calidad. `survey/cancelar-viaje.mjs` prueba dejar el viaje y la pantalla chica.

- **El juego se congelaba de 9 a 13 s poco después de aparecer.** La calidad automática bajaba y three recompilaba todos los programas en un
  cuadro, porque la clave depende del destino del dibujo → `lower` (main.js) los compila de a tres mallas y recién ahí cambia. Los cuadros del
  viaje y los 8 s siguientes no cuentan como lentos. `precompile` compila para el destino real: antes preparaba otra variante. Peor
  cuadro con `BAJAR=1`: 135 ms.
- **El viaje iba a escalones y terminaba en un corte.** Ahora es un zoom continuo (van Wijk y Nuij, `swoop-plan.js`) y la llegada es una fórmula que
  usan a la vez el hilo del satélite y la cámara del juego, con el mismo reloj: coinciden centro, escala y norte mientras uno se funde en
  el otro. Si el mundo no está listo, el zoom se estira. Si se cambia `landing`, cambia en los dos lados.
- **Desenfoque** (su costo no se midió por separado): el satélite se achica a 1/4 y 1/8 y se vuelve a estirar; el juego usa `filter: blur` sólo durante la fundida.
- **Lo que tironeaba al bajar se hace antes, tapado** (`arrive`): se dibujan cuadros desde arriba y desde atrás del auto hasta que salen parejos y no
  queda nada compilándose; las teselas lejanas se piden después de bajar.
- **El minimapa costaba 10 a 20 ms cada 90 ms.** Redibujaba todas las calles → `minimapa.js` las guarda en un lienzo y lo gira.
- **La rueda del mapa saltaba de nivel** → zoom continuo (`smoothWheel`, menu.js). Con el mapa abierto, las teselas del juego se arman de a 4 ms (`pace`).
- **Huecos negros en la ortofoto.** Al IGN le faltan fotos → esos bloques quedan transparentes y se ve el satélite.
- **Trampas al medir.** Con ventana, si se apaga la pantalla o queda tapada, Chromium dibuja un cuadro por segundo: usar `--headless=new`. Un servidor de
  vite que vigila los archivos se cuelga minutos con los agentes escribiendo: para medir, `watch: null`.
- **La cámara de afuera (22/12, segunda vuelta).** Además de las paredes: los costados de camiones, colectivos y combis (`altos`), las defensas del nivel
  cuando se va por un puente, el cielorraso de los pasos bajo nivel (`world.techo`) y las lomas (`asomar`: sube lo justo, hasta 5 m). En un bajo nivel el
  piso de la cámara es el de la trinchera: con `world.height`, que es el de la calle de arriba, la cámara saltaba al techo. `survey/camara-lugares.mjs`
  (tocar C tres veces: la vista por defecto es la del capó y la prueba medía ésa).
- **La calle negra de noche.** Las luminarias estaban; cada una alumbraba 6 m porque se calculaba como un foco desnudo. Una luminaria vial reparte: pareja hasta
  unas dos veces su altura (daylight.js, `lampLight`).
- **Flores de los árboles.** El color de instancia se multiplica por la textura de la hoja (0,3) y la oclusión de la mata (0,7): los jacarandás salían negros.
  Van por encima de 1 (`flor`, foliage.js), sin llegar a 3,5, que es la marca de árbol pelado.
- **Aparecer contra un paredón.** `reset` tomaba la calle más cercana aunque fuera el pasillo de una manzana. Al llegar desde el mapa, `world.aparicion`
  ordena las de alrededor y se queda con la primera que tiene 9 m libres. `survey/aparicion.mjs`.
- **Estaciones que no entran.** Si ni corriéndola 5 m sale de la calle, las islas que pisan no van y el cartel cambia de punta (`Forecourt.recortar`).
- **Medir copas.** La copa plana de lejos (LOD) llega más abajo que la de cerca: la auditoría la contaba como rama sobre la calle y nadie la ve.
- **Referencia de manejo.** Al usuario le gusta cómo se maneja en 171 (Betagames). No hay datos técnicos publicados.

### Calles en barranca que llegan a una avenida (`llegarANivel`, relieve.js, 23/12)
- **Qué pasaba.** En Mar del Plata, escalones de hasta 1 m en 1 m en las esquinas (Lamadrid y Peralta Ramos).
- **Por qué.** La rasante de la calle bajaba hasta el eje de la avenida, pero la avenida es plana desde su borde, 7 u 8 m antes: con 25 % de pendiente la diferencia quedaba en el cordón. Lo mismo, más chico, entre dos calles iguales.
- **Qué se hizo.** Cada cruce es una meseta a la altura de la más ancha y la rasante se comprime en el resto de la cuadra. Vale en la punta o en el medio del tramo; en ladera no (montana.js).
- **Cómo se comprobó.** `survey/escalones.mjs` (toda la zona cargada, tres huellas): Mar del Plata, más de 50 % de pendiente, 27 → 0 m; más de 25 %, 152 → 99 m. Jujuy 8,5 → 2,5 m. `survey/escalon-perfil.mjs` da el perfil de un punto. Trelew (dos manos a 1,2 m en 13 m) no tiene lugar: queda.

### Veredas en barranca (`VEREDA`, relieve.js, 23/12)
- **Qué pasaba.** En Mar del Plata y Jujuy las veredas salían como rampas y cuñas, con taludes de pasto en plena ciudad.
- **Por qué.** En zona urbana el suelo seguía a la altura de la calle sólo 0,3 m pasado el borde y ahí empezaba un talud de 45°: la vereda se apoyaba en él.
- **Qué se hizo.** 5 m a nivel antes del talud: con 3,2 alcanzaba para la vereda pero el frente de los edificios quedaba arriba del talud (no en `service` ni `track`; en las de tierra, sólo en pendiente, donde no hay zanja).
- **Cómo se comprobó.** `survey/veredas-ladeo.mjs`, puntos a 1,6 m del borde que se apartan más de 0,3 m de la calzada: Mar del Plata 22,6 → 0,9 %, Jujuy 22,9 → 4,3 %, Escobar 4,0 → 0,7 %.

### Edificios en desnivel (suburb.js, cuadra.js, contencion.js, 23/12)
- **Qué pasaba.** En las barrancas, frentes enterrados de un lado y con un zócalo gris de hasta 3 m del otro; entre edificios, taludes de pasto.
- **Por qué.** La planta baja iba al promedio de los frentes, sin mirar el más alto, y con un tope de 3 m.
- **Qué se hizo.**
  - La planta baja mira el frente más alto, sin subir más del 30 % del alto de la casa sobre el promedio (sin ese tope, una casa baja de San Isidro quedaba 11 m arriba).
  - Del lado bajo van pisos de más con la pared del edificio (`pisosBajos`), y sólo el resto es zócalo, del color de la pared.
  - Cada tramo de planta baja arranca en la punta alta de su vereda (con el promedio, la vereda tapaba media ventana en diagonal) y mide un piso, no lo que haya hasta arriba
    (`techoPB`, `rellenoPB`: puertas de 4 m). El zócalo sigue hasta el suelo con su material; escalones o rampa si la puerta queda alta; marquesina, jambas y antepechos con volumen (`relieveBajo`).
  - Donde el suelo sube de golpe pasada la vereda y no hay edificio va un muro de contención; donde cae, un antepecho. Sólo en taludes empinados: en uno tendido el relleno tapaba el cantero como una losa (Ushuaia) (`contencion`; `?contencion=0` los saca).
- **Cómo se comprueba.** `LISTA=survey/variedad.txt node survey/edificios-desnivel.mjs`: 24 terrenos distintos (barrancas, laderas, puna, sierra, llano, costa, villa).
  **Todo cambio de terreno o de edificios se mide ahí**, no sólo en el lugar donde apareció. Los puntos fuera de las teselas cargadas dan altura 0: no cuentan.

### Centro: edificios que eran árboles, bocas de subte y balizas (23/12)
- **Negocios en el medio de la 9 de Julio.** El raster de alturas tomaba las copas de los árboles por techos de 3 a 7 m, y la planta baja les ponía locales. `survey/centro-fantasmas.py --aplicar` cruza
  `public/nueve/blocks.json` con las plazas, los canteros y los edificios de OSM: sacó 78 (9 de Julio, Congreso, Parque Colón, San Martín) y puso el Ministerio de Salud con sus 93 m (tenía 12).
  Se comprueba con `node survey/centro-9julio.mjs 34`. El archivo anterior quedó en `survey/cache/centro/blocks-antes.json`; si se rehace `blocks.json`, volver a correrlo.
  En el resto del país hace lo mismo `sinCopas` (copas.js) al armar cada tesela: en el centro de Rosario había 62 casas adentro de plazas (`survey/casas-en-plazas.mjs`).
- **Bocas de subte (`bocaDeSubte`, calle-piezas.js).** Eran un cajón de cemento de 50 cm hundido en el pasto. Ahora: vereda propia, murete con remate de granito, baranda, escalera que se oscurece y pórtico con parantes. Dos tamaños: la chica, si la vereda es angosta.
- **Balizas y giros del tránsito.** Eran cubos en la esquina teórica del auto (medio ancho, medio largo) y con la carrocería redondeada quedaban flotando. Ahora prende la óptica del modelo: `brake` lleva también el giro
  (`giroEnFreno`, models.js: + 2 derecha, + 4 izquierda, + 6 balizas). Quien lea `brake` en un sombreador tiene que sacarle eso con `mod(brake, 2.0)`. Las motos no tienen giro.

### Vados, agua que salpica y rutas de hormigón (23/12)
- **Vados (`buscarVados` y `bajarVados`, relieve.js).** El vado era una lámina pintada a la altura del camino, que cruza el arroyo más alto que el agua: se veía una alfombra azul despegada. Ahora, donde un arroyo de menos de
  5 m cruza un camino de tierra (o el mapa dice `ford`), la rasante baja hasta 20 cm bajo el agua con rampas del 12 % y la cinta del arroyo no se corta. Si hay que bajar más de 2 m, queda la alcantarilla. Tampoco se hacen a
  menos de 70 m del borde de la tesela: la vecina no lo sabe y quedaría un escalón. La lámina de montana-vista.js sólo se usa en los badenes secos de asfalto. Prueba en relieve.test.js; se cruza con `survey/cruzar-vado.mjs`.
- **Agua que levantan los autos (`cruzarAgua`, main.js; estela-agua.js).** Antes sólo salpicaba al caer a lo hondo. En agua playa cada rueda abre una cortina hacia su lado, queda una estela de espuma y, al salir, las cubiertas gotean y
  dejan huella mojada. El tránsito a menos de 80 m, lo mismo con la mitad de partículas. `aguaEn` devuelve `curso: true` en los arroyos, que se dibujan 12 cm bajo su nivel.
- **Arroyos de menos de 4,5 m de medio ancho (`matPlayo`, agua-vista.js).** Eran azul marino y opacos con 20 cm de agua. Ahora son transparentes sobre el lecho de verdad, con un mínimo de tinte y de cielo: sin eso, desde arriba no se veían.
  La salpicadura son láminas que se rompen (`shape: 4`) y gotas estiradas (`shape: 3`); con discos difusos parecía humo.
- **Láminas de agua cortadas en línea recta.** Son planos que miran a la cámara y el piso los cruzaba: para la profundidad se acercan un radio (`cerca`, effects.js).
- **Matas negras con los faros.** Tienen la normal hacia arriba y el faro llega horizontal: recibían cero. `FARO_HOJA` (foliage.js) les suma una parte fija de esa luz.
- **Campo que parecía asfaltado (Maschwitz).** La foto aérea de invierno da el pasto gris y en Ultra el suelo no verde toma el grano del asfalto. Donde el satélite ve plantas (`texturaVegeta`, world.js) y la foto casi no tiene color, va el color del pasto del bioma; lo "construido" con plantas a 45 m (banquinas, canteros) también.
- **Pasto en la autopista.** La cuña entre un ramal y la calzada no se pavimentaba: `cunas.js`. La cuña es de la tesela del eje del ramal (en el borde, la vecina no siempre lo conoce). Se listan con `survey/cunas-de.mjs`; `survey/tapado.mjs` dice qué malla queda arriba de la calzada y `survey/perfil-empalme.mjs` corta a lo ancho.
- **Placas de pasto junto a un acceso (Trelew).** Los `service` llevaban banquina como una ruta: dos rectángulos de borde recto en la estepa. Ya no llevan; se comprobó en -43.2700, -65.3500.
- **Invernaderos inventados.** En los cinturones hortícolas todo lo abierto se volvía quinta. Ahora, sólo a unos 200 m de algo sembrado o de un invernadero de OSM (rural.js, `densidad`).
- **Cuadrados en vez de salpicaduras en otra PC.** El fragmento preguntaba `form==4.` sobre un número interpolado; en esta placa da 4 justo, en otras 3,9999998, y salía el cuadrado entero sin recortar. Va `flat` y con margen (`abs(form-4.)<.5`). Regla: nunca comparar justo un varying. `survey/placa-ajena.mjs` imita esa placa corriendo el número (VIEJO=1 muestra el defecto).
- **Peso del terreno en las sierras.** Casi todo es pintar píxeles: los 430 mil triángulos cuestan ~1,5 ms de ~9. Pasar `groundNoise` a una textura no mejoró nada (medido) y se deshizo. `survey/terreno-partes.mjs`, `terreno-bloques.mjs` y `costo-terreno.mjs`: medir por proporción contra el entero de al lado, porque la placa cambia de velocidad sola.
- **Ojo con effects.js:** `humoCine` (Ultra) reemplaza textos de su sombreador. Al cambiar una línea dejó de compilar y en Ultra no había humo, polvo ni agua; ahora lo cubre una prueba. `survey/errores-shader.mjs` lista los errores en un lugar.
- **Estacionados en la ruta.** Con una casa a 35 m, barrio.js estacionaba autos y motos sobre la calzada de una ruta. En el campo (`r.campo`) ya no, salvo calles menores. Se cuenta con `survey/estacionados-ruta.mjs`.
- **Rutas de hormigón.** No se pintaba ninguna calzada de hormigón; en rutas y autopistas ahora sí (la RN 7 en Puente del Inca es de hormigón según OSM). El ruido fino que comparten las calles hacía una trama de tela sobre la losa clara:
  el hormigón tiene su propio grano (`grainAmt` 0,06).
- **"TIERRA" en la 9 de Julio (`asfaltado`, world.js).** El auto sólo reconocía asfalto dentro del ancho de cada tramo: en uniones, ochavas y entre calzadas agarraba como en tosca. Ahora mira también lo que se dibujó como calle
  (`Pavimento`) y, en el centro, lo construido que no es plaza. Se mide con `survey/piso-tablero.mjs`.
- **Oclusión de cerca (`aoShader`, post.js).** Con algo a menos de un metro de la cámara el radio en pantalla se disparaba y dejaba una mancha negra (los espejos): se limita de cerca.

### Poder perder a la policía (`police.js`, 23/12)
- **Qué pasaba.** Con las persecuciones nuevas escapaba el 21 % (antes 30) y en ciudad capturaban el 42 %: te veían el 97 % del tiempo.
- **Por qué.** En el respiro igual recuperaban la distancia, y a los 45 y 110 s subía el nivel solo.
- **Qué se hizo.** En el respiro no te recuperan la ventaja que saques; ven hasta 115 m (antes 135); buscan 10, 15 y 22 s; el nivel sube solo a los 75 y 170 s.
- **Cómo se comprobó.** `SEMILLAS=2 node survey/persecuciones.mjs 150`: escapa el 38 %, capturan el 13 %, a menos de 30 m el 39 % del tiempo. Falta jugarlo.

### Motos que se dibujaban en toda la ciudad (`motos-lejos.js`, 23/12)
- **Qué pasaba.** En el Obelisco las motos estacionadas eran 460.000 triángulos de 1,76 millones y unos 13 ms del cuadro.
- **Por qué.** Las de los kioscos van en una malla por tesela, de 1,4 km de radio: el corte a 90 m, que mira la malla, no actuaba nunca.
- **Qué se hizo.** `repartir` decide de a una: entera a menos de 25 m, reducida a 600 triángulos hasta el límite del perfil y después nada. A 300 triángulos la
  FZ perdía el tanque. El cuadro quedó en 1,28 millones.
- **Luces apagadas** (`saltearApagadas`, post.js). Los cinco faros y farolas se calculaban de día, con brillo cero, en cada píxel. Ahora se saltean sin
  recompilar. Ahorro estimado, 4 a 7 ms de 70; con otro proceso usando la placa no se pudo medir mejor.
- **Trampa al medir.** El mismo cuadro da 26 o 70 ms según quién más use la placa. Sólo valen las comparaciones intercaladas y sin otro Chromium.
- **Probado y descartado.** Una pasada previa de profundidad empeora (84 ms contra 70). Con materiales lisos baja a 22: lo caro son los sombreadores.
- **Herramientas.** `survey/que-pesa.mjs`, `survey/pixeles.mjs`, `survey/pixeles-luces.mjs`, `survey/mallas-grandes.mjs`.

### Filtrar autos en la ruta (`ritmo.js`, 23/12)
- **Qué pasaba.** A 130 en autopista había 23 autos cerca y se pasaban 2 por minuto; en ruta, menos de uno.
- **Por qué.** Los autos sólo pueden aparecer fuera de la vista, o sea casi todos atrás, y los de adelante iban casi a la velocidad propia.
- **Qué se hizo.** `Ritmo` los pone adelante, al borde de lo que se ve, de a grupos, y retira los que ya se pasaron. En doble mano, pocos de frente.
- **Trampa.** Con más autos adelante se formaban paredes: dos a la par tapaban la autopista hasta 85 s. Ahora el de la izquierda acelera, pasa y vuelve.
- **Cómo se comprobó.** `survey/filtrar.mjs`: 7 a 16 por minuto en autopista y 3 a 6 en ruta, con 17 autos en vez de 23. `survey/filtrar-pasa.mjs`, un
  conductor que quiere ir a 170: 158 km/h de media (antes de arreglar las paredes, 112). Rectas de prueba; falta medirlo en curvas de montaña.

### Caja automática (`marcha` en rigid.js, 23/12)
- **Qué pasaba.** Con toques de acelerador el Gol hacía 30 cambios en 12 s, y a fondo desde 80 el Corolla se quedaba en quinta a 2.360 vueltas.
- **Por qué.** Miraba sólo las vueltas y si el pedal pasaba de la mitad: con el teclado, soltar subía y pisar bajaba.
- **Qué se hizo.** A fondo rebaja a la marcha que más empuja; al soltar aguanta 1,1 s; frenando derecho rebaja sola; derrapando mandan las ruedas.
- **Trampa.** Frenando doblando, el freno motor de una marcha corta hacía que la cola del Uno se fuera 34° (antes 6°): ahí la caja suelta el embrague (4,3°).
- **Cómo se comprobó.** `survey/caja-auto.mjs`: de 30 cambios a 0 (Corolla, 2) y de 80 a 95 km/h en 2,8 s en vez de 3,8 (Gol), 4,2 en vez de 7,5 (furgón). El 0 a 100
  no cambia. La salida del derrape con freno de mano, en 21 velocidades, quedó como antes.

### El cuadrado sin desenfoque alrededor del auto (post.js, 23/12)
- **Por qué.** Quedaba nítido todo lo que caía en una caja alrededor del auto, asfalto incluido.
- **Qué se hizo.** La caja empieza a 17 cm del piso; más abajo sólo cuentan las ruedas (`esAuto`), y el auto no se mezcla con lo de al lado. `survey/barrido.mjs` captura a
  velocidad. Falta mirarlo en Ultra y en una lomada.

### El bosque desaparecía si no llegaba la foto (`bosque.js`, 23/12)
- **Qué pasaba.** En Siete Lagos, con 79 a 98 % de bosque según WorldCover, el terreno cercano salía sin árboles; otras veces, con bosque.
- **Por qué.** Donde hay vuelo del IGN, `campo.js` no plantaba: los árboles los mide la foto. Con el IGN caído no los ponía nadie.
- **Qué se hizo.** Fuera de la Capital se plantan siempre, aparte (`tile.bosque`) y lejos de las casas. Si la foto mide al menos el 40 % de esa cantidad, se sacan.
- **Cómo se comprobó.** Con el IGN sin responder, en Siete Lagos, Puyehue y Bariloche: de 0 a entre 2.669 y 7.419 árboles por tesela. `campo-bosque.test.js`.
  Falta verlo con la foto llegando.

### Memoria del conurbano denso (23/12)
- **Qué pasaba.** Laferrere retenía unos 890 MB de JS (Quilmes, 545). En unas capturas de Quilmes se cerró la pestaña; en cuatro cargas más, no.
- **Por qué.** `survey/memoria-quien.mjs` (por función) dio 65 MB en `Ground.add`, un arreglo por triángulo pisable. El resto son mallas: posición, normal y color,
  unos 125 MB cada una.
- **Qué se hizo.** `Ground` guarda los triángulos seguidos en 32 bits. `flatNormals` usa enteros normalizados: 8 bits en paredes y 16 en lo demás.
- **Cómo se comprobó.** `survey/memoria.mjs` en Laferrere: 833 MB de JS y 353 de geometría (antes 893 y unos 380). Queda el color, 121 MB, con valores mayores que 1:
  no entra en 8 bits sin escalarlo.

### Bancos amontonados en las plazas (23/12)
- **Qué pasaba.** Una plaza de contorno irregular tenía unos 90 bancos, amontonados en el medio.
- **Por qué.** `plazas` (plaza.js) trazaba un sendero del centro a cada vértice, con un banco de cada lado cada 9 m, sin mirar los otros.
- **Qué se hizo.** Hasta cuatro senderos separados, un banco cada 12 m, a 7 m o más de cualquier otro, adentro del contorno y 16 como mucho. `plaza.test.js`.

### Pisos dobles (23/12)
- **Qué pasaba.** El terreno asomaba por encima de calles, veredas y plazas: 440 m2 en 360 m a la redonda en el centro de Quilmes. En los cruces de hormigón con
  asfalto, parpadeo; en la 9 de Julio, la calle dibujada dos veces.
- **Por qué.** (1) Con muchas calles la tolerancia de la malla del terreno sube hasta 30 cm y el suelo se dibuja sólo 16 cm más abajo. (2) El triángulo que une un
  punto de la calzada con uno de afuera más alto empieza a subir adentro de la calle. (3) Hormigón y asfalto van a la misma altura. (4) En el borde cada tesela dibujaba
  los trozos hasta 3 m afuera, también a lo ancho.
- **Qué se hizo.** `relieve.js`: `asoma` subdivide las celdas donde el suelo taparía la calzada, sin mirar el presupuesto, y después se baja el punto de afuera lo
  justo (`arista`). `world.js`: el hormigón le gana al asfalto (`onBeforeRender` cambia el corrimiento) y el margen del borde es sólo a lo largo.
  `pueblos-plaza.js`: senderos en tiras de 2 m.
- **Cómo se comprobó.** `survey/doble-suelo.mjs` (qué capa asoma sobre cuál, cuántos m2 y dónde) y `survey/perfil-suelo.mjs` (corte en un punto). Terreno sobre calle:
  Quilmes 438 → 0 m2, Mar del Plata 138 → 65. Triángulos del terreno: entre 1 y 6 % más. **Falta:** dos avenidas a distinta altura que se pisan (Colón y Buenos Aires,
  Mar del Plata, -38.006078,-57.545228): es el pendiente de las esquinas sin nudo.

### Las fotos del viaje llegaban tarde o nunca (23/12)
- **Qué pasaba.** La pantalla de carga terminaba pixelada: con el IGN colgado, cada píxel se estiraba 53 veces al llegar.
- **Por qué.** (1) Las fotos del IGN y las del satélite compartían 14 lugares: las colgadas (20 s) frenaban a las otras. (2) El juego pedía a la vez nueve
  fotos de 2048 px al mismo servidor y el navegador permite seis. (3) Un viaje pedía todos los niveles por los que pasaba: 526 cuadros. (4) El IGN no manda
  cabeceras para guardar: cada viaje bajaba todo de nuevo.
- **Qué se hizo** (`swoop.worker.js`). Lugares por servidor; cola con prioridad (lo que se ve, el destino, mejoras) que descarta lo que quedó atrás; niveles de a
  dos; el país hasta zoom 8 en `public/mapa` (`survey/mapa-pais.py`, 8 MB); ortofoto primero en cuadros de zoom 14 (6 en vez de 20); fotos guardadas con `caches`
  (sin https no existe y se baja siempre). Sin ortofoto la cámara espera en zoom 14,2 (`FAR`, `sharp`, swoop-plan.js) y el satélite se suaviza (`smooth`).
  Las del piso bajan de a cuatro y con prioridad baja (`ortho.worker.js`).
- **Cómo se comprobó.** `survey/viaje-nitido.mjs` (`IGN=cuelga`, `OTRA=1`). Pedidos por viaje: 526 → 287, y 98 en la segunda visita. Con el IGN colgado, de 15 a 16 de
  zoom: 11x → 2,7x; en los últimos zooms sigue en 23x (el satélite no da más), pero desenfocado. **Trampa:** vite no ve archivos nuevos de `public/` hasta reiniciar; ahí
  los cuadros que faltan se piden a la red.

### Llegar rápido sin quedarse sin mapa
- **Qué pasaba.** Al aparecer se esperaban todas las teselas a menos de 980 m: 30 a 37 s. Con 500 m (`primeras` en `world.js`) son 14 a 16 s, pero la
  prueba nueva `survey/borde.mjs` (salir a 100 km/h derecho al borde sin cargar) mostró que el auto podía llegar antes que la tesela: en Córdoba, a los
  34 s todavía faltaba.
- **Por qué.** (1) `Turns` daba un paso de 8 ms por cuadro a cada carga: una sola usaba un tercio del tiempo disponible. (2) Con dos teselas pedidas a la
  vez se repartían los turnos. (3) Los retoques con la foto de la tesela del auto competían de igual a igual. (4) La altura del suelo se calculaba de
  nuevo para cada cinta de la misma calle, y cada consulta recorría todas las estaciones y todos los lugares hechos a mano.
- **Qué se hizo.** El turno sigue mientras quede tiempo en el cuadro; lejos se carga de a una, la de adelante primero; los retoques van en
  `turns.wait(true)`, uno de cada cuatro pasos; `Relief.fijar()` recuerda alturas sólo mientras se pavimenta (el relieve ya no cambia); `sitesNear`
  busca por celdas. `ritmo(s)` da 24 ms por cuadro si el auto llega a lo que falta en menos de 25 s
  (`llegada`) y 14 si no (con 24 siempre, Almagro manejando bajaba de 47-52 a 28-46 fps). Por metros no servía: a 100 km/h, 558 m son 20 s.
- **Cómo se comprobó.** `survey/huella.mjs` suma los vértices de todas las mallas: Córdoba, Rosario y Carlos Paz, 1244 mallas, 0 distintas.
  `relieve.eval` pasó de 4,5 a 1,7 s por tesela (`survey/perfil-tesela.mjs`). Con la PC libre, `borde.mjs` da Córdoba 15,9 s
  (117 m de margen) y Rosario 16,5 s (151 m), y manejando 20 s, 46 a 52 fps con 2 a 5 cuadros de más de 100 ms. **Ojo:** medir con otra prueba en la PC da cualquier cosa (la misma versión dio "no llegó" a 7 cuadros por segundo).
- **Césped de los canteros de noche.** Las franjas verdes lisas llevan una textura de pasto procedural en el shader (`CESPED`, `daylight.js`).
- **Pilares de luz en la calle.** En una esquina abierta el pilar de la acometida caía en la otra calle: `barrio.js` pregunta por el pavimento antes.

### La noche en autopista y las sombras rayadas
- **Autopistas a oscuras.** Las columnas de cantero (`world.js`), las de los puentes (`bridges.js`) y las de los accesos (`roadside.js`) dibujaban la
  luminaria apagada, y las dos primeras ni figuraban en `tile.lamps`: Panamericana y Acceso Oeste, negras. Ahora `foco()` dibuja el vidrio (el mismo material
  de la ciudad, `lampGlass`) y anota la luz. `nearLamps` le da más potencia a la columna más alta (hasta 3 veces a los 12 m).
- **Terreno negro al lado de la calle iluminada.** Le faltaba el charco (`floorLamps(mat, { cesped: false })`). Ojo con la normal de la calzada: apunta para
  abajo; con `clamp` en vez de `abs` la calle quedaba negra.
- **Faro propio.** Alcanza 130 m y decae menos: a 88 km/h se veía un segundo de ruta.
- **Techos y muros rayados.** El margen de la sombra era de 6 cm para las dos cascadas y la lejana tiene texeles de ~32 cm. Ahora sale del texel y del ángulo
  con el sol, por cascada (`post.js`, `PASO_SOL`: parche al shader de three; avisa por consola si three cambia). Comprobado con `survey/techos-sombra.mjs`.
- **"TIERRA" en el peaje.** Las ruedas ya usaban hormigón (`surface.js`); el cartel y el sonido, no: `main.js` ahora mira `world.playa`.

### Cámara de seguimiento (`persecucion.js`)
- **Qué pasaba.** Giraba siempre con el mismo atraso detrás de la trompa, a 7,5 m y 2,7 de alto: un derrape se veía igual que una curva.
- **Qué se hizo.** Gira hacia una mezcla de la trompa y la dirección en que el auto va (`haciaDondeVa`; con seno, para que un trompo no la haga saltar), con un
  resorte sin rebote resuelto exacto (`resorte`: igual a 30 que a 144 cuadros). Va a ~6 m y 2 de alto, se aleja y abre el campo con la velocidad, se acerca al
  frenar, mira un poco hacia adentro de la curva y se inclina hasta 2°. X, mantenida, mira atrás. La inercia de los choques (`sway`), las paredes, los puentes y las
  lomas siguen igual, encima de esto. Al cambiar de lugar hay que llamar a `reset` (lo hace main.js si el auto salta más de 12 m).
- **Cómo se comprobó.** `persecucion.test.js` y `survey/camara-manejo.mjs` (maniobra fija: la cámara no pasa de 0,9 rad/s ni en el derrape).

### Entrar al taller (`garage-escena.js`, `garage.js`, `garage-sonido.js`)
- **Qué pasaba.** La E abría el panel de golpe, con el auto afuera o donde hubiera quedado.
- **Qué se hizo.** El auto entra solo (~3,2 s), baja el portón y recién ahí aparece el panel; al cerrarlo, sale a su mano. Cualquier tecla, clic o botón lo
  saltea. `garage-escena.js` es la línea de tiempo, sin three.js: fases nada, entrando, adentro, saliendo. El auto va cinemático (`place` de rigid.js) y la física no corre
  mientras `garage.activa`: no puede chocar ni romperse. De costado, al revés o ya adentro no hay maniobra posible: se corta al lugar con un fundido.
- **Luz sin luces nuevas.** Sumar una luz recompila todos los materiales. De lámpara hace el faro propio, corrido al techo, más un uniform (`tallerLuz`). De noche
  se cambia recién con el auto parado (si no, los faros se apagaban entrando). Tan cerca, la sombra rayaba la chapa: `normalBias`.
- **Cortes y cambio de auto sin parpadeo.** Se copia el último cuadro a un canvas (`#fundido`) y se lo desvanece. El lienzo se lee sólo en la misma tarea en que se
  dibujó; el modelo se baja antes de congelar.
- **De la cámara del juego a un plano se gira alrededor del auto** (`pasar`): en línea recta lo atravesaba. Desde el capó, corte. `despejar` corre la de afuera si hay un
  poste adelante. Al salir y al saltear, `garage.salto()` hace que main.js llame al `reset` de la de seguimiento.
- **Salida.** Prueba lugares sobre la calle con el auto entero (`contact`); si viene alguien espera hasta 2 s con el portón abierto. Sin lugar o con una fila, queda en
  la entrada mirando a la calle.
- **Lluvia.** Adentro no llueve, y el reflejo de lo mojado en pantalla (`ssr`) se apaga: dejaba una mancha blanca en el capó.
- **Límite de 7 m/s para entrar** (antes había que estar parado): si se llega rápido, no hay botón. Con policía atrás tampoco se entra.
- **Cómo se comprobó.** `garage-escena.test.js` y `survey/garage-escena.mjs` (de día, de noche, con lluvia, los ocho autos, viaje, pestaña tapada). Con la PC libre el peor cuadro
  de la secuencia es de 50 ms. Con `PERFIL=1` dice qué corrió en cada tarea larga: las de más de 100 ms son el mundo que se sigue armando alrededor, y la primera
  apertura del panel (50 a 150 ms, con el auto quieto).
- **Aproximado.** El capó no se abre (los modelos son de una pieza). No se encontró un taller en pendiente para probar: el lote se elige casi a nivel.

### Vite con un núcleo al 100 %
- Vigilaba 31 000 archivos (`public/osm`, modelos, capturas). `vite.config.js` deja sólo el código. **Ojo:** un archivo nuevo en `public/` se ve recién al
  reiniciar el servidor.
- Medir el servidor recién a los ~20 s de arrancar: antes está preparando dependencias y parece que sigue gastando (4,6 s de CPU en 6 s; después, 0,1 en 8).

### Puentes: vuelcos, máxima y luz
- **Volcaba solo al subir a un viaducto** (Autopista Rosario-Córdoba, -32.8724,-61.1908, a 130). El piso de una calzada elevada es terreno + elevación, y se usaba la
  elevación del centro del auto para las cuatro ruedas: donde el terreno de abajo cae, la calzada lisa era un escalón de hasta medio metro. `calzadaEn(x, z)`
  (main.js) la pide para cada punto. Lo mismo el tránsito (`city.js draw`), que cabeceaba. Comprobado con `survey/subida-puente.mjs` (antes volcaba siempre en el
  mismo punto; ahora pasa a 131 km/h derecho) y `survey/piso-puente.mjs`, que muestra el piso de cada rueda.
- **Máxima equivocada.** Era la de la calle más cercana en planta: arriba del viaducto daba 30, y la policía perseguía por eso. Ahora, `ubicar` (sentido y altura).
- **"Vas de contramano" no salía nunca.** Se le pasaba 12 como altura, y en una mano única `d` lleva 20 m de recargo: hay que mirar `side`. `ubicar.test.js`.
- **Piso del puente quemado de noche.** La altura de la columna se medía desde el terreno de abajo y contaba siempre como de 13 m (triple de luz).
- **Faros propios.** De atrás no se veía adónde alumbraban. Subir el SpotLight (de 5 a 12) quemaba de blanco la cola de los camiones: a 20 m una pared recibe 28
  veces la luz del piso. Ahora el piso lo alumbra `miFaro` (`daylight.js`, sólo en calzada y terreno, largo de luz baja) y el SpotLight quedó en 4 para lo demás.
- **Picada ganada que se perdía.** Un choque frenando, después de la meta, daba "Chocaste". Cruzada la meta, el resultado ya no cambia (`picadas.js`, `llegue`).
- **Probar la picada en ruta:** `survey/picada-ruta.mjs` cuenta en qué condición corta cada intento. Aparece bien; hay que esperar 20 s de ruta.

## Aeropuertos y Aeroparque (`aeropuerto.js`, `aeropuerto-dibujo.js`, `avion.js`, `vuelos.js`, `hitos/aeroparque*.js`, 22/12)

Regla general para los 888 aeródromos del país con pista en OSM, y el Aeroparque Jorge Newbery con su terminal hecha a mano.

- **De dónde salen.** `survey/osm-aeropuertos.py` lee el extracto de Geofabrik (`survey/cache/osm/argentina-latest.osm.pbf`) y escribe
  `public/aeropuertos/indice.json` (caja de cada uno) y `<id>.json` (pistas con ancho y superficie, rodajes, plataformas, predio, terminales,
  hangares, torres, mangas y guías de estacionamiento, en decímetros). 664 KB, ODbL. No se usa la capa `aeroway` de la tesela: viene cortada en
  cada borde, sin ancho ni superficie, y con ella no se puede nivelar ni numerar una pista que cruza tres teselas. Para actualizar:
  `python -P survey/osm-aeropuertos.py survey/cache/osm/argentina-latest.osm.pbf public/aeropuertos`.
- **Lo que hace en cada tesela.** Nivela (B-spline cuadrática sobre nodos cada 90 m con el percentil 35 del DEM: Copernicus trae hangares y árboles
  como lomas), saca casas, árboles, cultivos y equipamiento, dibuja pasto, piso y pintura (umbrales, número según el rumbo, eje, puntos de toque,
  flechas del umbral desplazado, líneas amarillas), cerco, hangares, terminales, mangas, aviones, columnas de luz y balizas de noche. Las pistas de
  tierra o pasto llevan sólo su franja, sin pintura, luces ni cerco. Sin aeropuerto cerca cuesta recorrer un índice de 888 cajas.
- **Aeroparque.** Tres lugares hechos a mano (Sectores A y B, Sector C con la torre, cocheras) con las plantas de OSM y las alturas y fachadas de
  fotos; `A_MANO` en `aeropuerto.js` guarda lo que el mapa no dice: dónde no van casas, canteros y veredas. Los aviones tienen diseños propios:
  no copiar logos ni colores de aerolíneas.
- **Un avión que aterriza y despega** (`vuelos.js`): `vuelo(t, L)` da la posición a cada segundo, sin estado, así se prueba en node. Uno solo, en el
  aeropuerto más cercano con pista de 1.750 m o más y plataforma; ruido filtrado por distancia. En la pista se choca.

Lecciones:

- **Casas entre marca y marca.** Una marca de `sites` cada 100 m alcanza para la pista pero no para una tira de 40 m entre dos calles: si su centro caía
  afuera no se ponía y volvían los negocios frente a la terminal → en los bordes, una cada 50 m y corrida hasta caer adentro. Lo fija una prueba con
  los anillos del Aeroparque.
- **Todo corrido 80 m.** Los anillos a mano estaban en ejes con origen en -34.5592, -58.4156 y el JSON usa el centro de la caja → `A_MANO` lleva su
  `origen`. En la vista cenital se vio enseguida; manejando parecía que «no andaba el pasto».
- **La plataforma, por lados.** Medir la distancia a un contorno de 300 puntos en cada consulta eran 2,3 s por tesela → cada lado va solo en la
  grilla y el contorno entero se mira nada más que para saber si se está adentro: 0,2 s, en pasos de menos de 8 ms.
- **Pasto recortado.** Partir los triángulos largos de earcut daba 43.000; por celdas de 24 m, 5.600. Contra las calles y en el borde de afuera las celdas
  dejaban una escalera → se cortan con la recta de la calle (`mitad`).
- **`Lote.prisma(planta, y, ...)`**: la altura va en el segundo parámetro; puesta en las opciones se pisa y el edificio queda enterrado a nivel del mar.
- **Capturas con cámara libre.** Si se congela `requestAnimationFrame` mientras se compilan las variantes de día y de noche, three queda con las luces
  cambiadas y tira `toArray` de undefined: es del medidor, hay que esperar a que la cantidad de programas no cambie.
- **La terminal sobre la calle.** Las calles del juego son más anchas que las del mapa y los accesos cubiertos cruzan el edificio (Ezeiza, Córdoba,
  Bariloche): se manejaba contra una pared. `despejar` corre la pared hasta 6 m y, si la calle cruza igual, abre la planta baja sólo ahí, con el hueco
  medido desde la calzada más alta (`calle.alto`): con 5 m desde el suelo, el viaducto de partidas de Córdoba chocaba con el piso de arriba.
- **Surtidores en la plataforma.** Los de combustible de aviación de OSM salían como estaciones de servicio entre los aviones: se sacan.
- **`survey/auditoria.mjs`** no cuenta como calzada el piso de los aeropuertos (material `aeropuerto`): marcaba cada avión estacionado.

Comprobado: `aeropuerto.test.js`; huella en cuatro ciudades sin aeropuerto, 0 mallas distintas, y en el campo de -31.6120, -64.8413 ninguna malla que la versión
anterior no arme también (ahí la huella cambia sola de una corrida a otra); auditoría sin nada nuevo en la Costanera, Ezeiza, Córdoba y Bariloche, salvo la
esquina de las cocheras, donde la calle de entrada se mete en el edificio. Fps frente al Sector C, tres corridas por versión: andando 56 a 61 antes y 51 a 103
después, con la PC en uso; no se nota diferencia. Dibujos 342 → 309, triángulos 617.000 → 723.000.

### Texturas repetidas de lejos y aeropuertos
- **Mosaico.** El pasto se repite cada 7 a 13 m y desde arriba, o en un predio grande, se veía la trama. De 18 a 100 m la muestra se corre a los mips chicos
  (`lejosK`, `world.js`), o sea al color medio, y la variación la pone el ruido. Al ras del piso no cambia (`survey/mosaico.mjs`).
- **Pasto del predio cortado en seco.** Se deshace de 60 a 108 m del pavimento (`ralo` en `aeropuerto.js`, uv.y = -7). El `discard` va en un material aparte
  (`DESHILACHA`): en `roadMat` toda la calle perdería el descarte temprano por profundidad.
- **Techos de terminal.** Membrana gris y equipos de aire: el blanco parejo parecía papel. Capturas con `survey/aeropuerto-fotos.mjs`.
- **Dos cajas al ras se pelean** (el dintel y la pared del taller: rayitas negras en la esquina). Hacer que una sobresalga 2 cm.

### Alambrado de campo en la ciudad
- En Almagro, Rosario y Nueva Córdoba salía alambrado de púa en baldíos y plazas. `homes` cuenta edificios y uno de media manzana valía por una casa: con menos de 14
  a 150 m el tramo era campo. Ahora vale por hasta cuatro según su superficie, no va alambrado adentro de la zona urbana del mapa base ni donde hay ciudad
  en tres de cada cuatro rumbos a menos de 600 m (`rodeado`, `roadside.js`). Postes por tesela con `survey/alambrados.mjs`: Almagro 2385 → 24, Rosario 217 → 0,
  Nueva Córdoba 515 → 48; en la 35 (563) no cambió y en la 7 bajó de 423 a 418.

### Efectos de cine: lo que sólo tiene Ultra (`cine.js`)
- Ultra era Alta con más resolución, sombra y distancia: no se distinguía. La opción `efectos` (graficos.js) prende `cine.on` y `conCine(material, cambio, nombre)` suma
  código sólo ahí; en los demás perfiles la clave del programa es la de siempre (`cine.test.js`).
- `customProgramCacheKey` de fábrica devuelve el texto de `onBeforeCompile`: al envolverlo, todos los materiales darían el mismo y compartirían programa. Se usa el texto original.
- three no mira la clave si no cambió la versión del material: `aplicaCine` la sube, y encuentra el programa ya compilado en segundo plano. Comparar con `survey/cine.mjs`.

### Picadas en ruta: el rival que no venía
- En una de cada cinco corridas no aparecía nadie en casi dos minutos. `nada` convierte cada tanto a un auto lejano en preparado y lo anotaba como `rival`; si iba para otro lado
  o andaba lejos, `enRuta` volvía sin sortear otro hasta que el tránsito lo sacaba. Ahora sólo ocupa el lugar si va para el mismo lado y vino a buscarte o está a menos de 110 m, y
  uno cercano también se te empareja. Al llegar otro, el anterior vuelve a ser un auto común. `picadas.test.js`; con la condición vieja la prueba falla.

### Policía y puentes
- La policía buscaba la calle más cercana en planta: con uno arriba del viaducto y otro abajo, se veían, el patrullero te seguía por la calle equivocada y a 9 m "te detenía" aunque hubiera
  6 m de altura en el medio. Ahora `nearestEdge` y `route` reciben la altura (`lift`), a menos de 45 m el tablero tapa y para detenerte hay que estar al mismo nivel (`police.test.js`).

### Persecuciones que se sienten bien (`police.js`, `patrulla.js`, `radio-policia.js`, `corte-dibujo.js`, 23/12)
- **Qué pasaba** (`survey/persecuciones.mjs`, medidor nuevo: ocho autos, cuatro lugares, tres semillas, 150 s cada una). Los patrulleros quedaban trabados 1,9 veces por minuto y chocaban contra
  algo fijo 1,8 (en autopista 3,9); chocaban entre ellos 2,3 veces por minuto y con vos 2,4; 1,7 por minuto quedaban fuera de combate y 1,3 aparecía otro a la vista.
- **Por qué.** El patrullero apuntaba a un punto y corregía después de chocar: no miraba qué había adelante a los costados, no pasaba `lift` a `world.obstacles` (atravesaba las defensas), y el
  camino salía del auto en vez de la calle, así que el primer quiebre parecía una curva cerrada y frenaba en plena recta. Todos hacían lo mismo (ir a tu paragolpes) y sin pausa. Los refuerzos
  se ponían por distancia, no por lo que muestra la cámara.
- **Manejo** (`patrulla.js`). Sigue tu huella o la calle eligiendo diez veces por segundo un corredor lateral libre (fijo, tránsito y vos). Motor, freno y agarre por piso; te ve con demora, y
  según la maña de cada uno se pasa de largo en alguna esquina (sólo si derecho hay lugar) o en la salida de la autopista.
- **Táctica** (`police.js`). Nivel 1, uno te sigue; 2, dos: aparear, cerrar, empujar; 3, tres y cortes. Alterna `ataque` y `aire` (afloja a 30 m más 0,9 s de distancia). El que
  queda fuera se reemplaza con demora.
- **Escape.** Al perderte de vista queda `police.zona`, que se achica en el minimapa (borde verde: ya saliste); afuera se rinden antes. En tierra seca la polvareda acorta lo que ven (×0,6).
- **Captura.** Hay que estar quieto: 2,5 s encerrado, casi el doble con uno solo; el envión de un golpe no cuenta como quedarse quieto.
- **Corte.** Se arma a más de 300 m o tapado; conos, uno o dos autos y, en ruta, pinches sólo del lado tapado. Quedan al menos 3,4 m libres. Pisar la tira desinfla una goma de adelante (salvo
  que las pinchaduras estén apagadas).
- **Trampas.** `a * b < 0` no ve el cruce de la tira si un cuadro cae justo encima (da 0). El «se pasa de largo» sólo en esquinas de verdad: en curvas suaves salía a cada rato. Aparear,
  sólo si entra otro auto contra el guardarraíl. Con `dt = 0` no se mueve nada.
- **Cómo se comprobó.** Tabla (por minuto, salvo donde dice otra cosa); `police.test.js` (18), `survey/corte.mjs` en pantalla.

| | visto % | a < 30 m % | trabados | contra lo fijo | te chocan | fuera de combate | aparecen a la vista | escape % | captura % |
|---|---|---|---|---|---|---|---|---|---|
| Antes | 77 | 43 | 1,9 | 1,8 | 2,4 | 1,7 | 1,3 | 30 | 27 |
| Ahora | 91 | 52 | 0,9 | 0,3 | 0,4 | 0,2 | 0 | 21 | 20 |

  El resto sigue en marcha a los 150 s. Si el conductor se entrega a los 20 s lo detienen en el 97 % (antes 88 %). Costo de police.js por cuadro
  (`HILOS=1`, PC ocupada, varía mucho): 42 a 80 µs antes, 57 a 70 ahora; en ciudad sube de unos 85 a unos 130.

### Persecuciones y tránsito, segunda vuelta (`moviles.js`, `police.js`, `patrulla.js`, `ritmo.js`, `city.js`, 24/12)
- **Siempre venía un Corolla.** `moviles.js` elige entre Corolla, 208 y Hilux según la calle (tierra, casi siempre camioneta; ruta, mitad y mitad; ciudad y autopista, autos) y el color según la
  fuerza: provincial, de la Ciudad en la Capital, Gendarmería en rutas de frontera. Cada uno con su motor y su agarre: la Hilux es la más lerda en asfalto y la mejor en tierra. Los modelos con
  techo y barra los da de alta `fleet.js` en `MODELS` antes de que se carguen; son dos atlas de 1024 más.
- **En la tierra no capturaban nunca.** Tres causas: el sedán no doblaba, los caminos de 5 m (`narrow`) estaban prohibidos para refuerzos y cortes, y al aflojar se iban a 85 m, más de lo que
  se ve con la polvareda: te perdían solos. Ahora entra la camioneta, hay cortes con media camioneta en la banquina y aflojan a unos 50 m.
- **Trabas en autopista.** Al ponerse a la par no miraban el tránsito de ese carril y se lo llevaban puesto a 90. Ahora frenan y dejan la maniobra; las marchas atrás no bajaron (ver la tabla). Los refuerzos de una calle de al lado
  sólo salen si `route` encuentra por dónde subir; antes terminaban contra el alambrado.
- **Maniobras.** Encierro de a dos (uno adelante, otro tapa el costado); al perderte llegan a donde te vieron, frenan y miran antes de seguir. El corte deja casi 4 m libres en una ruta de 7,3.
- **El corte aparecía al lado tuyo.** `anticipate` medía la distancia desde el comienzo del tramo; en rutas y autopistas, con tramos de medio kilómetro, caía a tu lado o atrás y se
  levantaba a los 0,3 s: la radio cantaba pinches que no se veían nunca. Ahora se cuenta desde el auto y sale casi siempre a 300-570 m, con unos 14 s o más para elegir por dónde pasar. Lo mostró
  la captura en pantalla, no el simulador, que sólo contaba cortes (`CORTES=1` ahora dice a cuánto se ven). El conductor de prueba, que no busca
  el hueco, pisó los pinches en 12 de 23 cortes de autopista y en 7 de 27 de ruta.
- **Más para filtrar.** Más autos adelante en la mano propia, marcha por carril con más diferencia, y los de frente en **tandas** de uno a cuatro con 560 a 1.100 m libres en el medio
  (`Ritmo.frente`). Repartidos parejo, en doble mano no quedaba nunca un hueco para pasar.
- **Choques inevitables.** Los causaba el tránsito: salían a adelantarse con vos viniendo rápido de atrás (`espejo`) o volvían al carril con vos al lado (`alLado`). `amarilla` lee `noPasar` y
  `ladoMixto` de rutas-detalle-plan.js: nadie se adelanta donde la línea pintada no deja.
- **El que pasa finito** (`susto`): se corre hasta 35 cm, suelta un segundo y, según el carácter, bocina o guiñada de altas (`Fleet.guino`). Una vez cada 12 s por auto y 1,2 s entre todos.
- **Trampas.** `courtesy` ya contesta algo al que lo están pasando: con `courtesy || susto` el susto no corría nunca. Un auto suelto de `manage` adelante tapaba el hueco entre tandas. El
  conductor de prueba también engaña: a la misma velocidad que el de adelante no lo veía como estorbo y se quedaba 90 s atrás con la ruta vacía. Y un choque cuenta como inevitable sólo si
  el auto contra el que iba había cambiado de carril o frenado en los 3 s de antes.

`survey/filtrar-real.mjs` (corredores reales volcados con `survey/volcar-corredor.mjs`; tres semillas de 135 s; pasados por minuto / choques inevitables por corrida):

| | 110 km/h | 140 km/h | 170 km/h |
|---|---|---|---|
| Autopista RN 9, antes | 4,3 / 0 | 10,2 / 0 | 15,0 / 0 |
| Autopista RN 9, ahora | 4,9 / 0 | 13,2 / 0 | 22,4 / 0 |
| RN 226, antes | 0,7 / 0,3 | 1,8 / 1,7 | 3,4 / 1,0 |
| RN 226, ahora | 3,3 / 0 | 5,8 / 0 | 4,6 / 0,3 |
| RN 33, antes | 1,0 / 0,7 | 3,1 / 0 | 3,1 / 1,0 |
| RN 33, ahora | 2,8 / 0 | 4,9 / 0,7 | 7,7 / 0,3 |

`survey/persecuciones.mjs 300`, ocho autos, tres conductores (torpe, normal, hábil), una semilla: 24 corridas por lugar, así que diferencias de menos de 15 puntos son ruido. Escapa / capturan (el resto
llega a los 300 s o queda fuera de juego), duración y marchas atrás por minuto:

| | Antes | Ahora |
|---|---|---|
| Autopista RN 9 | 50 % / 21 %, 147 s, 0,5 | 42 % / 21 %, 208 s, 0,8 |
| RN 33 | 79 % / 21 %, 97 s, 0,2 | 63 % / 21 %, 124 s, 0,7 |
| RN 226 | 75 % / 9 %, 112 s, 0,5 | 79 % / 13 %, 79 s, 0,3 |
| Caminos de tierra reales | 79 % / 0 %, 100 s, 0,5 | 75 % / 17 %, 83 s, 0,7 |
| Tierra (red armada) | 75 % / 0 %, 162 s, 0,1 | 46 % / 13 %, 187 s, 0,1 |
| Ciudad | 21 % / 50 %, 169 s, 1,7 | 42 % / 42 %, 160 s, 1,9 |
| Nivel 1 | 90 % / 10 % | 81 % / 19 % |
| Nivel 2 | 82 % / 18 % | 70 % / 31 % |
| Nivel 3 | 25 % / 26 % | 31 % / 20 % |

Distancia media, de 64 a 58 m. Choques de los patrulleros con el tránsito, 0,2 por minuto antes y ahora. `police.js` cuesta de 0,1 a 0,3 ms por cuadro antes y ahora (la PC estaba cargada).
En pantalla, `survey/persecucion-pantalla.mjs` saca una persecución entera en una hoja.

### Barandas que cruzaban los carriles y ramas a otra altura
- Donde dos calzadas se enciman con 1 a 2,2 m de diferencia, `joinedDeck` (world.js) no las daba por unidas y la baranda de una quedaba atravesada en la otra. Ahora corta hasta 2,2 m más
  abajo; con más es un paso de verdad. Bahía Blanca: de 10 marcas a 0 (`survey/auditoria.mjs`).
- `enrasar` seguía a la calle de al lado sólo mientras fuera la misma cadena, y una esquina de tres la corta: la rama de Av. Riestra (Lugano) quedaba 1 m abajo de la avenida. Ahora
  sigue por la cadena que comparte un nudo (`rasante.test.js`). `survey/encimadas.mjs` mide los metros encimados por diferencia; `survey/calzadas-en.mjs`, qué pasa por un punto.
- El auditor contaba como "adentro" el borde de una calle que corre debajo de un viaducto (Jujuy, 12 m más alto). El muro del cantero sobre banquina asfaltada también lo marca y está bien.

### Autos en Ultra (`cine-autos.js`)
- **Todos parecían del mismo plástico.** La chapa reflejaba un cielo genérico, los vidrios eran un gris opaco y de noche el auto era una silueta. Ahora hay una sonda
  (tres cubos de 128): se dibuja una cara por cuadro desde el auto, sin él; dos cubos se funden mientras se llena el tercero y la dirección se corrige con el lugar
  donde se dibujó cada uno, así el reflejo corre sin saltar. El tránsito a menos de 60 m usa la misma.
- **Cabina sin mallas.** En cada píxel de vidrio se sigue el rayo contra butacas, tablero, volante y conductor (`cabinaDe` saca las medidas de los vidrios del modelo);
  si sale por otra ventanilla se ve la calle. No suma dibujos ni orden de transparencias. Los que no son el propio, polarizados salvo el parabrisas.
- **Un solo programa** para el propio, sus ruedas, el tránsito y los estacionados (uniforms `propio` y `rueda`). Escamas sólo en colores oscuros: en los claros parecía lija.
- **Cielo añil.** El cielo del juego es muy azul en lineal y lo apaga la curva de la imagen; reflejado en un gris quedaba violeta. La sonda le baja la saturación.
- **Autos y motos afuera de la sonda** (`CHICO`): eran la mitad de los triángulos de cada cara y en la chapa, una mancha. `scene.children` se cambia por una lista filtrada
  mientras se dibuja: misma escena y mismas luces, ningún programa nuevo.
- **Volver a Ultra dejaba autos sin dibujar** (INVALID_OPERATION, "Two textures of different types use the same sampler location"). Al volver a un programa ya compilado
  three no llama a `onBeforeCompile` y usa los uniforms de la última compilación, la del otro perfil. `conCine` ahora deja puestos en todos los perfiles los que sumó en Ultra.
- **Tierra a cuadritos.** El ruido derecho a los ejes mostraba su grilla, como un camuflaje: se gira entre octavas. Se junta en tierra (`ensucia`) y la lava la lluvia.
- **Humo y polvo** (`humoCine`): normal de bollo, luz del sol y contraluz; se deshacen contra el piso y contra la profundidad del cuadro anterior. Sin sol llevan más ambiente:
  si no, de noche el humo era negro.
- **Medir con dos páginas abiertas no sirve** (200 a 480 ms por cuadro, puro ruido). Con `EXT_disjoint_timer_query_webgl2`, en la 9 de Julio y con otro proceso en la placa:
  1,6 a 1,8 ms cada cara de la sonda; la escena entera, 26,0 ms sin esto y 27,0 con esto en el mejor décimo de los cuadros (las medianas, 46,5 y 45,9, no los distinguen).
- Comprobado: `cine-autos.test.js` y `survey/cine-autos.mjs` (Alta y Ultra en el mismo lugar; vistas, golpe, tierra, humo y derrape). Dos idas y vueltas Alta ↔ Ultra con el proyecto
  integrado, sin errores de GL y con los autos dibujados.

### El auto propio por dentro, ópticas y chapa (`interior.js`, `opticas.js`, 23/12)
- **Butacas y conductor de globos.** En Ultra salían de un rayo contra elipsoides y en Alta el vidrio era opaco. Los GLB no traen interior usable. Ahora `interior.js` arma una malla
  por código con las medidas de `cabinaDe`, recortada contra la chapa: butacas, banco, tablero, volante, consola, puertas, espejo y conductor. Es una `SkinnedMesh` de huesos
  rígidos (un dibujo, 13.354 a 15.614 triángulos en los tres medidos). Las manos siguen al volante y el cuerpo se inclina. Se dibuja a menos de 45 m, en Alta y Ultra; en Media y Baja,
  vidrio opaco y nada adentro. El tránsito de Ultra sigue con el rayo, con cajas redondeadas.
- **El tapizado asomaba por la puerta hundida.** `sigue()` corre los vértices fijos con la chapa abollada y el sombreador recorta por la línea de la ventanilla.
- **Atajo de huesos que en la vitrina andaba y en el juego no dibujaba nada.** Para leer un solo hueso por vértice se reemplazó el skinning de three sin `bindMatrixInverse`: los huesos
  vienen en el mundo y en la vitrina el auto está en el origen. Las pruebas en Node tampoco lo ven (no corren el sombreador) y la medición daba un costo buenísimo (0,13 ms) porque
  no se dibujaba. Mirar siempre una captura del juego antes de creerle a una mejora de costo.
- **Ópticas opacas.** La tapa entera era un gris que se prendía. `opticas.js` dice por modelo dónde hay lámpara, parábola, guiño y marcha atrás; el sombreador dibuja el fondo y prende
  sólo la lámpara. Guiño automático al doblar despacio, que se corta al enderezar, derrapar o con el freno de mano. Los livianos (`-lod`) llevan un degradé.
- **Chapa facetada.** `survey/autos-pulir.mjs` rehace normales y juntas con los ajustes de `autos-ajustes.mjs`. El paragolpes del 208 mostraba triángulos porque el ángulo de `pliegue` (32)
  partía superficies curvas. Con 52 quedaba más liso, pero desde 42 el labio del guardabarros se curva hacia adentro: la rueda casi no dobla (26 %) y desde 47 atraviesa la chapa 77 mm (`ruedas.test.js`): quedó en 40.
  Al cambiar un GLB, correr esa prueba con el modelo ya en `public/autos`: lee de ahí, no de la carpeta de salida.
- **Patente de noche:** se ilumina en el sombreador, sin luces nuevas.
- **Mancha negra alrededor del espejo:** es la oclusión de pantalla de post.js, no el modelo. Con `aoStrength` en 0 desaparece; ya estaba antes.
- **Costo.** En la vitrina, a 1280x720 e intercalado, el auto entero contra el de antes: 0,3 a 1,4 ms más según auto y vista (Gol de atrás en Alta, de ~1,1 a ~1,7). En el juego, en Alta, el
  interior solo da 0,3 ms de atrás y 0,4 de cerca. La diferencia de dos cuadros completos no sirve para esto: dio desde -1,2 hasta 0,8 ms para lo mismo.
- Comprobado: `interior.test.js`, `opticas.test.js`, `ruedas.test.js`; en el juego, las ópticas de los ocho de día y de noche, el interior de día en seis (R12 y Hilux, sólo de noche), un choque manejando, repintado en el garaje e ida y vuelta Alta, Media, Ultra, Alta.

### La imagen de Ultra: luz, aire, nubes y sombras (`cine-post.js`, `cine-nubes.js`, 23/12)
- **Qué pasaba.** Ultra tenía los mismos pases de Alta: a la sombra todo plano, sombras con el mismo borde al pie que en la punta, aire sin profundidad y un cielo
  de foto quieta. En los demás perfiles sigue todo igual: `Post.render` se va a `renderCine` sólo con `G.cine`, y `CinePost` y `Nubes` recién se crean ahí.
- **Luz (a media resolución).** Un pase estima la luz que ya tiene cada píxel (sol según el mapa de sombras + cielo) y la que tendría con oclusión, una sombra de
  contacto hacia el sol y el rebote de color de lo que lo rodea; la imagen se multiplica por el cociente. Así no hace falta saber el color del material, la
  oclusión tapa sobre todo la luz del cielo y lo que ya está a la sombra no se oscurece dos veces. Lo que brilla más de lo que esa luz permite (ventanas,
  luminarias) se reconoce y casi no se toca.
- **Penumbra.** En Ultra el mapa de sombras es `BasicShadowMap`: el tipo ya va en la clave de los programas de three, así que se cambia el sombreador de la sombra
  para todos los materiales sin tocar ninguno ni los programas de los demás perfiles (`solSuave`, post.js). Busca lo que tapa, mide a qué distancia está y abre el
  borde 1 cm por metro, hasta 28 cm. El mismo mapa, sin comparador, lo leen los pases.
- **Aire (a un cuarto).** Se recorre el rayo de la vista preguntando al mapa si ahí da el sol: los rayos entre las copas salen de sombras de verdad y no dependen de
  que el sol esté en el cuadro. Bruma por altura, más densa con el sol bajo. De noche, el halo de cada luminaria con la integral exacta de una fuente puntual.
- **Nubes.** Cúmulos recorridos en volumen, pintados en una imagen del cielo entero de a 1/24 por cuadro y fundidos con la anterior: cuesta lo de una franja y no
  titila. Guarda cuánto sol y cuánto cielo recibe cada punto, no el color: la hora y el clima lo cambian al instante.
- **Reflejos** en el piso, también en seco (rasantes y borrosos), con el borrón según la distancia; **final** con curva de Uchimura en vez de ACES más una S,
  resplandor sin umbral, nitidez que no pasa de los vecinos y viñeta leve.

Lecciones:
- **"Mismatch between texture format and sampler type" al pasar a Ultra.** three no mira el tipo de mapa de sombras para decidir si el programa vigente sirve: mientras se
  compilaba en segundo plano, los cuadros de Alta usaban el programa de Ultra con el mapa de Alta. Al terminar cada tanda se invalida `lightsStateVersion`
  (main.js, `precompileFor`) y al cambiar se rehacen los dos mapas.
- **La noche iluminada de rosa.** Los reflejos se horneaban con las nubes de la hora anterior: `post.hora` y `nubes.hora` van antes de `reflectSky`. Y se hornean casi
  grises (`nubeGris`): son también la luz de la sombra.
- **Nubes con rayas hacia el cenit.** Con ruido plano cada nube es una columna. El borde tiene que moverse con la altura: ruido 3D de 64³, hecho una vez en la placa.
- **Iterar nubes sin hacer la fila de la placa:** una página suelta con `Nubes` y el cielo de main.js en SwiftShader tarda 8 s por vista.
- **Vereda mojada sin reflejos de noche.** El reflejo se apaga donde el piso tiene color (pasto, tierra), y la luz de sodio teñía la vereda: con lluvia ese filtro no corre.

Comprobado: `cine-post.test.js` (los demás perfiles no crean pases, `compila` los pide todos, la sombra PCF queda igual, números sanos a toda hora); capturas Alta/Ultra en
Almagro, Carlos Paz y una ruta de Misiones, de día, al atardecer, de noche y con lluvia; ida y vuelta Ultra → Alta → Ultra sin errores de WebGL. Costo, con la PC cargada: el mismo
cuadro de Ultra da 52 ms con estos pases y 49 con los de Alta. El de la penumbra, abajo.

Segunda pasada (23/12): Ultra se veía más lavada que Alta.
- **Cómo se midió.** Mismas vistas: percentil 5 de luminancia de Ultra <= Alta + 3 y desvío estándar >= el de Alta. Los mapas de los pases (color, luz, aire, reflejo, resplandor)
  se bajaron a disco y el pase final se repitió en numpy (da lo mismo que la captura, a menos de un punto): se probaron decenas de curvas y se apagó cada pase sin usar la placa.
- **Qué lavaba.** Al atardecer y de noche, el aire: la bruma ahora entra entre 40 y 260 m (`lejana`). Un poco, el resplandor (de 0,045 a 0,02 de día). En la ciudad de día, casi todo era la curva final con
  poco contraste, más las ventanas claras de `vidrios.js`: pie más firme, S de 0,58 a 0,70 y más ganancia.
- **Atardecer sin dirección.** A las 18:12 el sol ya bajó y no hay luz directa. `ocasoE`: la franja del horizonte por donde se puso alumbra de costado, naranja, dentro del cociente de luz.
- **Noche.** Una ventana prendida no llegaba a blanco: `vidrios.js` la sube 4,4 veces de noche, y de ahí salen también el resplandor y los reflejos.
- **La penumbra costaba 25 ms** (mediana de 47 pares alternando en el mismo lugar contra una sola muestra: 24,7 en Almagro, 26,6 en Carlos Paz). Ahora prueba cinco muestras y, si todas dicen lo
  mismo, termina; sólo el borde hace siete más; la cascada lejana, cuatro fijas; de espaldas al sol, ninguna. Medido igual, no se distingue de una sola muestra (-3,7 y -0,5 ms, o sea ruido).
- **El margen de la sombra estaba al revés.** `nl` llega negativo en las caras al sol (el eje del mapa se aleja de él), y la inclinación daba siempre el máximo: la luz se colaba al pie de las cosas.

| Vista | p5 Alta | p5 Ultra | desvío Alta | desvío Ultra |
|---|---|---|---|---|
| Almagro 17:18 | 19,9 | 13,2 | 62,4 | 66,4 |
| Carlos Paz 15:30 | 17,9 | 14,7 | 59,7 | 64,0 |
| Ruta de Misiones 18:12 | 7,3 | 4,1 | 53,8 | 58,2 |
| Almagro 22:00, lluvia | 0,1 | 0,9 | 29,6 | 30,1 |

### Fachadas de Ultra: vidrios, habitaciones y relieve (`vidrios.js`)
- **Qué pasaba.** Las ventanas eran un rectángulo pintado: sin hondura, sin reflejo y todas iguales. De lejos servía; a 10 m parecía un dibujo.
- **Qué se hizo**, sólo en Ultra (`conCine`), para todo lo que pasa por `weathered` y para el centro porteño (`centro-muros.js`):
  - **Aberturas hundidas** 10 a 17 cm (28 en las vidrieras del centro), con sus jambas y la sombra del dintel según el sol. Se calculan exactas, sin marchar rayos:
    cada atlas se vuelve a dibujar a la mitad con un `Anotador` que apunta dónde hay huecos, vidrios y lo que los tapa. Sale una textura de enteros (`ficha`: centro,
    tamaño y tipo de la abertura) y otra de relieve (vidrio, altura, mugre). Quien agregue una ventana a un atlas la avisa con `rec?.hueco` y `rec?.vidrio`.
  - **Habitaciones** (*interior mapping*): fondo, costados, piso, techo, muebles en dos planos, cortinas, visillos y cortinas de enrollar. De noche, luz con lámpara.
  - **Reflejo** de `scene.environment` con Fresnel, cada paño apenas torcido, y por debajo de los techos una vereda de enfrente simulada a 17 m (`alto` en `weathered`).
  - Relieve del revoque, dos lecturas mezcladas para que no se vea el mosaico, chorreado bajo los alféizares.
  - Locales: góndolas detrás del vidrio, cartel encendido y una franja de luz en la vereda (`derrame`, una malla por celda que sólo existe de noche en Ultra).
- **Lecciones.**
  - Los metros por unidad de uv salen de las derivadas de `vViewPosition`, no de las de la posición en el mundo: a 2 km del origen ésas tienen 1 % de ruido y las ventanas tiemblan.
  - El borde de un hueco calculado en el sombreador no tiene antialias (rayitas claras en el alféizar): el costado entra con peso (`muJ`) según los metros por píxel (`muPx`).
  - La textura corrida se lee con `textureGrad` y las derivadas de la uv sin correr; si no, hay una costura en cada canto.
  - `tejado` guardaba la clave del material al construirlo y perdía la de Ultra: ahora la pide cada vez. Lo mismo vale para cualquier envoltura puesta encima de `conCine`.
  - Las ventanas prendidas sorteadas por hash: con el centro de la abertura y no con la posición del píxel, o cambian en medio del vidrio.
- **Costo** (`EXT_disjoint_timer_query`, mismo cuadro con y sin esto, Intel integrada a 1280×720, con la PC en uso): +2 ms en Corrientes y +1,5 ms en Nueva Córdoba en los pares limpios; otros
  pares salieron con ruido de decenas de ms. Anotar los atlas cuesta 20 a 180 ms cada uno, una sola vez.
- **Lejos** (150 a 230 m; 170 a 260 en el centro) todo se funde con el dibujo de siempre, que ya promedia con los mips. Las ventanas prendidas no son las mismas de cerca que de lejos.

### Costaneras y bulevares de categoría "minor"
- En Bella Vista (-28.50475,-59.04889) el cantero tapaba medio carril: `median` (world.js) sólo miraba de terciaria para arriba, así que en una calle común con dos manos separadas (ejes a 7 m,
  7 m de ancho cada una) `narrowDuals` no las angostaba y cada una ponía vereda del lado de la otra. Ahora cuentan también las "minor" de mano única si la de enfrente lleva el mismo nombre y
  está a menos de 16 m. Marcas de vereda adentro de la calzada: de 22 a 0 (`survey/auditoria.mjs`).
- Falsas alarmas del auditor, mirado en pantalla: los surtidores sobre la calle interna de una estación (Trevelin) y el terreno sobre un bajo nivel, que está recortado en el sombreador (Villa María).

### Villas de ladrillo hueco y barrios humildes
- Sólo el 41 % de las paredes de las villas salía de ladrillo hueco a la vista (`finishes`, villa.js). Ahora 61 % en villas y 52 % en asentamientos; `survey/villas-material.mjs` lo cuenta.
- Laferrere, Cuartel V, Solano o Budge no están en el RENABAP salvo pedazos, y salían enteros como conurbano común. No hay pobreza por radio censal en datos abiertos, pero sí personas por
  hogar (censo 2010, "Radios censales", catalogo.datos.gba.gob.ar, CC BY 4.0) y separa muy bien: 3,6 a 4 en esos barrios contra 2,5 a 2,75 en Olivos, Ramos o Banfield. `survey/hogar-datos.py`
  lo deja en `public/hogar/` (celdas de 125 m, 53 KB comprimido) y `villaHouses` hace autoconstruida hasta 6 de cada 10 casas (`HUMILDE`), nunca adentro de un barrio cerrado.
- A 600 m: Laferrere 1 % → 55 %, Cuartel V 3 → 59, Budge 4 → 44, Solano 0 → 35; Adrogué 2 y Olivos 0 (`survey/humildes.mjs`). Villa Fiorito ya daba 88 % por el RENABAP.
- El talud entre las dos manos se metía en el asfalto (Bella Vista otra vez: 1,5 m de desnivel con los ejes a 7 m). La mezcla de altura entre calzadas vecinas (`eval` y `hillCut`, relieve.js) se
  ensancha hasta 8 m para que quede suave, sin mirar cuánto lugar hay. Con más de 0,6 m de desnivel ahora va justo entre los dos bordes (`angosta`); el relieve corre antes que `narrowDuals`, así
  que dos manos que ahí todavía se pisan cuentan como separadas 0,8 m. Asfalto contra suelo, de través: de -0,24/+0,45 m a 0,00.

### Calles asfaltadas que pasaban a tierra y vías del paso a nivel
- Don Bosco (Escobar) no tiene `surface` en OSM: carga asfaltada y al llegar la foto aérea el color la podía pasar a tierra. `calibrateSurfaces` (ortho-analysis.js) miraba 7 vecinos en color y
  3 de cada 10 que marcaba eran asfaltadas. Con 11 vecinos y 10 de tierra, 91 % de aciertos y 15 de 6.769 pavimentadas mal; encuentra 146 de 886 de tierra. En la duda, asfalto
  (`survey/calzadas-umbral.mjs`). Además, el color sólo vale si el mapa confirma una de tierra a menos de 350 m (Don Bosco no tiene
  ninguna a 600). `survey/piso-calle.mjs` lista el piso de una calle por nombre. Comprobado con una foto armada (`survey/foto-falsa.mjs`, sin placa ni IGN: Don Bosco marrón): antes 11 de 11 tramos de tierra, ahora 0.
- En el paso a nivel los rieles sobresalían 18 cm, y el tramo de 6 m que empezaba en el balasto cruzaba media calzada levantado (rail.js). Ahora van de a 1,5 m cerca de una calle y asoman 2 cm.

### Ultra: el piso y las plantas (`cine-suelo.js`, `cine-pasto.js`, `cine-arboles.js`, 23/12)
Qué pasaba: el campo y la banquina eran una foto plana, el asfalto un gris parejo que no agarraba el sol y las hojas, manchas. Todo lo de abajo va sólo en Ultra (`conCine`).
- **Pasto** (`cine-pasto.js`): 170 hojas por m² hasta 44 m. En vez de preguntarle a cada módulo dónde hay piso, cada 5 m (o 2,5 s) se dibuja la escena quieta desde arriba en un
  plano de 96 m: color, alto del pasto y altura. Lo que tapa (calle, vereda, techo) gana solo por profundidad. Cada hoja lee su punto en el sombreador de vértices.
  - El alto y la clase viajan juntos en el rojo (`color + 2 × centímetros`): con decímetros salía de 10 m de alto.
  - Cada hoja tiene su propia distancia de corte y se achica antes de llegar: no aparecen filas de golpe. Adentro de la ventana el terreno toma el color de las hojas (`terrenoCine`) para
    que no se vea dónde terminan.
  - Las fotos de invierno dan campos grises: había campo sin una hoja (Mercedes, Areco). `RALO` pone un mínimo por bioma; lo construido y lo pelado del satélite (`World.cover`) lo bajan, con
    promedio de 3 × 3 porque la ruta sola también figura como construida.
  - Un resumen de 33 × 33 (`resume`, leído sin esperar a la placa) dice en qué lotes de 3 m crece algo; el resto no se manda. Pruebas en `cine-pasto.test.js`.
- **Asfalto, vereda y pintura** (`cine-suelo.js`): el Lambert no tiene brillo, así que se suma a mano el del sol (con su sombra) y el del cielo de costado. Relieve hasta 60 m, brea y parches más
  lisos, grietas por zonas y pintura con canto. El brillo del cielo a pleno dejaba la calle celeste: va a un tercio y casi sin color. `wetSky` vale cero en seco: se usa el horizonte de `__sky`.
  Las derivadas nuevas se calculan antes de las ramas (`cinePx`, `cineE1`).
- **Árboles y matas** (`cine-arboles.js`): hojas finas de 1024 con contraluz y viento, corteza con relieve y matas de campo dibujadas de nuevo.
- **La mitad de las rutas de sierra, sin pasto:** en Copina la carpeta del mapa base (`coverMat`, clave `pastoBioma`) tapa todo el terreno y es color paja; la regla sólo aceptaba verdes. Ahora esa
  malla es pasto siempre, con su color. Se encontró dibujando el plano malla por malla.
- **Costo** (Intel integrada, con otro agente usando la placa): de a pares con y sin pasto, 8 por lugar, +4,7 ± 1,1 ms a campo abierto (Tucumán); en Copina y Escobar no se distingue de cero (± 2,5 ms).
  Contar cuadros en 1,2 s no sirve para esto: a 15 fps un cuadro vale 4 ms y daba empates exactos. Lo que suman los sombreadores de calle, hojas y terreno no quedó medido por separado.
- Comprobado con capturas Alta/Ultra de día, al atardecer, de noche y con lluvia (Mercedes, Copina, Bariloche, Escobar, San Telmo, Junín), andando 10 s y con la ida y vuelta Ultra → Alta → Ultra.

### Mucha distancia de dibujo: relieve por niveles hasta 25 km (`lod.js`, `lod-malla.js`, `lod.worker.js`, 23/12)

- **Qué pasaba.** Pasando la última tesela (~2 km) el relieve era una malla de un punto cada 120 m, sin foto, que la cámara cortaba a 2,8 km, y detrás tres capas
  pintadas y lisas. En las sierras y la cordillera se veía recortado.
- **Qué se hizo.** Con 1700 m de distancia de dibujo (Ultra), un árbol de trozos z14 a z11: 64 × 64 celdas, de ~32 m hasta ~6 km y del doble cada vez que se duplica la
  distancia, hasta 25 km. Un trozo z14 es justo una tesela del juego: cuando ésta carga, el trozo no se dibuja (no hay que recortar nada). Las capas pintadas quedan sólo para
  lo que está a más de 21 km. Alta, Media, Baja y Muy baja siguen con lo de antes.
  - *Alturas:* Mapterhorn dos zooms más abajo que el trozo (z12, 16 m, para el fino, con el mismo filtro que las teselas: en el borde coinciden).
  - *Sin grietas ni saltos:* cada vértice trae su altura y la del nivel de arriba, y pasa de una a otra con la distancia antes de que el vecino pueda ser más grueso; lo recién
    llegado se despliega desde la forma gruesa en 1,2 s, y una falda cuelga del borde. Un trozo no se parte hasta que están sus cuatro hijos.
  - *Color:* Sentinel-2 del mismo zoom, pasado en el trabajador por las mismas cuentas del suelo de world.js (`colorea`: curva, tinte del bioma, paja, roca). **Si se cambia
    el color del suelo en world.js, cambiarlo también ahí.**
  - *Agua:* los polígonos del mapa pintados en el alfa de la textura, con `aspecto` (agua.js) y el reflejo del cielo. Reemplaza a `AguaLejana` mientras está.
  - *Monte:* donde WorldCover dice árboles, una mata de copas cada ~24 m hasta 4,5 km. Se achican de a una antes de irse y entran de a una entre 800 y 1300 m.
- **La niebla** (`FogExp2`) tapa todo a 4 km con la densidad que hace falta a 1. La densidad en negativo le pone un techo que sube despacio (`BRUMA`, lod.js): lo leen todos los
  materiales por el trozo de three, por eso no se nota dónde termina la tesela. En ciudad, donde las casas se cortan a 1,7 km, sigue la de siempre.

Lecciones:
- **60 MB de más en la página.** Una función adentro de `arma` nombraba `data` (un `find`) y V8 guarda un solo ámbito para todas las funciones de una función: `onBeforeRender` dejaba
  vivos los arreglos ya subidos. Medir con basura recolectada (`HeapProfiler.collectGarbage`), prendido y apagado.
- **Un material propio y no Lambert:** no lleva las luces de la calle, así que no se recompila de noche. A cambio, lo que las demás superficies reciben de `scene.environment` hay que
  sumárselo a mano (0,2, el de cine-post.js): sin eso las laderas a la sombra quedaban más oscuras que las de la tesela de al lado.
- **El valle blanco mirando desde arriba (Siete Lagos):** la bruma por altura de cine-post.js crecía sin tope debajo del auto. Ahora no se espesa más de un 40 %, y en el campo es menor (`limpio`).
- **Una línea recta de monte (Siete Lagos):** las matas esperaban a donde terminan los árboles de la tesela (1,9 km) si estaba cargada, y si no, salían desde cerca: en el borde
  se veía el escalón. Ahora la entrada depende sólo de la distancia, esté o no cargada la tesela.
- **Lo de lejos no le saca lugar a lo de cerca:** el servidor de la foto y el de la cobertura contestan por HTTP/1.1 (seis conexiones por sitio) y la cobertura tarda hasta 6 s; pidiendo
  sin tope se podían vencer las de las teselas. `baja` (lod.worker.js) tiene un tope por sitio, menor mientras hay teselas cargando. Con caché fría en Siete Lagos: las 16 respuestas
  de las teselas bien en dos corridas; la cobertura tarda más que sin lo de lejos (hasta 8,5 s contra 5,4).
- Lo de lejos se prueba sin la placa: una página suelta con `Lejos` y SwiftShader tarda 20 s por vista.
- Pruebas: `lod.test.js` (el círculo tapado una sola vez, sin grietas entre niveles, alturas iguales a los triángulos gruesos, 60 km derecho sin que crezca, y que al apagarlo suelte todo).
  `?lejano=0` lo apaga para medir. `__horizon.lod.cuenta` da trozos, matas y MB.

Pendiente: sin edificios más allá de 1,7 km (las ciudades lejanas son la foto) ni luces de pueblos de noche; los cerros no se hacen sombra entre ellos; los árboles lejanos son dos formas.

## Cuadras argentinas (`linea.js`, `lotes.js`, `cantero.js`, 23/12)

Una cuadra densa de acá es medianera con medianera, sobre la línea municipal, con ochava en la esquina, y lo que no está construido tiene
tapia, cerco o portón. Vale para todo el país y todos los perfiles.

- **Edificios con ventanas desde el suelo (Almagro, Palermo).** Pasaba en las teselas a menos de 2,5 del Obelisco: ahí `World.load` no pedía
  GlobalBuildingAtlas ni Overture (el centro lo arma `district.js`, que sólo cubre ±1340 m) y los edificios salían de los contornos de OSM con
  `building()`, un prisma con el material `facade`, sin planta baja. Encima OSM tiene 604 edificios en la tesela de Almagro y GBA 13 033: de ahí las
  manzanas vacías. Ahora esas teselas piden las huellas como cualquier otra y las arma `suburb.js`; se saca lo que cae en `district.covers`. Si no
  responde ninguna de las dos fuentes, lo de OSM pasa por el mismo armado. La Villa 31 ya no lleva un pedido aparte.
- **Paredones de paneles en el centro de Rosario.** El uso comercial de OSM con más de 1500 m² se dibujaba como hipermercado (`box`), y en un centro
  todo es comercial. En `refineSteps`, si la zona está llena (45 %; 62 % si el edificio pasa de 4500 m²) deja de ser caja y vuelve a su altura.
- **Frente cerrado (`cerrarFrentes`).** Las huellas de satélite son manchones corridos, con huecos y a 4 a 8 m de la vereda. Por cada lado de calle con
  la cuadra casi llena: la pared del frente se lleva a la línea, las rendijas de menos de 3,2 m se cierran corriendo la medianera y los huecos se
  parten en lotes de 8 a 25 m: casi todos, edificios con la altura de los vecinos (`relleno`); el resto, tapia, playón, obra; en
  escuelas y hospitales, reja. Donde hay plaza, vía, agua, villa, un `site` o un barrio cerrado no toca nada.
- **Paredones sobre la vereda.** Tres causas. (1) Yrigoyen y Rivadavia, Quilmes: una tapia derecha hasta la esquina, por delante de la ochava propia del
  edificio. Cuando no había lugar atrás (menos de 2,1 m) se ponía tapia igual, y le tapaba el frente a lo que hubiera: ahora ahí no se cierra
  nada, en la esquina hacen falta 5 m y sólo va edificio (que lleva su ochava). (2) Las peatonales son `path` en el mapa y no están entre las calles de la
  tesela: la línea les tapaba la boca; `aPie` las suma como calle, y las explanadas como lugar libre. (3) Cruces en diagonal: al final toda pared nueva
  o corrida a menos de 2,4 m del cordón de **cualquier** calle se saca o vuelve a donde estaba. `survey/cuadras-vereda.mjs` en Quilmes, Rosario,
  Lanús, Mar del Plata, Palermo y Córdoba, antes → ahora: en la vereda 1275 → 0 paños (214 → 0 cruzando una peatonal), tapias pegadas a un
  edificio 627 → 1, de unos 115 000. El medidor de cordón solo no veía la (1): esa tapia estaba a 3,1 m.
- **Yuyos en las vidrieras.** Los ponía `vereda` de conurbano.js a 2,85 m del cordón, el pie de la pared: con el frente en la línea caían en
  los locales. Se saltean si la pared es de un local.
- **La ochava**, de 3 m, con su triángulo de vereda (`roundCorners`): sin él se veía el terreno entre la vereda y la pared.
- **Edificios largos.** `parcelar` los corta a lo largo del frente desde 22 m (32 si el contorno es de OSM), cada parte con su altura, color y estilo.
  No parte los que tienen altura en OSM ni los galpones.
- **Lotes (`lotes.js`).** `Neighborhood.cercar(lotes)` los reparte por celda y `loteEn(x, z)` le dice a barrio.js que ahí no ponga reja ni baldío.
  Los autos de los playones son los de la vereda (`parkedMeshes`). El cartel ESTACIONAMIENTO ocupa el lugar 12 del atlas de carteles (era LOTERÍA).
- **Veredas.** Un tono de baldosa por frentista (`baldosa`, el mismo hasta la pared), rampa en el medio de las esquinas redondeadas y cantero en
  los árboles de la Capital. En el resto no hay canteros: la foto corre los árboles de lugar y quedaban canteros solos.
- **Costo** (Alta, PC compartida: los fps variaron al doble de un minuto al otro, así que 3 % no se puede resolver). El cierre de los frentes contra
  `?linea=0`, las dos páginas alternadas de a 3 s: Palermo y Rosario iguales dentro del ruido (6 a 10 % más de triángulos, los mismos dibujos);
  Almagro, 27,6 → 30,1 ms. Contra lo de antes, Almagro pasa de 540 a 920 dibujos y pierde de un 10 a un 20 % de fps: antes estaba casi vacío
  y ahora pesa como Palermo. Simplificar las casas del fondo de la manzana no servía: ahorraba 1000 triángulos de 154 000. Los autos de los playones se
  apagan a 170 m: cada modelo son dos mallas por celda.
- **Trampas.** El radio de muestreo del fondo de un lote no puede incluir los metros de los vecinos (salían 3400 tapias de medio metro). Un frente que
  termina después de la esquina hay que recortarlo a la cuadra o el hueco aparece en la calle de al lado. `?linea=0` apaga el cierre para comparar.
- **Cómo se comprobó.** `linea.test.js` (frente continuo, sin pisar calle, determinista, lotes sin NaN), `survey/cuadras-lotes.mjs` (un lote de cada
  tipo de frente y una vista aérea), `survey/cuadras-fps.mjs` (dos servidores en el mismo rato), `survey/capturas.mjs` y `survey/auditoria.mjs`.

## Choques: chapa que cede, piezas, restos y el tránsito (23/12)

Archivos: `collide.js` (contacto), `chapa.js` (malla), `choques.js` (lo que se ve), `choque-transito.js` (los demás, sin three), `restos.js` (piezas y
pedacitos), `damage.js` (motor, faros, ruedas). `main.js` llama a `choques.sigue` después de `city.tick` y a `choques.cuadro` con los golpes del cuadro.

- **Qué pasaba.** El auto frenaba de 80 a 0 en un solo paso de 1/120 s, una pared y un poste dejaban el mismo bollo (45 cm desde 80 km/h) y el auto
  quedaba separado de lo que había chocado. De punta contra un árbol salía girando a 491 °/s, y a 130 se levantaba 25 cm contra una pared. Nada se
  soltaba, el que empujabas contra otro se paraba en seco y a los pocos segundos no quedaba rastro.
- **Contacto.** Con `forma.huecos` la chapa es un resorte que no vuelve (`cede`): cada golpe guarda lo que entró y el tramo que tocó, y la planta se achica
  ahí. El choque dura varios pasos. `blando(p, cuerpo)` baja el cabeceo mientras se aplasta. Sin `huecos` (daño apagado) todo es como antes.
- **Trampa: la normal.** Cuando dos cápsulas se cruzan la normal se da vuelta y el auto salía por el otro lado: mientras un golpe sigue vivo se usa la
  normal con la que empezó (`mordido`). El registro trae `sigue`: es el mismo golpe, no hay que volver a contar chispas ni daño.
- **Malla.** Cada golpe es un campo de corrimientos que depende sólo del lugar en la malla sana, así las copias de una esquina se mueven juntas y la chapa no
  se abre. Se comprime contra la cara, se pliega y el capó hace carpa. Los paneles grandes se parten al cargar (`tesela`): un capó de dos
  triángulos no se dobla. `arregla` deja la malla exacta.
- **Trampa: V8.** Con el cálculo adentro de la clase, cada golpe distinto tiraba lo compilado y ese cuadro costaba 50 a 75 ms. Ahora son funciones sueltas
  que sólo ven arreglos de números, y `calienta` las corre al cargar. Cada lugar se calcula una vez (`suelda`), no una por triángulo.
- **Tránsito.** El que se rompe pasa a una copia propia: un `InstancedMesh` de una instancia, con el mismo material y programa. Se arma antes, cuando se
  ve venir el golpe (`venir`). Los empujados chocan con su masa (hasta cinco por choque), quedan 75 a 100 s con balizas y después se van despacio o
  desaparecen cuando no se los mira. El conductor se baja, mira el golpe, gesticula y llama; se aparta de lo que viene, y si no hay lugar se mete en su auto.
- **Topes** (muy baja, baja, media, alta): autos con chapa propia 1/2/4/6; piezas 3/6/12/18; pedacitos 60/140/300/420; conductores 0/1/3/4.
- **Contrato con los modelos.** La chapa va en `car.userData.body`, geometría propia sin índice, trompa a -z, con `rm` (vidrio: aspereza menor a 0,06),
  `head` y `tint`. Se aceptan dos materiales por grupos (la chapa, el grupo 0). Con vidrio transparente, al estallar se saca; el astillado no se ve.
- **Cómo se comprobó.** `node survey/choques.mjs gol|hilux [filtro]` (tabla sin navegador), `choques.test.js`, y `GPU=1 node survey/choques-ver.mjs
  frontal,vuelco,cadena,poste` (secuencias; `MEDIR=1` para los tiempos sin capturas, porque una captura frena el cuadro que se quiere medir).

| Gol | antes | ahora |
|---|---|---|
| Árbol de punta a 40/80/130, giro | 244/491/797 °/s | 79/162/358 °/s |
| Frontal contra uno a 40, giro (40/80/130) | 142/212/300 °/s | 48/70/144 °/s |
| Pared a 80, cuánto se levanta | 12 cm | 0 |
| Pared y poste a 40, parte de la chapa hundida | 14 y 13 % | 31 y 13 % |
| Pared a 40/80/130, hondo | 20/44/45 cm | 34/55/63 cm |

### El golpe, segunda vuelta: tirón, camiones, motos, roces y estacionados (24/12)

- **El tirón, la parte del programa.** Plegar la chapa entera de una vez, partir la malla de la copia y armar los faros colgados caían en el mismo cuadro (12 y
  23 ms). Ahora `Chapa.pasos()` es un generador y `adelanta(ms)` avanza hasta 4 ms por cuadro (menos si ese cuadro ya armó copias o sacó piezas); da lo mismo que
  de una vez, también si el golpe crece en el medio (prueba). La copia del que viene se prepara antes, de a 1,5 ms. Con la PC cargada (cuadros de 17 a
  31 ms de base), `choques.cuadro` cuesta 5 a 7 ms en el cuadro del golpe contra otro auto y 3 a 13 contra un estacionado; en los dos siguientes, 0 a 6.
  El cuadro entero sube entre 3 y 29 ms (mediana, unos 9): el objetivo de 8 se cumple a medias, falta medirlo con la PC libre.
- **Roces.** Dos cápsulas que se tocan de costado se enganchaban por las puntas: 19 cm encimados daban un golpe de 108 km/h, y la Hilux volcaba un segundo después.
  `rozando` (collide.js) reconoce el roce por los ejes que separan: raspa, chispea y sigue. En `rigid.js`, después de un golpe (`rb.golpe`) el rolido se
  frena salvo que haya causa: trabarse de costado, cordón, ruedas en el aire, un golpe lateral de más de 8,5 m/s o ya estar muy inclinado. Irse de
  costado a 110 vuelca a los ocho autos, igual que antes; una defensa metálica a 130 y 20° sigue volcando a la Hilux (golpe de 44 km/h).
- **Abajo de un acoplado.** `debajo`: el paragolpes pasa, el capó raspa y para en los parantes. `huecos.bajo` guarda cuánto entró y `choques.abajo` hunde capó,
  parabrisas y techo. Un gol entra 1,1 a 1,3 m; la Hilux, alta, no entra y se aplasta de frente.
- **Moto.** Queda acostada; el motociclista (`choque-transito.js`, `piloto`) vuela 1,5 a 1,8 m, rueda, queda en el piso, se levanta y se va caminando. Todo auto que
  viene lo esquiva y al propio se lo saca de costado: nadie lo pisa. Lo dibuja `gente-dibujo.js` con el gancho `p.rueda`.
- **Estacionados.** La abolladura del sombreador es una sola por auto: un golpe flojo en otra punta dejaba a la vista la vieja y no mostraba la nueva. Ahora el
  estacionado que se choca pasa a copia con chapa propia, como los del tránsito, y cede parte del golpe.
- **Trampa: la marca `orig`.** `main.js` arregla el auto sólo si la malla tiene `userData.orig`. Va con cualquier daño, no sólo con `huecos`: si no, el que se metió
  abajo de un camión sigue roto después de la R.
- **Baja y Muy baja.** La chapa propia se hunde igual que en Alta (29 cm y 25 % de los vértices en un frontal a 70: `survey/primer-choque.mjs`). Copias
  ajenas con chapa: 1 en Muy baja y 2 en Baja (antes 0 y 2), con menos piezas y partículas.
- **Trampa: medir sólo el JS.** `survey/tiron.mjs` mide también los huecos entre cuadros, que son de la placa. `nada` y los nombres con 0 (`semi0`) son testigos sin
  golpe; `ALTERNA` apaga partes, `TRAZA=1` dice qué hilo está ocupado y `SINCRO=1` espera a la placa después de cada orden. Hay huecos de 300
  a 1300 ms (el proceso de la placa, trabado en un solo envío) que parecían del choque, porque el testigo tenía el auto quieto. A la misma velocidad y sin chocar
  salen en 5 de 14 pasadas; con el choque completo, en 1 de 12: son de andar rápido con la placa compartida. El testigo tiene que moverse igual.
- **Cómo se comprobó.** `choques-impacto.test.js`; `survey/choques.mjs` con los ocho autos; `choques-multiples.mjs` (acoplado, moto y cadena, sin placa: nadie
  encimado, vibración de 0,2 cm); `manejo.mjs`, `sensacion.mjs` idénticos a los de antes (`embestir.mjs`: 55 golpes en Córdoba con el Gol, ninguno raro, sin comparar con antes); `choques-fotos.mjs` en Alta, Baja y Muy baja.

| Roce en contra a 130 | gol | p208 | r12 | uno | corolla | hilux | p504 | furgon |
|---|---|---|---|---|---|---|---|---|
| Golpe antes / ahora, km/h | 98 / 9 | 89 / 10 | 42 / 7 | 4 / 8 | 83 / 11 | 108 / 11 | 52 / 9 | 66 / 10 |
| Queda a, antes / ahora, km/h | 84 / 133 | 94 / 134 | 127 / 134 | 135 / 131 | 115 / 136 | 92 / 137 | 125 / 136 | 121 / 134 |
| Giro antes / ahora, °/s | 200 / 36 | 115 / 31 | 60 / 12 | 6 / 39 | 18 / 17 | 44 / 6 | 96 / 4 | 40 / 17 |
| Rolido antes / ahora, ° | 6 / 5 | 4 / 4 | 7 / 5 | 1 / 5 | 6 / 4 | 180 / 2 | 7 / 3 | 6 / 5 |

### Guardarraíles, prevención y desgaste de las rutas (`rutas-detalle-plan.js`, `rutas-detalle.js`, 23/12)

- **Qué pasaba.** Sólo había defensa metálica en las autopistas y en algunos barrancos (`muros.js` descartaba la racha entera si entraba un camino); las curvas
  no tenían ni un cartel, la nacional llevaba doble amarilla en todos lados y el asfalto terminaba en una regla.
- **Qué se hizo.** `relevar` toma una muestra cada 4 m de cada ruta de campo (rumbo, curvatura, altura de cada borde con peralte y terraplén) y de ahí sale todo:
  - Guardarraíl de doble onda donde el costado cae (más fácil del lado de afuera de una curva), donde hay agua abajo y en los accesos a puentes. Con terminal
    abatido, ojos de gato, alguna chapa golpeada u oxidada y choque (`Defensas`). Se corta donde entra un camino. Reemplaza las de `muros.js` (`metalica: false`).
  - Carteles del Anexo L (decreto 779/95): curva, curva cerrada, contracurva, camino sinuoso (tres o más), con velocidad aconsejada (0,2 g); pendiente con su
    porcentaje; puente angosto; fauna según el bioma. Chevrones blancos y rojos, como manda la norma, afuera de la curva; delineadores donde no hay ni uno ni otro.
  - Doble amarilla sólo donde no se puede pasar (curvas, lomadas, puentes); en el resto, trazos (`seg.sinPaso`).
  - Asfalto con huella de rodado y grietas selladas (uv por carril en el lote de asfalto), borde mordido con ripio suelto (`bordeMat`), rastros en la banquina, tierra
    arrastrada donde sale un camino, bandas de rodamiento tiradas y tablones pintados antes de cada puesto.
- **Lecciones.** `Batch` mezclaba triángulos con y sin uv y corría las uv de los demás: ahora rellena con cero. En roadMat, uv.y de 50 en adelante es hormigón: la
  cuenta a lo largo vuelve a empezar cada 30 m. Los vecinales de tierra salían con chevrones: el ripio secundario y terciario no lleva nada.
- **Cómo se comprobó.** `rutas-detalle.test.js` y `survey/rutas-detalle.mjs` (cuentas, vistas de cada cosa, `COSTO=1`; `?detalle=0` lo apaga). Lugares: Copina, Uspallata,
  Bariloche-El Bolsón, Misiones, Areco y RP 2. En Alta: 5 a 12 dibujos y 1 a 2 MB de geometría más en toda la escena; el tiempo, con la placa compartida, entre
  +1 ms y nada (ruidoso). `survey/curvas-ruta.mjs` busca curvas cerradas para mirar.
- **Según la calidad.** El asfalto lleva huellas y grietas de Media para arriba, sólo huellas en Baja y nada en Muy baja: van detrás de `RUTA_HUELLA` y
  `RUTA_GRIETAS`, así que sin la definición esa parte del sombreador no existe. La franja del borde llega a 150 m, 60 m o no se dibuja. Chapa y carteles van en una
  malla por tesela con el índice por celdas de 64 m, que `detalleDeRutas` (World.cull) rehace al moverse 24 m: hasta 900, 480 o 280 m. Cortar la malla entera por
  distancia no servía: su esfera es toda la tesela y nunca quedaba lejos. Si cambia la calidad jugando, primero se compila aparte y después se cambia. El choque no
  depende de nada de esto. `survey/guardarrail.mjs` tira el auto a 60 km/h de costado (20° y 45°) y contra las puntas.

## Montaña: roca, derrumbes, arroyos y nieve (`geologia.js`, `roca.js`, `montana-plan.js`, `montana-vista.js`, `montana-tesela.js`, 23/12)

**Qué pasaba.** Pasando ~46° el suelo era un color por bioma con ruido: el corte de Lipán, el de Miranda y el de Copina eran la misma
plastilina, sin una piedra al pie. La nieve sólo existía pintada en el horizonte, con la línea de verano todo el año.

**Qué se hizo.**
- `geologia.js` (sin three.js) dice qué roca hay en cada lugar: color, cuánto se le ven los estratos, desde qué pendiente asoma y qué forma
  tienen los bloques. Sale del bioma y de una lista corta de formaciones por latitud y longitud (Cafayate, Humahuaca, Miranda, Talampaya,
  Precordillera, bardas del Neuquén...). `biome()` lo devuelve en `geo`: agregar una formación es una línea en `ZONAS`.
- `roca.js` es el sombreador: una textura de roca partida (bloques, grietas y grano) en los tres planos y una columna de capas que buza y
  ondula. Todo va en **metros absolutos** (`rocaO`), así el estrato sigue de una tesela a la otra y a la ladera de enfrente. Parte del tono la
  pone la foto satelital, sin lo verde.
- `montana-plan.js` decide dónde va cada piedra y `montana-vista.js` lo dibuja: afloramientos (lajas, bochas o columnas según la roca), derrumbe
  al pie del corte, piedra chica en la banquina, malla de contención en algunos cortes altos, cuneta empedrada o de hormigón (en el lote de los
  muros, sin otro dibujo), cantos en los arroyos cercanos a la ruta, y donde un arroyo la cruza, vado, badén o alcantarilla. El vado sale de
  OSM (`brunnel: "ford"`) o, en caminos de tierra y rutas chicas de zona seca, de un sorteo por lugar.
- Nieve por altura, latitud, orientación y mes (`lineaDeNieve`, `nieve`): `?mes=7` en la dirección, o el mes de la PC. La usan el suelo, el manto
  verde, las piedras, `lod-malla.js` y `horizon.js`.
- Pisos de altura adentro de un bioma (`pisoDeAltura`, biomes.js): bosque montano y pastizal de neblina en las yungas, lengas y ñires en los
  últimos 350 m del bosque andino, matas bajas sin algarrobos arriba de 2.300 m en Cuyo.

**Lecciones.**
- *Afloramientos enterrados*: se corrían hacia adentro de la ladera pero con la altura del punto de afuera; en 40° quedaban bajo tierra. La
  altura se toma en el centro ya corrido.
- *Cuadrícula de lejos*: la textura repetida se veía como una reja a 300 m aunque tuviera mipmaps. Cada escala se apaga antes de medir pocos
  píxeles y quedan sólo las capas, que no se repiten.
- *Piedras que aparecen de golpe*: cada una se achica con la distancia en el vértice, con un corrimiento al azar, y llega a cero antes del
  corte de `World.cull` (los dos se escalan con `dibujo.chico`).
- La nieve se quemaba con un albedo de 0,66: al sol del juego va en ~0,53. En la banquina entra desde afuera hacia el asfalto.
- Donde cruza un río de 5 m o más sin puente en el mapa no se pone alcantarilla: ahí lo que falta es el puente.
- `textureGrad` con las derivadas tomadas afuera del `if`: adentro, en el borde de la roca salían líneas.
- Quien cambie la roca o la nieve en `roca.js` tiene que cambiar `colorea` (lod-malla.js) y `farMesh` (horizon.js): si no, hay un salto de color.

**Cómo se comprobó.** `geologia.test.js` y `montana-plan.test.js` (nada en la calzada, siempre igual, nada en lo llano, sin piedras contra un
muro). `?montana=0` apaga la roca nueva y las piedras, para comparar. Capturas en Salta, Jujuy, La Rioja,
Mendoza, Córdoba, Neuquén y Tierra del Fuego, y `survey/auditoria.mjs` en cuatro lugares: nada de esto en la calzada.

**Costo** (`survey/montana-costo.mjs`, Alta, 1100 × 640, Quebrada de las Conchas, media pantalla de roca): 9 dibujos, 16.000 triángulos y 0,3 MB más.
De placa, entre 1,5 y 3 ms más por cuadro según la corrida, con la PC cargada y un ruido parecido a la diferencia: **pasa el tope de 1 ms** en ese
peor caso y hay que repetirlo con la PC libre. En Baja y Muy baja la roca usa un solo tamaño de bloque.

## Calles vividas (`calle-viva.js`, `calle-piezas.js`, `veredas.js`, 23/12)

- **Qué pasaba.** En una misma ciudad todas las veredas tenían el mismo piso, los balcones estaban vacíos y los locales no sacaban nada a la
  calle. Una cuadra de Rosario y una de Quilmes se distinguían sólo por las casas.
- **Dónde se engancha.** `calleViva` corre adentro de `Vivo.armar` (conurbano.js), en las celdas de 128 m a menos de 175 m del auto, y escribe en
  las dos mallas que ya había (el atlas de dibujos y la de color liso). Lo único que suma es la malla `veredas`: una por celda.
- **Vereda por frente.** `frentes` recorre cada cuadra y arma los lotes con la casa que tienen; `pisoDe` sortea el piso según región, comercio y
  barrio (vainilla, de panes, cemento, laja, baldosón, intertrabado, calcáreo, contrapiso, tierra). Los dibujos son diez capas de 512 px hechas por
  código en una textura de capas, y las baldosas que faltan las resuelve el sombreador. Encima van parches de cemento, tapas de servicios, la rampa del
  garaje con el cordón amarillo, canteros y el piso levantado por las raíces.
- **Trampa: medir contra el terreno.** Entre el cordón y la pared el terreno cambia más que los 2 cm del escalón del pasto. La altura sale siempre de la
  vereda dibujada (`tile.ground`, `barrio.cells.get(k).ground`), y el pasto se reconoce por el salto en la junta (1,05 m en barrio.js, 1,40 en `pave`).
- **Trampa: cuadras rellenadas.** `Ground.at` sólo mira a ±30 cm de la base que recibe. En Quilmes la vereda está 47 cm arriba del terreno y esos frentes
  quedaban sin piso ni mercadería, sin ningún error. `mesa().acera` prueba también 0,5 y 1 m más arriba. `Vivo.piso` (conurbano.js, la basura) tiene el mismo
  límite y no se tocó.
- **Trampa: el perfil Baja.** Trae los detalles "normales": se lo reconoce por `dibujo.limite`, no por `dibujo.frentes`.
- **Trampa: esquinas.** En la ochava redondeada la punta del paño caía del otro lado del cordón: se descarta contra el pavimento dibujado.
- **Trampa: el orden 2 es de la calzada.** `survey/auditoria.mjs` toma como calzada toda malla de `renderOrder` 2 armada desde world.js; los pisos con
  orden 2 daban 209 avisos falsos. Van con 2,5.
- **Balcones y terrazas.** `vanosDeBalcon` (cuadra.js) salió de suburb.js para que quien los arma y quien los llena usen la misma cuenta. Ropa, plantas,
  reposeras, toldos, antenas y aires; en las losas bajas, tendedero, parrilla o sombrilla. Hasta siete pisos (cuatro en Baja; en Muy baja no hay nada de esto).
- **Comercios y oficios.** Carteles en bandera escritos con un abecedario del atlas (cualquier texto, sin sumar texturas), verdulería, percheros, mesas de
  saldos, latas y pizarras del rubro que ya tenía el local. Gomería, taller, corralón y herrería, sólo en casas con portón.
- **Canchitas.** En un hueco de 19 m o más, con todas las casas de alrededor bajas. Sin esa regla aparecían en Nueva Córdoba y al lado de una iglesia
  de Tucumán: en el centro el hueco es una playa de estacionamiento.
- **Obras.** Andamio y media sombra en las obras de lotes.js y en algún frente de 5,5 a 40 m; vereda abierta con vallas y conos en 1 de cada 80
  frentes. Nada ocupa la calzada.
- **Ferias.** Puestos de lona en los dos lados largos de 4 de cada 10 plazas de 0,25 a 4 ha. No en las plazoletas de la 9 de Julio.
- **Subte.** 359 bocas reales de OSM con línea y estación en `public/subte.json` (16 KB, `python survey/subte-osm.py` sobre el extracto local). La escalera
  se corre a la vereda libre más cercana. En el centro porteño no hay vereda ni casas de la tesela (las calles vienen con `wild`), así que ahí
  van sólo las bocas. La lista se pide al cargar la tesela: pedida al armar la celda llegaba tarde y el Obelisco quedaba sin ninguna.
- **Zanjas con puentecito.** Ya estaban (`ditch`, barrio.js); no se tocaron.
- **Memoria (Laferrere, Alta).** Lo de las celdas pesa 1,4 a 1,7 MB en total. Comparar dos corridas no sirve: el JS retenido varía ±100 MB de una a otra.
  Se midió en la misma página, soltando y rearmando las celdas con limpieza de basura: la diferencia queda debajo del ruido (unos 10 MB entre las
  cuatro teselas). Aparte, una sola vez, los pisos (unos 14 MB en la placa) y 512 px más de alto en el atlas (unos 5).
- **Costo (Alta, `survey/vivo-ab.mjs`, prendido y apagado intercalado).** Toda la vereda viva, con lo que ya tenía: Palermo 0,77 ms de cuadro; Quilmes 0,67 y
  0,01 ms en dos corridas (el control sin cambios difiere hasta 0,3 ms). Son 12 mallas a la vista en 4 celdas, 4 de ellas nuevas. Una corrida en Palermo con la
  placa ocupada por otros daba -6 ms: se descartó.
- **Cómo se comprobó.** Capturas miradas en Quilmes, Laferrere, Lomas, Escobar, Palermo, Rosario (también de noche), Córdoba y Tucumán, Mendoza, González Catán y el Obelisco; Baja y Ultra en Quilmes;
  `survey/auditoria.mjs` en Quilmes, Palermo, Rosario y Tucumán sin nada de esto sobre la calzada; `calle-viva.test.js` y `npm test`.

## Desgaste: fachadas con años, chapa oxidada y materiales de cada región (`desgaste.js`, `oxido.js`, 23/12)

- **Qué pasaba.** Todas las paredes tenían el mismo revoque con las mismas manchas y parecían recién pintadas; el zócalo sucio salía de la altura del auto y no de la
  casa. En Humahuaca el adobe parecía bloque de fábrica con un pretil blanco, y no había casi frentes encalados. El óxido de los techos era el mismo en Misiones y en San Juan.
- **La marca.** Cada edificio lleva en el color de sus vértices (son floats) cuánto uso tiene (0 a 7), una semilla, si da a una avenida, si se descascara y la altura de
  su piso: `r += 8·(…)`, `b += 2·altura`. Es el mismo recurso de la marca de ladrillo y la de chapa: sin atributos, mallas, materiales ni memoria de más. `marcar` la pone en el
  lote (`Chunk.marca`, `Geo.marca`) y `USO_VERTICE` la saca antes de que se lea cualquier otra. Quien lea `color` de esas mallas por su cuenta tiene que sacarla.
- **Lo que se ve** (`DESGASTE_GLSL`, para todo lo que pasa por `weathered`): humedad que sube con el borde irregular y su orla de sales, chorreaduras bajo cada losa, desagües,
  remiendos, pintura descascarada hasta el revoque o el ladrillo, hollín en los primeros pisos de las avenidas, portones y persianas picados. Sale de las tres lecturas de textura
  que la pared ya hacía. La piedra, la tabla y la chapa no se descascaran. El centro porteño (`centro-muros.js`) lleva una versión corta sobre el color del muro.
- **Cuánto.** `uso`: una casa de cada cuatro está pintada hace poco; countries y torres nuevas, casi nada; villas y galpones, más; barrios viejos (Rosario, Santa Fe, Capital) más que la costa.
- **Clima.** `clima(lat, lon)` interpola 28 puntos del país: verdín (Misiones 1, San Juan 0; más en las caras al sur), polvo (Puna y Cuyo), óxido, y salitre a menos de 22 km
  del mar. Es un uniforme que se actualiza cada 400 m. Los valores son criterio propio según el clima de cada zona, no una medición.
- **Chapa.** El óxido de los techos sigue la edad de la casa y el clima. De lejos queda el promedio: las franjas de 43 cm eran más chicas que un píxel. Los postes de luz, semáforos y
  chapas de calle comparten una textura chica (`chapaVieja`) con el pie picado.
- **Regiones.** Quebrada: revoque de barro con las hiladas sólo donde se cayó, zócalo de piedra colorada, la mitad de los frentes encalados o pintados de ocre y salmón. Pretil y mojinete
  del color del material (`PROPIO`). Cordillera: la piedra es gris verdosa (Centro Cívico), no el beige de Mar del Plata. Más tabla en Misiones, tabla en la Patagonia, más
  ladrillo en Córdoba y Santa Fe, algo más de teja en Cuyo.
- **Árboles.** Las especies por ciudad ya estaban; faltaba el tronco: plátano a manchones claros, eucalipto casi blanco, álamo gris, palo borracho verdoso, tipa y lapacho oscuros
  (`CORTEZA`, en otro elemento libre de la matriz). El lapacho rosado tenía la flor como color de copa y salía marrón.
- **Trampas.**
  - Con ruido estirado para abajo el descascarado salía en astillas verticales repetidas (medianeras del Obelisco): va con ruido parejo.
  - `fract` del texel claro/oscuro no alcanza para saber qué es pared: el vidrio se reconoce por azulado, el paño por claro; lo que queda (portones, rejas) es lo que se oxida.
  - Las rejas y marcos en relieve no tienen marca: con el polvo entero quedaban del color del adobe y se perdían.
  - GLSL no acepta eñes en los nombres (sí en los comentarios).
  - Un servidor con `watch: null` guarda lo ya transformado: después de editar hay que reiniciarlo o se captura la versión vieja.
- **Lo que cuesta.** Misma escena y misma página, cambiando sólo el sombreador, con el reloj de la placa (Intel integrada, Alta, 1280 × 720, PC cargada). Quilmes: p5 22,0 → 22,1 ms,
  p10 22,1 → 22,4, p25 23,9 → 24,9. Obelisco: p5 8,8 → 8,1, p10 9,3 → 9,8, p25 9,7 → 10,4. Con esta carga no se distingue menos de medio milisegundo. La primera versión daba cerca de
  1 ms en Quilmes; se bajó juntando mezclas, cambiando `smoothstep` por `clamp` y con ramas para lo que casi nadie tiene. Sin mallas ni atributos nuevos; los postes usan un programa que ya estaba.
  - Trampa: comparar dos páginas en dos servidores dio 5 ms de más y 4 programas de diferencia, que eran de la carga ajena y de lo que cada una había compilado hasta ahí. Para un sombreador,
    cambiarlo en la misma página.
- **Cómo se comprobó.** `desgaste.test.js`, `npm test`, y capturas antes y después de Quilmes, Obelisco, Rosario, Santa Fe, Posadas, Humahuaca, Bariloche, San Juan, Mar del Plata y Comodoro.

## El campo trabajado (`rural.js`, `cultivos.js`, `cultivos-malla.js`, `campo-piezas.js`, `labores.js`, `eolicos.js`, 23/12)

Que la región se reconozca por la ventanilla: qué hay sembrado, en qué etapa, quién lo trabaja y qué se construye alrededor.

- **Qué pasaba.** El campo era pasto con hileras de matas en los primeros 45 m de cada calle, igual todo el año, y casi igual en todos lados: Tucumán
  sin caña, el Alto Valle sin frutales, La Plata sin invernaderos (los de OSM salían como casas) y ningún aerogenerador.
- **El mes** (`mesDelJuego`, cultivos.js) sale de la fecha de la PC o de `?mes=1..12`, igual que la nieve (`mesActual`, geologia.js).
- **Qué se siembra** (`zonaDe`): una tabla de zonas con la mezcla de cultivos y el tamaño de los lotes. Las zonas, los porcentajes y las fechas son
  aproximados, de conocimiento general, no de una estadística oficial. Lo que OSM dice de un lote (viña, olivar, frutal, yerbal) manda sobre el sorteo.
- **Lotes** (`lotear`): la tesela se parte en rectángulos en el rumbo de los caminos, cortando por las calles y donde cambia el color de la imagen
  Sentinel-2. `estado` da etapa, alto y color de cada lote para ese mes, con días de diferencia entre lotes: en marzo hay uno en pie al lado de uno
  levantado.
- **Mantos** (cultivos-malla.js): cada lote es una malla a la altura del cultivo con la vista de arriba, una pared de plantas en el borde y plantas
  sueltas en los primeros 52 m. Las 25 vistas (surcos, espiga, chala, caña...) se pintan una vez en una textura de capas compartida. El color va en
  `dato` y no en `color`: el pasto de Ultra toma por pasto lo que tenga `color` de vértice.
- **Montes e hileras**: vid, olivo, cítrico, pepita, carozo, nogal y yerba. Árboles de verdad cerca de la ruta (tope 7.000 por tesela) y, más atrás,
  las copas de las filas como un manto alto (`copa`).
- **Invernaderos y parques solares**: los de OSM (`public/campo/<x>-<y>.json`) y, en La Plata, Escobar, Mar del Plata, Bella Vista y Goya, los lotes que
  la mezcla de la zona marca como invernadero. Las casas que caen en un invernadero de OSM se sacan (`sinInvernaderos`).
- **Cascos**: en la pampa y el secano, galpón, tinglado, corral con manga, cepo, cargador y bebedero, molino y dos filas de eucaliptos al sur y al
  oeste. Silobolsas en la punta de los lotes cosechados.
- **Máquinas** (labores.js): cosechadora con tractor y tolva a la par, sembradora o pulverizadora, según lo que toque ese mes. A lo sumo una por
  tesela y no en todas. Dan vueltas adentro del lote con el reloj del juego y levantan polvo, menos con lluvia. Chocan.
- **Aerogeneradores** (eolicos.js): los 1.278 de OSM de todo el país, con su altura de buje y rotor. Un solo dibujo para los de hasta 26 km. Las palas
  giran en el sombreador de vértices. Lo que está más lejos que el corte de la cámara se dibuja achicado hacia el ojo, en la misma línea de vista,
  con bruma propia (15 km con tiempo claro); los cerros de horizon.js los tapan. De noche, baliza roja.
- **Datos**: `python survey/osm-campo.py` (unos 2 min) saca todo del extracto de Argentina de OSM que está en `survey/cache/osm/` y lo escribe en
  `public/campo/`. El juego no consulta Overpass. © colaboradores de OpenStreetMap, ODbL.
- `?cultivos=0` apaga lo sembrado y lo construido, para comparar.

**Lecciones**

- **Sin `normal` en la geometría three da el material por plano** y no declara `vNormal`: el manto no compilaba y no se veía ningún cultivo. La normal del
  manto (siempre para arriba) se calcula con `viewMatrix`.
- **Un tope de instancias repartido por cercanía a cualquier calle no se ve.** En las chacras de Roca hay una callecita cada 200 m: los árboles del tope
  quedaban a los costados de todas y al lado de la ruta casi no había ninguno. Ahora manda la distancia a las rutas y una callecita vale un tercio.
- **Los lotes no llegaban al alambrado**: el rumbo de la cuadrícula no es exactamente el de cada ruta y quedaba una cuña pelada de hasta 60 m. `alcance`
  los estira hasta 70 m contra la calle, sin cruzar nada ni pisar al vecino.
- **Los mantos cruzaban las calles angostas.** Una celda mide 14 m y un camino de tierra de Oberá, 6: las esquinas caían a los dos lados y la celda lo
  tapaba. `cruza()` descarta la celda que cruza una calle, y los bordes, las naves y los paneles se miran cada 6 m como mucho, no sólo en las puntas.
- **La foto del IGN puede ser anterior al parque solar**: medía árboles que ya no están y salían entre los paneles. `enPredio` los saca.
- **WorldCover** da los yerbales como pasto o matorral y los frutales de riego como árboles; en esas zonas se pasan a cultivo.
- **El servidor de medir (`watch: null`) no ve archivos nuevos ni cambios en `public/`**: devuelve el index.html. Hay que reiniciarlo.

**Cómo se comprobó**

- `cultivos.test.js`, `rural.test.js` (con la de la calle angosta, que falla con el código anterior) y `npm test`: 823 bien, 0 mal.
- `survey/auditoria.mjs` en Famaillá, Pergamino, Oberá, Uco, Roca, Olmos, San Salvador, Chaco, Trelew y Bella Vista: ningún cultivo, invernadero ni panel sobre la calzada.
  Antes de `cruza()` daba 29 avisos en Famaillá y 38 en Oberá. Quedan matas al borde en Oberá (2) y en Chaco (1), sin averiguar de quién son.
- `survey/campo.mjs` captura y mide (`MIDE`), y va hasta una máquina, un casco o una silobolsa (`MIRA`, `QUE`). Miradas: las de arriba más Bahía Blanca, un parque solar en San
  Luis e invernaderos de Corrientes; de noche, Trelew (balizas) y Olmos. Con fotos reales sólo se compararon la vid y la yerba.
- **Costo** (Alta, 1100 × 640, prendido y apagado en tandas intercaladas, con la placa compartida): de 1 a 11 dibujos y algo más de uno de sombra, hasta 225.000 triángulos y 3 MB por tesela.
  La diferencia mediana fue de 0 a 0,8 ms en Famaillá, Roca, Uco, Bahía, Pergamino, San Luis, Oberá, San Salvador y Chaco, y 1,2 ms en Trelew. **En Olmos (1.100 naves por tesela) dio 2,05, 1,93 y 0,39 ms en Alta y 2,04 en Baja: probablemente pasa el presupuesto de 1 ms.** Separado por clase de malla, el ruido (cuartiles de -4,2 a 2,2 ms) no deja ver cuál es.

## Puentes sobre ríos y lagos (`puentes-grandes.js`, `puentes-tren.js`, `hitos/puente-zarate.js`, 23/12)

- **Qué pasaba.** Todo puente iba a 6,2 m por piso sobre una recta entre sus dos puntas *de la tesela*. Los navegables pasaban a 8 a 23 m del agua (de verdad,
  37 a 57) y, como cada tesela veía otras puntas, en el borde el tablero tenía un escalón: 9,9 m en el Rosario-Victoria, 6,6 en Colón-Paysandú, 2,4 en
  Posadas, 1,9 en Corrientes, 1,4 en Zárate. Zárate-Brazo Largo no tenía torres ni vía.
- **Los ocho grandes, por tabla** (`GRANDES`: medio, rumbo, luz, alto de la calzada sobre el agua, pendiente, fuente). `tablero(id, s)` da la altura a s metros del
  medio y es función pura de la posición: la usan `gradeRoads` (`options.tablero`), la vía y los modelos de `hitos/`, así que nada queda escrito dos veces. Un
  puente derecho tiene nudos sólo en las puntas y entre nudos la rasante es recta: `partir` lo corta en distancias fijas y en los bordes de tesela, en lo propio
  y en lo de las vecinas. `nivel` en la ficha de un hito: el cero del modelo es el agua y no el lecho.
- **Los demás puentes largos.** `anclasDeBorde` pone un nudo fijo en el borde de la tesela; en medio del río vale la recta entre las dos barrancas
  (`entreBarrancas`, del relieve crudo) y no el agua: con el agua, el tablero se hundía 3 m justo en el borde (Gualeguaychú).
- **Bifurcaciones arriba del puente.** La base de una punta de cadena era el suelo de ese punto aunque ahí se juntaran tres tramos de puente: en el Oroño
  (-31.64044, -60.68292) dos ramas subían al 23 %. Ahora sigue la de sus ramas (0,4 %).
- **Estribos de los grandes.** Ahí la base pasa del terreno al agua: la curva vertical se calculaba sólo con la subida, veía un quiebre del 46 % que no existe y
  dejaba una loma de 3 m (Rosario: el auto volaba). `gradeRoads` ahora recibe también `options.base`. Y si el suelo ya trabajado no coincide con el relieve crudo
  (2,7 m en Encarnación), la diferencia se reparte en 180 m de puente.
- **Frenada contra nada arriba de un puente.** El auto recuerda el alto sobre el suelo, y donde el suelo de abajo cae de golpe (un muelle, una barranca) ese alto
  salta: con más de 1,15 m `nearest` no encontraba la calzada y el auto quedaba clavado (Mitre, -34.1053, -59.0031). Arriba de un puente vale también la altura
  del tablero (`World.mismoTablero`, `world.apoyo`).
- **Dos manos encimadas.** En Zárate OSM las trae a 4 a 9 m una de otra con 9,6 m de ancho cada una: se pisaban y en el Urquiza el tránsito quedaba trabado de
  frente. `separar` corre cada una hacia su derecha, de costado al eje del puente. Con el costado de cada tramo, dos vías que comparten un nudo lo movían distinto,
  la cadena se cortaba y aparecía un estribo de 40 m de tierra en medio del río.
- **Pilas y estribos** (`bridges.js`). Se cuentan por la estación del puente y no por tramo; más separadas cuanto más alto (18, 27 y 36 m), ninguna en la luz navegable,
  con cabezal al ras del agua y columna hasta el lecho. El cono de los estribos sigue hasta tocar la barranca (en Mina Clavero la punta quedaba en el aire).
- **Vía** (`puentes-tren.js`): Mitre, Urquiza y San Roque González. Comparte el tablero en la luz y después baja más suave que la ruta. La calzada del juego es más
  ancha que la real: la vía se corre lo justo hacia afuera.
- **Agua lejana.** Con el Fresnel de un plano, un río barroso visto al ras desde un puente era blanco como nieve. En agua turbia y lejos el ángulo se limita
  (`agua-vista.js` y `lod.js`, la misma cuenta).
- **Veredas de puente.** OSM las trae como sendas con `bridge=yes` y salían como una pasarela flotando 5 m arriba del tablero: si corre a lo largo, no se arma.
- **Cómo se comprobó.** `puentes-grandes.test.js`; escalón entre teselas de los ocho, 0 a 4 cm; pendiente máxima del tablero, 3 a 4,5 %; pasada a 110 km/h por los ocho. `survey/puentes-ver.mjs` saca fotos
  desde la orilla (`l60` = 60° contados desde el eje del puente) y `survey/puentes-agua.mjs` busca cruces hundidos. Mirados desde la orilla: Río Cuarto,
  Mina Clavero, Salta, Jujuy, Tucumán, Santiago del Estero, Gualeguaychú, Necochea, Rawson, San Juan e Iguazú.

## Plaza San Martín de Escobar (`hitos/escobar-plaza.js`, `hitos/escobar-plaza-datos.js`, 23/12)

- **Qué pasaba.** El usuario avisó que no se parecía en nada. OSM marca el espejo de la fuente como `natural=water`: el juego cavaba una laguna de 2,7 m,
  la base del modelo se tomaba en el fondo y quedaba todo enterrado menos el busto. Encima el generador trataba la manzana como un lote: paredones, alambrados,
  una canchita y árboles al azar. Y faltaba casi todo: 4 senderos de 8, 2 palmeras de 8, sin mástil, bustos ni veredas.
- **De dónde sale.** De la foto cenital de dron de DIA 32 (marzo de 2025), escalada contra OSM (6,8 cm por píxel): la ortofoto del IGN es de 2013, anterior a la obra de 2017, y
  no sirve para la planta. Las copas se corrigen por paralaje (`copa`): a 95 m de altura, un árbol de 20 m sale corrido varios metros. Fuentes, en la ficha.
- **Qué se hizo.** La huella es la manzana entera y el piso es propio, acostado sobre el terreno (`acostar`), hasta el cordón medido con rayos sobre la malla del juego. Material nuevo
  `suelo` (hitos-kit.js, `SOLADO`): pasto, canto rodado y baldosas dibujados por píxel, sin texturas; de dos caras, así una hoja de palmera cuesta un triángulo por folíolo.
- **Para otros lugares.** Una ficha puede traer `arboles` ([x, z, radio, especie, tinte]) y `faroles` ([x, z]): van por el arbolado y las luces de la tesela, con su LOD, sombra, choque
  y charco de luz. El agua del mapa que cae entera adentro de una huella no se cava (`fueraDeHitos`).
- **Trampas.** El material `suelo` necesita `floorLamps` o de noche queda negro al lado de la calle iluminada. `polygonOffset` chico (-5): con -40 el piso se comía la fuente vista desde
  300 m; sin nada, sin ortofoto, se mezclaba con el verde del parque. `Hito.hit` deja 1,1 m de aire: para saber si algo pisa la calzada hay que usar `obstacles`.
- **Esquina de Estrada e Yrigoyen** (`escobar-esquina`): donde está la heladería blanca con friso de cañas salía un paredón de ladrillo con baldío.
- **Cómo se comprobó.** `survey/plaza-escobar.mjs` saca las mismas tomas que las fotos de referencia; `survey/plaza-manejo.mjs` barre 4.016 m2 de calzada (nada encima), maneja la vuelta a la
  manzana (480 m sin golpes) y mide el cuadro. Casos nuevos en `hitos.test.js`.

## Vueltas al azar contra fotos reales

Cada vuelta: `survey/sortear-fotos.py semilla 8` sortea panorámicas reales (Panoramax) por todo el país sin repetir (`survey/azar-visto.txt`), `comparar-lote.mjs` saca la del juego desde el mismo punto y rumbo, `colores-par.py` mide los colores y `auditoria.mjs` busca lo que pisa la calzada. Se busca que se parezca, no que sea igual: se corrige la regla que falla en varios lugares, no el punto.

**Vuelta 1 (La Rioja, Mendoza, Entre Ríos, costa, La Pampa, Chubut):**
- Doble amarilla en todas las rectas: un tramo sin zona de no pasar se tomaba como prohibido. Ahora blanca de trazos donde se puede pasar, doble amarilla en curvas, lomadas y puentes, y mixta los 60 m de entrada y salida (`ladoMixto`).
- Cordón y vereda en pleno monte (RN 74): la foto aérea toma la arena clara por baldosa. En ruta abierta (`campo` > 0,5) no hay vereda.
- Cielo lechoso en Alta: la capa de nubes del HDR al 25 % cubría casi todo (173, 192, 231 donde la foto da 62, 116, 177). Con buen tiempo van cúmulos sueltos calculados; el HDR queda para el cubierto. Ojo: Ultra reemplaza el primer `#if CLOUDS` del cielo; las funciones van afuera.
- Asfalto de ruta más claro que la tierra (151 contra 82): `ASFALTO` (world.js) lo oscurece según cuánto de campo tenga la tesela y cambia cada unos 10 km; va en el azul del color por vértice.
- Matorral ralo: el cupo de arbustos se repartía parejo en la tesela. `tupido` (biomes.js, monte y estepa) lo concentra a 130 m de la ruta, más chico; `satFoto` baja el amarillo de la tierra.

**Vuelta 2 (Chivilcoy, RN 251, Acceso Este, Córdoba, RP 14, RN 40 en Esquel, Acceso Oeste, RN 60):**
- Autopistas claras como hormigón en la ciudad: el asfalto oscuro dependía de cuánto campo tenía la tesela. `asfaltoDe(seg, kind)` (world.js): autopistas y rampas usan siempre `AUTOPISTA`. Mediana del asfalto de 121 a 106 (foto: 76, varias nubladas).
- Banquina de tierra beige en todo el país → `pastoBanquina` (biomes.js; el pasto llega al asfalto en pampa, espinal, campos y delta) y `pedregullo` (ripio gris en la estepa, rosado en el monte).
- Suelo del monte y la estepa color arena: `monteK` lo lleva a oliva según WorldCover, a manchones de cerca y cerrado de lejos. Al principio no se notaba: en las teselas con casas, una línea posterior del mismo sombreador vuelve a pintar 63 % de césped (`tint`). Si un cambio de color del suelo no se ve, mirar qué capas pintan después.
- Baldío frente a la plaza de Escobar, sólo con la foto aérea cargada: con que una esquina de un edificio tocara un lugar reservado (hito, taller, estación) se borraba entero. `recortada` (suburb.js) le saca lo que pisa y descarta sólo lo que queda chico o muy angosto. `survey/sin-fuente.mjs` compara las casas cortando una fuente de datos: ahí no cambiaban, no era eso.
- Taller sobre una losa en la RN 40: el lote se nivelaba con su centro y no con la calle → `Workshop.nivel`.
- La defensa central adentro de la calzada (Acceso Este y Oeste) es el mapa con las dos manos casi pegadas: el muro separa bien, se deja.
- Canto rodado de los pisos de los hitos (`SOLADO.grava`): eran cuadraditos de 6 cm; ahora piedras (celdas de Voronoi).

**Vuelta 3, ciudades (`sortear-fotos.py 3 8 ciudad`: Bahía Blanca, Trelew, Córdoba, Esquel, La Rioja, Mendoza, Villa María, Escobar):**
- Franja de tierra entre el carril y la banquina asfaltada de la autopista: era el borde gastado de las rutas; en `motorway` no va.
- Troncos cayéndose sobre Av. del Libertador (Mendoza): `arch` los inclinaba 1,6 m; ahora 0,9.
- Taller con escalón y zanja (RN 40 en Esquel): nivelar el lote con el terreno crudo no alcanzó, porque la calle se gradúa después y la cuneta se cava entre los dos (piso 723,96, zanja 723,26, ruta 724,43). Talleres y estaciones van sin cuneta adelante, como los paradores; el taller toma la altura de la calle ya graduada y la entrada es pareja. Medido con `survey/taller-nivel.mjs`: 5 cm como mucho.
- Asfalto urbano y pasto de la foto demasiado claros: `edad` arranca en 0,36 en la ciudad, y lo claro donde WorldCover ve plantas baja a la mitad. En Alta, al llegar la foto aérea la carpeta `coverMat` se quita y se ve el suelo: consultar `suelo-capas.mjs` en la misma calidad que la foto.
- Vereda en el cantero de la autovía de Trelew: `median` no ve la otra mano a más de 30 m y la ortofoto medía vereda en la tierra seca. `sideWalk` no la pone a la izquierda de una `trunk` de mano única sin casas al lado.
- El pasto de Villa María seguía pastel después de corregir el suelo: ahí se ve `coverMat` (los parches `landcover` del mapa base, 11 cm arriba), que iba sin atenuar. `survey/suelo-capas.mjs lat,lon,x,z` dice qué piso queda arriba y de qué color; mirarlo antes de tocar un sombreador.

**Norte y cordillera.** Panoramax no cubre el NOA. Sirven `survey/commons-cerca.py` (Wikimedia Commons con coordenadas: Salta, Purmamarca, Cafayate, Lipán) y `survey/kartaview.py` (San Juan, Neuquén, Uspallata); sólo para mirar.
- Suelo de la puna amarillo arena (171,149,115 contra 126,115,102 de las fotos): `satFoto` 0,4 y paja más gris en puna y altos Andes.
- Alambrados trepando los cerros: no van en laderas de más de 35 % (medido en 24 m) ni en la puna y los altos Andes.
- Calle doble en Jujuy (Salta y Lavalle, -24.182335,-65.303021, 1,4 m entre las dos): se cruzan sin nudo en el mapa y cada una sube a su puente. `enrasar` sólo miraba calles paralelas; ahora iguala también los cruces de menos de 2,5 m. `survey/doble-calle.mjs lat,lon` muestra qué pisos y rampas hay en un punto.
- La carga de San Salvador de Jujuy tardaba 58 s contra 41 s de una copia de hace unos días (PC cargada). `survey/perfil-carga.mjs lat,lon salida.json` da el tiempo por función: los frentes corridos (4,7 s) y los muros de contención (4 s) preguntaban de quién es cada punto antes de lo barato. Ahora se mira primero el desnivel, `Pueblo.dentro` descarta por distancia y los predios van por celda. Ningún resultado cambia.

## Revisión pareja de los autos (`opticas.js`, `models.js`, `survey/revision-autos.mjs`, `survey/autos-livianos.mjs`, 23/12)

Una ficha por auto (los ocho manejables y los doce del tránsito) con las mismas vistas de día, de noche, con freno y guiño y con rayas reflejadas, puntuadas contra una sola lista.
`GPU=1 PUERTO=... node survey/revision-autos.mjs carpeta [nombres|propios|transito]`; `gol-t` es el liviano del tránsito; `moto-wave-t`, una moto. `MODELOS=carpeta` compara otra tanda de glb.

Puntaje, de 1 (roto) a 5 (bien), antes → ahora. En los manejables, normales, huecos, ruedas con la suspensión a -70 mm y a tope, vidrios e interior; en el tránsito, lo mismo menos interior.

| Auto | Manejable | Tránsito | Lo peor que tenía el del tránsito |
|---|---|---|---|
| Colectivo O 405 | - | 1 → 4 | flecos negros en el costado y el techo, frente cortado en diagonal, luces en triángulos, 19 mil triángulos |
| Hilux | 4 → 4 | 1 → 4 | paragolpes cromado hecho triángulos blancos y grises |
| Peugeot 208 | 3 → 4 | 1 → 4 | chapa facetada, astillas blancas |
| Furgón | 4 → 4 | 2 → 4 | ópticas gris parejo, chapa quebrada |
| Taxi, patrullero | - | 2 → 5 | cartel y barra eran cajas lisas que flotaban sobre el techo; sin letras |
| Ka | - | 2 → 4 | sin sectores en las ópticas, pedazos rojos en los antiniebla |
| Gol, Uno, Corolla, 504, R12 | 4 → 4 | 2 → 4 | faros blancos de noche como un cuadrado, freno anaranjado, guiño que pintaba toda la óptica |

Medidas contra la ficha: todos a menos de 7 % de ancho, alto y distancia entre ejes.

- **Los livianos se simplificaban por materiales sueltos y sin mirar las normales.** Cada pedazo se reducía solo, los bordes se abrían y el cromo quedaba en facetas. `survey/autos-livianos.mjs` los
  saca del completo ya pulido, con la carrocería entera de una vez, el error de las normales y del dibujo en la cuenta (`simplifyWithAttributes`) y las normales del completo. Las ruedas van de código.
  `survey/autos.mjs` queda sólo para traer un modelo nuevo: sus `-lod` no se usan más. Orden: `autos.mjs` → `autos-pulir.mjs` → `autos-livianos.mjs`. Ajustes por auto en `LIVIANOS` (`autos-ajustes.mjs`).
  El 208 no bajaba de 7.700 triángulos: tiene islas de textura en toda la chapa y hace falta "Permissive".
- **El reflejo hacía zigzag con la forma bien.** Con triángulos largos y mal repartidos la normal promedio sube y baja de un vértice al otro. `emparejar` (`pulir.mjs`) las empareja a lo largo de la chapa
  sin cruzar pliegues y sin mover vértices: la rueda y los golpes ven la misma chapa (`survey/choques.mjs` da lo mismo antes y después en los ocho).
- **Las ópticas del tránsito, por píxel** (`OPTICA_LEJOS`): taza, lámpara, guiño, marcha y freno en su lugar, con las medidas de `OPTICAS` que ya usaba el propio. Cada modelo tiene sus uniforms
  (`model.opticas`), con el mismo programa; `conO` en 0 deja lo de antes para los camiones. Ojo: el auto que anda va con la trompa a -z y el estacionado a +z, así que adelante y atrás salen de `head` y
  `lamp`, no del signo de z. `cine-autos.js` busca textos de este sombreador: al cambiarlo, correr `cine-autos.test.js`. Costo con un auto llenando la pantalla: 0,08 ms de un cuadro de 32.
- **Colectivo.** El modelo es un frente injertado en otra caja: sus tiras se metían 2,5 m y la atravesaban. Se sacan (`saca`), y sus luces, que eran la textura de triángulos enormes, son rectángulos
  propios (`rotulos.luces`). `zonas` dice qué es chapa o plástico donde la textura miente (también el alerón negro del R12). De 19.211 a 10.900 triángulos.
- **Taxi y patrullero** (`rotulos`, `adornos`): cartel con TAXI prendido de noche, radio en la puerta, barra azul y roja y banda POLICÍA. Todo se apoya en la chapa que haya abajo, porque el techo tiene caída.
- **Motos.** Los modelos no traen guiños, y la Wave y la FZ tampoco luz de freno: `guinosMoto` (motos.js) los agrega y los prende del lado que dobla.
- **Piezas del paragolpes que se prendían con las luces** (R12 y Hilux): con las ópticas medidas, sólo es faro lo que está a la altura de una taza.
- **Conductor y butacas.** Los hombros eran dos bolas y la boca un cajón: ahora caen desde el cuello y terminan dentro de la manga, con cuello de remera, párpados y labios. Las butacas llevan costuras y
  la tela, trama de cerca. Tope de 16 mil triángulos por interior (`interior.test.js`).
- **El taller por dentro** era de colores lisos, como una maqueta. En el sombreador (`taller.js`, sin texturas): juntas y manchas de aceite en el cemento, huellas de goma, bloques en la pared y rincones más oscuros; y
  llantas colgadas y tablero eléctrico en la pared larga. Mirado de día y de noche con `survey/garage-escena.mjs`.
- **La vitrina mostraba los faros propios apagados de noche y el juego no:** con `import(variable)` vite carga otra copia de `models.js`, y `NIGHT` era de la otra. Ahora importa fijo (`autos-modulos.js`).
- **Cómo se comprobó.** `guinos.test.js`, `opticas.test.js`, `ruedas.test.js`, `interior.test.js` (con `AUTOS=carpeta/` prueban modelos sin publicar), y en Caballito el tránsito de día en Alta, de noche en Media y en Ultra.
- **X, mirar atrás, también desde el capó** (la vista de arranque): la cámara pasa a la cola del auto. Antes sólo andaba en la de afuera y en una persecución no se veía quién venía. `survey/mirar-atras.mjs`.
- Copas a 1,5 m sobre la calzada en San Juan (-31.534091,-68.525453): la poda de vereda no valía para los árboles de `forest` > 0,6. Los que dan a una calle llevan `poda` (world.js, `arch`). En la auditoría, el número con signo es la altura sobre la calle, no la distancia al borde.
- `prepare.test.js` se colgaba con la PC cargada (42 min una vez): si `allReady` pasa de 8 ms abre un `MessageChannel`, y en Node un puerto abierto mantiene vivo el proceso. `soon` hace `ref`/`unref` del puerto según haya algo esperando.
- Rosario, costanera (-32.92727,-60.65734): las dos manos de Estanislao López quedaban a 1,9 m con 3 m de cantero (talud en dientes); en la foto están a nivel. El DEM de 30 m mezcla la barranca con la avenida. `atarManos` (relieve.js) ata los nudos de las dos manos si el cantero es de menos de 5 m y el terreno difiere menos de 3,5 m: 14 cm. `survey/corte.mjs lat,lon` imprime el corte de costado.
- `import()` con la ruta escrita adentro: Vite la resuelve al servir aunque lleve `@vite-ignore`, y si no existe tapa el juego con su cartel (pasó con survey/vitrina/propio.js). Va en una variable.
- El frente del cordón salía gris con rayitas verticales en todo el país: es de `roadMat`, que saca el grano de `worldXZ`, y en una cara vertical cada grano se estira de arriba abajo. Ahí usa `enCara` (a lo largo y altura) y tiene su rama de cemento.
- Estaciones ACA de Neuquén y Uspallata: los surtidores no estaban en la calle sino en las sendas internas (`service`), que `despejar` no miraba. En las estimadas ahora cuentan con poco peso. `survey/estacion-de.mjs lat,lon` dice qué toca cada isla.
- Pasto lavado, casi blanco, en la costanera de Rosario: la corrección del pasto pálido usaba sólo la vegetación de WorldCover, que en las ciudades da "construido". Ahora también vale si la foto tiene color de pasto (`pasto`, sombreador del suelo en world.js).
- Jacarandás en flor en Santa Rosa, La Pampa (la foto tiene olmos y pinos): la mezcla venía del conurbano. `helada` (regional.js) pasa jacarandá y tipa a olmo al sur de -36,6 en la costa y de -35 tierra adentro.
- Centro de San Salvador de Jujuy en rampa, con guardarraíles, muros y pasto en las esquinas (-24.182335,-65.303021): el puente de la calle Salta tiene `layer=3` en OSM y cruza sólo el río, pero subía 3 pisos (18,6 m). `layer` es un orden, no una altura: `pisosReales` (rasante.js) le da a cada puente un piso más que lo más alto que cruza (otro puente, o la subida de otro a menos de 110 m). `survey/puentes-de.mjs lat,lon` lista calles, puentes y alturas.

## Clima por región (24/12)

**Qué pasaba.** El tiempo variable salía de una tabla sola para todo el país: en Ushuaia llovía igual que en Posadas, nunca había viento ni nevaba, y una tormenta aparecía de golpe arriba del auto.

**Qué se hizo.**
- `public/clima.json` (96 KB): para 39 lugares, por mes y en seis bloques del día, qué parte del tiempo hubo niebla, tormenta, polvo, nieve, viento fuerte, etc. Lo arma `survey/clima-datos.mjs` con los METAR de 23 aeropuertos (2021 a 2025, Iowa Environmental Mesonet, dominio público) y, donde no hay aeropuerto (la cordillera, la Puna, Achala), con 16 puntos de ERA5 por Open-Meteo (CC BY 4.0; no trae niebla). Nada de esto se pide al jugar.
- `clima-regional.js`: mezcla los seis lugares más cercanos contando el desnivel, e interpola las horas; la temperatura baja 6,5 °C cada 1.000 m. `weather.js` sortea con esos pesos lo que viene (lo raro, algo exagerado: fracción^0,7). Sin la tabla, o con un tiempo elegido en Ajustes o en la dirección, queda todo como antes.
- Tres tiempos nuevos, que también se pueden elegir: **viento fuerte, viento y polvo, nieve**. En Cuyo y el oeste del NOA, el polvo seco del oeste se anuncia como viento zonda.
- **La tormenta se ve venir** (`Weather.asoma`): asoma a 40 km por donde suelen venir, con sus rayos y la cortina de agua (`TORMENTA_GLSL`, en el cielo de main.js); se nubla, cambia el viento, llega a los ~106 s, y después se va para el otro lado. El trueno sale recién con la tormenta a menos de 11 km.
- `clima-vista.js`: tierra y pajitas al ras del piso, copos, nieve en el asfalto y espejismo (sólo mirando casi rasante, con calor, sol alto, piso seco). Mientras nieva, la línea de nieve de la montaña (`nieveUniforms.nieveL`) baja hasta el auto y después vuelve.
- **Lo que se siente** (`clima.js`): con nieve en el piso las cubiertas agarran 44 % menos (`conNieve`); el viento empuja por `p.push` con tope de 0,45 m/s² y nada parado. Lo mojado y la niebla ya estaban.
- Ajustes > Mundo > **Mes** (por defecto, el de hoy). Al lado de la hora, el tiempo y la temperatura.

**Trampas.**
- Las sierras pintadas y el relieve lejano de `horizon.js` tienen un techo de bruma pensado para el aire limpio: con polvo, nieve o niebla asomaban azules y nítidos detrás de la cortina. Ahora el techo se va con la densidad, como ya hacía `lod.js`.
- Los cúmulos nuevos del cielo de Alta no miraban la niebla. `light.clouds` negativo (rain.js) los apaga; el que lo lea para otra cosa tiene que cortarlo en cero (`agua-vista.js`).
- Lo que vuela con el viento se corre sumando `soplo · dt`; con `viento · tiempo`, cada cambio de racha lo mandaba a otro lado.
- Lo que se agrega después de `colorspace_fragment` tiene que pasar por `linearToOutputTexel`: Baja dibuja derecho a la pantalla y la bruma de las sierras salía gris oscura en plena nevada. En Alta no se notaba.
- La tormenta va después de mezclar la bruma del horizonte: antes la bruma tapaba la cortina de agua.

**Cómo se comprobó.** `clima-regional.test.js` (cada región tiene lo suyo, sin saltos en el tiempo ni al moverse, la tormenta entera, el empuje). `survey/clima-manejo.mjs`: sin tocar nada, 3 s de viento de costado a 90 km/h corren el auto 0,15 a 0,21 m; de 80 a 0, 28 m en seco y 45 con nieve. `survey/clima-vistas.mjs` (siete regiones en Alta, tres en Ultra y tres en Baja), `survey/clima-transicion.mjs` (una tormenta de punta a punta) y `survey/clima-costo.mjs` (ms de cada efecto): la tormenta en el horizonte, 0,5 a 1 ms en Alta y 0,8 en Baja; los demás no se distinguen del ruido, que con otros agentes usando la placa fue de 1 a 2 ms (hay que repetirlo con la placa libre). En el procesador, 0,007 ms por cuadro.

## Viajes sugeridos (24/12)

Menú > **Viajes**: doce recorridos reales, con paradas para mirar. Se arranca en cualquiera, se deja y se retoma. Sin puntajes, tiempos ni premios.

- `viajes.js`: la lista (textos cortos, sólo lo comprobable), el trazado y la guía. `viajes-panel.js`: la solapa, que comparte el mapa del menú, y el cartel de cada parada.
- **El trazado sale de las calles del juego**: `survey/viajes-armar.mjs` arma el grafo de `city.js` con las mismas teselas y busca el camino con `camino.js`, así que respeta las manos. Escribe `public/viajes/<id>.json`. Al agregar un viaje o una parada hay que correrlo; `pasa` obliga a ir por un lugar (sin eso, Posadas–Iguazú se iba por adentro, a 20 km de San Ignacio).
- **La guía es el GPS de siempre** con una meta que se corre: hasta 1,5 km adelante sobre el trazado, dentro de lo cargado, y se cambia cuando quedan 450 m. Con la meta al final, el GPS elegía otro camino. Si al grafo le falta un pedazo, dibuja el trazado (`goal.linea`).
- Marcar otro destino, o irse a más de 6 km, lo pausa sin perderlo (`localStorage.viaje`).

**Lo que hubo que arreglar para que las rutas fueran seguidas.**
- La 40 estaba cortada al sur de Epuyén: las dos teselas la dejan a 2,1 m en el borde y el grafo unía hasta 1,3. Ahora, 2,6 (`Graph.node`). Eso hizo aparecer un error que ya estaba: un tramo con las dos puntas en el mismo nudo reventaba al descargar la tesela.
- Los túneles cortos de montaña no se dibujaban y la RN 7 desaparecía 20 a 435 m, muchas veces. `tuneles.js` los hace a cielo abierto si son de ruta, de menos de 460 m y no los cruza nada (en el juego, los dos tramos peores de la RN 7 quedaron con calle seguida y 8 y 9 % de pendiente).
- En las horquillas de la Cuesta del Obispo el GPS decía "Pegá la vuelta" (`maniobras`).

**Cómo se comprobó.** `survey/viajes-revisar.mjs` recorre los doce cada 15 m, en node, con sólo las teselas que tendría cargadas el juego: hay calle a menos de 12 m, va a favor de la mano, el GPS nunca manda contramano y cada parada se anuncia una vez y en orden. En los 12 no hay un solo paso con el GPS de contramano; donde marca `sinCalle` son los primeros metros de algunas plazas y los túneles que dibuja `tuneles.js` (la herramienta lee las teselas crudas). `viajes.test.js`. En el juego, `survey/viajes-vistas.mjs`: la solapa en cuatro tamaños de pantalla, un arranque desde una parada y la llegada a otra.
- Tierra sobre media RN 40 en los Siete Lagos (-40.61101,-71.67761): el acceso a un mirador corre pegado a la ruta, y la tierra se dibuja a la misma altura y después que el asfalto. `libreDeAsfalto` (surface.js) la recorta de costado contra las calzadas asfaltadas que van a la par (las que cruzan, no).
- Trama de tela en la panza de la tormenta: era la grilla del ruido, derecha. `tormentaEn` (clima-vista.js) lo gira y lo tuerce antes de sumarlo.
- Liniers: la calle Barragán quedaba a la misma altura que la autopista Perito Moreno, que le pasa por arriba. OSM marca las bajadas como puente hasta la esquina y el nudo pedía 6,2 m. `alPiso` (rasante.js) deja en el suelo los nudos del medio de una calle común donde sólo llegan ramas en puente, si la rama no cruza nada en los últimos 60 m.
- Debajo de esa tierra quedaba una lengua de pasto en el medio de la RN 40: el manto del bosque iba a 4 cm del asfalto y en una lomita, con la calzada en tramos rectos de 6 m, lo atravesaba. `hundirEnCalles` (manto.js) lo pega al suelo donde pasa una calle.
- La trama cuadriculada de las nubes de lluvia no era la tormenta: la máscara promediaba cinco puntos en cruz y cada nubecita del HDR salía repetida en cruz (primero le eché la culpa a los píxeles agrandados; `survey/leer-hdr.py` mostró que la imagen no la tiene). Ahora lee un mip borroso con una B-spline (`domo`, cielo de main.js), y sólo con cielo cubierto.
- Copas flotando lejos en la RP 11 (-36.73473,-56.70293): de lejos los árboles eran sólo la copa. La figura lejana (`card`, foliage.js) lleva una tira de tronco que baja hasta enterrarse: dos triángulos más por plano y ninguna llamada de dibujo.
- Vuelta 5 (Bahía Blanca, Rosario, Córdoba, La Plata contra fotos): los estacionados parecían flotar y bajo el 504 asomaba un rectángulo negro. Medido con `survey/estacionados-piso.mjs`, estaban apoyados a 1 mm: era la sombra de contacto, una losa opaca pintada en la calle. Ahora es una mancha difusa (`sombraDe`, models.js) que usa las matrices de la malla de cerca: va con el auto si lo chocan y se va con el nivel de detalle.
- Choques, después de entregar el agente: en city.js el vuelco del tránsito se sumaba dos veces por cuadro (`tumble` y `drive`) y `separate` no miraba los acoplados. La hoja del agente mostraba al Ka sin ruedas: era su copia vieja de models.js con los .glb nuevos (`public` es un enlace al vivo); `survey/ruedas-flota.mjs` mide las ruedas de toda la flota y están las cuatro en todos.

## Alturas medidas de la Ciudad de Buenos Aires

- Qué pasaba: en la Av. Santa Fe de Palermo, donde hay torres de 12 pisos, salían casas de uno y dos. Los contornos (GBA, OSM) no traen una altura confiable en la Capital.
- Qué se hizo: el Tejido urbano del GCBA (1,39 millones de volúmenes por fotogrametría, CC-BY 2.5 AR) en una grilla de 2,5 m, 4,9 MB en 147 teselas (`survey/tejido-urbano.py` → `public/tejido`). `tejido.js` baja las de alrededor y le pone a cada planta la altura de la mayor parte; si un contorno junta casa y torre, lo parte `splitMerged` y cada lote toma la suya.
- Comprobado en pantalla en Palermo, Belgrano, Caballito, Recoleta, Once, Flores, Villa Crespo y Devoto (que sigue bajo); prueba en `tejido.test.js`. Costo (Alta, `?tejido=0` contra lo normal, seis vueltas alternadas con los dos juegos abiertos): Belgrano 94,9 y 87,3 ms, Recoleta 99,0 y 101,9; la diferencia es menor que el ruido entre vueltas.
- Árboles de vereda: contra las fotos de ciudad de las vueltas 4 y 5 las copas ocupaban 13 % de la vista y en la realidad 19 (`survey/segcomparar.mjs`, ahora acepta rutas). Los de bulevar y plaza son añosos, los canteros de más de 8,5 m llevan dos filas alternadas y en la vereda la edad cambia por cuadra.
- Calles sin vereda en plena ciudad (Yerbal, en Caballito; Rondeau y Paraguay, en Córdoba): `rasante.js` alisa los baches del relieve y marcaba esas calles como calzada en alto. Ahora llevan `lisa` y `sideWalk` las trata como calles comunes. Se cuentan con `survey/calles-corregidas.mjs`.

## Memoria al viajar y medir de a dos

- Qué pasaba: `cuadras-fps.mjs` abría dos juegos en un mismo navegador y las páginas se caían en la Capital. Con un navegador por juego no volvió a pasar. Una captura suelta de Córdoba también se cayó una vez y al repetirla anduvo: causa sin confirmar.
- Falsa alarma: `viajar-memoria.mjs` mostraba que la memoria crecía en cada viaje. La retenía la prueba: `waitForFunction` guarda lo que devuelve la función, y devolvía una tesela (con el mundo entero). En las pruebas devolver siempre un booleano (`!!`). Corregida, siete viajes seguidos en Alta quedan entre 611 y 1009 MB de JS y el proceso termina en 2550 MB.
- Herramientas: `caida.mjs` (¿se cae?), `viajar-memoria.mjs`, `fuga.mjs` (qué retiene un objeto, desde la foto del heap), `quien-pesa.mjs` (triángulos y dibujos por material) y `quien-tarda.mjs` (apaga un grupo por vez; con tres vueltas el ruido es de varios ms, sirve sólo para diferencias grandes).

## Edificios grandes: qué son y qué paredes van ciegas

- Qué pasaba: toda planta de más de 4000 m² era un hipermercado de paneles lisos (un paredón de 13 m sobre el Bv. Gálvez, en Santa Fe). Y toda pared de un edificio de cuatro pisos o más que no diera a la calle era medianera ciega: un hospital en su parque, en Avellaneda, era un bloque sin ventanas.
- Qué se hizo: `survey/grandes-osm.py` saca del extracto de OSM el uso de 19.525 plantas de más de 1500 m² (etiqueta, predio o comercio adentro) → `public/grandes.json` (138 KB) y `usos.js` lo aplica: institución y viviendas con pisos y ventanas, galpón, o caja lisa sólo en los comercios. Para las 11.891 sin dato queda la regla: en zona densa, si más del 22 % del contorno está sobre la vereda (`sobreVereda`, suburb.js), no es un hipermercado, que se retira de la calle.
- `Neighborhood.pegada`: una pared va ciega sólo si tiene otro edificio a menos de 3 m; si no, es contrafrente con ventanas. No ve los edificios de la tesela de al lado: en ese borde puede salir una medianera con ventanas.
- Comprobado en pantalla en Santa Fe, Avellaneda, el Coto de Constitución, Córdoba y Belgrano; pruebas en `usos.test.js`. `survey/edificio-en.mjs lat,lon` lista los edificios de un lugar con todos sus datos. El centro armado aparte (`district.js`) no usa la tabla.

## Trama en las barandas (sombra propia en caras dobles)

- Qué pasaba: la baranda de los puentes de Mendoza salía rayada con el sol rasante. El corrimiento contra la sombra propia va por la normal del vértice, y en una cara doble vista de atrás esa normal apunta hacia adentro.
- Qué se hizo: en `post.js` (`PASO_SOL`), con `DOUBLE_SIDED` se compara con la normal de la cara que se ve y se da vuelta si es opuesta. El follaje, con normales propias, queda afuera por el umbral de -0,5. Visto limpio en Alta y Ultra.

## Rutas áridas y azul del cielo (24/12/2026, vuelta 7 contra fotos)

- **Banquina de pasto en la estepa y el monte.** Las fotos de la RN 25, la RN 40 y la RN 143 la muestran toda de piedra; el sombreador de
  calle le ponía yuyo a manchones en todo el país. Ahora los biomas con `pedregullo` prenden `ripioK` (`daylight.js`, `setRegion`) y la
  banquina es de ripio. Hecho con celdas parecía adoquín: sale de la textura del asfalto a dos escalas giradas. `info` de `campo.js` no
  pasaba `pedregullo`, y por eso el primer intento no se veía.
- **Franja oliva pegada al asfalto.** Era el color fijo de `bordeGastado`; toma el `pedregullo` del bioma.
- **Arbustos como arbolitos.** En los biomas con `tupido` las matas son más anchas y bajas, tiran al pardo y se cierran contra la ruta.
- **Sierras lavadas.** `aire` de MONTE y ESTEPA, de 0,6 a 0,42.
- **Cielo celeste chillón.** Arriba daba 62,140,229 donde las fotos despejadas dan cerca de 61,106,161. Se corrige sólo de día y sin nubes:
  la primera versión teñía de rosa el cielo de lluvia. Mirado despejado, nublado, con lluvia, con niebla, de noche y a las 7:30.
- **Caídas de Chromium en las capturas.** Dos sin explicar, que no se repitieron en catorce cargas. `capturas.mjs` y `caida.mjs` ahora
  imprimen el código de la caída. `survey/capas-en.mjs lat,lon metros...` lista las capas de suelo a cada distancia del eje.

## Motos y camiones de cerca (24/12/2026)

- **Motos facetadas, sin horquilla, con ruedas de ocho lados y "ruedas sueltas".** El juego cargaba sólo los `-lod.glb`: 2.500 triángulos para todo, y las ruedas del modelo se
  llevaban un tercio. Se cargan los completos y la reducción se hace al cargar (`aligerar`, `motos-taller.js`), sin las ruedas, que van armadas por código (cubierta redonda, llanta, rayos o
  aletas, disco perforado). Tres niveles: entera a menos de 11 m (10 a 13 mil triángulos), la de siempre (3.600) y la de lejos (unos 900). Los `-lod.glb` de `public/motos` sólo los usa
  `motos-preparar.mjs`.
- **Colores raros.** La textura pintaba de blanco o del color de la moto el motor, el asiento, los puños, el escape y la campana; `taller` los corrige por zona. La Cub venía con el
  manubrio girado unos 27° y parada en el caballete: `endereza` y `gira` la dejan derecha y apoyada (y el `seat` del piloto se corrió para que las manos caigan en los puños). El scooter flotaba 6 cm.
- **Motos en el medio de la calle (Escobar, -34.34869,-58.79620).** Medidas las estacionadas contra el eje de todas las calles en Escobar (dos puntos) y Moreno, 835 motos: ninguna a más de
  1,3 m del cordón. No había un error de lugar; la "rueda suelta" era la moto rota de arriba. Las que quedan cerca del centro son del tránsito.
- **Camiones con cara de caja.** `cabinas.js` arma seis cabinas (sueca, recta, italiana, angulosa, media y trompudo) con esquinas curvas, goma en el parabrisas, parrilla hundida con varillas, faros
  con taza y lente, gálibo, escalones y espejos con brazos; las piezas comunes están en `camion-piezas.js` (llantas con diez tuercas, bandas reflectivas, óptica de atrás). Nuevos: sider,
  reparto trompudo y acoplado con trompudo.
- **Códigos de `head` en los camiones** (`conO` = -1, `CAMION` en `opticas.js`): 1 faro, -1 guiño, -0,5 gálibo ámbar, -0,25 reflectivo; `lamp` 0,5 es gálibo rojo. La mugre sale del sombreador.
- **Ruedas que giran y doblan** en todo el tránsito: atributo `eje` por vértice (centro y tipo) y `brake` de cuatro valores por instancia (luces, metros, ángulo, escondida); `RODAR` en
  `models.js`. Con `eje` el material llega justo a los 16 atributos de WebGL: **no entra ninguno más**. `rotateY` de la geometría no gira `eje` (es un dato): `giraEje` en `fleet.js`.
- **La malla de cerca** (`fleet.js`, `afina`): a menos de 24 m un camión (16 una moto) se dibuja entero en otra malla; la de siempre sigue haciendo la sombra y es la que leen `choques.js` y las balizas.
  Quien esconda una instancia tiene que llamar a `oculta`: si no, la de cerca queda encima de la chocada.
  Recién agregada, `Arrivals` (prepare.js) la esconde hasta que compila: `afina` deja la de siempre mientras tanto. Sin eso, el primer camión que se acercaba desaparecía 0,16 s en Ultra
  (`survey/parpadeo-camion.mjs` lo mide cuadro a cuadro).
- **O 405.** El panel del chofer era un cuadrado blanco encima de la primera ventanilla, que está entera debajo: `recorta` lo corta.
- **Costo** (Córdoba y Talcahuano, Alta, 4 camiones y 3 motos a la vista): 1,91 a 1,92 millones de triángulos antes, 1,92 a 1,94 sin la malla de cerca y 1,98 a 2,00 con ella; 2 dibujos más. En ms la diferencia no se
  distingue del ruido con la placa compartida. `loadMotos` tarda alrededor de 1 s más (0,5 a 1,0 s antes, 1,5 a 2,2 s ahora, con la PC ocupada) y baja unos 5 MB más.
- **Comprobado:** `ruedas-transito.test.js`, `trucks.test.js`; vitrina de cada moto y camión de frente, costado y atrás; en la calle a 5, 15 y 40 m en Alta de día, y de cerca en Ultra de día y de noche; choques contra semi, camión, moto y colectivo.

## Pasos a nivel y ruido del suelo (24/12/2026)

- **Parches de bordes rectos en el suelo** (estepa de Bariloche, y facetas en los caminos de tierra). Salían iguales en Alta y Ultra, a otra
  hora y con el suelo solo (`survey/apagar.mjs` apaga cosas de a una; `survey/pixel-suelo.mjs` dice qué hay en un píxel). `groundHash` y
  `roadHash` usaban `sin()*43758`: la misma esquina daba otro valor según cómo hiciera la cuenta la placa desde cada celda (en una simulación,
  24 % de las esquinas a 300 m del origen y 60 % a 20 km). Ahora no usan seno.
- **Vía cortada contra la calle.** El balasto, los durmientes y el riel levantado llegaban hasta el asfalto por encima de la vereda y el
  cordón. `rail.js` separa calzada, vereda (3,1 m, losa con el riel al ras) y vía abierta, con el corte justo en el borde; los rieles se
  inclinan con el terreno. Hay 14.377 cruces de calle con vía en el país. No usar `sideWalk` ahí: sus datos todavía no existen y la tesela no carga.
- **Reja de un lote cruzando la vía:** `barrio.js` pregunta `pasaTren`.
- **Señales sin tren:** cerca de la mitad de los 24.216 pasos a nivel de OSM son de ramales en desuso, abandonados o levantados, que el mapa base
  no trae. La cruz, la X y la línea de detención van sólo con una vía dibujada a menos de 10 m.
- Comprobado con `rail.test.js` y a la vista en Escobar y en los de `survey/pasos-nivel.py semilla cuantos`, que sortea cruces del extracto.
- **Asfalto que sigue como tierra** (salidas de pueblo). Una avenida de 10 m terminaba en un borde recto y del medio salía, en punta, un camino
  de 6 m. Dos causas: la tierra entraba con su ancho (`bocina.js` la ensancha y la cierra en 12 m, sólo si el asfalto sigue de frente) y
  `asfaltoAlLado` contaba como calzada paralela al mismo asfalto que sigue de frente y le recortaba la punta (`surface.js`, `sigueDeFrente`).
  Mirado en -32.26977,-61.90061 desde los dos lados; `bocina.test.js`.
- **Bolsas de basura flotando** (La Rioja, vuelta 8). El canasto tenía caño y rejilla en el código, pero `Geo.bar` (villa.js) daba grosor cero a toda
  barra vertical: no se dibujaba ningún caño parado hecho con ella. `villa-barra.test.js`. No lo volví a ver en pantalla.
- **Contenedor de residuos** (barrio.js): era un cajón liso; ahora se angosta abajo, con tapa a dos aguas, nervaduras, ruedas y bandas reflectivas.

## Entrada y variedad de los talleres (`rampa.js`, `taller-nombre.js`, 24/12)

- **El auto bajo golpeaba al entrar.** El cordón y la vereda (15 cm) seguían de largo frente al taller: se subían de golpe 15 a 19 cm y se bajaban otra
  vez al lote. Además el terreno del lote quedaba 20 a 30 cm por debajo del piso dibujado, y el auto con él. Ahora la vereda se corta
  (`cortarVereda`), una rampa de 14 m va del asfalto al piso (`rampaTaller`) con sus aletas a los costados, y el piso del lote se pisa a la altura en
  que se ve (`tile.ground`). Frente a las estaciones la vereda baja a 3 cm. `rampa.test.js` recorre la entrada cada 5 cm, en llano y con la calle en
  subida: ningún salto pasa de 2 cm. En el juego: `survey/taller-entrada.mjs` (con `FOTOS=carpeta`, además una vista de cada taller).
- **Trampa:** en `sites` hay marcas con `taller: true` que no son talleres (peajes, pueblos, autódromos: reservan lugar). El taller de verdad es
  `instanceof Forecourt`; sin ese filtro la tesela no cargaba.
- **Todos eran el mismo galpón.** Cada uno tiene ahora ficha propia (nombre, dos rubros, paleta, techo plano / con parapeto / a dos aguas / curvo, tanque
  de agua, persiana pintada y lo que hay en la puerta). Sale de la tesela (`semilla`) y no de la posición, que cambia según dónde se aparece. El interior y las
  bocas no cambian porque la escena de entrada depende de ellos. Edificios compartidos por combinación; los carteles, una textura de 1024 × 256 por
  taller que se suelta con su tesela (`userData.local`).

## Metrobús y carriles exclusivos (`bus.js`, `bus-vista.js`, `bus-transito.js`, `public/bus/`, 24/12)

**Qué pasaba.** En OSM hay 184 km de calzadas exclusivas para colectivos (`highway=busway`, o `service` con `bus=designated`) y 96 km de carriles pintados (`bus:lanes`, `busway=lane`). En el juego las primeras eran calles `service` grises de 5 m,
vacías, metidas a veces abajo de la avenida; las `busway` no salían (la clase no estaba en `WIDTHS`), y de los pintados no había nada.

**Datos.** `survey/bus-datos.py` lee el extracto nacional y deja un JSON por tesela z11 en `public/bus/` (50 archivos, 160 KB): calzadas exclusivas con su piso, mano, carriles y nombre; carriles pintados con una máscara (bit 0, el de más a la derecha), y 613
estaciones con nombre, corredor, rumbo, largo, ancho y si tienen refugio. Las dársenas de las terminales no entran. `indice.json` evita pedir las que no hay. `?bus=0` lo apaga.

**Una sola medida manda: `libre`.** `BusTesela.medir` recorre cada corredor cada 2 m y anota, de cada lado, cuántos metros hay hasta la calzada siguiente y cuál es, y si ahí hay una bocacalle o una senda. Con eso se elige qué va, y por eso sirve igual en el
medio de la avenida, al costado, angosto o en curva:

| Al lado | Qué se dibuja |
|---|---|
| la otra mano del corredor, pegada | doble amarilla |
| la avenida a menos de 32 cm | separadores amarillos redondeados, adentro del carril exclusivo |
| hasta 4 m | isleta de hormigón con el cordón amarillo |
| más (pasto, plazoleta) | cordón amarillo |
| en un viaducto (la 25 de Mayo) | sólo las rayas: las defensas las pone el puente |
| bocacalle, senda o empalme | nada (y la senda se pinta sobre el corredor) |

- **Anchos** (`marcarBus`, `angostarJuntoAlBus`): 3,6 m por carril, 7 m con dos. La avenida que por sus carriles salía más ancha que el lugar que hay se angosta pareja en toda la calle (la mediana de lo que falta, hasta 2,7 m por carril).
- **Piso**: el de OSM; sin dato, hormigón.
- **Huecos** (`rellenar`): los pedazos cortos que el mapa base no trae se completan con la línea de OSM; los que van por un puente, no.
- **Estaciones** (`ubicar`, `estacion`): el andén se corre al tramo libre más cercano y toma el ancho que hay; con menos de 1,75 m no hay estación (`sinLugar`). Refugio de pórticos cada 4 m con el techo en voladizo hacia el carril; en la 9 de Julio, negro y en V;
  en Cabildo y el Bajo, cielorraso verde. Los nombres van en un atlas por tesela (`bus-vista.js`). De noche se prenden las tiras del techo y lo de abajo se ilumina en el sombreador (`techado`): son cientos y no entran como luces de la escena.
- `overlaps` consulta los andenes (`pisa`): por eso ni árboles ni postes ni autos estacionados caen encima. Se suben como una vereda (`Ground`) y el fondo es sólido (`obstacles`, `hit`).

**Colectivos** (`bus-transito.js`). Los manejan los conductores de city.js por un grafo aparte: el de los autos no tiene las exclusivas, así que ni el tránsito, ni el GPS, ni la policía las eligen. Las calles que cruzan entran a ese grafo cortadas (`shut`),
sólo para que exista la esquina; el semáforo es el del propio tramo o el de la avenida de al lado. Paran en cada estación, y donde termina el corredor salen a la calle común y son un colectivo más. Van aparte del cupo del tránsito: 6, 4 o 2 según el perfil.
La gente que espera sale de la misma cantidad de siempre (gente.js).

**Trampas.**
- La estación se miraba sólo en el tramo actual: el colectivo la descubría a 20 m y seguía de largo. `paradas` mira 150 m del recorrido.
- Las cabezas de cantero (`noses`, world.js) rellenaban con pasto todo el hueco entre las dos manos de la avenida, también por arriba del corredor (Santa Fe): ahora preguntan con `bus.entre`.
- Las paradas del mapa base (`bus_stop`) plantaban su poste en el andén o en el carril: las del corredor ya no (`bus.parada`).
- El Metrobús no cuenta para `gated`: tan `private` como un country, armaba un barrio cerrado alrededor.

- El terreno entre las dos manos sigue al relieve crudo: en La Matanza asomaba una loma de medio metro por el medio del andén. `suelo` (bus.js, por `relief.playas`) lo baja al nivel del carril, y sólo en la malla que se dibuja (`relief.abierto`) también
  debajo del borde de la avenida de al lado: bajarlo en `at` hundía la avenida. El desnivel que queda lo cierran la isleta (en talud) y un murito detrás del andén.
- `public` no se mira: al volver a correr el extractor hay que borrar los JSON de teselas que ya no estén en `indice.json`.

**Cómo se comprobó.** `bus.test.js` (ocho pruebas: con huecos de 7,5 a 16 m nada asoma sobre la calzada de los autos, desniveles de ±60 cm, bocacalles, huecos del mapa) y `bus-transito.test.js` (4 minutos simulados: van por su carril, paran, esperan el rojo, salen a la
avenida, y ningún auto entra; el grafo de los autos no tiene ninguna exclusiva). En el juego, `survey/bus.mjs` (capturas y qué armó cada tesela): Juan B. Justo, 9 de Julio, Cabildo, San Martín, del Bajo, 25 de Mayo, La Matanza, Ruta 8, Quilmes, Santa Fe y Mendoza;
pintados, en Posadas, Rosario y Córdoba. `survey/auditoria.mjs` en doce zonas. `survey/bus-andar.mjs` recorre el corredor mirando que nadie se trabe. Costo, con `survey/bus-costo.mjs` (prendido y apagado intercalados): en diferencias de a pares, menos de 1 ms (Cabildo +0,7 en Baja y +0,8 en Alta; 9 de Julio +0,7 y +0,8 en Alta), con los cuartos de -2 a +3 ms porque la PC estaba cargada: el costo exacto queda dentro del ruido. Entre 5 y 8 % más de llamadas en Alta y 2 a 4 % más de triángulos. En unas 6.700 muestras, ningún auto común en el carril.
- **Semáforos, columnas de luz y autos estacionados en la rampa**: ninguno sabía del taller. `enEntrada` (rampa.js) los saca de ahí, y a los estacionados
  también del frente de las estaciones.
- **La persiana pintada salía dentada** con `alphaTest` 0,5: va con transparencia.
- Pendiente: en varias estaciones el terreno del playón queda 10 a 20 cm por debajo de la calle (la del taller ya no); una Axion de Lanús, 45 cm.

## Hormigón donde nadie lo cargó (`survey/osm-piso.py`, 24/12)

La mitad de las calles de barrio del país (327 mil de 655 mil) no tiene el piso en OSM y salía toda de asfalto, aunque en Resistencia el 89 % de lo
etiquetado es hormigón (en La Rioja y Santa Rosa, 0 %). Una calle sin dato copia ahora a las 5 etiquetadas más cercanas (4 de hormigón, a menos de 400 m).
`survey/piso-vecinos.py` esconde etiquetas conocidas para medirlo: acierta el 84 % de lo que marca y el error total baja de 39 a 20 %. Pasan 13.249
calles, sobre todo en Resistencia, el conurbano, Tolhuin y Esquel. Se calcula con todo el país y se guarda en `public/osm` (clave `we`): en vivo salía
sesgado, porque ahí el asfalto etiquetado sólo viene en las avenidas. Hay que volver a correrlo después de `osm-detalles.py`.

## Tuneo estético y animaciones del taller (`estetica.js`, `pintura.js`, `piezas.js`, `molde.js`, `llantas.js`, `vestidor.js`, `taller-estetica.js`, 24/12)
- **Qué pasaba.** Del auto se podía cambiar el color, la altura y un alerón que no se dibujaba. En el taller cada cambio era una sacudida del auto parado, y la entrada, dos planos.
- **Cómo está armado.** `estetica.js` (sin three.js) dice qué se puede elegir y lo guarda por modelo en `localStorage` (`estetica:gol`), con el color; lo que venga roto o de otra versión
  se limpia. `vestidor.js` se lo pone al auto y rehace sólo lo que cambió. `taller-estetica.js` lo muestra con las filas de `ui.js`. **No toca la física**: caída y trocha son dibujo.
- **La pintura es del auto propio y al tránsito no le llega.** `chapaPropia` envuelve el material del modelo con otra clave de programa. Todo (acabado, dos tonos, vinilos, patente, polarizado,
  ahumado, luz baja) son uniforms de ese mismo programa: cambiar no compila nada.
- **Los vinilos siguen pegados con la chapa abollada.** Salen de un atributo `reposo` (la posición de la chapa sana), no de la posición de ahora. La lámina es una sola textura con los dos costados,
  lo de arriba y la patente. Las derivadas se calculan de la posición, no de la coordenada de textura: donde cambia de cara salía una raya.
- **Las piezas se miden sobre cada auto.** `molde.js` saca de la malla sana el contorno del paragolpes, el zócalo, el borde del techo o del baúl y la caja de la Hilux, y `piezas.js` las arma encima.
  Trampa: el contorno de abajo se metía en el pasarruedas; ahora se recorta ahí. Se deforman y se sueltan con la chapa de la que están agarradas (`userData.de`, `chapa.js`).
- **Las ruedas no salen de la chapa.** `Holgura` (ruedas.js) mide el pasarruedas con la caída y la trocha puestas. Son unos 250 ms: con el auto a la vista se reparten de a 5 ms por cuadro
  (`adelanta`) y mientras tanto vale la medida anterior.
- **Ópticas ahumadas:** oscurecen el acrílico y no la luz. Las de atrás son otro material (`ahumable`); con sólo bajar el color del rojo, los guiños y la marcha atrás quedaban sin tocar.
- **La escena.** Entrar son tres planos (de atrás afuera, a ras del piso con el auto que se viene encima, y el que gira adentro); salir, dos y la cámara del juego. El cabeceo va sobre un resorte: al
  parar se pasa y se asienta. La persiana arranca y frena de a poco y al cerrar rebota. Los tubos titilan al prender.
- **Los cambios.** Cada clave tiene su gesto (`GESTO_DE`): con las llantas el auto sube, las cuatro ruedas salen de la maza, bajan, ruedan para la cola y vuelven las nuevas; la pieza llega volando y
  encaja; la pintura y el vinilo barren de la trompa a la cola; los vidrios se oscurecen de a poco. Lo elegido se guarda enseguida; lo que se ve cambia con el evento `cambia`. **X** lo termina.
- **Cómo se comprobó.** `estetica.test.js`, `garage-escena.test.js`; `survey/propio.mjs` (vitrina del auto propio, anda sin GPU) y `survey/molde.mjs` para mirar cada pieza en cada auto, chocado, a -70 mm y de
  noche; `survey/garage-escena.mjs` con los casos `completa`, `tuneo` y `pantalla` en el juego. De paso propio, el primer cambio cuesta hasta 25 ms (llantas) y ninguno
  compiló un sombreador; el primer vinilo costaba 97 ms y quedó en 7 midiendo la chapa de a poco al abrir el panel (`mide`). Los cuadros de 100 a 400 ms que quedan salen también sin tocar nada:
  es la ciudad que se sigue armando alrededor, medido con otras pruebas usando la GPU a la vez. Con la placa más libre, el furgón adentro y al salir no pasó de 50 ms.
- **Una mancha de aceite que parecía sombra.** En `taller.js` hay una en (-2,75; -2,9), justo al lado de la rueda trasera derecha: hace que el auto parezca flotar. Está apoyado.
- **Aproximado.** Con la llanta de fábrica el caliper casi no se ve (la taza lo tapa). El capó sigue sin abrirse.

## Interfaz: de página web a juego (`style.css`, `ui.js`, `avisos.js`, `menu.js`, `rally-panel.js`, `vitrina.js`, 24/12)

- **Qué pasaba.** Escape abría el mapa con ocho pestañas; Garaje, Taller, Ajustes y Rally eran formularios con los selectores del navegador; el verde lima estaba en todo; los
  mensajes se pisaban (uno nuevo borraba al anterior aunque fuera más importante) y la carga era un cartelito sobre negro con el velocímetro ya encima.
- **Un sistema.** Todo sale de las variables de arriba de `style.css`: seis tamaños de letra, espacios de a 4, tres tiempos y una curva. El lima significa una sola cosa, **dónde
  estás**: el cursor en el menú y, en el mapa, vos y tu camino. Bien, mal, alerta, peligro y policía tienen su color. La letra es Archivo, de Omnibus-Type (Buenos Aires), OFL 1.1,
  servida de `public/fuente/` recortada al latino con cifras parejas (73 KB); está en Créditos. Todo crece con el alto de la pantalla.
- **Pausa** (Escape o Start): seguir, volver a la calle, terminar la persecución o abandonar el tramo si los hay, foto, y las pantallas con su estado al lado (la ruta marcada,
  el auto, el taller más cercano con su nombre). Escape vuelve a Pausa si se vino de ahí y si no, cierra. M, O, G, E y los parámetros de la dirección siguen igual.
- **Un cursor para teclado, mouse y joystick** (`Cursor`): se mueve por la posición de las cosas en pantalla; las teclas de ayuda cambian según lo último que se usó. Con el
  joystick, Start es Pausa, Back el mapa (antes Start) y la cruceta para arriba hace lo de la E.
- **Selectores con flechas y deslizadores sobre los controles nativos** (`vestir`): el `<select>` queda escondido y sincronizado, así main.js sigue leyendo `value` y `onchange`.
- **Fichas con antes y después:** en Garaje, el auto en el cursor contra el tuyo; en Taller, contra cómo entró.
- **Mensajes: una cola** (`avisos.js`) con lugar fijo y seis tipos con prioridad (peligro, policía, auto, ruta, viaje, juego). El que interrumpe pasa; el que recién había salido vuelve
  después. Se revisaron los textos: "Qué pasó · Qué hacer". Se sacó el puntaje "DERRAPE +N": al terminar uno de más de 40 m dice cuánto fue.
- **El tablero muestra lo que importa:** la hora y la máxima aparecen al cambiar (la máxima queda si te pasás), el motor sólo golpeado, la nafta sólo si se gasta, las teclas básicas
  sólo la primera vez, los botones al mover el mouse. Las atribuciones del mapa quedan siempre.
- **Carga:** la pantalla está en el HTML desde el primer cuadro y la entrada por satélite sale de atrás del cartel, sin demora agregada. Sin satélite (`vuelo=0`) es la misma pantalla. Si
  el primer lugar no carga, ofrece reintentar o elegir otro.
- **La cámara del garaje** (`vitrina.js`) gira sólo por donde ningún auto estacionado ni del tránsito tapa el propio.
- **Trampas.** (1) Poner el mismo `textContent` también rehace el nodo: el tablero se escribe con `pon`, `clase`, `barra` y `dato`, que comparan antes. (2) `leaflet.css` entra después que
  `style.css` y con igual fuerza gana: lo del mapa va con `#menu` adelante. (3) Sin GPU, Chromium dibuja un rectángulo negro en el espejo vertical de cada panel opaco; con placa no está.
  (5) Donde no hubo vuelo, el WMS del IGN pinta blanco adentro del JPEG (de 235 a 255, no 255 justo) aunque se le pida transparencia: menu.js `sinBlanco` lo recorta.
  (4) El botón del joystick que cierra el menú contaba como orden del juego y lo reabría: `onClose` lo da por apretado.
- **Cómo se comprobó.** `avisos.test.js`, `vitrina.test.js` y las pantallas en 1920x1080, 1440x810, 1366x768 y 844x390 con `survey/ui-fotos.mjs`; un joystick simulado recorriendo Pausa.
  Costo, con placa y la PC compartida (antes y ahora intercalados, 9 de Julio, perseguido y andando 15 s, dos corridas de cada uno): los cambios del DOM bajaron de 235 a 59 por
  segundo y maquetas más estilos, de 19 a 24 ms por segundo a 8. Mostrar u ocultar la interfaz con el auto quieto no se distingue de cero antes ni ahora; perseguido son unos 3,8 ms
  por cuadro en los dos, con mucho ruido. La carga tardó lo mismo (55 a 61 s con la PC ocupada).

## Reintentos de la red (`pedir.js`) y playones de estación (24/12)

- **"No se pudo cargar la zona" por un solo pedido.** `request` (world.js) cortaba a los 12 s y no repetía: una tesela del mapa base lenta tiraba toda la
  carga (lo vio el agente del Metrobús en Juan B. Justo, tres veces). Ahora hay tres intentos, cada uno con más espera; un 404 no se repite.
- **Playones hundidos.** El nivel de la estación salía del terreno crudo del centro y la calle nivelada le quedaba 10 a 45 cm arriba. `nivelEstacion`
  (rampa.js) toma la mediana de la calzada de alrededor; el hormigón se pisa donde se dibuja, y su borde baja en rampa de 1,5 m.
- **Fila de la placa** (`survey/turno-gpu.mjs`): va por orden de llegada. Antes ganaba el que justo preguntaba y una captura esperó 40 minutos.

## Animaciones del mundo (`paso.js`, `paso-nivel.js`, `agentes.js`, `moto-pie.js`, `pajaros.js`, `viento.js`, 24/12)

Todo lo que se mueve se miró en tiras de cuadros (`survey/tiras.mjs`, en el juego; `survey/animaciones.mjs`, piezas sueltas y sin placa) y se
arregló de peor a mejor.

- **La gente patinaba.** Las piernas eran dos senos y el pie iba pegado a la canilla: el apoyado se corría y el de atrás pateaba para arriba.
  `paso.js` describe el recorrido del pie (apoya el talón, planta, despega la punta, vuela) y el sombreador resuelve cadera y rodilla para
  llegar ahí. La fase avanza con los metros caminados sobre `zancada(v)`, no con el reloj. `paso.test.js` prueba el mismo texto del
  sombreador: la suela plantada se corre menos de 5 cm entre 0,5 y 1,75 m/s. La cadera sube y baja, el peso pasa al pie que apoya, los codos
  se abren y cierran y la cabeza no sigue a los hombros. Con la bocina o un choque, un respingo con las manos adelante antes de seguir.
- **Motos paradas en equilibrio.** El piloto viene sentado en una sola pose. `moto-pie.js` calcula al cargar cuánto se corre cada vértice de la
  pierna izquierda para apoyar el pie, y lo guarda en `eje`, que para lo que no es rueda estaba libre (`eje.w` = 1,25); cuánto bajó va en la
  fracción de `brake.w`. Ni un atributo más (el material está en 16, el tope de WebGL). Las dos piernas se separan por lo que está unido en la
  malla: por el signo de x entraban pedazos de la otra y se estiraban.
- **Paso a nivel con tren.** Las barreras estaban siempre levantadas y no había trenes. `paso-nivel.js` (sin three, con prueba) manda uno cada
  2,5 a 5,5 minutos cuando tenés un paso adelante: campanilla y luces 13 s antes, la barrera baja en 5,5 s, el tránsito espera, pasa el tren y
  sube. En el Gran Buenos Aires, eléctrico de 6 a 8 coches; en el resto, diésel con tolvas. La vía se arma empalmando `tile.barrio.vias` de
  las teselas; si queda corta (menos de 130 m para un lado), ahí no viene. Las calles que OSM no marca como paso igual frenan (`sinCartel`).
  Si quedaste sobre la vía, el maquinista toca bocina y frena antes: no hay choque de frente posible. La barrera es sólida hasta 25 km/h; más
  rápido se rompe. `rail.js` sólo devuelve `pasos` (dónde va cada brazo): la barrera se dibuja en `paso-nivel-vista.js`.
- **Policía a pie.** El del control era una figura rígida con un brazo que giraba. `agentes.js` usa las figuras de la gente con uniforme: hace el
  alto, camina hasta la ventanilla si parás, se agacha a mirar y da paso barriendo con el brazo. Cuando te detienen, uno se baja del
  patrullero, rodea los autos y viene a tu ventanilla; si arrancás, se aparta y se vuelve. Sin gente (capturas) queda la figura vieja.
- **Pájaros.** Palomas en la ciudad, cotorras y tordos en el campo (`pajaros.js`): picotean, y levantan vuelo en cadena cuando te acercás, tocás
  bocina o chocás. Aparecen a más de 65 m. Una malla por instancias, a lo sumo 36, con el aleteo en el sombreador.
- **Viento en Alta, Media y Baja.** Las copas y los pastos estaban congelados (sólo Ultra los movía). `viento.js` los mece por instancia hasta
  110 m, con las ráfagas del clima. En Ultra no hace nada: manda el de `cine-*.js`. Va antes de `conCine`.
- **Limpiaparabrisas** (post.js): era una franja negra ancha. Ahora son dos escobillas finas en tándem, borrosas al moverse, que descansan fuera
  de la vista entre barridas.
- **Cámaras.** Cambiar con C, mirar atrás y reaparecer eran cortes (un salto de 235 m a la aérea). `Enlace` (camara.js) une la pose de antes con la
  nueva en los ejes del auto: 0,6 s, 1,25 s a la aérea; `darVuelta` gira para mirar atrás en 0,3 s. Manejando sin cambiar de cámara devuelve null:
  la persecución quedó como estaba.
- **Conductor propio:** marcha atrás mira sobre el hombro derecho, y en la recta cada tanto le echa una ojeada a un espejo.
- **Barrera que atrapaba al auto.** Si bajaba con vos abajo, te empujaba; si quedabas entre las dos, no salías. Ahora un brazo que baja sobre el auto o al
  que se lo empuja desde adentro cede y se levanta (`firme`, `levanta`, `cede` en paso-nivel.js). De afuera, sigue siendo sólida hasta 25 km/h.
- **Ciclistas** (`ciclistas.js`, sin three; `ciclistas-dibujo.js`). Cinco como mucho, en ciudad, pueblos llanos y costaneras, por la derecha. Pedalean según la
  velocidad, apoyan el pie al parar, sacan el brazo antes de doblar. `city.js` los ve por `city.bicis`: los sigue, se abre y los pasa con lugar, o espera.
  Se salvan siempre: miran para atrás, se tiran al cordón, y como última red se los corre en el mismo paso.
  - Con la bici atravesada, el ancho a esquivar tiene que contar su largo: sin eso, 12 de 30 se salvaban de un empujón que se veía. Quedó en 0.
  - Después de doblar quedaban en el carril del medio: `orillar` los lleva al borde. Y ceden siempre el paso: lentos en un cruce, los chocaban.
- **Perros del barrio** (`perros.js`, `perros-dibujo.js`): hasta cuatro. Caminan por la vereda, huelen, se sientan contra el cordón; cuando venís, el que duerme
  en la calle se levanta y trota a la vereda. Usan el cuerpo de los de la ruta; echarse y menear la cola se resuelven en el sombreador.
- **Banderas** (`panos.js`). Eran tres franjas quietas metidas en la malla de cada lugar. Cada lote junta las suyas en `lote.panos` y al terminar suma una
  malla por instancias que ondea con `viento.js`; con poco aire, la punta cae. Trampas: con la sombra del propio paño encima salían manchas (la sombra la
  hace el paño quieto), así que no la recibe; y las que van sobre una pared tienen dirección fija, porque girando con el viento la atravesaban.
- **Ropa tendida.** Se hamaca de la soga desde el sombreador de las calcomanías, que la reconoce por su lugar en el atlas: ni un atributo ni un dibujo más.
- **Puerta del patrullero** (`puerta-patrulla.js`). El auto del tránsito es una malla sola: se recorta la chapa de la puerta, se la dibuja girando en la
  bisagra y queda el hueco oscuro. Al cortar se mezclan todos los atributos menos `eje`, que es un código y no una medida.
- **Barrera del peaje:** el mismo movimiento con peso (`brazo`) que la del tren.
- **`held` en main.js se llena después del tránsito.** Usarlo antes, en el mismo cuadro, corta el juego entero ("before initialization"): los de la bici escuchan
  la bocina del cuadro anterior. Y `gente.piso` no tiene mundo en el primer cuadro (`pisoDe`).
- Para probar muchos minutos sin placa: SwiftShader con `__renderer.render = () => {}` corre a 50 cuadros por segundo.
- Trampa: con `watch: null` en la configuración de vite, los cambios no se ven hasta reiniciarlo.
- **Costo de esta parte en Alta** (Temperley, 5 bicis, 4 perros, 12 banderas, tren y pájaros a la vista): 0,18 ms de dibujo por cuadro, recortando extremos, en
  206 pares prendido y apagado; el control, que no cambia nada, dio 0,07. Aparte, 0,2 ms de procesador (bicis 0,1 y perros 0,1). Las medianas de 45 u 80
  pares de `survey/animaciones-costo.mjs` se mueven 0,5 ms o más con la PC compartida: por eso el conjunto se mide un minuto y contra un control.
- **El agente quedaba entre los dos autos.** Rodeaba uno y después el otro, y con el patrullero pegado y torcido no salía. `camino` (agentes.js) busca el
  recorrido más corto por las esquinas de las dos plantas; baja por la otra puerta si la suya está tapada. Tres casos nuevos en `agentes.test.js`.
- **Auto estacionado abajo de la barrera** del tren: `barrio.js` ya no estaciona a menos de unos 9 m de una vía.
- **Cómo se comprobó:** pruebas propias, y tiras en Alta, Ultra y Muy baja (Temperley), RN 35 (control), Bahía Blanca (tren de carga) y Samborombón (peaje, con
  la barrera movida a mano). En `tiras.mjs` la ventana tapada corría a un cuadro por segundo: va con `--disable-backgrounding-occluded-windows`.- **Cómo se comprobó.** `paso`, `paso-nivel`, `agentes`, `moto-pie`, `pajaros`, `viento` y `camara.test.js`, y tiras en Palermo y Temperley
  (-34.79873,-58.39416, barrera real). El tren cruzó con tres autos esperando.
- **Costo en Alta**, prendido y apagado intercalado (`survey/animaciones-costo.mjs`, dos corridas, PC compartida, cuadros de 30 a 41 ms): viento 0 ms,
  pájaros 0,1 y 0,3, pasos a nivel 0,3 sin tren y 0 con el tren cruzando. El ruido es de ese mismo tamaño: vale como "no se nota", no como cifra fina.
  En el procesador, menos de 0,01 ms por cuadro. La marcha y el limpiaparabrisas no se pueden apagar: no se midieron aparte.

## Sol real, nubes, pasto de ruta y estaciones (`sol.js`, `nubes.js`, `yuyal.js`, `forecourt.js`, 24/12)

- **De noche a las siete de la tarde en diciembre.** El sol salía a las 6 y se ponía a las 18 todo el año y en todo el país. `sol.js` lo calcula con la
  declinación, la ecuación del tiempo y la longitud (hora UTC-3): Buenos Aires, 20:04 en diciembre y 17:46 en junio; Ushuaia, 22:05 y 17:03. Arriba de 45°
  se lo baja un poco (a 79° nada tiene sombra). El mes es el de `mesDelJuego` (`?mes=`). La **N** para en horas de ese día y lugar (`paradas`). Sin `lugar`,
  `daylight(hora)` sigue como antes. `sol.test.js` compara con el almanaque (15 minutos; 24 en Ushuaia).
- **Un cuarto de cielo gris claro de noche.** El resplandor alrededor del sol era blanco a toda hora, también con el sol bajo el horizonte. Ahora toma el
  color del horizonte al bajar y se apaga al ponerse (`brillo`, main.js; lo usa también cine-nubes.js).
- **Nubes.** Fuera de Ultra eran manchas planas. `cumulosEn` (nubes.js) las recorre en 8 pasos sobre un ruido horneado (`public/tex/nubes.png`, lo hace
  `survey/nubes.py`). Con mucho salto al azar entre píxeles el borde salía punteado: se bajó a 0,4 de paso.
- **Banquina de llanura pelada.** `yuyal.js` pone el pasto de la zona de camino: corto junto al asfalto, alto hacia el alambrado, por manchones; en
  autopista arranca a 4,2 m. La clave `yuyal` de cada bioma (biomes.js) dice cuánto.
- **Franja sin plantas junto a la ruta.** WorldCover marca "construido" la ruta y lo que la toca: `limpiarRuta` (biomes.js) le da la clase vecina más común.
- **Estaciones de espaldas a la calle.** `orientar` (forecourt.js) las da vuelta; la que es sólo un punto mira a la calle más cercana y se corre hasta 10 m.
- **Media ciudad de estaciones de espaldas, igual** (Córdoba y Rosario). Después de `orientar` seguía corriendo un giro viejo que tomaba el rumbo de la
  calle, y el rumbo no dice de qué lado está: acertaba la mitad. Ahora sólo corre si `orientar` no encontró calle, y mira a la más cercana. Se ve con
  `survey/orienta.mjs` (columna "mira": 1 de frente, -1 de espaldas).
- **RN 40 de Malargüe pelada.** La grilla de ecorregiones dice Altos Andes hasta el pie de la cordillera. Tiene piso de altura que baja hacia el sur
  (2.600 m a 32° S, 150 m menos por grado); abajo es monte o estepa.
- **Edificio parado sobre la estación** (Córdoba, Duarte Quirós). `clearApron` (suburb.js) miraba esquinas adentro del lote, y una pared larga que lo
  cruzaba no contaba. `cruzaLote` recorta cada pared contra el lote. Prueba en `cuadra.test.js`.
- **Ala grande sobre el techo** (piezas.js): era más ancha que el techo en el 208, el Uno y el furgón; ahora toma el ancho del techo.

### Cielo de noche (`noche.js`, `astros.js`, `public/cielo/estrellas.bin`)

- 3.616 estrellas del Yale Bright Star Catalogue (dominio público; `survey/estrellas.py` arma los 29 KB) giradas según día, hora y lugar: la Cruz del Sur
  está donde corresponde. Vía Láctea en una esfera con la banda galáctica. Luna con posición y fase reales, algo más grande que la de verdad.
- **Costo:** de día sólo la luna (un cuadrado). El archivo se pide la primera vez que anochece. Las nubes tapan cada estrella en el sombreador de
  vértices, no por píxel; en Ultra las nubes van en su propio pase, encima.
- **Ciudad:** las calles iluminadas a 260 m de la cámara bajan hasta qué magnitud se ve y apagan la Vía Láctea.
- **Trampa:** un `#include` de three tiene que empezar la línea. En la misma línea que otra cosa no compila, no hay estrellas y el juego sigue como si
  nada: `noche.test.js` lo revisa.

### Uniones con triángulos oscuros y calles celestes (24/12, capturas del usuario)

- **Triángulos oscuros en las uniones de la 9 de Julio.** Toda rama de enlace llevaba el asfalto de autopista; encimada con la avenida a la misma altura,
  se peleaban por la profundidad. Ahora sólo es oscura la clase `motorway` (sus ramas también lo son). `survey/tonos-calle.mjs` cuenta los puntos donde
  se pisan dos tonos.
- **Calles celestes desde el aire.** El espejismo (`climaPiso`, clima-vista.js) usaba el ángulo con la normal, y hay asfalto con la normal para abajo:
  daba negativo y el efecto entraba entero. Ahora usa el valor absoluto y además mira la altura de la cámara sobre el punto.
- **RN 40 pelada, segunda causa:** el cupo de matas de la tesela se repartía parejo con las huellas de campo; la ruta se sirve primero (campo.js).
- **Demasiadas estrellas sobre el Obelisco.** La luz de ciudad contaba `e.lights`, que son los semáforos del tramo. Ahora `luzDeCiudad` (noche.js) usa
  los m² de calle a menos de 260 m (una ruta sola da 0) por el tamaño de la ciudad (habitantes a menos de 12 km): 9 de Julio y Córdoba tienen los mismos ~60.000 m². Prueba en `noche.test.js`.
- **Estaciones que son sólo un punto:** `orientar` (forecourt.js) no mira a las calles que terminan de punta contra el lote.
- **Celeste comprobado** con el calor forzado al máximo desde 90 m de altura en Baja (`survey/mirar-alto.mjs`): el clima del día puede dar calor 0 y la
  foto salir bien sin probar nada.
- **Parches claros donde la autopista empalma con la avenida** (segunda captura): el disco de la unión iba del tono de la avenida sobre el asfalto
  oscuro. Ahora `tono-asfalto.js` arranca del tono de la avenida en el nudo y oscurece a lo largo de la autopista (60 a 170 m, medidos por la red: un
  viaducto que cruza por arriba no se aclara). Pruebas en `tono-asfalto.test.js`.
- **Rueda del colectivo que giraba fuera de su eje:** una pieza de la carrocería del O 405 entraba en la caja de la rueda delantera derecha y le corría el
  centro 32 cm. `soloRueda` (models.js) deja sólo lo que entra en el redondel de la cubierta. `survey/rueda-o405.mjs` revisa todos los modelos.
- **"Page crashed" en las herramientas de survey/** a los ~110 s: era el `timeout` del comando cerrando el navegador, no el juego.
- **Calcos con altura NaN (Gaiman):** `foot[j]` con j de otra partición del frente que la del estilo regional. `pisadaEn` (cuadra.js) busca por lugar.
  `survey/nan.mjs` dice qué malla tiene NaN y quién la arma; corre con tránsito y en Alta, porque en Media ese adorno no se dibuja y no aparecía.

## Microcentro, Puerto Madero y peatonales contra fotos (`centro-suelo.js`, `peatonales.js`, `hitos/puerto-madero.js`, `survey/centro-alturas.mjs`, 24/12)
Fotos de calle de Wikimedia Commons (el microcentro no tiene Panoramax), miradas al lado del juego desde el mismo lugar; no se copió ninguna.
- **El centro era de tres pisos.** Qué pasaba: Reconquista, Diagonal Norte y Corrientes no tenían cañón. Por qué: `blocks.json` traía las alturas estimadas del satélite, con 11 m de mediana.
  Qué se hizo: `survey/centro-alturas.mjs` les pone las medidas por la Ciudad (`public/tejido`, las mismas que usa el resto de la Capital): la mediana pasa a 20 m y el 10 % más alto, de 17 a 37.
  Hay que correrlo de nuevo si se rehace `blocks.json`, y después `survey/horizon.py` (la sombra lejana sale de esas alturas).
- **Pasto al pie de los edificios.** La foto de 8 m por píxel mezcla copas y vereda. `mascaraVerde` deja el verde sólo donde OpenStreetMap tiene plaza o cantero; el resto del suelo del distrito va de cemento gris.
  Va en el canal azul de la textura `vegeta`. Las calles de menos de 7 m (Reconquista, San Martín) no llevaban vereda ni cordón: ahora sí, las dos manos, de loseta gris.
- **La City y Catalinas.** Sobre Reconquista, San Martín y Mitre (`enCity`) más de la mitad son academicistas y casi todos esos, bancos: columnas de dos a cuatro pisos con entablamento, rejas en vez de vidrieras.
  Al norte de Corrientes contra el Bajo, lo de más de 44 m es de vidrio.
- **Florida y Lavalle.** Había huellas del satélite cruzadas sobre la calle: desde adentro se veían balcones flotando. Recortan como cualquier calle (`addRoads` en district.worker.js), llevan baldosa en damero y casi un
  cartel saliente por local.
- **Las peatonales de las demás ciudades** tampoco tenían piso: el mapa las trae como sendas y no están en `roads`. `comerciales` elige las que tienen edificios a menos de 9 m de los dos lados (las de una plaza no) y
  `mallaPeatonal` les pone baldosa, una malla por tesela. No pisa las calzadas que cruzan.
- **Puerto Madero.** El Puente de la Mujer se rehízo sobre fotos: aguja inclinada con el talón quebrado, cola que baja, trece tirantes paralelos, tablero blanco fino y luces en el zócalo. Los trece docks (ladrillo, cuatro pisos,
  zócalo de arcos, todos iguales) salen de una tabla en `hitos/puerto-madero.js`, con quince grúas amarillas, los veleros del dique 4 y la Fragata Sarmiento. `menu: false`: un lugar que no va en la lista de lugares.
  Del lado del río (`marcarMadero`) las torres son de vidrio y casi no hay locales. El agua de los diques baja 2,6 m (era 1,4). San Telmo casi no lleva árboles en las calles angostas (`arbolCasco`).
- **Trampas.** El contorno de satélite de un dock es más ancho que el dock: recortado al ras quedaba una tira de casa pegada; la huella pide 14 m más del lado del agua. `district.covers` da falso hasta que arranca su trabajador:
  para decidir algo al armar la tesela, `buildZone`. `sideWalk` es una función suelta de world.js, sin `this`: un `this.district` ahí no da error en la consola, la carga no termina nunca.
- **Herramienta nueva:** `GPU=1 PUERTO=5197 node survey/vistas.mjs carpeta vistas.json [nombres]`: muchas cámaras por carga; `eje` la para en el medio de la calle más cercana y con más de 15 m la altura es absoluta (sobre el agua).
- **Lo que costaba.** Con las alturas de verdad Reconquista daba 17 % más de tiempo por cuadro con sólo 5 % más de triángulos. Por qué: todas las manzanas del distrito tienen la posición de la raíz, three.js no las ordenaba de cerca a lejos y
  las de atrás se pintaban enteras debajo de las de adelante. `District.cull` les pone `renderOrder` por distancia. Además, el balcón de lejos es sólo el frente, los niveles de detalle cambian 25 m antes y las veredas del distrito van en
  tramos de hasta 36 m (de a 6 eran 80.000 triángulos por tesela). Medido en Alta de a pares, sin tránsito ni follaje: Reconquista +2 % de mediana (24 pares); Puerto Madero -0,15 ms (72 pares).
- **Trampa al medir.** Una corrida dio 13 ms de más en Puerto Madero y era mentira: una de las dos páginas había cargado una tesela vecina y la placa estaba compartida. Hay que comparar las mismas teselas, sin tránsito y con los árboles afuera
  (la ortofoto los cambia a destiempo), y contar triángulos por grupo antes de buscar la causa en el sombreador.

### Centros de otras ciudades contra fotos (`arboles-centro.js`)
Veinte fotos de Panoramax (Córdoba, Rosario, Mendoza, La Plata, Bahía Blanca) y vistas sueltas de Mar del Plata, Tucumán y Corrientes. Ordenadas por lo que se nota manejando, lo que se arregló:
- **La Plata y Mendoza son un túnel de copas** y el juego dejaba el cielo abierto. `tunel` marca el casco de La Plata (un cuadrado girado 45 grados); ahí y en las acequias de Cuyo va un árbol en casi todos los lugares y la copa mide de 4,8 a 5,9 m.
- **La calle angosta de comercios casi no tiene árboles** (Jujuy y Humberto Primo en Córdoba, Entre Ríos en Rosario) y el juego la llenaba. `comercio` lee los locales y los pisos de alrededor; `ralea` baja la chance hasta un quinto si la calzada
  tiene menos de 9 m, y no toca las de 13 o más.
- **Las peatonales** (arriba) son de la misma tanda.
- Ya estaban bien y no se tocaron: los chalets de piedra y teja de Mar del Plata, las torres de Nueva Córdoba, las casas bajas con locales de Corrientes.

## Autopistas: división entre manos y casas encima (24/12)

Referencias: fotos de Wikimedia Commons de Ezeiza-Cañuelas, la Autovía 2 (Etcheverry y Las Armas), Illia y Buenos Aires-La Plata; la Ciudad da 6 m para el carril del Metrobús de la 25 de Mayo.

- **Casas en el carril (Illia, Barrio 31).** `clipSteps` se salteaba puentes y ramas: 34 casas en tres zonas asomaban por la calzada, hasta 6,6 m adentro. Ahora corta también lo elevado; debajo de un puente común se queda la que entra entera
  (3 m de aire), debajo de una autopista ninguna, porque las de villa ganan altura después del recorte. El distrito del centro recibe los viaductos de autopista. Queda 1, bajo un puente de servicio.
- **Manos sin nada en el medio.** Había cinco causas:
  - dos manos encimadas en un viaducto: `joinedDeck` tomaba a la otra por una rama que entra y las dos borraban su defensa. `narrowDuals` ahora angosta también los viaductos de autopista y, si igual se pisan, va un New Jersey al medio;
  - el carril del Metrobús hacía lo mismo en la 25 de Mayo y la Perito Moreno. Ya no cuenta como rama y `anchoCentral` le da el lugar que hay, hasta 6 m;
  - con más de 8 m de cantero no iba nada. De 8 a 16 va un guardarraíl por mano (Cañuelas); con más, sólo pasto (Las Armas);
  - con el centro ocupado por una rama tampoco: ahora va uno por mano (`orillas`);
  - `median` tomaba el primer tramo que servía y no el más cercano, y la separación daba de más.
- Las autovías (`trunk`) fuera de la ciudad llevan la misma defensa con menos de 8 m. En los canteros de menos de 16 m no hay árboles (`enCantero`).
- **Cómo se comprobó.** `survey/autopista-casas.mjs` (casas que asoman y metros sin división), `autopista-corte.mjs` (qué hay en un punto), `autopista-foto.mjs` (foto parado en la autopista). Sin división: 25 de Mayo 1.565 a 5 m; Dellepiane 3.285 a 475; Circunvalación de Córdoba 7.445 a 140.

### La Illia de punta a punta (24/12)

Recorrida con `survey/autopista-recorrido.mjs` (una foto por mano y una desde 55 m, cada unos 400 m). Los cinco errores eran de regla general, no del lugar:

- **Escalón de 5 a 3 carriles (Barrio 31).** El ancho cambiaba de golpe 4,6 m con los muros cortados. `acunar` (bocina.js) deja en la calzada angosta una cuña de 12 m por metro que pierde, que sigue por los tramos de la cadena;
  `pt` corre todo hacia afuera (asfalto, líneas, defensas, luces) y `cunaCerca` se lo dice a lo que mide anchos (el auto con `compatible`: sin eso, 62 de 298 puntos del ensanche en viaducto quedaban sin piso; `overlaps`, `foreign`, `joinedDeck`, el recorte de casas). Lo del cantero se mide desde el eje, sin la cuña. Sólo en autopista: en avenida la colectora está pegada.
- **Un cordón por el medio de los carriles** donde entra una rama en puente: el canto de su losa asomaba 6 cm. Ahora va sólo donde el borde está libre.
- **Triángulo claro sobre el asfalto (Aeroparque):** una rama medida como hormigón, a la misma altura que la autopista. Mientras la pisa va de asfalto (`sobreTronco`), y cada rama entera lleva un solo piso (`parejarRamas`).
- **Medialunas de pasto adentro de los carriles:** `noses` remataba el cantero como en una avenida en cada empalme. En autopista no va.
- **Raya de pasto cruzando la calzada:** el talud de la rama, que ahora no se dibuja donde el borde está adentro de otra calzada al ras.

Lo que había quedado de la Illia (24/12):

- **Muro central que faltaba 60 m:** al medir si el lugar estaba libre, `foreign` salteaba el tramo de enfrente (`partner`) pero no el siguiente de esa misma mano. Ahora saltea todos (`seg.otras`). Sin división: 315 → 125 m, en bocas de ramas y aperturas.
- **El borde de una calzada ancha contaba como la calle de al lado:** `World.nearest` elegía por distancia al eje. Si la más cercana no contiene el punto y otra sí, a la misma altura, va la otra (sólo con `last`, lo que pisa el auto). 14 → 0 de 202 puntos.

### La Hilux fuera del asfalto (24/12)

Pedido: que agarre bien en tierra y offroad. Medido con `survey/offroad.mjs`, subía lo mismo que un Gol (14° en tierra, 8° en barro) y se cruzaba más (13° contra 2° acelerando a fondo doblando): era 4x2 con 0,72 de agarre en tierra.

- `doble`: con dos ruedas fuera del asfalto se conecta sola la doble tracción (mitad adelante, un cuarto de segundo); en asfalto sigue trasera y da idéntico (prueba "siempre anda igual").
- Cubiertas todo terreno: `muDirt` 0,92, menos deriva atrás (`dirtBr` 0,68), menos rodadura y la mitad de lo que se pierde con barro (`barro`).
- Ahora: tierra 30°, barro 28°, 60 a 0 en 17 m (eran 23), 1° de cruce. Con el taller en otra tracción manda la elegida, y las gomas de tierra tienen tope para no agarrar más que en asfalto.

## Siguiendo todas las calles: cruces entre calles que se pisan (`piso-cruce.js`, `colectoras.js`, 24/12)

`survey/seguir.mjs` recorre todas las calles cargadas en cada lugar y anota huecos, escalones, quiebres, saltos de ancho y calzadas encimadas; `seguir-foto.mjs` y `seccion.mjs` muestran el punto. Los peores, en Belgrano (Rosario) y Bariloche:

- **Lenguas de pasto sobre la calzada.** El terreno mezclaba la altura de la calle de al lado, a otro nivel, y se inclinaba por encima de la propia. En `relieve.js` la vecina a más de 20 a 45 cm ya no pesa adentro de la calzada.
- **Triángulos de hormigón y asfalto mezclados.** Dos pisos distintos a la misma altura. `manda`: gana la más ancha y, a igual ancho, el asfalto; la otra se corta donde queda adentro (`pedazos`).
- **Avenida y colectora pisándose un metro.** Los ejes de OSM están más cerca de lo que piden los anchos. `separarColectoras` angosta primero la chica (no menos de 5,4 m) y después la grande, por calle entera y antes del relieve. En la avenida con colectora no se estaciona.
- **Islitas con cordón amarillo en el medio del cruce.** Lo que recorta la esquina redondeada no se volvía a mirar contra las demás calles (`libres`, `enOtra`).
- **Placas claras en punta.** Tres causas: el disco de vereda bajo el nudo era un abanico desde el centro (ahora es un anillo, sólo donde hay vereda); se armaban esquinas redondeadas encima de una tercera calle; y su altura saltaba de una calle a la otra (ahora pasa de a poco).
- **Las dos manos de una avenida a 1,2 m de altura (Sabattini, Carlos Paz).** Bajan del puente por caminos de distinto largo. `enrasar` sólo corregía más de 70 cm si compartían nudo; ahora, si se pisan y ninguna es puente, van juntas. Un brazo que llega de costado va a la altura de la calle principal hasta salir de ella (`brazo`). Carlos Paz: 12 encimadas a 8, 5 quiebres a 3; Gral. Paz, la peor de 1,23 m a 54 cm. `survey/red-local.mjs` vuelca la red y `red-pegadas.mjs` prueba `rasante.js` en Node en un segundo.
- **Bajada que llegaba en pendiente a la colectora (Buenos Aires y Belgrano, Rosario).** `llegarANivel` saltea a la que cruza si es más angosta, y al angostar la colectora el escalón creció de 50 a 75 cm. Ahora compara con el ancho de antes (`r.eraAncho`): el suelo pasó de 82 a 31 cm de desnivel. También toma los cruces en diagonal con una más ancha (desde 17°).
- **La regla de la vecina, sólo en paralelas.** Aplicada también a las que se cruzan, cortaba de golpe la unión en cuesta (General Roca, Ushuaia: 28 cm). Encimadas: Rosario 10 a 7, Bariloche 10 a 7, Mar del Plata 13 a 10, Ushuaia 8 a 6.
- **Ruta de montaña que se abre en dos manos (Cuesta del Obispo).** Las manos quedaban a 1,4 m donde todavía se pisan, con pasto en el medio de la calzada. El lazo de `atarManos` iba con pendiente infinita y `solveProfile` lo tomaba por una huella: en ladera no hacía nada. Ahora lleva la pendiente de la ruta y la distancia real, y si las manos se pisan se atan aunque el DEM dé más de 3,5 m.
- **Ramas que cambiaban 3,6 m de ancho de golpe (Illia, Gral. Paz).** `acunar` también en ramas, sólo en nudos de dos tramos; `ensancharRamas` se lo avisa al relieve, que se arma antes.
- **Cómo se comprobó.** Fotos antes y después de los mismos puntos, `piso-cruce.test.js` y `colectoras.test.js`. Terreno tapando la calle en Rosario: 17 puntos a 12, y el peor de 60 a 33 cm. Lo que mide "encima" no bajó (Rosario 10, Bariloche 10, Mar del Plata 13 a 14).
- Trampa: "hueco" en cuadras enteras es una tesela que todavía no se armó, no un agujero (Mendoza, comprobado con foto).

## Casas, frentes y rejas: posición (`desencimar.js`, `cercos.js`, `copas.js`, `cuadra.js`, 24/12)

Medido antes y después en 48 lugares (`survey/variedad.txt` y `survey/edificios-lugares.txt`) con `survey/edificios-defectos.mjs`; `survey/edificios-plano.mjs` dibuja el plano. La medición de después es anterior a los últimos retoques de parques.

- **Casas encimadas (1.947 a 33).** Los contornos de OSM y las huellas del satélite están corridos unos metros y `mergeOsm` sólo saca las que caen casi enteras adentro. `desencimar.js`: gana OSM y después la más grande; la otra se corta por la pared vecina o se saca. Una torre sobre su basamento queda. `?encimadas=1` lo apaga.
- **Rejas que cruzaban casas (730 de 4.132 tramos a 74 de 8.681).** Iban en una grilla de 11 m que miraba sólo el medio del lote. Ahora se cortan en cada pared, doblan en la esquina y vuelven hasta la casa. `pt()` calcula la altura y es caro: para preguntar si está libre, `xz()`.
- **Casas enterradas en ladera (620 a 79).** `enLadera` sube el piso hasta 1,2 m con frente a la calle y hasta 4 m sin él; si no alcanza, suma un piso.
- **Manzanas peladas entre torres (Mar del Plata: 1.412 a 1.067 frentes vacíos).** No llegaban al 30 % construido que pide `cerrarFrentes`; con más de 4 pisos de promedio se cierra igual.
- **Copas tomadas por casas en parques grandes (Parque Sarmiento, Córdoba: 127 casas).** `sinCopas` ignoraba los de más de 20 ha. Sin esas casas la avenida del parque pasaba a ser campo, con alambrado: de ahí `enParque`. Los cruces internos de un parque tampoco llevan esquina de vereda.
- **Vías.** El cierre de frentes les ponía edificios encima: ahora son lugar ocupado.
- **Cómo se comprobó.** Plaza de Escobar, Parque Sarmiento, Rosario y Chascomús desde arriba con `survey/foto-ab.mjs` (dos servidores, la misma vista). La carga dio igual que con el código de ayer (`survey/carga-linea.mjs`). Trampa: una captura a los 40 s puede salir sin senderos ni foto aérea sólo porque no terminó de cargar.
- **Rejas despegadas en ladera (69 a 2 en Humahuaca, Tafí, Iruya y Bariloche).** La primera idea (el lomo corrido del medio del paño) no movió el número: `survey/rejas-perfil.mjs`, que imprime el piso debajo de cada una, mostró que eran las medianeras que vuelven a la casa, en pasos de 1,6 m donde termina la vereda y arranca el talud. Donde el piso se quiebra van en pasos de medio metro. De paso, `corridos` mira cuatro puntos y lo usan también la valla de varas y la tapia y el alambrado de los baldíos. Ojo al comparar: el medidor saltea los pedazos de menos de 1,2 m (contándolos, Humahuaca dio 22 a 2).

## Bocas de las calles de tierra: el centro hundido (`world.js`, 24/12)

- **Qué pasaba.** En los últimos metros antes de otra calle, la calzada de tierra se dibujaba 14 cm por debajo de donde pisa el auto (Villa María, -32.42702,-63.22965).
- **Por qué.** La boca se abre (`ensanche`) y las puntas de la pieza caen en la zanja; como iba de lado a lado en una sola pieza, bajaba también el centro.
- **Qué se hizo.** Donde se abre, va en cuatro fajas: el centro sobre el eje y los costados que bajan a la zanja.
- **Cómo se comprobó.** `survey/seccion.mjs`: centro de -0,14 a 0,00 m. `survey/seguir.mjs` lo marcaba como "tapada" en las calles de tierra.
