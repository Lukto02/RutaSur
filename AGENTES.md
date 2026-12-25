# Coordinación de agentes (RutaSur)

El detalle técnico que estaba en el README pasó a `docs/BITACORA.md` (25/12): donde abajo dice «README, sección tal» y no está ahí, es en la bitácora. Las
lecciones nuevas van a la bitácora; el README queda para quien llega al proyecto.

Varios agentes trabajan a la vez en esta carpeta (no está en git: no hay worktrees). Reglas:

- Cada uno es dueño de sus archivos (abajo). Un archivo de otro sólo se toca con ediciones chicas y
  puntuales (herramienta Edit, releyendo antes), nunca reescribiéndolo entero; anotarlo acá.
- Antes de tocar una zona compartida (main.js, world.js), anotar una línea en "Trabajando en" y sacarla
  al terminar.
- El servidor de desarrollo (vite, puerto 5194) es uno solo y recarga con cada cambio: si una captura
  sale rota porque otro guardó un archivo en el medio, repetirla.
- Para capturas y mediciones hay un segundo servidor sin recarga en el puerto 5197
  (`npx vite --config survey/vite-medir.config.mjs --bypass-lock`), compartido: lo levanta el coordinador
  y nadie lo para. Si no responde, levantarlo; nunca matar el proceso de otro.
- **La GPU es de a dos.** La placa es una Intel integrada: con muchos Chromium con `GPU=1` a la vez pierde el
  contexto WebGL y las capturas salen rotas (casas negras, árboles sin hojas, sin ortofoto; en la consola
  "Shader Error 1282" y `CONTEXT_LOST_WEBGL`). Toda herramienta nueva de `survey/` que abra Chromium con la
  GPU empieza con `import "./turno-gpu.mjs";`: espera un lugar (dos a la vez) y lo suelta al salir. Una
  captura que sale así no se juzga ni se "arregla": se repite.
- `npm test` tiene que pasar siempre. Nada de commits. `.env` tiene un token: no leerlo ni copiarlo.

Los archivos se nombran sin la carpeta: el código está en `src/<tema>/` (tabla en el README, "Organización del código") y los nombres no se repiten. Un
módulo nuevo va en la carpeta de su tema, con su prueba al lado; nada suelto en la raíz.

## Dueños

- Autos (modelos, auto propio, vehicles.js, models.js, car.js, public/autos/): el agente principal. Para dibujar
  autos (tránsito, estacionados): `loadedLod`, `modelFor`, `fullGeometry`, `modelMaterial`, `parkedMeshes` de models.js.
- Física de conducción y tránsito (physics.js, rigid.js (el auto propio: cuerpo rígido con cuatro ruedas;
  parked.js: los estacionados que se empujan;
  main.js le pasa `groundAt` y lo dibuja con `pose`), collide.js, ground.js, traffic.js, city.js, el bucle de pasos
  y la postura del auto en main.js): agente "física". Lo visual del tránsito de las calles está aparte en
  fleet.js (`look()` elige modelo y material): para cambiar modelos se toca eso, no city.js.
- Ediciones chicas en archivos de otros (física): signals.js importa `./physics.js` con extensión (si no,
  node no puede cargar city.js en las pruebas); README.md, secciones "Jugar", "Alcance" y "Manejo y tránsito";
  world.js `load` devuelve también `busStops` (las paradas de colectivo que ya juntaba para furniture.js: city.js
  hace parar ahí a los colectivos); main.js `settle` (aparición del auto propio fuera de los estacionados), con 9 m
  libres adelante); sound.js `cubiertas` (tanda 5, sonido en pausa): el chirrido suma rueda por rueda con
  `p.wslip`/`p.wspin` de rigid.js si están (cada rueda desde 1,2 m/s, la que patina cuenta como 4) y si no usa
  `p.slip` como antes; prueba en sound.test.js. **Para "sonido":** revisarlo cuando vuelvas.
  survey/juego.mjs (`listo`, `gameWait`, `intentos`): esperas en tiempo de juego que se rehacen si vite recarga.
  Tanda 3: main.js `settle` alinea el rumbo con el tramo; main.js toma `specFor(OWN.model)` en el bucle de pasos
  (importa `OWN` de car.js), la aguja usa `p.spec.cut` y `city.collide(p, m, iz)`; sound.js manda `diesel` y
  `corte` en el estado del motor y public/sonido/sintesis.js tiene `motorDiesel` (se usa con `e.diesel`) y el
  limitador en `corte - 150` (sonido: revisar si querés otro timbre). Para "motos": fleet.js usa
  `modelFor("moto", seed)` de models.js si devuelve algo (con `L` y `W`); si no, una caja. Para "conurbano":
  city.js saca del grafo los tramos con `seg.pasillo` y deja sólo para motos los de `seg.narrow` o tierra de
  menos de 5,5 m. Para "cruces": city.js supone que una rama (`seg.ramp`) termina en un nudo compartido con la
  calzada (ver README, "Accesos").
  Tanda 6: barrio.js guarda el auto en la arista del estacionado (`[ax, az, bx, bz, 0.88, car]`) y `obstacles()` la
  pasa entera si trae auto (para que collide.js lo pueda correr con parked.js); models.js `parkedMeshes` anota
  `car.slot = [mesh, n]` (qué instancia es cada auto). **Para "barrio" y el agente principal:** no sacar el sexto
  campo ni `slot`. **Para "gráficos":** las marcas de frenada (main.js, `marks`/`skid`) son un InstancedMesh con
  `CustomBlending` multiplicativo (ZeroFactor, SrcColorFactor), sin niebla ni tone mapping, que se aclaran a blanco
  para desaparecer; no se tocó ningún shader.
  Tanda 7: surface.js y damage.js son de física. car.js deja la chapa en `car.userData.body` (damage.js la abolla;
  **para el agente principal:** que siga siendo geometría propia sin índice, no compartida). sound.js `bocinazos`
  toca también el patrón que pide city.js en `c.horn` (lo consume en el mismo cuadro). **Para "sonido":** revisar
  si querés otro timbre para esos toques. collide.js `crash` acepta `log` como `resolve`. main.js arma lo que pisa
  cada rueda (`surfaceAt`) con `rainUniforms.wet` y se lo pasa a `drive`, aplica el daño y lleva `p.wreckT`.
  **Para "gráficos":** (1) los charcos que frenan salen de `puddle()` de surface.js con el hash de Hoskins sin
  seno en fp32; para que coincidan con los que se ven, `wetHash` de rain.js debería ser
  `vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z);` con la misma
  fórmula `pud` de siempre. (2) No hay partículas: para el polvo, `p.dust` (0-1 por rueda, en el orden adelante
  izq., adelante der., atrás izq., atrás der.; cero con lluvia) y `p.surface` (nombre de la superficie de cada rueda).
  **Para "sonido":** `p.surface` sirve para el ruido de piedras en el ripio y la tosca.
- Gráficos (luz, cielo, sombras, post-proceso, materiales y shaders, árboles: foliage.js, la parte de
  renderer/luces de main.js, post.js nuevo): agente "gráficos".
- Rendimiento (carga de tiles, workers, draw calls, LOD y `cull`, memoria): agente "rendimiento".
- Ediciones chicas en archivos de otros (rendimiento), con README "Rendimiento" (presupuesto y cómo medir):
  instancing.js nuevo (`zonedInstances`: instancias partidas por zonas, que usan `instances` de rail.js,
  signals.js y furniture.js; muchas instancias en un solo `InstancedMesh` no se recortan nunca); barrio.js
  `update`/`invalidate` y suburb.js `Neighborhood.update`/`restale` arman de a `BUILD_MS` (4 ms) por cuadro
  desde `World.cull` y rearman lo invalidado sin desarmarlo antes (`stale`); world.js `load` hace pausas entre
  etapas (`breathe()`), lo mismo el `.then` de la ortofoto; `Batch.tri` sin objetos por triángulo; las mallas
  de `Batch`, de `zonedInstances` y de las celdas tienen `matrixWorldAutoUpdate = false` (si se mueven, llamar
  a `updateMatrixWorld()`); main.js `travel` pone `next.compile` (`compileAsync` de cada tesela antes de
  mostrarla). Medir: survey/rendimiento.mjs y survey/huella.mjs. Tandas 2 y 3: models.js `parkedMeshes` arma
  también la caja de los estacionados lejanos y `parkedLod` reparte por distancia (barrio.js `lod`); world.js
  `pave` es async (pausa cada `PAVE_MS`) y `dispose` vacía `tiles`; suburb.js `Chunk.add` con caché de
  colores; main.js `travel` hace `cull` + `compileAsync(scene)` antes de sacar el cartel, y la calidad
  automática mira el cuadro del 20 % (sin teselas cargando, dos ventanas seguidas). Memoria al viajar:
  survey/memoria-viajes.mjs. Para gráficos: la sombra de lo chico y lejano no se tocó (README, "Rendimiento").
  Tanda 4: lru.js nuevo (`remember(map, key, make, max)`), que usan las cachés de teselas z11 de osm-details.js,
  roadside.js y villa.js (8 cada una); main.js `precompile(object)` (compila con `post.color` de destino, si no
  arma programas que no se usan), `renderer.debug.checkShaderErrors` sólo en desarrollo y `globalThis.__rigid`
  (ms y pasos de `drive`, para survey/rendimiento.mjs); world.js `sidesNear`/`sidesOfWorld` (la ayuda de consola
  `sidesAt(lat, lon)` ya no retiene el mundo viejo), `endKey` numérico y un cuadro de pausa entre
  `relief.fromLayers` y `relief.mesh`. Tanda 5 (relieve.js es de datos; edición acordada): `membrane`,
  `limitGrades`, `setRoads`, `fromLayers` y `mesh` tienen su versión en pasos (generadores `*Steps` que ceden
  entre vueltas, filas o celdas; las de siempre los corren con `finish`, mismo resultado byte a byte) y world.js
  `stepped` los corre en `load` con una pausa cada `PAVE_MS`. Quien agregue un bucle pesado ahí, que ceda
  (`yield`) adentro. survey/alturas-grilla.mjs compara alturas antes y después de un cambio. Tanda 5, memoria de
  video: **lienzos.js** (nuevo, lo primero que importa main.js) pide todos los contextos "2d" con
  `willReadFrequently` (en la CPU). Con los lienzos en la GPU, Skia perdía el contexto al subir las texturas en el
  primer cuadro y se caía el de WebGL (README, "Verificación"). Quien necesite un lienzo 2D en la GPU, que pida
  `{ willReadFrequently: false }`. **Para autos y motos:** models.js `ATLAS_LOD` = 1024 (los livianos de
  `loadModels({ lod: true })`, y `prepare` recibe el lado como cuarto argumento; el auto propio sigue en 2048;
  sin texturas, 4 × 4) y motos.js arma sus atlas de 1024 con celdas de 512. survey/memoria-gpu.mjs termina con
  el inventario por dueño; `REGISTRO=1` + `DEBUG=pw:browser` muestran el log del proceso de la GPU.
  Tanda 6: main.js `precompileVariants` (al viajar compila la escena dos veces, con la sombra del faro de un lado
  y del otro, y con la lluvia visible); world.js `load` hace tres pausas más (después de `streetProps`, de
  `streetDetails` y entre los pasos de las huellas: `alignHouses`/`mergeOsm`, `clipToRoads` + `refineHouses`,
  `villaHouses`, en el mismo orden); suburb.js `refineHouses` mira las cajas antes de `touches` (`close`, mismo
  resultado); ortho-analysis.js `calibrateSurfaces` busca los K vecinos sin ordenar todos los ejemplos (mismo
  resultado); models.js `ATLAS_LOD` lee `globalThis.__atlasLod` (para survey/auto-cerca.mjs, nuevo).
  survey/rendimiento.mjs: `perfil.tareas` (cada tarea larga del manejo con sus funciones), `PERFIL_CRUDO=archivo`
  guarda el perfil entero, los programas tardíos traen mapa, atributos y onBeforeCompile de su malla, y si la
  página no carga imprime el cartel y los `console.warn`.
- Ediciones chicas en archivos de otros (gráficos): district.js `districtLight` (la sombra horneada se
  esfuma a menos de ~230 m de la cámara, donde dibuja el sol de verdad); survey/comparar.mjs, captura.mjs y
  luz.mjs aceptan `CALIDAD=alta|baja` (la pone en la URL) y `GPU=1` (Chromium con la GPU por ANGLE/D3D11 en vez
  de swiftshader); luz.mjs espera la ortofoto como comparar.mjs.
- Ediciones chicas en archivos de otros (gráficos, tanda 2): walls.js y daylight.js nuevos (paredes con uso y
  hora del día). `weathered(material)` (walls.js) envuelve el onBeforeCompile de: world.js `facade` y
  `backdrop`, suburb.js `retail`, `walls` y `solid`, district.js `architecture` (que además tiene ladrillo:
  `brickMap`). world.js: el shader de calles (`roadMat`) recibe `nightUniforms` y suma el charco de las
  luminarias de noche, `roadY` nuevo, pasto con manchas secas en la rama de pasto y en el suelo teñido;
  `measuredTrees` recibe `(x, z) => this.ll(x, z)` para la especie por región. barrio.js: cables más finos y
  grises (sólo grosor y color en las tres llamadas a `cable`). main.js: `wallGround` (al lado de `const y`),
  la hora del día (`setHour`, tecla N, `?hora=`, faros del auto propio, `nearLamps`) y el tone mapping
  `CustomToneMapping` (ACES + la corrección de post.js, para baja); `antialias` del canvas sólo con
  `?calidad=baja`. survey/captura.mjs acepta `HORA=17.5`; survey/noche.mjs nuevo (capturas a varias horas).
  `NIGHT` de models.js lo mueve `setHour`.
- Ediciones chicas en archivos de otros (gráficos, tanda 3): campo.js (de biomas) envuelve `tuftMat` y `frondMat`
  con `litFromAbove` (foliage.js): la cara de atrás de cada plano de las matas salía negra (README, "Tanda 3").
  main.js: el `CustomToneMapping` de baja usa la misma curva nueva que post.js. survey/noche.mjs acepta
  `PUERTO`; survey/rayo.mjs nuevo (qué objeto hay en un píxel de la captura y qué le tapa el sol).
  **Para datos/mapa:** en Mar del Plata (-38.0055 -57.5426, rumbo 200) la mancha oscura de la calzada es el
  suelo (`suelo0`, con la ortofoto) 31 cm por encima de la calle: a (400, 560) de la captura el rayo pega en el
  suelo a y = 14,85 y en la calle a 14,54. Lo oscuro es la foto aérea de esa calle (con sus sombras) y la
  sombra del árbol de la derecha encima. No es de gráficos: el suelo tiene que quedar bajo la calzada.
- Ediciones chicas en archivos de otros (gráficos, tanda 4): world.js, rama de vereda de `roadMat` (más oscura,
  baldosa hasta más lejos, manchas) y parches de bacheo del asfalto (borde neto medido en metros con junta,
  color apenas más oscuro: el "charco" de Mendoza era eso). main.js: la máscara de las nubes del cielo
  promediada en cinco puntos. En lo mío: foliage.js `LEAF_GLOW` se apaga de noche (`leafNight`), daylight.js
  con hemisferio y exposición de noche más bajos.
  **Para datos:** la franja casi blanca de la plaza de Mendoza (-32.8895 -68.8458, rumbo 0; píxeles 850,392 y
  1000,400) es `suelo0s`, el suelo con la ortofoto (world.js, material "suelo"), no la vereda. La foto ya trae
  el sol y se ilumina otra vez: convendría comprimir los claros (albedo de la foto ≤ ~0,55).
  survey/rayo.mjs dice también dónde está la instancia que hace sombra y a cuántos metros está el tronco más cercano.
  **Para mapa:** el edificio blanco de la izquierda en Mar del Plata (-38.0055 -57.5426, rumbo 200; píxeles
  100,250 y 200,300 de la captura, a 47–53 m) es una caja con el material `solid` de suburb.js (o `plain` de
  villa.js: Lambert sin mapa, clave `onBeforeCompile() {}|muros`), sin ventanas porque la geometría no las trae.
  No está sobreexpuesta (188 de brillo, como el revoque blanco de Escobar): se ve lavada porque es lisa.
- Ediciones chicas en archivos de otros (gráficos, tanda 5):
  - world.js:
    - `roadMat` lleva `rainUniforms` y `WET_GLSL` (rain.js), con una línea `wetFloor` antes del charco de las luminarias.
    - `flat` pasa por `floorLamps` (daylight.js).
    - Sombreador del suelo: `uniform float wet` (×(1−0,3·wet)) y, sólo con foto (`img`), la curva de luminancia de la ortofoto, justo después de `map_fragment`.
  - barrio.js: `metal` pasa por `floorLamps`.
  - furniture.js: las cabezas de las luminarias se reparten entre `glass` (sodio) y `led` según `lampLed(x, z)`, y se exporta `lampGlassLed`.
  - main.js:
    - imports, `rainOn`, `rain` y `bounce` antes de `setHour`;
    - `overcast(...)` en `setHour`, con nubes, `wet` y `wetSky`;
    - emisivo del vidrio LED;
    - signo del peso en `nearLamps`;
    - la niebla toma `light.fogDensity`;
    - en `frame`, `bounce.update`, `rain.update` y los uniformes de lluvia de post;
    - la tecla L y `globalThis.__lluvia`.
  
  **Para datos (ortofoto):** la foto se usa como albedo y trae dos veces la luz. Le puse una curva en world.js (sombreador del suelo, comentada):
  - la luminancia pasa a L^0,85·0,8;
  - por encima de 0,35 se comprime hasta un tope de ~0,5;
  - la sombra horneada sube ~40 % y el pasto ~13 %.
  
  Si el pasto lejano en Sentinel o el tono de algún bioma quedan corridos, ajustá ahí la curva o pedímelo. No toqué el tinte del bioma, que va después.
- Edición chica en world.js (gráficos, tanda 6), **para mapa:** la banquina de las calles de tierra (`B.verges`,
  fajas de 31 cm a 2 cm sobre el piso) se arma ahora en trozos de 1,5 m y se saltea el trozo que cae sobre otra
  calzada (`foreign(..., 0.3, seg)`). En el cruce con una calle asfaltada tapaba el asfalto con placas de pasto
  dentadas (Escobar, -34.34962 -58.79316, rumbo 0). Si la banquina tiene que seguir hasta el cordón de la otra
  calle, ajustá el margen de 0,3 m.
- Ediciones chicas en archivos de otros (gráficos, tanda 7): daylight.js `carLamp`/`carBeam` (faros del tránsito en
  `lampLight`), post.js (gotas, limpiaparabrisas y reflejo del piso mojado), rain.js. En main.js:
  - `nearCars()` junta los 8 autos del tránsito más cercanos para los faros (daylight.js `carLamp`) y se llama
    en `frame` de noche, antes de `bounce.update`. `globalThis.__farosPrueba` suma autos de mentira para
    probarlo en una captura;
  - en `frame`: `post.final.uniforms.speed` y `ssr` (reflejo del piso mojado, post.js).
- **Para mapa y física (auto blanco en el medio de la calle, Escobar -34.34962 -58.79316 rumbo 0):** el
  "bulto blanco con un palito negro abajo" que sale en todas las capturas de ese punto es un **estacionado**.
  `rayo.mjs` da una malla con `userData.parked` y `lod` (models.js `parkedMeshes`, puesto por barrio.js), la
  instancia 0, con el origen en (-10; 25; 16) y a ~10 m de la cámara, en el medio de la calzada asfaltada. En
  ese cruce también pasa una calle de tierra (la banquina que tapaba el asfalto, tanda 6). Sospecho que barrio.js lo
  estaciona sobre el cordón de esa otra calle, o que parked.js lo corrió. No lo toqué: es de mapa (barrio.js)
  o de física (parked.js).
- **Para medir (rendimiento):** en calidad alta el cuadro pasa por post.js, que llama a `renderer.render`
  ~13 veces por cuadro (escena + oclusión + bloom + pase final). El cuadro entero es `globalThis.__draw()`;
  `renderer.info.autoReset` está en false y main.js pone los contadores en cero al empezar cada cuadro, así que
  `renderer.info.render` es el total del cuadro. `?calidad=alta|baja` fija la calidad (sin bajar sola).
  `globalThis.__sinPost = true` dibuja directo (sin post-proceso) para comparar.
- Generación del mapa (casas, edificios, calles, veredas, terreno, mobiliario urbano: world.js,
  barrio.js, suburb.js, district.js, avenue.js, furniture.js, signals.js, plaza.js (plazas, kioscos, garitas de
  barrios cerrados)…): agente "mapa". Enganches para los demás: world.js `cityStyle(lat, lon)` (hoy sólo el
  color del cantero de Córdoba; regiones puede devolver ahí sus parámetros), `tile.barrio.city` y
  `tile.barrio.taken` (usos del suelo que no son de casas), `house.school`/`house.block`/`house.church` en suburb.js.
- Cruces y autopistas (distribuidores, rulos, ramas de enlace, bajadas y subidas, puentes y viaductos,
  alturas de las calzadas elevadas, empalmes y cruces a nivel de rutas, rotondas de acceso: bridges.js,
  roundabout.js, footbridges.js, archivos nuevos que haga falta y la parte de world.js que arma alturas,
  empalmes y puentes de las calzadas): agente "cruces". Lo de bridges.js lo tenía "mapa" (estribos): mapa
  termina lo que tiene empezado ahí y se lo deja a cruces.
- Rutas y accesos (todo lo que rodea la ruta fuera de las manzanas: banquinas, alambrados, campo, carteles
  viales de Vialidad, peajes, controles, carteles de bienvenida y arcos de entrada a pueblos, paradores,
  gomerías, cartelería de la entrada a una ciudad; archivo nuevo roadside.js y los que haga falta): agente
  "rutas". La geometría de las calzadas y cruces es de "cruces"; las manzanas, de "mapa".
- Sonido (motor, rodadura, viento, choques, ambiente de ciudad y ruta: sound.js nuevo y la parte de audio
  de main.js): agente "sonido".
- Camiones (tractores, semirremolques, camiones con acoplado, tolvas, jaulas, cisternas, camiones de reparto y
  recolectores: trucks.js nuevo y entradas de camiones en `MODELS` de models.js con ediciones chicas): agente
  "camiones". models.js y el resto de los autos siguen siendo del agente principal.
  **Cómo se usan** (detalle en el README, "Camiones"): son modelos como los de models.js (mismo material,
  `fullGeometry`, `brakeGeometry`, `parkedMeshes`, atributos `lamp`/`head` para freno y noche), armados por
  código la primera vez que se piden. Tipos en `FOR_KIND`: `truck` (reparto), `semi`, `acoplado`,
  `recolector`, `volcador`.
  - Tránsito o estacionados de una pieza (fleet.js, barrio.js, roadside.js): `modelFor("semi", seed)` como un
    auto; `model.L`/`model.W` son las medidas del camión entero (hasta 18 m el semi y 20 m el acoplado: ojo
    con el largo del carril y los giros). Color: `truckColor(model.name, seed)` de trucks.js.
  - Articulado (tránsito de ruta y ciudad): `model.tractor` y `model.trailer` son dos modelos más (un
    InstancedMesh cada uno, `brakeGeometry(model.tractor, n)`); se mueve el tractor y
    `trailerFollow(model, x, z, h, state)` (convención del juego, `state = {}` por camión) da centro y rumbo
    del remolque. En la convención de three, `trailerMatrix(model, x, y, z, h, quiebre)`.
  - `truckFor(kind, seed, { lod: 0 })` da el completo (15-17 mil triángulos el semi) para la vitrina o de cerca;
    `modelFor` da el liviano (4-6 mil).
- Datos y terreno conducible (fuentes públicas de elevación, imágenes satelitales y cobertura del suelo;
  herramientas de descarga y procesamiento en `datos/` y `survey/`; dem.js, alturas.js y el relieve: cómo
  se arma la malla del terreno y cómo se ajusta a las calzadas): agente "datos". La geometría de calzadas y
  puentes es de "cruces"; lo que se construye encima del terreno, de "mapa".
  Tanda 8 (datos): en world.js `roadMat`, el Fresnel del agua (`WATER`) con tope 0,5 y reflejo más azul (para
  gráficos: el agua del lote de la calle); en relieve.js `eval`, fusión de la cama de 1,5 a 8 m según la calzada vecina
  (`href`). README, "Primaria y autopista a la par".
- Biomas (vegetación, suelo, cultivos, alambrados de campo y lo natural según la región: pampa, monte, estepa
  patagónica, bosque andino, yungas, selva misionera, Chaco, Puna, Litoral, médanos de la costa; biomes.js nuevo
  y los que haga falta): agente "biomas". La especie y el shader de los árboles (foliage.js) son de "gráficos":
  biomas elige qué y dónde, gráficos cómo se ve. Lo de al lado de la ruta (banquinas, carteles) es de "rutas".
  Tanda 9 (biomas): survey/rayo.mjs (de gráficos) acepta `ALTO=1` (la vista alta de biomas-capturas.mjs) y
  `SALIDA_ALTO`. **Aviso a rutas:** las cuñas beige lisas de la loma de Montecarlo (RN 12, -26,5378 -54,7241,
  rumbo 42) son la banquina de roadside.js: cuadriláteros planos de 6 m que en la loma quedan despegados del
  relieve (0,6 m por delante del suelo a lo largo del rayo) y sin textura. Biomas propone que `banquina` venga
  del bioma (en Misiones, tierra colorada 0x9a4c2e/0xa3563a) y acequias de hormigón en la cuneta de los oasis.
  **Aviso a datos:** en Agrelo (-33,118863 -68,889055, rumbo 184; o en la RN 40, -33,1206 -68,8798, rumbo 178)
  la cordillera no se ve de fondo: el horizonte queda plano (relieve lejano). **Aviso a mapa:** en las capturas
  de Montecarlo la consola dio `weeds is not defined` (barrio.js, `ditch`), quizá mientras alguien lo editaba.
  Hechas: world.js `load` calcula `bioma` (`loadBiomes`/`biome`/`biomeOf`) y, cuando llega `tile.cover`, llama a
  `campo(tile, …)` (campo.js) con los bosques `landcover`/`wood` y los viñedos `farmland`/`vineyard` (tanda 8)
  (`forests`). Tanda 8, en `pave` (de rutas): `dirtColor` (`bioma.calle` en tesela urbana, si no `bioma.tierra`)
  para la calle de tierra y sus cruces, y dos huellas más oscuras en el mismo lote `B.asphalt`. Y la imagen Sentinel-2 (`sat: img`); `pave` usa `bioma.tierra`/`bioma.banquina`/`bioma.cuneta` en caminos de tierra, cruces, banquina y cuneta. El relleno de
  `landcover` grass/wood/forest usa `bioma.pasto` si el bioma lo tiene (pajizo en el serrano). Si `loadCover` vence (15 s), otro intento con 60 s. El suelo (datos) tiene el uniform `grassK` (`grassTint(bioma.pasto)`): tiñe
  lo verde de la foto y el pasto de las laderas; los parches de OSM van con `coverMat` (copia de `roadMat`
  que tiñe el pasto). Con el verde de siempre no cambia nada.
  foliage.js (gráficos no trabajaba): especies nuevas en `SPECIES` con factor `trunk`, `t.species` en
  `measuredTrees` y `plantParts` exportado (hojas, sombra, mata, corteza y tronco para los arbustos de campo.js). Tanda 6:
  `conifer` en `SPECIES.pino` (copa en pisos) y fuste recto `pole` (malla aparte por celda, sólo con pinos o
  árboles `t.plant`); región `costa` en `treeRegion`/`MIX` (pinos en las veredas de Pinamar, Cariló y Gesell).
- Conurbano humilde (villas y asentamientos, barrios populares, calles de tierra con zanja, casas
  autoconstruidas, lo que hay en la calle de esos barrios; villa.js nuevo y los que haga falta): agente
  "conurbano". Se engancha a barrio.js/suburb.js con ediciones chicas (una llamada), sin reescribirlos.
  Hechas: world.js pide `popularZones` (al lado de `roadsideData`), envuelve `refineHouses(...)` con
  `villaHouses(..., popular)` y pone `tile.barrio.villa`; suburb.js `Neighborhood.build` le pasa las casas con
  `house.villa` a `villaHouse` (y suma `VillaParts.meshes()`), `update` no les pone `detailHouse`; barrio.js
  `build` llama a `villaStreet` por costado (devuelve true en un barrio popular y barrio.js lo saltea).
- Estilos regionales (arquitectura y calle según la ciudad o región: casa chorizo y PH, colonial del NOA,
  chalet marplatense, alpino de Bariloche, acequias de Cuyo, pueblo pampeano, NEA con galerías, Patagonia de
  chapa; regional.js nuevo): agente "regiones". Las manzanas siguen siendo de "mapa": regiones da los
  parámetros y piezas por región y se engancha con ediciones chicas (detalle en el README, "Estilos regionales"):
  suburb.js `build`: imports, `region`/`local`/`planes` al principio, `look = lookFor(...)` por casa (color,
  techo, caída sin medir, `steep`, `frontStrip`), una rama `regionalWall` en la cadena de paredes, `regionalPieces`
  después de los toldos, `chimenea` en el techo a dos aguas y la malla `local` en `cell.meshes`. barrio.js `build`:
  `reg` (vereda, alto, color y ligustro de los cercos, esculturas). world.js: `neighborhood.ll`,
  `tile.barrio.ll`, `walk` (color de vereda de `pave` y las esquinas), `walkGrass` (sin `lawnStrip` en el
  centro de Salta, Jujuy y Tucumán; barrio.js igual con `reg.calle.pasto`) y `streetSigns(..., dark)`.
  suburb.js también: `chalet` (pared de un piso y techo inclinado; `h` sale de `hData`). Con color medido
  de piedra o ladrillo (`paintKind` en regional.js), `regionalWall` usa la franja de ese material teñida
  (`look.tint`). Atlas regional: 512 × 2560 (20 franjas), unos 7 MB con mipmaps.
  Tanda 7, suburb.js: `solid = tejado(weathered(...))` (las tejas las dibuja el sombreador en las caras
  inclinadas de color teja); `tile`/`roofAdd` (faldones y alero con `tejaColor` si `isTeja`); `mirror` y
  `house` en el objeto de `regionalPieces`; en `update`, `moldurasCerca` por cada `h.molduras` (con el
  relieve). frontage.js: con `house.zaguan`, sin alero ni aire sobre la puerta ni rejas planas (el zaguán
  trae portal y rejas salientes). Esto vale también sin región: los techos de teja de todo el país.
  streetnames.js: parámetro `dark` (chapa negra en la Capital). Sin `ll`, o con `globalThis.__sinRegion = true`
  (para comparar o medir memoria: `SIN=1 node survey/regiones-memoria.mjs`), todo queda como antes.
  **Para mapa:** al tocar esas líneas de suburb.js o barrio.js, mantener las lecturas de `look` y `reg`.
  **Para datos, rutas y mapa (cordón alto de Salta, pendiente):** `regional(lat, lon).calle.cordon` da el alto del
  cordón (0,27 m en Salta, 0,22 en Jujuy, 0,15 a 0,2 en el resto). La altura que pisa el auto sale de la misma
  geometría que se dibuja: `World.curb` mira `t.ground` (veredas de `pave` y esquinas de `roundCorners` en
  world.js) y `t.barrio.ground` (Batch `b` de barrio.js). Para subirlo sin escalones hay que sumar `cordon - 0.15`
  en los tres lugares a la vez: barrio.js (cordón 0,145, franja 0,105, vereda 0,123/0,129, caras desde -0,13),
  `pave` (0,15) y las esquinas (0,15/0,152). Además hay que revisar el tope de lo que el auto acepta como cordón
  (~0,3 m). Regiones no lo tocó: `pave` y las esquinas son de mapa y cruces.
  **Para gráficos:** `regional(lat, lon).arbolado` da la mezcla de especies de vereda por región. Incluye `pino`,
  que foliage.js no tiene (costa y cordillera); faltan también las palmeras de los bulevares.
- Motos del tránsito (modelos de motos y motociclistas: entradas en `MODELS` de models.js con ediciones
  chicas y motos.js nuevo si hace falta): agente "motos". El comportamiento en el tránsito es de "física".
  Ediciones chicas en archivos de otros (motos): models.js `prepare` exportado con `cfg` como tercer parámetro;
  fleet.js `look()` toma `motoFor(seed)` de motos.js para el tipo `moto` (la caja provisoria queda mientras no
  cargan); main.js `await Promise.all([loadModels(...), loadMotos()])`; barrio.js (con "mapa" en pausa): en
  la lista de estacionados, en parte de los lugares sin auto, de 1 a 3 motos contra el cordón (más frente a
  los locales, y a veces una en la vereda), `c.motos = parkedMotos(motos)` junto a `c.parked`, y en `lod()`
  una línea que las apaga a más de 90 m (no tienen caja lejana: "rendimiento" puede sumarlas a `parkedLod`).
  Tanda 4 (con "conurbano" y "mapa" en pausa): villa.js `villaStreet` toma `ctx.motos` (barrio.js lo pasa: una
  palabra en la llamada) y pone 1 o 2 motos de trompa a las casas cada ~7 m, con su cápsula en `edges`;
  plaza.js `kiosks` devuelve también `placed.motos` (lugares en la vereda junto a la heladera) y world.js
  (después de `solid.add(group, flat)`) las agrega al grupo de la tesela con `userData.shared`, que `destroy`
  respeta para no liberar la geometría compartida (`import { parkedMotos } from "./motos.js"`). Tanda 5: esas
  motos llevan `userData.cull`/`far = 90` (las apaga `cull`) y chocan como dos postes de 0,35 m cada una
  (`motoPosts`, sumados a `postGrid` en `posts` de la tesela). **Para "mapa"** (que volvió): son tuyas, igual que
  las de barrio.js; están marcadas "agente motos" en plaza.js, world.js y villa.js.
  **Para "física":** `motoFor(seed)` devuelve un modelo como los de models.js (`L` 1,8 a 2,03 m, `W` 0,7 a 0,87:
  los que `fleet.add` ya devuelve para el choque) con piloto, a veces de reparto o con acompañante; la luz de
  freno va por `brake` como en los autos y el rolido de `set` la inclina. **Para "mapa":** `parkedMotos([{P, fx,
  fz, seed, color}])` da InstancedMesh de motos solas apoyadas en la pata (10°), para la vereda o el cordón.
- Cruces, tandas 4 y 5 (fuera de bridges.js/rasante.js). En world.js: `withNeighbors` (rasante.js) en la
  llamada a `gradeRoads` con los bordes de las teselas vecinas; **para "mapa":** junto al pie de un terraplén la
  vereda va con cordón amarillo (`bankWalk`, `bankStreet`, `bankOverlaps`) y sin `lawnStrip`, y `seg.walk` /
  `seg.curb` no se marcan ahí; **para "rutas":** la defensa metálica de autopista va a 0,4 m del borde (sobre la
  banquina) cuando el trozo va alto y no va en lo dibujado como tablero (`seg.viaduct`). **Para "física" y
  "tránsito":** `deckAt` (rasante.js) suma el peralte (`bankAt`) en ramas y autopistas de mano única que van altas
  (hasta 8 %, del lado de afuera de la curva), igual que `surfaceAt` y `pave`: el auto y city.js ya lo toman.

## Pendientes al cierre (21/12/2026)

**Al día:** la lista vigente es el "Falta" de "Tanda 14", "Tanda 13" y "Tanda 12" en el README; de lo de abajo ya se hicieron el auto en la calzada
de Escobar, las plantas sobre calles de servicio, las motos "invisibles" y las banquinas de la pampa.

Se cerraron todas las áreas a pedido del usuario, con `npm test` en 225/225. Lo que quedó para retomar, por área
(el detalle está en la sección de cada una en el README):

- **gráficos:** (faros de frente: vistos, bien, "Tanda 11") el talud de Gral. Paz sale empinado y amarillento; polvo por rueda (`p.dust`, `p.surface`); revisar Mendoza y la curva de luminancia con la ortofoto ya
  derecha; la vereda teñida por las ventanas de noche. Lluvia de noche: 47 → 49 ms por cuadro en esta placa.
- **regiones:** capturas de Los Troncos (tejas), Echesortu (molduras) y una chorizo de lejos; lo de la tanda 7 sólo
  está probado con tests.
- **mapa:** captura nueva de tierra-escobar (cerco con lo ralo corregido y los yuyos); entradas a pueblos (transición
  campo → quintas → barrio sobre la ruta; planteo en el README, código deshecho); la franja de pasto lima de
  barrio.js (`0x77804b` en `metal`) que no entra en la rama de pasto con textura; el auto estacionado en el medio
  de la calzada de Escobar (models.js `parkedMeshes`, lo pone barrio.js).
- **biomas:** nada de la tanda 9 quedó aplicado (selva en pared y palmitos de Misiones, pinos más densos, banquina
  laterita, álamos en columna y jarillas de Cuyo); el script que lo traía se perdió, hay que rehacerlo. La línea
  verde recta de agrelo-alto.jpg sigue sin identificar.
- **datos:** mirador abierto con la cordillera (Circuito Chico, Agrelo: -33.118863 -68.889055 rumbo 184); la bruma
  de horizon.js (una sierra a 5 km sale más lavada que una a 30 km); la franja casi negra de Agrelo y las manchas de
  Montecarlo; el amarillo de la estepa de Chubut.
- **cruces:** (cuñas entre ramas y carriles de las ramas: hechos, "Tanda 10") captura del trébol de Gral. Paz y Panamericana contra foto (secuencia desde -34.545162 -58.489053);
  `recorrer.mjs` por los rulos con el peralte puesto; mirar el cebrado (`gores`); el nombre del puente en la viga.
- **física:** GIFs de lluvia (frenada) y tierra (curva) en el navegador; confirmar en la telemetría que el rolido de
  9-12° viene de la pendiente del piso.
- **rendimiento:** a 120 km/h siguen ~50 cuadros de más de 100 ms en 45 s (Córdoba): ya no son shaders (prepare.js, README "Tanda 11"), es CPU: render, relieve.js, `pave`, celdas. Lo nuevo que se agregue a la escena manejando va por `world.gate.hold`. Medir con la GPU
  libre (con otros Chromium las corridas varían mucho).
- **choques:** `survey/paredes.mjs` con otras ciudades; plantas sobre calles de servicio; las motos que da por invisibles (Salta, Mendoza) están sin mirar.
- **sonido:** el timbre de las bocinas que pide city.js; ruido de piedras con `p.surface`. Motores grabados (23/12, README "Motores grabados"): que alguien
  escuche los WAV de `survey/cache/sonido/ahora` y ajustar la receta de cada auto (`AUTOS`, motores.js); probar en otra PC de la red local (sin AudioWorklet) si se
  corta con cuadros lentos; faltan tomas de un diésel arriba de 1600 rpm (hoy, encendidos sueltos), de un naftero común a fondo y de arranque.
  **Aviso:** quien agregue un modelo a physics.js, que sume su receta en `AUTOS`; si no, suena como el 208 (o la Hilux, si es diésel).

## Componentes de interfaz

La pantalla sale de `style.css` (variables arriba de todo: `--t-*` tamaños de letra, `--e*` espacios, colores con función, `--d1` a `--d3` tiempos y `--curva`) y de
`ui.js`. No hay selectores nativos, esquinas redondeadas ni vidrio esmerilado. **El lima (`--foco`) quiere decir una sola cosa: "acá estás"** (el cursor del menú
y, en el mapa, vos y tu camino). Bien, mal, alerta, peligro y policía tienen color propio. El teclado, el mouse y el joystick son un mismo cursor
(`Cursor` de ui.js): todo lo que sea botón o fila de ui.js ya se maneja con los tres y suena.

- **Agregar algo al taller** (nada de tocar index.html): `menu.taller.agregar(grupo, fila)`, con `grupo` "Armado", "Mecánica", "Chasis", "Pintura" o uno nuevo
  (se crea la solapa sola, p. ej. "Estética"). Después de cambiar algo por afuera, `menu.taller.pintar()`. En la consola, `__menu`.
- **Filas** (ui.js): `selector({ label, nota, opciones: [[valor, texto]], valor(), cambia(v), mirar() })` con flechas;
  `deslizador({ label, min, max, paso, valor(), cambia(v), suelta(v), texto(v), extremos: ["Blanda", "Dura"], mirar() })`;
  `muestras({ colores: [[valor, css, nombre]], valor(), cambia(v), otro })`. `mirar()` corre al pararse en la fila: sirve para la vista previa o la cámara.
  La fila devuelta tiene `pintar()`.
- Lo que ya sale de `PARTS` y `SLIDERS` (tune.js) aparece solo; con `grupo: "Estética"` va a otra solapa y con `nota: "..."` lleva una línea abajo del nombre.
- **Ficha antes y después:** `ficha(caja, [{ nombre, valor, antes, texto(v), mejor: "mas" | "menos", barra: 0..1 }])`.
- **Mensajes:** siempre `note(texto, ms, { tipo, clave })` de main.js, nunca un cartel propio. `tipo`: peligro, policia, auto, ruta, viaje, juego (en ese orden de
  prioridad; el resto espera en la cola). Con la misma `clave` se reemplaza en vez de repetirse. Cortos, en rioplatense, "Qué pasó · Qué hacer".
- **HUD:** se escribe con `pon`, `oculta`, `clase`, `barra` y `dato` de ui.js, que no tocan el DOM si el valor no cambió.
- Para abrir una pantalla desde una herramienta de survey/: `__menu.open("garaje")` (pausa, mapa, viajes, rally, garaje, taller, ajustes, controles, creditos).

## Trabajando en

- ui (terminado; queda el aviso). Nuevos: ui.js, avisos.js, vitrina.js, rally-panel.js. Ver "Componentes de interfaz" y README, "Interfaz: de página web a juego".
  **Pendientes:** probar con un joystick de verdad (se probó simulado) y en un teléfono (se probó táctil simulado, 844x390); en el garaje el auto
  de la calle no cambia hasta elegirlo (sólo se compara la ficha); no se corrió un tramo de rally hasta la llegada con el tablero nuevo.

- choques (terminado; queda el aviso). Nuevos: chapa.js, choques.js, choque-transito.js, restos.js, survey/choques.mjs, survey/choques-ver.mjs. Ganchos en
  main.js (`choques.sigue`, `choques.cuadro`, `p.huecos`, `blando`, `impact`) y en city.js (`this.choques?.` en separate, slide y dented). **Aviso a autos:**
  la chapa propia necesita `rm`, `head` y `tint`, sin índice y con la trompa a -z (README, "Choques"); el grupo 0 es la chapa.
  Segunda vuelta (24/12, README "El golpe, segunda vuelta"): roces, acoplados, motos, estacionados con chapa y el tirón repartido; gancho `p.rueda` en
  gente-dibujo.js. Pendiente: que el parabrisas astillado se vea con vidrio transparente (hoy sólo estalla); tazas genéricas, sin sacar la de la rueda; un
  estacionado chocado vuelve sano a su lugar si la celda del barrio se rearma; medir el tirón con la PC libre, y los huecos de 300 a 1300 ms de la placa
  al andar rápido (también sin chocar). **Pedidos a city.js:** `w.roll` se integra dos veces en un cuadro (`tumble` y `drive`); que el remolque lleve `kind`
  y siempre el mismo objeto (hoy se arma uno nuevo por consulta); que `separate` mire los remolques.
- gráficos (perfiles, terminado; queda el aviso). Nuevos: graficos.js, graficos-panel.js, sombra-pie.js, survey/graficos.mjs. **Aviso a todos:** en main.js ya no
  hay `low`: es `G` (graficos.js, los ajustes vigentes). Lo que corte por distancia o cantidad se pone ahí y sale de `G` o de `dibujo`, no de un `if`. Una
  sombra o luz nueva que cambie programas entra en `clave()`. Ediciones chicas en post.js, world.js (`cullDeep`, `radioCasas`), barrio.js y suburb.js
  (`dibujo.*`), daylight.js y rain.js (`lampN`, `carN`), index.html y style.css.
- aeropuertos (terminado; queda el aviso). Nuevos: aeropuerto.js, aeropuerto-dibujo.js, avion.js, vuelos.js, hitos/aeroparque*.js y
  public/aeropuertos/. **Aviso a mapa y tránsito:** en world.js `aero` (null en casi todas las teselas) nivela `rawHeight`, reserva `sites` y entra en
  `overlaps`; las calles de servicio del predio llevan `pasillo` y las de la plataforma no se arman. main.js: `Vuelos`.
- mapa (tanda 9, terminado; queda el aviso). **Aviso a datos, cruces y rutas:** las calles de tierra sin carriles
  en OSM tienen ahora `r[4]` y `r.ancho` de 5 m (minor), 6 (tertiary) o 6,5 (secondary) (world.js `DIRT_WIDTHS`,
  `dirtWidth`), no el de la asfaltada de su clase; las que la ortofoto da de tierra se angostan sólo en `r[4]` (el
  relieve ya está hecho con `r.ancho`). Sólo archivos de mapa (world.js, barrio.js).
- mapa (tanda 8, terminado; quedan los avisos). **Aviso a gráficos y biomas:** quinta.js nuevo. world.js marca las
  calles de quinta (`r.quinta`, por densidad de casas) y en ellas planta un árbol de banquina cada 7 m, sin los de
  vereda; `arch` les da radio de 4,4 a 6 y 1,4 m de inclinación. La especie y la forma siguen siendo de foliage.js.
  barrio.js tiene el material `ligustroMat` (el `hedge` de foliage `canopy`, oscurecido).
  **Aviso a datos:** edición chica en relieve.js. `setRoads` guarda `s.slope` en los tramos de tierra: la pendiente
  del DEM promediado (`ref`) a ±40 m del medio. `eval` achica la `ZANJA` entre 3 y 7 % y desde 7 % no la pone:
  queda como antes de la tanda 6. La prueba está en relieve.test.js ("ladera urbana"). Fue por la trinchera de
  Melipal (reg6-melipal-b).
- mapa (tanda 6, terminado; queda sólo el aviso). **Aviso a datos:** edición chica en relieve.js `eval` (const
  `ZANJA`: zanja en V de las calles de tierra de minor para arriba también en zona urbana; lo demás, igual), con su
  prueba en relieve.test.js. **Aviso a conurbano:** barrio.js `ditch` pone agua, matas y alcantarillas en esas
  zanjas fuera de las villas; `villaStreet` no cambió, pero el pozo de relieve.js también llega a sus calles de tierra.


- Avisos de rendimiento (tanda 4, terminada):
  **Caja blanca de copina5 (cerrado por rendimiento; corrige mi aviso anterior):** reproducida tres veces en el
  mismo punto (GPU=1 CALIDAD=alta, para los dos lados de la calle): no aparece. La geometría de 1,63 × 2,08 ×
  1,84 m que encontró mapa no es de los estacionados: es `clump` de foliage.js (8 tarjetas, 16 triángulos,
  material `leaves` con mapa y `alphaTest` 0,5), que usan las copas y los arbustos de campo.js (`zoned`,
  `far: 650`): 526 mallas así en la tesela de Copina. Las cajas de los estacionados (models.js `far`) no tienen
  textura y son de 22 triángulos, y las motos estacionadas se llaman "motos …" y no tienen caja. Lo más
  probable: una mata dibujada opaca mientras biomas cambiaba la textura de las matas esa noche (README, Biomas:
  "la textura de las matas era casi blanca"). Si vuelve a aparecer, mirar el alfa de esa textura.
  **Aviso a regiones (de rendimiento): "Page crashed".** Cada viaje dejaba vivo el mundo anterior entero: ida y
  vuelta Escobar ↔ Obelisco, heap 437 → 1.007 → 1.560 MB (después de `gc()`), 1 → 2 → 3 `World` vivos, sus
  `Barrio`/`Neighborhood` y sus `BufferGeometry`/`Mesh` de JS, aunque la GPU se liberaba bien. Lo retenía
  `globalThis.sidesAt` (world.js, una función por tesela armada dentro de `load`, que retiene todo el armado y el
  World); por lo mismo se quedaban las teselas que se descargan manejando, así que en una sola sesión larga
  (Mar del Plata, Comodoro: muchas teselas al manejar) el heap también tenía que subir (deducido, no medido). Arreglado (README, "Rendimiento": "Cachés por zona
  con tope; el mundo viejo no se soltaba"): sin ventana, después de viajar queda 1 `World`.
  **Número para regiones (tanda 5, con ventana):** la ruta de 5 viajes (`node survey/memoria-viajes.mjs 5197
  60`, 60 s quieto en cada parada, `gc()`) da heap 461 → 380 → 411 → 780 → 542 MB (Escobar, Córdoba, Bariloche,
  Obelisco, Escobar) y 1 `World` vivo en cada parada (columna `mundos`, nueva). Antes del arreglo: 450 → 1.658 MB
  y un `World` más por viaje. Escobar → Obelisco con ventana: 1 `World` desde que llega hasta los 90 s. El "3"
  de la tanda 4 no se repite. Si Chromium vuelve a cerrar la página en Mar del Plata o Comodoro, ya no es esto:
  correr `RUTA=escobar,mardelplata,comodoro,escobar node survey/memoria-viajes.mjs 5197 60` y mirar `mundos` y
  `heapMB`.
  **Regla para todos:** no colgar de `globalThis` ni de un arreglo de módulo una función armada dentro de
  `World.load` (ni de `build` de una celda): retiene todo lo de ese alcance.
  **Aviso a datos (de rendimiento): tirones de relieve.js.** Perfil de 30 s manejando a 120 km/h por Córdoba
  (`node survey/rendimiento.mjs cordoba --gpu --puerto 5197 --vel 33 --perfil manejo`), CPU incluida: `mesh`
  4,9 s, `decide` 4,3 s, `eval` 3,2 s (2,6 s propia), `sampleCell` 3,0 s, `fromLayers` 2,1 s, `setRoads` 1,1 s,
  `setUrban` 0,9 s, `membrane` 0,7 s propia, `blur` 0,4 s; dem.js `conditionDem` 1,4 s y `windowed` 1,0 s propia.
  Es más que `pave` (2,0 s) y que las casas (`refineHouses` 1,4 s). Es cálculo puro sobre arreglos (sin three):
  lo que más rinde es llevar `mesh`/`decide`/`sampleCell` a un worker (como ortho.worker.js) y pasar los
  `Float32Array` transferidos; si no, una pausa (`await breathe()`) cada 8 ms dentro del bucle por celdas,
  como `pave` (`PAVE_MS`). **Hecho en la tanda 5 (sin worker):** relieve.js con generadores `*Steps` (ver
  Dueños, rendimiento) y la misma malla byte a byte; README, "El relieve en pasos de 8 ms".
- datos (tanda 7, terminada). **Aviso a gráficos:** la foto del suelo (Sentinel y ortofoto del IGN) estaba espejada
  norte-sur en todo el país (ImageBitmap sin flipY); `groundTexture` en world.js la da vuelta en la uv. Lo que se
  ajustó mirando la ortofoto (curva, sombras horneadas, copas) puede verse distinto. También: agua oscura con
  reflejo en roadMat (color marca `WATER`), menos azul en lo verde de la ortofoto, DEM vecino en el borde de un z12
  (`sampleDemAcross`, dem.js) y cruces sin nudo partidos (`splitCrossings`, relieve.js). README, "Datos públicos". Antes: edité world.js (sombreador del suelo: taludes, laderas, grano con Sentinel; `fill`
  apoyado en el relieve), horizon.js (relieve lejano), main.js (`horizon.update(..., world)`) y foliage.js (`leafDepth`:
  tope 2,3 al refuerzo de alfa). **Para gráficos:** las manchas negras de Misiones eran la
  sombra de las matas (campo.js con `leafDepth`): en la cascada lejana cada tarjeta hacía sombra entera (brillo del
  suelo 16 → 40 con el tope). Si el asfalto negro de Mar del Plata y Mendoza está a la sombra de matas, es lo mismo.

- Avisos de mapa (tanda 4, terminada):
  **A rendimiento / motos (caja blanca de survey/cache/sierras/copina5.jpg):** no es de suburb.js ni de villa.js. Con
  survey/mallas.mjs, en ese punto las únicas mallas de 16 triángulos sin instancias son franjas planas del suelo de
  barrio.js. La única caja del tamaño de la de la foto es la geometría de un InstancedMesh con textura colgado de una
  celda de barrio.js (donde van los estacionados y las motos): 1,63 × 2,08 × 1,84 m, invisible en ese momento. Mirar
  si es un impostor de `parkedMeshes` (models.js `far`) o de `parkedMotos` que queda visible con el modelo sin cargar.
  **Aviso a datos:** en survey/cache/muestra2/mardelplata.jpg (-38.0055 -57.5426, rumbo 200, a la derecha) la loma
  de pasto termina en una pared casi vertical justo detrás de la vereda: el terreno baja de golpe al nivel de la
  calzada en vez de bajar en talud. No hay casa ni muro ahí (no es de barrio.js ni de suburb.js): es la malla del
  suelo ajustada a la calle. Las manchas oscuras sobre el pasto de esa foto serían las matas de campo.js (biomas;
  los baldíos de barrio.js van sólo en calles `minor`): si su textura tiene el fondo transparente en negro, las
  mipmaps oscurecen los bordes y de lejos se ven negras (en barrio.js se arregló con un fondo casi transparente
  del color de la mata).

## Ultra: piso y plantas (23/12)

Módulos nuevos: `cine-suelo.js`, `cine-pasto.js` y `cine-arboles.js` (sólo Ultra). Lecciones en el README ("Ultra: el piso y las plantas"). El pasto sale de
un plano visto desde arriba: una malla nueva apoyada en el piso lo tapa sola; si es vegetación, hay que darla de alta en `Plano.dibuja`.
Pendiente: lo mojado del piso, el agua y el paso de árbol cercano a lejano están como en Alta; pasando los 44 m, donde la foto es muy pelada se nota dónde termina el
pasto; medir aparte los sombreadores con la placa libre.

## Cuadras argentinas (23/12)

Módulos nuevos: `linea.js` (frente sobre la línea municipal, parcelas, ochavas), `lotes.js` (tapia, playón, obra, reja) y `cantero.js`; prueba
`linea.test.js`; medidores `survey/cuadras-lotes.mjs` y `survey/cuadras-fps.mjs` (dos servidores o dos opciones alternados). Detalle en el README ("Cuadras
argentinas"). El centro porteño ahora pide GBA/Overture como el resto. Falta: canteros fuera de la Capital (la foto corre los árboles), más
nombres en los carteles (se repiten), canchas en los baldíos y bajar el costo de Almagro.

## Entrada animada al taller (22/12)

Módulos nuevos: `garage-escena.js` (línea de tiempo, sin three.js), `garage.js` y `garage-sonido.js`; prueba `survey/garage-escena.mjs`. Mientras
`garage.activa`, el auto lo mueve la escena y la física no corre. Lecciones en el README ("Entrar al taller").

## Tuneo estético y animaciones del taller (24/12)

Módulos nuevos: `estetica.js` (qué se elige y cómo se guarda), `pintura.js`, `molde.js`, `piezas.js`, `llantas.js`, `vestidor.js` y `taller-estetica.js` (las filas del panel); pruebas
`estetica.test.js`, `survey/propio.mjs` (sin GPU: tomas con `estetica` o `juego`), `survey/molde.mjs` y `survey/garage-escena.mjs` (casos `tuneo` y `pantalla`). Detalle en el README.
- **Una opción nueva:** va en `OPCIONES`, `MEDIDAS` o `COLORES` (estetica.js), con su sector y su gesto en garage-escena.js (`SECTOR`, `GESTO_DE`; la prueba avisa si falta) y su lugar en
  `GRUPOS` (taller-estetica.js). Para cambiar el auto desde el código, `garage.tunear({ llanta: 2 })` o `car.userData.viste({ ... })` sin animación.
- El color del auto propio ya no se hornea en la malla: es un uniform (`U.pinA`). `choose` sigue andando igual.
- **Aviso a talleres (taller.js):** la mancha de aceite en (-2,75; -2,9) queda al lado de la rueda trasera derecha y parece una sombra despegada; corrida medio metro para el centro no confunde.
- Pendiente: capó que se abre.

## Tanda 18 (22/12): gente, rutas con vida, lugares a mano y gráficos

Módulos nuevos: `gente*.js`, `rutas-vida*.js`, `animales.js`, `caravana.js`, `hitos*.js` y `hitos/` (una zona por archivo); visor
`survey/hito.mjs` (por software, 2 s) y `survey/gente-juego.mjs`. Lecciones y pendientes en el README ("Tanda 18").

## Mapa, aparición y menú (22/12)

Módulo nuevo: `minimapa.js`. Medidores: `survey/fluidez.mjs` y `survey/cancelar-viaje.mjs`. Lecciones en el README ("Mapa, aparición y menú más
fluidos"). La llegada (`landing`, swoop-plan.js) la usan el hilo del satélite y la cámara: se cambia una sola vez, ahí.

## Tanda 17 (22/12): física, mecánicas, defensas y tránsito

Módulos nuevos: `gomas.js`, `aire.js`, `picadas.js`, `autodromo*.js`, `rally*.js`, `vida*.js`, `defensas.js`, `borde.js`; medidores
`survey/arranque.mjs`, `conductor.mjs`, `vida.mjs`, `picadas.mjs`, `rally.mjs`, `autodromo.mjs`, `vuelta.mjs`, `defensas.mjs` y
`entrada-pueblo.mjs`. Lecciones y pendientes en el README ("Tanda 17"). `npm test` también corre los tests copiados en `survey/cache/`:
los respaldos van afuera del proyecto.

## Tanda 16 (22/12): interfaz, viaje por satélite, talleres y escape

Módulos nuevos: `menu.js`, `gps.js`, `swoop*.js`, `orthotile.js`, `knock.js`, `tune.js`, `taller*.js`, `escape.js`. Detalle y lecciones en
el README ("Tanda 16"). Lo que reserva lugar para un edificio propio va como `site` (`Forecourt`) antes de armar calles y casas.

## Tanda 15 (22/12): modo libre

Módulos nuevos: `weather.js`, `effects.js`, `police.js`; medidores `survey/libre.mjs` (con pantalla) y `survey/persecucion.mjs`
(sin pantalla). Detalle, lecciones y pendientes en el README ("Tanda 15").

- **Esquinas sin nudo (terreno, pendiente).** Una calle que llega al medio de un tramo largo de otra no comparte nudo con ella (Riestra y Av. Argentina, Lugano, -34.6728,-58.4700): la rampa
  del puente llega 1 m alta. Partir el tramo en ese punto antes de `gradeRoads`; mirar esquinas, veredas y grafo del tránsito.

## Ultra: fachadas (23/12)

Módulo nuevo: `vidrios.js` (huecos, habitaciones, reflejos, relieve; sólo en Ultra), con `vidrios.test.js`. Detalle y lecciones en el README ("Fachadas de Ultra").
- Quien agregue una ventana, puerta o cartel a un atlas de paredes (suburb.js, locales.js, regional-piezas.js, villa.js, `wall` de world.js) la avisa con `rec?.hueco` y `rec?.vidrio`.
- Quien cambie el sombreador de `centro-muros.js`: `centroCine` reemplaza trozos de texto y tira un error si no los encuentra (lo cubre la prueba).
- Pendiente: la luz de los locales en la vereda del centro porteño (sólo está en suburb.js); los carteles pintados sobre negro casi no alumbran; el reflejo de enfrente
  es inventado (en el campo también hay casas); las ventanas prendidas cambian entre 150 y 230 m al pasar al dibujo de lejos.

- **Memoria en el conurbano denso (pendiente, prioridad alta).** Laferrere (-34.7560,-58.6000) en Alta: ~90.000 casas en 4 teselas, 870 MB de JS retenidos y 340 de geometría antes de las casas del
  censo; con ellas, 944 y 380 (`survey/memoria.mjs`, con limpieza de basura; `SIN=hogar` las saca). La pestaña se cerró dos veces al cargar ahí el 23/12, con otros Chromium abiertos; la tercera
  aguantó 60 s (`survey/cierre.mjs`), así que la causa no está confirmada. Ver qué guarda cada casa (`neighborhood.data`) y los arreglos de geometría que quedan en JS después de subirlos.

## Ultra: imagen y luz (23/12)

Módulos nuevos: `cine-post.js` (luz indirecta, contacto, aire, reflejos, final) y `cine-nubes.js`, con `cine-post.test.js`. Detalle y lecciones en el README ("La imagen de Ultra").
- En Ultra el mapa de sombras es `BasicShadowMap`: quien lea `shadowMap` en un sombreador propio recibe profundidad cruda, sin comparador. Quien cambie el bloque `CLOUDS` del cielo
  de main.js: `cieloCine` lo reemplaza por texto.
- Si se toca el color, la bruma o las ventanas de Ultra, repetir la comparación contra Alta del README (percentil 5 y desvío).
- Pendiente: mirar tirones manejando, el taller y la vista aérea; los rayos entre
  los árboles se notan poco; los reflejos sólo ven lo que está en pantalla.

## Ultra: relieve lejano (23/12)

Módulos nuevos: `lod.js`, `lod-malla.js`, `lod.worker.js` y `nieve.js`, con `lod.test.js`. Detalle y lecciones en el README ("Mucha distancia de dibujo").
- Quien cambie el color del suelo de world.js: `colorea` (lod-malla.js) repite esas cuentas para lo lejano.
- `scene.fog.density` es negativa en Ultra (el techo de la bruma): leerla con `Math.abs`.
- **A suelo / datos:** desde arriba, con sólo Sentinel, el suelo cercano de Bariloche y Siete Lagos sale gris con manchas turquesa (-40.78,-71.58): es el tinte de lo verde azulado en world.js.
- **A suelo / datos, lo más visible:** en Siete Lagos (-40.78,-71.58) las teselas cargadas salen casi sin árboles aunque WorldCover da ~90 % de bosque (1272 a 1755
  instancias en tres de las cuatro). Igual en el servidor de antes y con `?lejano=0`; una hora antes, el mismo lugar salía con bosque. Sin causa encontrada.
- **A imagen:** al pasar de Alta a Ultra salen avisos "Mismatch between texture format and sampler type" durante el cambio, también con `?lejano=0`.

## Ultra: autos (23/12)

Módulo nuevo: `cine-autos.js` (sonda de reflejos, cabina, ópticas, tierra y gotas, humo), con `cine-autos.test.js` y `survey/cine-autos.mjs`. Lecciones en el README ("Autos en Ultra").
- Una malla que no tenga que salir reflejada en los autos: `userData.sonda = false` o un nombre que entre en `CHICO`.
- Quien cambie el sombreador de `modelMaterial` (models.js) o el de effects.js: `autoCine` y `humoCine` reemplazan trozos de texto; lo cubre la prueba.
- Pendiente: medir el costo con la PC libre; reflejos de 128 algo borrosos de cerca (`LADO`); los camiones siguen con vidrio opaco; los otros autos no se reflejan en la chapa;
  mirar el taller en Ultra y la llamarada del escape.

## Interior, ópticas y chapa del auto propio (23/12)

Módulos nuevos: `interior.js` y `opticas.js`, con sus pruebas; `survey/propio.mjs` (vitrina), `survey/autos-pulir.mjs` y `survey/autos-ajustes.mjs`. Lecciones en el README ("El auto propio por dentro").
- Quien cambie models.js: cine-autos.js reemplaza trozos de texto exactos de ahí.
- Pendiente de post.js: la oclusión de pantalla deja una mancha negra alrededor de los espejos (se nota en autos blancos).
- Pendiente: cámara interior; taller por dentro y taxi y patrullero manejados de cerca; el costo en el juego en Ultra contra la versión de antes.

## Persecuciones (23/12)

Módulos nuevos: `patrulla.js` (cómo maneja el patrullero), `radio-policia.js` (frases) y `corte-dibujo.js` (conos y pinches); medidores `survey/persecuciones.mjs` (sin pantalla) y
`survey/corte.mjs` (con pantalla). Lecciones en el README ("Persecuciones que se sienten bien").
- En archivos de otros: `chase()` y el minimapa de main.js, `#radio` en index.html y style.css. `city.js` no se tocó: `courtesy` ya aparta al tránsito con la sirena.
- `police.corte`, `police.zona` y `police.fase` son para leer desde afuera; main.js pone `police.mojado`.
- Quien cambie `spawnCop`, `courtesy` o `collide` de city.js: volver a correr `node survey/persecuciones.mjs` (con SEMILLAS=3, cerca de un minuto y medio).
- Segunda vuelta (24/12): `moviles.js` (qué móvil y de qué fuerza sale en cada lugar), tránsito para filtrar en `ritmo.js` y `city.js`; medidores `survey/filtrar-real.mjs`,
  `survey/volcar-corredor.mjs` y `survey/persecucion-pantalla.mjs`. En archivos de otros: `fleet.js` (alta de `movil_hilux` y `movil_p208` en `MODELS`, barra y guiñada). Lee `noPasar` y
  `ladoMixto` de rutas-detalle-plan.js y `world.ll`; main.js no se tocó.
- Pendiente: jugarlo a mano; las marchas atrás de los patrulleros no bajaron (0,8 por minuto en autopista, 1,9 en ciudad); en ciudad y en la RN 33 alguno todavía aparece a la vista muy de vez en
  cuando; en ruta de doble mano a 140-170 queda algún choque sin salida; los patrulleros no vuelcan; en la vista del capó la X no mira para atrás (main.js) y ahí no se ve quién te sigue.

- **Trelew, -43.246200,-65.302275:** la conexión de 13 m entre las dos manos de Gobernador Lezana, a distinta altura sobre una loma, deja 40 a 50 cm de escalón. Son calles al ras (sin puente): es la cama de `relieve.js`, el mismo caso que Riestra y Mar del Plata. `survey/esquina.mjs` lista las calles de un punto.

- **Cuadro en Alta (Obelisco, 23/12):** 37 ms con 1,32 M triángulos; el tránsito casi no pesa (idea del tránsito lejano liviano, descartada). A media resolución 59 → 39 ms y todo liso 19: no son los píxeles ni un material solo (`survey/que-material.mjs`). Falta repetir con la placa libre.

- **208:** astilla blanca arriba del lente del faro derecho (chapa nueva, se ve en la vitrina de tres cuartos de frente).

- **Rutas en detalle (`rutas-detalle*.js`, 23/12).** En archivos de otros: world.js (`Batch.tri` rellena uv, asfalto y borde en `pave`, `prepararRutas` antes de pavimentar,
  `rutasDetalle` antes de los muros) y muros.js (`metalica`). Quien toque la rama de asfalto de roadMat: uv.y entre 10 y 50 es ruta de campo.
  En `World.cull`, `detalleDeRutas` recorta por calidad. Pendiente: medir con la placa libre; la punta abatida frena en seco (en la realidad el auto se sube); los accesos a pueblos
  (arco, bulevar, luces) siguen como estaban en roadside.js; nombres de ríos en los puentes.

## Montaña (23/12)

Módulos nuevos: `geologia.js` (qué roca y cuánta nieve), `roca.js` (sombreador), `montana-plan.js` (dónde va cada piedra), `montana-vista.js` y `montana-tesela.js`, con
`geologia.test.js` y `montana-plan.test.js`; `survey/montana-costo.mjs` mide con y sin (`?montana=0`). Lecciones en el README ("Montaña").
- Quien cambie el color de la roca o la nieve en `roca.js` o en el suelo de world.js: `colorea` (lod-malla.js) y `farMesh` (horizon.js) repiten la cuenta.
- El mes es el de la PC, o `?mes=7`. No hay estación en el menú. La nieve no cambia el agarre, y los árboles, los techos y la calzada no se tapan.
- **A relieve:** al pie de algunos cortes la malla del suelo hace dientes triangulares que asoman delante de los muros (Miranda, -29.348897,-67.754668).
- **A campo:** los alambrados suben por laderas de más de 40° (Quebrada de las Conchas, -26.015738,-65.680483).
- Pendiente: bajar el costo de la roca (1,5 a 3 ms de placa en el peor caso medido) y medirlo con la PC libre; en Garibaldi con nieve (-54.689887,-67.838060, `?mes=8`) asoma un
  pico blanco en punta en el horizonte, sin mirar si ya estaba; los ríos que cruzan sin puente en el mapa siguen pasando por debajo del terraplén; piedras que caen en el momento; salpicadura propia en los vados.

## Calles vividas (23/12)

Módulos nuevos: `calle-viva.js`, `calle-piezas.js` y `veredas.js`, con `calle-viva.test.js`; `public/subte.json` sale de `survey/subte-osm.py`. Lecciones en el README ("Calles vividas").
- En archivos de otros: conurbano.js (`armar`, `viejo`, `calle` en el constructor), world.js (dos líneas donde crea `Vivo`), grafitis.js (el atlas ahora mide `LADO` × `ALTO`),
  cuadra.js y suburb.js (`vanosDeBalcon`).
- Quien agregue un dibujo al atlas de grafitis.js: quedan 512 px menos lo de `calleViva`; la prueba avisa si no entra.
- Quien cambie el sombreador de `roadMat`: `materialPisos` (veredas.js) mete su rama por texto; si no encuentra el lugar avisa por consola, y lo cubre la prueba.
- `c.hay` (celda de `Vivo`) dice qué puso y dónde: `mercaderia`, `oficio`, `cancha`, `andamio`, `zanja`, `feria`, `subte`, `terraza`...
- Pendiente: de noche la mercadería sigue en la vereda con el local cerrado; el centro porteño no tiene cordón ni piso por frente (es de district.js y world.js); los
  bacheos en la calzada, que necesitan que city.js los esquive; la feria está todos los días.

## Desgaste y materiales por región (23/12)

Módulos nuevos: `desgaste.js` (con su prueba) y `oxido.js`; ganchos en walls.js, suburb.js, villa.js, regional-piezas.js, regional.js, cuadra.js, centro-muros.js, foliage.js, furniture.js, signals.js y streetnames.js. Lecciones en el README ("Desgaste").
- El color de los vértices de las paredes lleva una marca (rojo + 8·n, azul + 2·n). Quien lea o escriba `color` en esas mallas tiene que contarla; quien arme lotes nuevos, llamar a `marcar` o quedan con un desgaste parejo.
- `foliage.js` usa `matrix.elements[7]` del tronco para el tono de la corteza.
- `vidrios.js` y `centroCine` reemplazan trozos de texto exactos de walls.js y centro-muros.js: no se tocaron esas líneas.
- Pendiente: óxido en defensas de ruta, barandas y dorso de carteles; ramas y follaje propios para plátano y tipa (hoy cambia el tronco, no la forma); contrafrentes con caños.

## Campo trabajado (23/12)

Módulos nuevos: `rural.js` (arma la tesela), `rural-datos.js` (OSM), `cultivos.js` (zonas, calendario y lotes), `cultivos-malla.js`, `campo-piezas.js`, `labores.js` y
`eolicos.js`, con `cultivos.test.js` y `rural.test.js`; `survey/osm-campo.py` arma `public/campo/` y `survey/campo.mjs` captura y mide. Detalle en el README ("El campo trabajado").
- En archivos de otros: world.js (`agro`, `sinInvernaderos` antes de las casas, `rural(...)` en vez de `campo(...)`, y una línea en `cull`, `obstacles`, `hit` y `dispose`), horizon.js
  (`capas`, para tapar los aerogeneradores). campo.js ya no hace surcos ni viñas y biomes.js perdió `segmentLots`, `lotCrop`, `cultivo`, `silos` y `hileras`.
- `?mes=` es el mismo de la nieve (geologia.js, `mesActual`). `?cultivos=0` apaga lo sembrado y lo construido.
- Lo que se apoye en el campo puede preguntar `tile.rural.hit(x, z)`: galpones, corrales, invernaderos, paneles y silobolsas.
- Pendiente: Olmos costó más de 1 ms (ver el README); medir con la placa libre; los perfiles Baja y Muy baja sólo acortan el alcance, no siembran menos; chocar a mano una máquina, un galpón y un alambrado; Ultra y Muy baja sin mirar; la yerba
  y el tabaco sin comparar con fotos; las zonas y porcentajes son aproximados: se podrían ajustar con las estimaciones agrícolas oficiales; montes de reparo sólo en cascos inventados.

## Puentes sobre agua (23/12)

Módulos nuevos: `puentes-grandes.js`, `puentes-tren.js` y `hitos/puente-zarate.js`; medidor `survey/puentes-ver.mjs`. Lecciones en el README ("Puentes sobre ríos y lagos").
- En archivos de otros: world.js (`cortar`, base de las cadenas de puente, `viaEnPuente`, `veredaDePuente`, `mismoTablero`), main.js (`world.apoyo`), `lod.js` y `agua-vista.js` (agua turbia lejana), `hitos-vista.js` (`nivel`).
- Quien toque la altura de un puente grande: sólo la tabla `GRANDES`; los modelos y la vía la siguen.
- Pendiente: el alto de Posadas-Encarnación (30 m) es estimado por la altura de las barrancas, sin gálibo publicado, y el centro del Fray Bentos sale de un informe de la CARU, no de un relevamiento.
- Pendiente: los puentes medianos sin nada abajo suben igual 6,2 m sobre la barranca (Río Cuarto queda a 15 m del agua). Bajarlos exige que las dos teselas vean todo el puente.
- Pendiente: Salto Grande tiene 13 cm de escalón entre teselas (-31.27857, -57.93099); dos calles sin `bridge` pisan una laguna (-33.03203, -68.89526 y -26.82475, -65.18405).
- Pendiente: desde arriba de un puente, el agua a más de 1 km sigue pálida: lo que queda es la bruma, no el reflejo.
- Pendiente (vuelta 1): isleta angosta con árbol en la punta y vereda dentro de la calzada, a la entrada de la rotonda del Parque Don Tomás, Santa Rosa (-36.621023, -64.303505).

## Plaza San Martín de Escobar (23/12)

Rehecha de cero: `hitos/escobar-plaza.js`, `hitos/escobar-plaza-datos.js` (medidas) y la ficha nueva `escobar-esquina`. Detalle en el README ("Plaza San Martín de Escobar").
- En archivos de otros: world.js (import, `fueraDeHitos` en la capa `water`, `conArboles` en `arch`, `conFaroles` en `lamps`), foliage.js (`t.tinte`), hitos.js y hitos-kit.js (material `suelo`).
- Pendiente: el lugar exacto del monumento al Bombero, las especies de los árboles sin nombre en la nota y las alturas (estimadas de las fotos); los edificios altos que se ven detrás de la plaza
  y los demás frentes (sólo se hizo la esquina de Estrada e Yrigoyen); vistas de arriba, las copas del juego se ven ralas y en estrella (foliage.js, vale para todo el país);
  un yuyo del generador asoma en el cordón de Yrigoyen; Ultra y Muy baja sin mirar.
- Pendiente (vuelta 2): faltan arbustos en las laderas de la estepa (RN 40 en Esquel, -42.29298,-71.23779); cuña oscura en la banquina de la RN 74 (-29.68336,-67.36064); `prepare.test.js` se trabó una vez con la PC al 90 % (sola pasa siempre).

## Revisión pareja de los autos (23/12)

`opticas.js` (`OPTICA_LEJOS`, `opticasLejos`), `models.js` (`rotulos`, `zonas`, `adornos`), `motos.js` (`guinosMoto`), `interior.js`, `taller.js` (piso y paredes usados) y `guinos.test.js`; herramientas `survey/revision-autos.mjs`
(la ficha) y `survey/autos-livianos.mjs` (los `-lod`, desde el completo pulido). Detalle y puntajes en el README ("Revisión pareja de los autos").
- Un auto nuevo: `autos.mjs` → `autos-pulir.mjs` → `autos-livianos.mjs`, y sus medidas en `OPTICAS`; sin ellas las ópticas del tránsito quedan como antes. `AUTOS=carpeta/` prueba glb sin publicar.
- Pendiente: el O 405 es un modelo injertado (el panel del chofer se corrigió el 24/12); un colectivo CC-BY mejor pide cuenta para bajarlo. El quiebre del paragolpes de atrás del 208 es de la forma: con el sol
  de atrás marca un parche claro. Con el auto a -70 mm se ve la pestaña negra del borde de los pasarruedas en Gol, R12 y Corolla. La luz de atrás de la Honda 70 toma también el portapatente.
- Pendiente: medir de nuevo en Media con la placa libre (dio 0,8 ms con otros agentes usándola; en Alta, 0,08); los vidrios del tránsito en Ultra de noche se ven grises con una cámara puesta a mano.

**Pendiente de la vuelta por el norte y la cordillera (24/12):**
- San Juan (-31.534091,-68.525453): quedan 3 copas bajas sobre la calzada (eran 13).
- San Salvador de Jujuy: el pretil sobre la calle (-24.189560,-65.301285) puede haberse ido con `pisosReales`; volver a auditar.
- Liniers, 7 cruces con menos de 4,6 m libres: ramas a 1,3 y 2,3 m sobre otras que ya vienen subiendo en -34.63431,-58.52936 y -34.63407,-58.52988; 3 m en -34.63638,-58.52401. `survey/galibo.mjs nombre,lat,lon`.
- Fachada de chapa de 3 pisos en Córdoba (-31.40809,-64.18850, rumbo ~300) y álamos en hilera en Esquel.
- La carga de San Salvador de Jujuy sigue ~20 s más lenta que la copia vieja con la PC cargada (64 contra 45): faltan `contencion` (3 s) y `cerrarFrentes` (2,5 s); medir con la PC libre.

## Clima por región y viajes (24/12)
Archivos: `clima-regional.js`, `clima.js`, `clima-vista.js`, `weather.js`, `viajes.js`, `viajes-panel.js`, `tuneles.js`, `public/clima.json`, `public/viajes/`, `survey/clima-*.mjs`, `survey/viajes-*.mjs`. Detalle en el README ("Clima por región" y "Viajes sugeridos").
- Pendiente: el autotránsito y los demás autos no pierden agarre con la nieve ni los mueve el viento.
- Pendiente: los pastos y árboles sólo se mueven más con el viento en Ultra (`cine-pasto.js`).
- Pendiente: costo de los efectos con la placa libre (el ruido fue de 1 a 2 ms). Media y Muy baja, sin mirar con el clima nuevo.
- Pendiente: unos 150 m a la salida de Bariloche (km 2 de `ruta40-comarca`) el GPS dice "Pegá la vuelta" yendo bien; otros avisos de vuelta (Purmamarca, el retorno de la RN 7) son reales.
- Pendiente: mirar en el juego los túneles de ruta de 200 a 460 m de otros lugares (`tuneles.js` los pavimenta por arriba); sólo se miraron dos tramos de la RN 7.
- Pendiente: dos copas flotando lejos en la RP 11 (-36.73473, -56.70293, mirando al sur). No son del clima; ya estaban.
- Pendiente: la RP 11 al sur de Villa Gesell está en obra de duplicación en OSM; cuando la abran, volver a correr `survey/viajes-armar.mjs costa-atlantica`.
- Pendiente: un manchón de tierra tapa media calzada de la RN 40 en Siete Lagos (-40.61101, -71.67761), con borde dentado; sin investigar (terreno o empalme de ripio, world.js).
- Al tocar las calles (grafo, giros, teselas) conviene correr `survey/viajes-revisar.mjs`.

## Motos y camiones de cerca (24/12)

`motos-taller.js`, `cabinas.js`, `camion-piezas.js`, `fleet.js` (malla de cerca y ruedas), `RODAR` en `models.js`, `CAMION` en `opticas.js`. Detalle en el README. Ganchos: `city.view.ojo` en main.js y `oculta` en choques.js.
- Pendiente: un camión chocado pasa a la malla liviana (se nota de cerca: pierde las tuercas y la parrilla fina); la horquilla de las motos no gira con la rueda; las motos cargan 1 s más lento (casi todo es `prepare`).
- Pendiente: en Ultra, a 2 m, la sombra dentro de la llanta de los camiones sale en dientes de sierra (hundir el disco de la malla liviana no lo cambió). El primer vehículo de un mundo recién
  cargado en Ultra tarda 4 a 5 s en verse, mientras compila su programa (`Arrivals`, para todos los vehículos). El guardabarros de adelante del scooter tiene unas manchas.

## Metrobús (24/12)

`bus.js` (qué va en cada costado, estaciones, suelo), `bus-vista.js` (mallas y carteles), `bus-transito.js` (colectivos), `public/bus/` (lo saca `survey/bus-datos.py`). Detalle en el README. `?bus=0` lo apaga.
- Ganchos en archivos de otros. world.js: datos, `marcarBus`, anchos, `overlaps`, `gated`, `noses`, paradas (`bus.parada`, `sinParadas`), `relief.playas` (`sueloBus`), dibujo, luces, `curb`/`obstacles`/`hit`. main.js: `BusTransito`, su `tick` antes del de `city`.
  city.js: `comunes` (el cupo no cuenta los colectivos del corredor), el grafo aparte y las paradas. gente.js: `bus.espera`.
- Pendiente: los colectivos usan el modelo común, no hay articulados. Donde el andén tendría menos de 1,75 m no hay estación (`sinLugar`).
- Pendiente: Muy baja y Ultra, sin mirar. La persecución por el carril se probó sólo en Juan B. Justo (`POLI=1 survey/bus-andar.mjs`: dos móviles, a 12 m, sin trabarse).
- Pendiente: repetir `survey/auditoria.mjs` en la 25 de Mayo (-34.62437, -58.39900): la última vez se cayó la pestaña ("Target crashed"), sin investigar. La Matanza de noche no se volvió a mirar después de bajar el suelo.
- Pendiente: la mitad de los colectivos nace alejándose del jugador y dura 10 s (`BusTransito.tick`); convendría preferir los que vienen.
- Pendiente: en Juan B. Justo (-34.63297, -58.50292), tres separadores quedan a 0,4 m sobre el borde de la avenida, donde las dos calzadas están a distinto nivel.
- Pendiente: con la PC cargada, tres cargas de Juan B. Justo fallaron ("No se pudo cargar la zona") y después ocho seguidas anduvieron, cuatro con `?bus=0`. Puede ser el corte de 12 s de los pedidos (world.js, `AbortSignal.timeout`); sin confirmar.
- Pendiente, de antes: en Posadas (-27.36469, -55.88903) three.js avisa un NaN en `computeBoundingSphere`, también con `?bus=0`.

## Animaciones del mundo (24/12)

`paso.js`, `paso-nivel.js` y `paso-nivel-vista.js`, `agentes.js`, `moto-pie.js`, `pajaros.js`, `viento.js`, `Enlace` y `darVuelta` en `camara.js`; herramientas `survey/tiras.mjs` (tiras en el juego),
`survey/animaciones.mjs` (piezas sueltas, sin placa) y `survey/animaciones-costo.mjs`. Detalle en el README ("Animaciones del mundo").
- Segunda parte: `ciclistas.js` y `ciclistas-dibujo.js`, `perros.js` y `perros-dibujo.js`, `panos.js` (banderas), `puerta-patrulla.js`. Ganchos: `city.bicis` (city.js y main.js), `lote.panos` en `plaza.js`, `roadside.js`,
  `suburb.js`, `pueblos-kit.js`, `hitos-kit.js` y el `Batch` de `world.js` (una bandera nueva: `(lote.panos ||= []).push({ p, w, h, u })` y nada más), la ropa en el sombreador de `grafitis.js`. En capturas, `?bicis=1` y `?perros=1`.
- Ganchos: `rail.js` devuelve `pasos`, `tile.pasos` en world.js, `city.trenes` y `city.estorbos` en main.js, `c.pie` en city.js, `eje.w` = 1,25 y la fracción de `brake.w` en fleet.js. En capturas el tren viene sólo con `?tren=1`.
- Pendiente: Media y Baja sin mirar; escuchar la campanilla, la bocina del tren y el ladrido; la ropa tendida se vio sólo suelta (`?v=ropa`), no en una terraza.
- Pendiente: los perros de las villas (los de la malla fija) siguen echados y quietos; los ciclistas no usan las bicisendas; sólo el patrullero abre la puerta.
- Pendiente: el agarre de las manos en el volante se dejó como estaba.

## Pueblos por zona (24/12)

`regional.js` (estilos `calchaqui`, `riojano`, `gales`; `familia`, `cercoDe`; `calle.amarillo/raya/banquina/abierto/valla/franja`), `regional-piezas.js` (franjas 23 a 31, `farol`, `parral`),
`frentes.js` (`FRONTS[6]`, rústica), `techos.js`, `desgaste.js`, `cuadra.js`. Detalle en el README, "Pueblos por zona contra fotos".
- Ganchos en archivos de otros: `suburb.js` (letrero en lugar de vidriera, `rustico`, `bajo`), `frontage.js` (sin aire si `rustico`), `foliage.js` (`ciruelo`, `siempre`), `barrio.js` (cordón, lotes sin
  vereda, cerco de varas, color de cerco y de franja), `world.js` (cordón amarillo, línea central, pasarelas sólo sobre calles grandes), `pueblos.js` y `calle-viva.js` (familia y vereda de laja).
- Pendiente: Ushuaia y Comodoro no tienen panorámicas abiertas cerca; se ajustaron con dos fotos y con Trelew. Los edificios grandes del centro de Ushuaia siguen de revoque.
- Pendiente: la tierra colorada de Misiones sólo llega a la franja del cordón que arma `barrio.js`; la de `pave` (avenidas) sigue verde.
- Pendiente: en Trelew hay más árboles de vereda que en la foto.

## Microcentro, Puerto Madero y centros de ciudad (24/12)

`centro-suelo.js` (verde sólo en plazas, vidrio del lado del río, árboles del casco), `peatonales.js`, `arboles-centro.js`, `hitos/puerto-madero.js` y su `-modelos.js`, `survey/centro-alturas.mjs`, `survey/vistas.mjs`. Detalle en el README
("Microcentro, Puerto Madero y peatonales contra fotos").
- Ganchos en archivos de otros. world.js: `enDistrito` (vereda, su color y las peatonales), canal azul de `vegeta`, `marcarMadero`, `arbolCasco`, `copasJuntas` y `deComercio` en los árboles de vereda. suburb.js: `house.vidriado`.
  calle-viva.js: sin equipos de aire en lo vidriado. menu.js y main.js: `menu: false` de un lugar. agua.js: `BAJA_CENTRO`. district.js: `renderOrder` de cada manzana en `cull`.
- Pendiente: los puentes giratorios de los diques no giran ni tienen modelo propio; se ven como calle común.
- Pendiente: la Catedral, de costado y de atrás, es un volumen liso (hitos/caba-*).
- Pendiente: Bahía Blanca, sin comparar en el juego. La rambla de Mar del Plata y los bulevares de Rosario, tampoco.
- Pendiente: la Av. Belgrano de Rosario sigue sin sus árboles añosos (se probó una regla para avenidas sin casas al lado y no cambió nada; no se volcó).
- Pendiente: en las peatonales de las demás ciudades los frentes no llevan vidriera (la casa sólo mira a `roads`). La de Mar del Plata no se vio en el juego.
- Pendiente: mirando desde unos 500 m, donde va un dock todavía se ve un edificio blanco genérico; de cerca es el de ladrillo. Sin investigar (tesela lejana o distancia a la que se arma el modelo).
- Pendiente: la Fragata Sarmiento no se vio en una captura.
- Pendiente: Ultra, Media y Muy baja sin mirar en estas zonas.

## Cierre del 24/12: en pausa a pedido del usuario

No empezar nada hasta que lo vuelva a pedir. Suite completa (1.053), compilado y desnivel en verde. Pendientes sin sección propia:
- Uniones (`tono-asfalto.js`): la rueda del colectivo se comprobó midiendo, no rodando en pantalla. El paso de 91 a 98 de tono entre grupos de teselas es a propósito.
- Cachi: las rejas negras de los frentes son de barrio de ciudad.
- Puntos blancos en los árboles en Muy baja (los informó un agente): no se reprodujeron en Temperley (`survey/cache/niveles`).
- Cielo de noche: sin foto en Ultra; costo de nubes, estrellas y yuyal sin medir.
- Sin probar: joystick y teléfono reales, un rally completo, picadas y autódromo con el tablero nuevo.
- Metrobús: auditar 25 de Mayo, Quilmes y Mendoza. Tuneo: el taller de noche, con lluvia y en Ultra; el alerón del 208, el Uno y el furgón.
- Puentes: Mitre, Gualeguaychú y Salto Grande. Córdoba: 138 casas en plazas. Frentes enterrados en Iruya y Mar del Plata.
- Preguntas para el usuario: si Yrigoyen es peatonal frente a la plaza de Escobar; si en la otra PC ya no se ven cuadrados en las salpicaduras; qué le parecen los sonidos y la policía.

## Autopistas (24/12)

`world.js` (`orillas`, `anchoCentral`, `enCantero`, `median` con `seg.otras`), `suburb.js` (`bajoTablero`), `autopista.test.js`.
- `bocina.js` (`acunar`, `cunaEn`, `cunaCerca`): quien mida el medio ancho de una autopista tiene que sumar `cunaCerca(r, x, z)`.
- Pendiente: en los peajes (Dock Sud, Illia) y donde se abren las manos quedan tramos cortos sin división.
- Pendiente: el Acceso Sur de Mendoza (-33.0857, -68.8763) tiene `oneway=no` en OSM y sale como ruta de doble mano.
- Pendiente: no se compararon con fotos de calle (Panoramax no respondía ese día); la Gral. Paz, el Acceso Oeste y Córdoba, sin foto real.

## Cruces y colectoras (24/12)

`piso-cruce.js` (qué piso manda donde dos calles se pisan), `colectoras.js` (`r.tope`: ancho máximo por tener otra calle pegada; respetarlo si se vuelve a fijar `r[4]`), `world.js` (`enOtra`, `cornerFillets`), `relieve.js`.
- Pendiente: calzadas encimadas con 15 a 75 cm de diferencia en cruces en cuesta (Mar del Plata -38.00498,-57.54264: 63 cm, no cambió con los cruces en diagonal; Rosario -32.94556,-60.63215: 53 cm; Ushuaia -54.80460,-68.30489: 58 cm). Gral. Paz: 27 cm de terreno sobre una rama (-34.54888,-58.49287). Medidas con `seguir.mjs` y limpias: Altas Cumbres (2 km) y RN 7 en la cordillera (2 km); la RN 3 casi sin medir.

## Casas y rejas (24/12)

`desencimar.js`, `cercos.js` (nuevos), `barrio.js`, `linea.js`, `copas.js`, `cuadra.js`, `villa.js`, `world.js` (`enParque`, `osmBuildings(ajenos)`).
- Pendiente: un frente de avenida pelado en el centro de Mar del Plata; 414 torres flacas; 380 casas a menos de 85 cm del cordón; dos vueltas de reja que se cruzan en Chascomús.
- Pendiente: si falla la descarga de las huellas del satélite, el pueblo sale sin casas (pasó una vez en Pinamar) y no se reintenta.
- Rutas abiertas seguidas con `seguir.mjs`: RN 3 (Azul, Trelew), RN 14 (Concordia) y RN 40 (Esquel) sin nada de más de 16 cm; Trelew, Concordia y Esquel con menos de 1 km medido cada una.
