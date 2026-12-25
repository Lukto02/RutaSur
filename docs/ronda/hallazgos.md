# Hallazgos del inspector (24/12)

**Estado final, 19:26: 46 lugares (pedían 40), 10 puntos medidos mirados de cerca (`v7/`) y 6 lugares repetidos después de los arreglos (`v9/`, `z8.jpg`).** Con foto real (33): Liniers, Tigre, La Plata, Rosario, Chilecito, Carlos Paz, Mendoza,
RP 65 (Traful), autopista Córdoba–Villa María, RP 36 (Magdalena), Escobar, Mar del Plata, Luján, Córdoba, La Rioja, Uspallata, Bariloche, Panamericana, Pinamar, Villa María, meseta patagónica (`azar13`), Bahía Blanca, Esquel, autopista
Córdoba–Rosario, RN 19, autopista 25 de Mayo (`v6/obelisco`), San Martín de los Andes, El Bolsón, Trelew, Santa Fe, RP 11, RP 63, RN 38. Sólo juego: Salta, Corrientes, Posadas, Neuquén, Ushuaia, campo cerca de la RN 7,
Purmamarca, Tucumán, Oberá, Comodoro, Formosa, San Juan, Jujuy.

**Confirmado** = medido, o visto en tres lugares o más. **Visto** = está en una captura de uno o dos. **Sospecha** = no lo comprobé o no sé la causa.
Hojas (arriba la foto; abajo el juego: frente, costado +75°, atrás, desde arriba): `survey/cache/inspector/v1/`, `v2/`, `v3/`, `v4/`, `v5/` y `v6/<lugar>.jpg`. Números:
`python survey/cache/inspector/resumen.py v1 v2 v3 v4 v5 v6` (la autopista es `azar2`, la RP 36 `azar5`, la RP 65 `azar0`).

La geometría aguanta bien: casi no hay escalones ni casas en la calzada. Lo que más se nota es de material y de contenido. Barrios de Luján, Escobar, Mar del Plata, Posadas y Ushuaia ya se parecen mucho.

## Calles y terreno

0. **Puentes a nivel con algo encima de la calzada.** Miré 20 puentes desde arriba a las 19:20 (`zpuentes.jpg`, `z9.jpg`; Córdoba 8, Mendoza 5, Carlos Paz 4, Salta 3), después del arreglo de calles:
   - **Pasto que tapa media calzada:** Córdoba, Duarte Quirós sobre La Cañada -31.418125,-64.190087 (`puentes/cordoba-2.jpg`). Es la punta del cantero (`noses`, `world.js`, ver `calles.md`), la misma que tapaba entero el Bv. San Juan
     -31.419813,-64.190115, que **ya está bien**. Caseros y los otros cinco de La Cañada también. Mi sospecha de `puentesBajos` era falsa.
   - **La franja de barro del canal sale pintada sobre el puente:** Salta, 3 de 3: Florida -24.801157,-65.413445, Ituzaingó -24.801011,-65.414886 y Tucumán -24.799467,-65.417216 (`z9.jpg`). No pasa en Mendoza ni en Córdoba. Sospecha: el barro o la orla de la orilla nueva (`src/terreno/agua.js:535`, `agua-vista.js`).
   Medidor: `survey/cache/inspector/puentes-foto.mjs nombre,lat,lon ...`.
1. **Arreglado por calles y comprobado: guardarraíl continuo en autopistas de llanura.** Era 3 de 3 con foto. En `v9/azar2` ya no está, y en la RN 19 queda sólo en el terraplén (`v7/p_rn19`).
2. **Banquina de ruta como dos cintas de otro color, con corte recto.** Confirmado, 4: RP 36 (`v2/azar5`), RP 11 -37.507673,-57.322074 (`v6/azar4-alto`, franja verde clara), RN 38 -30.901168,-64.532763 (`v6/rn38-alto`: franja, después
   pasto verde y después pasto amarillo, cortado en línea recta) y Pinamar. En las fotos el pasto llega gastado al asfalto y sube a pastizal alto; no hay dos bandas paralelas. Faltan esos pastos altos (RN 38, RP 36, RP 11).
3. **Pasto o tierra donde en la foto hay vereda entera, en pleno centro.** Confirmado, 4 con foto: La Rioja, frente a la catedral -29.413360,-66.855951 (franja de pasto de los dos lados, todavía a las 18:20, `v9/larioja`; la foto tiene baldosa y cordón
   amarillo); Mendoza -32.888354,-68.845747 (tierra hasta la pared del edificio); La Plata -34.924524,-57.951247; Carlos Paz -31.421927,-64.494791 (sin vereda de un lado). Calles cambió la regla (`costados.js`) y sólo volví a mirar La Rioja. En
   Escobar, Mar del Plata, Luján y Uspallata la franja va, pero en la foto es tierra pisada con algo de pasto y en el juego un verde amarillento parejo.
4. **Cerros del fondo lavados, casi del color del cielo.** Confirmado, 3: Jujuy -24.181328,-65.301048 (rumbo 27, `v7/p_jujuy-frente`: grises lisos, blancos abajo), Uspallata -32.591822,-69.345682 (rumbo 102: en la foto el cerro es pardo y nítido; en el juego apenas se ve) y en la RP 65 -40.643740,-71.441723. En aire seco la bruma parece demasiada.
5. **Restos de islas en cruces grandes:** losas de pasto levantadas y cortadas en ángulo, círculos de ripio y pedazos de cordón suelto. Visto en Neuquén, Av. Argentina -38.952,-68.059 (`v3/neuquen-costado`, `z4.jpg`).
6. **Calzadas encimadas y muros en la calle.** Mirado de cerca: Córdoba, calle Misiones -31.414044,-64.202560: el muro de una rama baja en diagonal sobre la calle, que queda con 3,3 m de altura libre (`v7/p_cbaencima`). Bariloche -41.132161,-71.301965:
   el pasto asoma en cuña entre dos calzadas pegadas (`z7.jpg`). Liniers -34.634459,-58.530749 está bien (es un nudo real). Sin mirar: Carlos Paz -31.415766,-64.495304 (0,6 m), Mendoza -32.898270,-68.844074 (0,5), Salta -24.806248,-65.412455 (0,4).
7. **Zanjas como cintas grises que empiezan y terminan cortadas en seco:** a los costados del Acceso Norte, Tigre -34.439009,-58.584119 y San Isidro -34.474674,-58.564937 (`v7/p_tigre-alto`, `v7/p_pana-alto`, `z7.jpg`). Parecen agua de desagüe
   que el terreno tapa a pedazos; no lo comprobé. Visto en 2. Las defensas "adentro del pavimento" de Liniers y Tigre eran separadores en su lugar: retirado.
8. **Edificios y calles de ruta comercial:** en la RP 63 -36.294835,-57.694474 la foto tiene explanada de asfalto y parrillas hasta la calzada; el juego, vereda de barrio con reja y un cordón ancho de hormigón al medio. Visto en 1.
9. **Talud de la RP 65 con manchas amarillas muy vivas** (`v2/azar0.jpg`). Calles dice que ya lo cambió; no lo volví a mirar.
10. **Escalones** en la bajada al río de Rosario: Doctor Mario Armas -32.941021,-60.634852 (0,59 m por metro) y Av. Arturo Illia -32.941515,-60.634723 (0,52). Medido, 1 lugar.

11. **Ruta que se abre en rotonda con el borde quebrado en zigzag:** la calzada, la línea y el pasto hacen un diente donde se juntan dos anchos. Visto en Pinamar, RP 11 -37.102967,-56.887419 (64°), `z5.jpg`.
12. **Suelo urbano en parches de foto satelital:** manchas blancas y verdes borrosas, y cortes rectos entre ese suelo y el pasto dibujado. Visto en Bariloche -41.132640,-71.306857 y en el puente de la Panamericana
    -34.478412,-58.562863 (el pasto del talud termina en escalones sobre una mancha gris), los dos desde arriba (`z5.jpg`).
13. **Superficie:** la autopista Córdoba–Rosario es de losas de hormigón gris claro con banquina de asfalto, y sale de asfalto oscuro. Visto en 1. El asfalto de ruta sale siempre más negro que en las fotos (`azar2`, `azar13`, `azar15`).
**Arreglado por calles: línea blanca de borde en avenidas con cantero.** Estaba en Córdoba, Carlos Paz, Villa María y Bariloche; ya no sale (`world.js:3704`), y Santa Fe, sacada después, no la tiene.

14. **Meseta patagónica verde:** en `azar13` la foto es ripio pardo con matas chicas y tupidas; el juego, un prado verdoso liso con pocas matas grandes. Visto en 1 (Comodoro y Ushuaia son ciudad).

**Arreglado y probado por calles: rayitas negras del horizonte (NaN).** Se veían o se medían en 11 de los primeros 22. `roadMat` ya usa `centroid varying` (`world.js:418`): el caso peor, la autopista a Villa María, pasó de 91
píxeles inválidos a 0 con las mismas 4 muestras (`horizonte.mjs`), y en los 24 lugares siguientes no apareció ninguno.

## Edificios

1. **Plazas de césped donde la foto tiene baldosa.** Visto en La Rioja -29.413360,-66.855951: la plaza real está embaldosada, con árboles grandes y un quiosco. La falta de árboles **ya la arregló edificios**
   (`pueblos.js:377` planta siempre): Formosa y San Juan, sacadas después, salen arboladas. En San Juan -31.537000,-68.525000 (mirando al sur) queda en la plaza un **octógono de ladrillo ciego y sin techo** (`z6.jpg`).
2. **Chapa roja de los techos patagónicos: un plano rojo vivo, sin ondas ni sombra.** Confirmado, 4: Comodoro -45.8640,-67.4820 (mirando al este), Esquel -42.910011,-71.319334, San Martín de los Andes -40.158459,-71.351939 y El Bolsón -41.963495,-71.536446 (`-alto` de cada uno). **Arreglado a medias:** en `v9/comodoro-costado` ya tiene ondas y óxido, pero el rojo sigue demasiado vivo (Esquel desde arriba) y la mata sigue en el techo. Causa que había leído:
   `techoPara` devuelve null para los locales (`techos.js:46`, `house.shop >= 0`), así que no llevan chapa; e `isTeja` (`regional-piezas.js:491`) da falso en la Patagonia, así que tampoco teja. El color queda sin textura y sin el tope de brillo. En la foto de Esquel los techos son oscuros o de chapa gris. En Comodoro, además, hay una **mata asomando por el techo** de una librería.
3. **Vidrios de los pisos casi negros y bandas idénticas.** Eran 5 lugares (La Plata, Rosario, Mendoza, Corrientes, Córdoba). **Edificios ya lo cambió** (`walls.js`); en Tucumán -26.830000,-65.205000 (mirando al sur) la Casa de Gobierno,
   que es un hito aparte, sigue con ventanas negras lisas (`v4/tucuman-atras`).
4. **La catedral de una capital es un galpón blanco.** Visto en La Rioja -29.413360,-66.855951: en la foto es un frente de piedra ocre con molduras y portones de madera; en el juego, la iglesia de pueblo estirada, con la pared lateral casi
   ciega sobre la calle.
5. **Centro demasiado bajo donde el dato no trae torres.** Medido, 1: en Carlos Paz la foto tiene edificios de 8 a 12 pisos y a 400 m a la redonda hay 1774 plantas con un máximo de 13 m; el dato crudo de GBA tampoco pasa de 13,2 m,
   así que `alturas.js` no puede arreglarlo: hace falta otra fuente o una regla para centros turísticos. En Mendoza, Salta, Corrientes, Posadas, Neuquén y Córdoba sí hay torres.
6. **Puntitos blancos en paredes.** Edificios lo cambió; en Comodoro -45.864000,-67.482000 y en Villa María (`v5/comodoro-costado`, `z5.jpg`) todavía se ven, en el alero, en el dintel y en el zócalo del local. En la segunda pasada (`z8.jpg`) siguen en el alero de Comodoro.
7. **Un techo solo para media cuadra:** plantas pegadas que salen como una L de tejas enorme. Visto en Mar del Plata (`v2/mdp-alto`, -37.988039,-57.568874).
8. **Borde entre teselas:** rejas que cruzan una casa y casas encimadas marcadas "OTRA TESELA": Corrientes -27.469374,-58.828479 (11,5 m de reja), Mar del Plata -37.989841,-57.568360, Luján -34.563246,-59.106462, Córdoba -31.420568,-64.182098,
   La Plata -34.921993,-57.949793. Medido, 5.
9. **Casas enterradas** en Ushuaia: -54.806541,-68.302580 (5 m de tierra contra 3,6 de alto) y -54.806504,-68.302434. Medido, 1 lugar.
10. Casa adentro de otra, las dos de OSM: 7 lugares, 43 en Córdoba. Parece `building:part`; en las imágenes no lo noté.

11. **Avenida comercial sin comercios:** Villa María, Bv. España: en la foto, locales con vidriera y cartel de punta a punta; en el juego, casas de dos pisos con reja negra adelante (sigue igual en `v9/villamaria`). En Bahía Blanca, Chiclana, media cuadra igual. Visto en 2.
12. **Arreglado y comprobado:** la losa lisa color crema delante de los locales (Esquel, San Martín de los Andes, Trelew) ya sale con baldosa en `v9/`.
13. **Edificio blanco liso con ventanas azules planas**, sin textura al lado de las casas detalladas: Trelew -43.253187,-65.307774 (`v6/trelew-frente`). Visto en 1.
**Arreglado por edificios:** las vidrieras turquesa (Rosario, Chilecito, Mendoza, Corrientes) y los vidrios casi negros; Bahía Blanca y Comodoro, sacadas después, ya tienen vidrieras con mercadería.

## Otros

1. **Cartel de PARADA en espejo visto de atrás** (`src/mapa/features.js:110`, un plano con `DoubleSide`): Córdoba, Bv. San Juan -31.420938,-64.186351, mirando atrás (`z4.jpg`). Es de todas las paradas.
2. **Follaje muy oscuro desde abajo.** Visto en La Plata, Tigre, Mendoza, Escobar, Luján, La Rioja y Carlos Paz: en la foto las hojas dejan pasar la luz. A ojo, sin medir. En las últimas capturas (`v9/`) las copas ya salen más claras.
3. **Bosque andino ralo:** la RP 65 va por un túnel de coihues y cipreses y el juego pone arbustos sueltos. Visto en 1. En Uspallata faltan los álamos.
4. **Yuyos amarillos como cartón recortado** al lado de un montón de basura (La Plata, `v1/z1.jpg`; La Rioja desde arriba). Visto en 2. Edificios los cambió; en La Rioja desde arriba (`v9/`) se ven igual.

5. **Semáforos negros.** En Bahía Blanca -38.719104,-62.265328 los de la foto son amarillos; en el juego, todos negros y sin visera vistos de atrás. Visto en 1.
6. **Arreglado y comprobado:** los cirros en rulos del cielo nuevo (San Martín de los Andes, Trelew, RN 38) ya no están en `v9/`.
7. **Postes de luz cuadrados de un color liso**, sin veta ni sombra, muy notorios de cerca: Esquel, Trelew, Tucumán, Villa María, Santa Fe (`-costado`). Confirmado, 5.
8. **Tránsito:** en la autopista Córdoba–Rosario hay un taxi negro y amarillo a 60 km de Rosario. Visto en 1.

**Retirado:** las copas sin tronco de Salta. En la segunda pasada, mismo lugar, los árboles tienen tronco.

## Problemas de carga y de herramientas (para todos)

- Las tandas que no cargaban a las 16:26 y 16:42 tenían `Unexpected identifier 'tono'` y `ojosAdentro is not defined`: un archivo a medio guardar. Conviene guardar la definición antes que el uso.
- **Falsos escalones** de `escalones.mjs` de 21 m (Liniers), 121 m (Posadas) y 59 m (Ushuaia): son bordes de teselas sin cargar.
- **La búsqueda de Panoramax da 500 a los 30 s**, así que `comparar.mjs`, `comparar-lote.mjs` y `sortear-fotos.py` fallan. Las teselas vectoriales andan: `survey/cache/inspector/fotos.mjs lat lon`.
- **`No module named 'PIL'`**: el `python` que aparece primero en Git Bash es el de otro programa; usar el de `AppData/Local/Programs/Python/Python310`.
- Las fotos no cubren el NOA, el NEA, San Juan, Neuquén, Comodoro, Gallegos ni Ushuaia: ahí va sólo el juego.
