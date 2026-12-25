# Ruta Sur

Prototipo web de conducción y exploración de Argentina. Requiere conexión a internet, WebGL 2 y Node.js reciente. Probado con Node 24 en Windows.

## Cómo se corre

Hace falta [Node.js](https://nodejs.org/) 22.12 o más nuevo. En una terminal, desde esta carpeta:

```
npm ci
npm run dev -- --port 5194 --open
```

En Windows también se puede abrir **Jugar.cmd**. En Mac y Linux se usan los comandos de arriba; el juego no se probó todavía en esos sistemas. Conviene Chrome.

## Jugar

Abrí **Jugar.cmd** o ejecutá `npm ci` y luego `npm run dev -- --port 5194` desde esta carpeta. El servidor local se detiene con Ctrl+C. Para compilar los archivos estáticos usá `npm run build` y serví la carpeta dist en la raíz de un sitio.

- **WASD o flechas** para acelerar, doblar, frenar y hacer marcha atrás. Espacio acciona el freno de mano.
- **T** cambia el manejo (se recuerda en el navegador; `?manejo=derrape` en la dirección también lo elige). **Normal**, el predeterminado, es un sedán de 1200 kg con tracción delantera (ver "Manejo y tránsito" en la [bitácora](docs/BITACORA.md)): 0 a 100 km/h en 11 s con caja automática de cinco marchas, 189 km/h de final, de 100 a 0 en 41,5 m con ABS, el volante se endurece con la velocidad y a fondo dobla a unos 0,7 g sin cruzarse; el freno de mano traba las ruedas de atrás y, doblando, lo cruza. **Derrape** es el auto arcade de antes: al doblar con velocidad pierde adherencia, el freno de mano lo cruza y aparecen marcas de neumáticos y el puntaje de derrape.
- **G** cambia al siguiente auto del garage. Cada uno tiene su manejo y sus piezas de taller. La elección se recuerda en el navegador.
- **C** cambia entre seguimiento, capó, panorámica y aérea. **R** busca una vía cercana. El botón ♫ prende o apaga el sonido (arranca con el primer clic o tecla y se recuerda en el navegador). **Q** toca bocina.
- **Escape** abre el menú de pausa: mapa, viajes, rally, garaje, taller, ajustes, controles y créditos. Con joystick, Start; Back abre el mapa y la cruceta para arriba hace lo de la E.
- **M** abre el mapa del IGN. Elegí uno de los destinos, hacé clic sobre el mapa o escribí latitud y longitud en grados decimales separadas por coma. Podés viajar al punto elegido o abrir fotos cercanas.
- **V** busca una foto a menos de 90 metros del auto. Usá W y S para avanzar o retroceder por la secuencia de KartaView. V o Escape vuelve al auto cerca de la última toma. Si falta cobertura, el juego conserva el modo 3D.

## Organización del código

`index.html` carga `src/main.js`. El resto está en `src/` por tema, cada módulo con su prueba (`*.test.js`) al lado. Los nombres de archivo no se
repiten: donde la documentación dice `city.js`, es `src/transito/city.js`.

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
| `docs/` | Documentos de diseño, notas de cada tanda (`docs/ronda/`) y la [bitácora técnica](docs/BITACORA.md) |

## Alcance

La partida empieza sobre la avenida 9 de Julio. Se cargan teselas alrededor del vehículo. El mapa acepta coordenadas en un rectángulo que incluye la Argentina continental y Tierra del Fuego. No se verificó cada localidad. El viaje intenta ubicar el auto a menos de 350 metros del punto pedido. Si no encuentra calle, conserva la ubicación. El sistema de coordenadas usa una escala local fija por viaje, por lo que la distancia pierde precisión al alejarse mucho de la latitud de origen.

El modo 3D usa calles vectoriales, relieve e imagen satelital. El centro porteño está nivelado para evitar pendientes artificiales. El Obelisco tiene geometría propia. Se aprovechan polígonos y alturas cartografiadas donde existen. Fuera de los frentes reconstruidos, las fachadas, el arbolado, algunos edificios, las veredas y el ancho de las calzadas se generan de manera aproximada. Puede haber solapamientos, desniveles, faltantes y vías cortadas. Hay tránsito en las calles de alrededor del auto (city.js) y, en el tramo central de la 9 de Julio, el relevado a mano. No se simulan túneles, puentes a distinto nivel o barreras de agua. Las colisiones con muros son simples. El manejo usa velocidad longitudinal y lateral, giro, pérdida de adherencia, pendiente y resistencia por superficie, con subpasos de hasta 1/120 s.

La vista real muestra fotos consecutivas, a veces de años anteriores, con el ángulo de la cámara de captura. El visor recorre imágenes individuales. La conducción continua con los frentes reconstruidos se realiza en la escena 3D. Las maniobras y los derrapes pertenecen al modo 3D. Los proveedores externos reciben solicitudes de las zonas consultadas y pueden limitar o interrumpir el servicio.

## Verificación

`npm test` prueba la física y la proyección vial. Con el servidor en el puerto 5194, ejecutá `npx playwright install chromium` y `npm run check` para probar el juego, el viaje a Bariloche y la secuencia de fotos de Buenos Aires. Las pruebas de navegador requieren acceso a los proveedores. Para comprobar las vistas aérea y de seguimiento usá `node survey/skyline-check.mjs`. Las pruebas `node survey/ypf-check.mjs` y `node survey/escobar-check.mjs` comprueban el ingreso a la YPF y el cruce de la Shell, respectivamente. El renderizado por software de estas pruebas no permite estimar los FPS en una GPU dedicada.

## Datos y créditos

La distribución incluye capas geográficas para uso no comercial. Consultá los [créditos y licencias](public/nueve/creditos.txt).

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
