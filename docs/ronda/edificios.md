# Edificios (ronda del 24/12)

Área: `src/barrios`, `src/centro`, `src/pueblos`, `src/hitos`. Archivos nuevos: `src/barrios/fachadas.js`, `azoteas.js`, `naves.js`, `eje.js`, `vecinas.js` y `muelles.js`, cada uno con su prueba.

## Qué pasaba y qué se hizo

| Qué se veía | Por qué | Arreglo |
|---|---|---|
| Techos planos de un color liso en todo el país; blancos quemados al sol en Rosario | El techo sólo tenía color por vértice, y el blanco del satélite iba tal cual | `losaColor` marca el techo (4·(2+rumbo) en el verde del color) y `LOSA_GLSL` dibuja membrana en rollos, baldosa con juntas o membrana pintada, con charcos secos, remiendos y verdín. Tope de 0,3 para lo blanco. Sin mallas ni texturas nuevas |
| Nada arriba de la losa, salvo el tanque | Faltaba | `sobreTecho`: caños con sombrerete, antenas, parabólicas al norte, aires, lavadero, claraboyas en Capital y Rosario, termotanques solares en Cuyo y el NOA, columnas con hierros en espera en el conurbano. Sólo en el relieve de cerca |
| Galpón: prisma de persianas de punta a punta, techo liso, y las rejas y jambas de casa dibujadas encima | `detailHouse` no salteaba lo industrial; una sola franja de pared | `nave`: naves a dos aguas de 12 a 30 m, cuatro frontis, chapa o bloque, uno o dos portones, chapas traslúcidas, eólicos y rótulo. Sólo plantas de cuatro lados; las irregulares siguen con techo plano, ahora de chapa |
| Hipermercado: caja sin entrada | Faltaba | `hiper`: portal de color con vidriera, marquesina y cartel del lado de la calle o el estacionamiento, y equipos en el techo. Sólo si el uso o la zona es comercial (un pabellón del Posadas salía de supermercado) |
| Escuela, hospital y comisaría sin puerta ni cartel; el hospital con cochera y hall de departamentos | El mapa sólo daba la escuela, y lo demás iba como edificio común | `features.js` pasa hospital, comisaría, bomberos, biblioteca y jardín; `institucional` pone puerta, marquesina y cartel. Frente propio (`AULAS`). El zócalo de las escuelas ya no es siempre celeste |
| Medianeras con una faja oscura en cada piso | La franja lisa llevaba la sombra de losa de los frentes | `MEDIANERA` y `VENTILUZ`, sin faja y con la columna de ventiluces entera, más conductos en relieve |
| Edificios medios con tres frentes para todo el país, muros cortina siempre celestes | Tres franjas en el atlas | Cuatro franjas más: ventana corrida, moderna, persianas y aulas. Siete tintes de muro cortina. Balcones con baranda de vidrio o cerrados con aluminio |
| Ventanas casi negras e iguales de punta a punta (inspector, 4 lugares) | El atlas repite el mismo dibujo | `walls.js`: cada ventana elige cielo reflejado, cortina o cortina de enrollar según piso y lugar. En Ultra no corre: ahí está la habitación simulada |
| Vidrieras como un plano turquesa de todo el lote (inspector, 4 lugares) | `retailAtlas` eran ocho paños iguales, estirados a cualquier largo | Locales con pilares, puerta, zócalo, persiana, afiches y cartel al medio. En paredes a nivel de más de 27 m, el local ocupa 18 m (36 si pasa de 80) y el resto son ventanas |
| Puertas y ventanas estiradas en casas de un piso medidas en 4,3 a 5 m (Córdoba) | El dibujo ocupaba todo el alto | `techoPB` corta el dibujo en 4,2 m; arriba va pretil |
| La glorieta de la plaza de Salta era un edificio redondo de tres pisos | OSM la marca como edificio | `redonda` (`copas.js`): planta redonda de 15 a 300 m² adentro de una plaza es una glorieta, con columnas y cupolín |
| Puntos blancos de un píxel en los pretiles (inspector) | El grano fino del descascarado no se apagaba con la distancia | Se apaga según los metros por píxel (`desgaste.js`) |
| Yuyos de baldío como cartón amarillo (inspector) | Hojas gordas y parejas, color muy vivo | Hojas más finas, más bajas en las puntas y oscuras al pie; tono apagado (`barrio.js`) |
| Techos rojos planos en la Patagonia (inspector, 4 lugares) | Los locales y casas que `techoPara` no decide no eran ni de teja ni de chapa; y el color de chapa de la región caía también en losas | `cubiertaDe` (`techos.js`): un faldón es de teja o de chapa. `losaColor` limita la saturación de una losa. El óxido sobre pintura oscura es oscuro (los techos verdes de Esquel eran un camuflaje naranja) |
| Losa crema lisa delante de los locales retirados (inspector, 3 lugares) | La vereda que `barrio.js` sigue hasta la vidriera era color por vértice, sin las baldosas de `roadMat` | `embaldosada` la marca y el material de esas franjas dibuja la baldosa de 40 cm con el tono de la calle. Sin material ni malla de más |
| Plazas peladas en todo el interior (inspector) | `arboleda` estaba detrás de `?pueblos=todo` porque nadie la había mirado en el juego | Prendida siempre, después de mirarla en Corrientes, Salta, La Rioja y Santa Rosa. Lo demás de esa clave (letreros, casas sacadas de la plaza, portal, norias) sigue apagado y sin mirar |
| Avenidas comerciales con casas y reja: Bahía Blanca, Villa María, Escobar (inspector) | Cada casa sorteaba su local por separado, con los comercios de Overture a 40 m; y la reja se decidía con otra cuenta | `eje.js`: la parte de los frentes que son locales sale de la cuadra entera (clase y nombre de la avenida, comercios, manzanas llenas, centro marcado por los semáforos). La usan la vidriera (`suburb.js`) y la reja (`barrio.js`). Sin comercios cargados manda la clase |
| Ruta que atraviesa el pueblo con vereda y reja (RP 63 en Dolores) | No se distinguía de una avenida | `dePaso`: locales sueltos, sin reja, y la explanada de tierra o brea de la vereda a la pared. Vale también en la colectora sin nombre que va pegada |
| Rejas que cruzan casas y casas encimadas en el borde de teselas (inspector, medido) | Cada tesela arma lo suyo sin conocer las casas de la otra | `vecinas.js`: al armar la celda se le pregunta a la tesela de al lado; de dos huellas encimadas queda la más grande, sin importar cuál llegó primero |
| Rojo vivo en techos de Esquel, El Bolsón y Comodoro | El rojo oscuro de la chapa, en lineal, tiene siete veces más rojo que azul: al sol daba bermellón | `apagar` (`azoteas.js`) limita la saturación, también en la chapa, y el rojo patagónico es más gastado |
| La plaza principal de una ciudad, césped con faroles sueltos (La Rioja) | Los senderos estaban, pero 6 cm debajo del manto verde del mapa base | `sueloPlaza` los sube donde hay manto. Y de 60.000 habitantes para arriba la plaza es un paseo (`civica`): solado de baldosa con guarda, paseo perimetral, diagonales si el mapa trae pocas, rotonda más grande, más bancos y faroles, canteros de césped y sin juegos salvo que el mapa los tenga |
| La catedral, un galpón blanco (La Rioja) | En Cuyo y el NOA toda iglesia salía de la familia colonial de adobe | `iglesiaDe`: en ciudades, dos torres con cúpula, pilastras y tres puertas; moderna en la zona de los terremotos (San Juan y Mendoza) y la Patagonia. La moderna de techo hasta el piso, sólo chica |
| Octógonos de ladrillo ciego en la plaza de San Juan | Plantas redondas de 12 y 14 m², menos que el mínimo de la glorieta | Las de 8 a 20 m² son un quiosco con mostrador y toldo (`glorietaDePlaza`) |
| Mata que asoma por el techo en Comodoro | `campo.js` sembraba sin mirar las casas cuando no hay vuelo del IGN | `clear` descarta lo que cae adentro de una casa |
| Tanques negros y aleros picados de puntos blancos | La pintura descascarada mostraba revoque claro debajo de cualquier color | No descascara lo muy oscuro ni la cara de abajo de un alero |
| Edificios hundidos en el agua: lago Lácar y costanera de Corrientes (agua) | Son de OSM y son de verdad (los une una pasarela en la foto aérea), pero el piso iba en el fondo | `muelles.js`: lo de OSM con la mitad de la planta en el agua va a 1,1 m sobre el pelo, en una plataforma con pilotes y pasarela a la orilla más cercana (90 m como mucho). Madera en los lagos del sur, hormigón en el resto. Lo que el satélite pone en el agua se sigue sacando |
| Césped de los canteros en cuadraditos | La materia `verde` era una grilla al azar, pensada para copas y setos | En el piso, manchones y hebras suaves (`pueblos-kit.js`) |
| La vereda pasa por adentro de una casa (Trelew, Belgrano) | `clipSteps` dejaba libre 1 m desde el cordón, aun para las manchas del satélite, que tienen 3 m de error | Lo que no es de OSM cede 2,4 m; si así perdiera más del 40 % de la planta se corre para atrás hasta 2,2 m, y si tampoco entra vale el metro de antes. Casas con menos de 2,5 m libres en Trelew, a 500 m: 58 → 20, sin perder ninguna; las que quedan son casi todas galponcitos de menos de 30 m² |
| En los centros se perdieron frentes enteros de cuadra respecto de 6a2333d2 (inspector 2: Mar del Plata, Mendoza) | No fue `clipSteps` ni la corrida de casas: con las casas de ahora y las calles del commit el frente da igual (113.848 contra 113.388 m en Mar del Plata). `atarCruces` (nudos.js) parte cada calle en los cruces, 1.354 tramos → 2.343, y `linea.js` decidía por tramo: antes por calle, ahora por cuadra | `deCorrido` vuelve a juntar los tramos que siguen derecho en un cruce. Una cuadra se cierra si alcanza sola o si alcanza su calle, calle por calle, con una segunda mirada a lo que quedó abierto. La casa de esquina que corren dos calles vuelve al último lugar sano y no al dibujo original |

Fuera del área, ediciones chicas: silos redondos y con chapa ondulada (`src/rutas/roadside.js`: eran prismas blancos lisos de diez caras) y, en `world.js`, las plazas no se
siembran (la Independencia de Mendoza salía como olivar porque en zona de riego todo árbol del satélite pasa por frutal).

## Herramientas

- `survey/edificios-muestra.mjs`: manzanas de prueba con el generador de verdad, en medio minuto y sin bajar el mapa.
- `survey/hoja.mjs`: junta capturas en una hoja.
- `RAIZ=/survey/cache/rendimiento/copias/<copia>/index.html` en `vistas.mjs`, `memoria.mjs` y `edificios-defectos.mjs`: abre una copia congelada de `ab.mjs`. `ESPERA=280000` en `ab.mjs`: cuánto espera a que cargue (120 s no alcanzan con la PC cargada).
- `vistas.mjs` saca el cartel de error de vite antes de cada captura.
- `survey/avenidas.mjs`: por avenida, casas a la calle, comercios cerca, lo que dice `eje.js` y vidrieras que salieron. Con esto se calibró.
- `survey/pueblo.mjs catedrales`: la hoja con las seis catedrales.

## Revisado y descartado

- **Trelew, "edificio blanco deformado" (`gente/j3b.jpg`)**: esa captura es de Salta (calle España, `salta-camina.jpg`), y su registro dice "sin terminar de cargar". Mirado otra vez a pie desde el mismo lado de la plaza, los frentes están y derechos (`survey/cache/edificios/e9/u-*.jpg`).
- **Córdoba, manzanas peladas en Duarte Quirós (`gente/j3b.jpg`, 19:58)**: en la foto aérea está todo construido, y en el juego también (`survey/cache/edificios/e6/c-*.jpg`, mismo punto). **No reproducido**: su registro (`gente/juego3.log`) no dice "sin terminar de cargar", como sí dice el de Salta, así que la causa no se sabe.

## Cómo se comprobó

- **Bordes entre teselas** (`edificios-defectos.mjs`, 5 lugares del inspector y Trelew; 22.094 casas, 1.649 rejas): 2 rejas cruzan una casa, 1 m cada una. Las 11 casas encimadas se cuentan sobre los datos, antes de que `vecinas.js` saque las repetidas. Mirados a pie, no se ve ninguna.
- **Costo en Laferrere** (`ab.mjs`, 3 pares, la sombra ya contada aparte), con lo del último tramo contra sin eso: triángulos 2,29 contra 2,25 M, dibujos 617 contra 562, geometría 149 contra 150 MB, texturas 463 y 463, procesador hasta llegar 85 contra 86 s. Dos tandas anteriores daban +17 y +34 % de triángulos: eran del medidor viejo y no valen. No incluye muelles, césped nuevo ni la vereda de 2,4 m, que son posteriores.
- **Frente de cuadra, en metros, sin navegador** (`survey/cache/edificios/cuadras.mjs`, con lo que vuelca `volcar.mjs`; paredes a menos de 5,2 m del cordón). Teselas enteras, commit → antes del arreglo → ahora: Mar del Plata 113.388 → 100.872 → 133.348; Mendoza 69.372 → 67.170 → 79.300; Córdoba 141.688 → 137.746 → 147.232; Trelew 70.150 → 69.478 → 75.058. A 400 m del centro: 6.336 → 4.838 → 6.474; 5.520 → 4.524 → 6.558; 9.158 → 9.078 → 9.238. Cuadras que el commit cerraba y quedan abiertas en las teselas enteras: 303 → 36, 107 → 36, 74 → 20, 59 → 26: son empates en el umbral. En los complejos de torres no se cierra de más a 350 m: Lugano 0 cuadras nuevas, Fuerte Apache 2 (46 m). El plano del inspector 2 (`survey/cache/inspector2/plano4.jpg`) da lo mismo.
- **Vereda de Trelew** (`sonda-vereda.mjs`): 20 casas con menos de 2,5 m, como antes.
- Vistas en `survey/cache/edificios/`: `h33` a `h51.jpg`.
- Las reglas llevan prueba, y se vio fallar sin el arreglo: quiosco, catedral, plaza cívica, senderos sobre el manto, eje comercial en manzanas llenas, `tapada`, `losaColor`, vereda libre, cuadra céntrica con la calle partida, casa de esquina que corren dos calles.

## Qué falta

- Mendoza, Montevideo frente a la plaza (-32.892222,-68.843943): el commit tenía un edificio de dos plantas en la esquina y ahora hay una tapia (0,29 construido cuando se pide 0,30). Mar del Plata (-38.006609,-57.545900) queda abierto a propósito: en la foto aérea esa esquina es un lote arbolado en L (`survey/cache/edificios/f-a4z.jpg`); lo que se puede mejorar es cómo se ve, porque con la reja baja y el pasto pelado parece un baldío.
- Edificio blanco liso con ventanas azules planas en Trelew (-43.253187,-65.307774).
- Un techo solo para media cuadra en Mar del Plata (-37.988039,-57.568874).
- Centros bajos porque el dato no trae las torres (Carlos Paz).
- Algún techo rojo todavía fuerte en El Bolsón (`h33.jpg`); Esquel no se volvió a mirar con el color ya apagado.
- Casas enterradas en Ushuaia (-54.806541,-68.302580).
- Un edificio de OSM adentro de otro: 12 en Córdoba, 2 en La Plata.
- Franja de césped muy verde en la vereda oeste de la plaza 9 de Julio de Salta, y matas sembradas sobre los senderos de las plazas.
- Mendoza, Boulogne Sur Mer, sigue residencial: Overture no trae comercios ahí.
- `ab.mjs` en Córdoba y Escobar no terminó con la PC cargada: el costo ahí no está medido.
