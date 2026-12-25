# Calles, cruces y terreno (ronda del 24/12)

Todo lo de esta ronda se apaga con `?calle=0` (salvo las flechas y la rasante), para comparar antes y después en el mismo lugar.
`survey/esquinas.mjs carpeta nombre,lat,lon ...` busca solo la esquina con semáforo y la común más cercanas y las saca a la altura del auto y desde 11 m.

## Esquinas que el mapa no sabía que eran esquinas (`src/calles/nudos.js`)
- **Qué pasaba.** El mapa base simplifica las calles derechas y le saca el vértice del cruce a las dos. Quedan cruzadas sin nudo: 110 en la tesela del
  centro de Mendoza, 105 en Campana, 102 en Posadas, 100 en Neuquén, 73 en Rosario, 55 en Mar del Plata y en Salta (`survey/cruces-x.mjs`, sin navegador).
  Sin nudo no hay cordón redondeado, ni sendas, ni cordón amarillo, y cada calle se gradúa por su lado.
- **Qué se hizo.** `atarCruces` le pone el mismo vértice a las dos, después de `tees` (que sólo hacía las T). No entran puentes, ramas ni autopistas.
- **Trampa.** Un tramo de largo cero (el mapa repite vértices) daba NaN y la tesela entera no cargaba. Tiene su prueba. Mientras estuvo así (unos
  minutos, cerca de las 16:20) cualquier lugar podía dar "No se pudo cargar la zona".

## Centros sin vereda (`src/calles/costados.js`)
- **Qué pasaba.** La ortofoto mide el costado de la calle desde arriba. Bajo las moreras y los plátanos da pasto o tierra, y la Av. Las Heras de Mendoza
  quedaba sin cordón, sin acequia y sin vereda, con tierra hasta las vidrieras.
- **Qué se hizo.** A menos de 250 m de un semáforo, donde hay paredes sobre la línea municipal (o casas, si es avenida), lo medido como pasto o tierra
  vuelve a "sin dato" y decide la regla de siempre. De cada lado por separado; no toca calles de tierra, rutas ni barrios sin semáforos.
- **Centro (`marcarCentro`, `r.centro`).** Cuatro semáforos a menos de 260 m, u ocho a menos de 400: ahí no hay franja de pasto junto al cordón ni vereda de tierra o contrapiso
  (hallazgo 3 del inspector). Los semáforos se cuentan también en un cuarto de tesela alrededor (`semaforosCerca`, osm-details.js), así no cambia en el borde.
- **Franja del cordón (`conFranja`, `franjaDe`).** Donde la foto mide menos de 25 % de verde no va, y no todas son verdes: algunas son de tierra pisada.

## Pintura de esquinas (`src/calles/pintura-calle.js`)
- OSM trae sendas en una de cada seis esquinas con semáforo. Ahora se agregan en las que faltan, con la línea de detención de 40 cm del lado del que llega.
- Flechas por carril: salen de los giros de OSM (`giros.js`) y, si no hay, de lo que se puede hacer en la esquina (mano, giro a la izquierda).

## Asfalto de ciudad (`src/calles/asfalto-ciudad.js`, `src/calles/juntas.js`)
- Cordón cuneta de hormigón con junta cada 5 m, que dobla con el cordón en la esquina. Va por calle entera, no en la Capital (ahí el asfalto llega al cordón),
  ni en tierra, hormigón, adoquín o puentes.
- Desgaste: suciedad contra el cordón, huella, aceite, junta entre carriles y grietas. La huella y las grietas siguen el nivel gráfico de `rutas-detalle.js`.
- Tapas de cloaca con collar de mortero y nervios. Estaban en el lote de la pintura, que las gastaba como a una línea: quedaban con lunares blancos.
- Reja del sumidero al pie de la boca de tormenta que ya dibujaba `barrio.js`.
- Zanjas de servicios tapadas con asfalto nuevo, de través y a lo largo, por zonas. Juntas de dilatación en los estribos y cada 25 m de puente.

## Colectora al pie de un puente (`src/calles/rasante.js`, `enrasar`)
- **Qué pasaba.** Riestra y Celedonio Escalada (Lugano): la calle que sale de la avenida y baja al costado del puente la seguía para arriba. Llegaba a su
  esquina a 4,0 m y le dejaba una loma de 4 m a Fonrouge; del otro lado, 1,8 m a Pola.
- **Qué se hizo.** Va con la avenida sólo mientras comparten el asfalto. Cuando le queda libre más de la mitad de su ancho y siguen juntas más de 30 m, se suelta
  y baja a su altura con 10 % como mucho de pendiente media. La prueba falla con la versión anterior (4,0 m contra 0).
- Queda una pared entre las dos mientras el mapa las dibuja medio encimadas: en `seguir.mjs` sigue saliendo como "encima", y está bien.
- **La otra mano de la misma avenida no se suelta.** La primera versión de esta regla separaba las dos manos de Av. Sabattini (Carlos Paz): 1,54 m contra 0,70 antes. Ahora
  sólo se suelta una calle de menos clase que la que sube. La prueba falla sin esa condición.

## Guardarraíles (`src/calles/guardarrail.js`)
- **Qué pasaba.** Toda autopista llevaba guardarraíl continuo del lado de afuera. En Córdoba-Villa María, Córdoba-Rosario y la RN 19 las fotos no tienen ninguno (hallazgo 1).
- **Qué se hizo.** Va en terraplén (más de 0,8 m), donde el terreno cae más de 1,8 m, a menos de 45 m de un puente, del lado de afuera de una curva de menos de 600 m de
  radio y en la ciudad. La chapa es de doble onda y en las puntas baja a tierra. Son menos triángulos que antes.
- **Trampa.** `urbanTile` es verdadera también en el campo, donde hay datos de casas: con ella no cambiaba nada. Hace falta contar casas (`poblada`).

## Línea de borde en avenidas
- Las avenidas con cantero y vereda ya no llevan línea blanca de borde (hallazgo 2; Bv. San Juan, Gral. Paz de Carlos Paz, Bv. España). El README dice lo contrario
  ("las calzadas de avenidas con cantero sí"): eso queda sólo para las que no tienen vereda, las autopistas y las rutas.

## Zanja de las calles de tierra (`src/calles/cuneta-tierra.js`)
- **Qué pasaba.** Diez fajas de color liso: una alfombra a rayas con pedazos en trama de tela, placas marrones y el terreno asomando por encima.
- **Qué se hizo.** Seis fajas con los quiebres de la V y apoyadas en el suelo dibujado; el pasto, el barro y el agua los pinta el sombreador, con el borde irregular.

## Pasto de los taludes (world.js, `slopeGrass`)
- Al sol salían manchas amarillo limón (RP 65, hallazgo 9): la textura desde arriba se estiraba y el verde iba un 55 % más claro que el del llano. Ahora usa el grano que no se
  estira, un verde medido contra el de la banquina y algo de la luz de la foto aérea.

## Cabezas de cantero (`noses` en world.js, `src/calles/cabeza-cantero.js`)
- **Qué pasaba.** En Córdoba, las dos manos de Marcelo T. de Alvear tienen La Cañada en el medio (24 m de hueco). La punta del cantero era una media luna de 12 m de radio que
  salía a la calle y tapaba de pasto el puente de Bv. San Juan. Es de antes de esta ronda (igual con `?calle=0`). `survey/vistas.mjs` con `rayos` dice qué capa es cada una.
- **Qué se hizo.** La punta se arma y se mira entera: si un punto cae en una calle que cruza, en agua o en un canal, se corre un metro para adentro, y si no entra no va. El
  primer arreglo miraba sólo el medio y en Duarte Quirós, que cruza en diagonal, seguía tapando media calzada.
- **Pista falsa.** Parecía una rotonda mal reconocida. No hay ninguna rotonda ahí.

## Conos de estribo en el lago (`bridges.js`)
- Los discos de pasto de Av. Sabattini (Carlos Paz) no eran cabezas de cantero ni flotaban: de costado se ve que son los conos de tierra del estribo, de 18 m, metidos en el agua.
- Ahora el agua corta el cono como lo corta una calle, y si la punta del puente de OSM quedó en el agua el tablero sigue hasta la orilla (hasta 120 m).

## Bordes de la ruta de campo (`src/calles/borde-ruta.js`, `src/terreno/borde-manto.js`)
- **Talud y cuneta** eran dos cintas de 1,6 y 1,8 m de borde recto. La tierra entra a manchones y el borde de afuera se deshace en matas. Cuesta cero geometría: va en uv.y 43 a 44.
- **Corte recto a 20 o 30 m de la ruta.** No es de la banquina: es el borde del polígono de pasto de OSM. Cada vértice lleva los metros al borde y los últimos 9 m se abren en manchones.
  Sólo en el campo (`enElCampo`): la primera versión también deshacía la plazoleta del Obelisco y el césped de la costa de Mar del Plata, y dejaba un reborde de tierra.
- El color del manto se mezcla entre las esquinas de la tesela (`colorCorrido`), como ya hacía el suelo.
- **Falta.** En la RP 36, vista desde el aire, queda una diagonal recta entre dos verdes. No es el color del bioma ni `grassRegion`; ahí hay dos polígonos de pasto encimados y
  no seguí. A nivel del auto casi no se ve.
- El pastizal alto es de naturaleza (yuyal.js); acá no se tocó.

## Postes del tendido (`src/calles/poste.js`)
- Los postes "cuadrados lisos" eran los del tendido de `barrio.js`, no las columnas de luz. Ahora son troncos de cono de ocho caras, de hormigón o de palo, con veta, poros y anillos
  del molde en el sombreador. Son 16 triángulos por poste contra 8.

## Centros sin semáforos en OSM
- La Rioja y Catamarca no los tienen. `marcarCentro` mira también los comercios: 25 a menos de 180 m y 40 a menos de 260. Medido en 14 centros y 13 barrios: los centros de capital
  tienen de 13 a 120 a 180 m; los barrios, de 0 a 11, salvo avenidas comerciales (Caballito 44, Devoto 33) y el centro de Funes (32), que también cuentan.

## Losas sueltas (`suelta`, costados.js)
- Un pedazo de vereda de menos de 2,5 m que no sigue de ningún lado no se dibuja (isla de Av. Argentina, Neuquén).

## Autopista de campo sin carriles en OSM (`carriageway.js`)
- Salía de tres por mano. En la foto de Córdoba–Rosario hay dos: ahora dos en el campo y tres en la ciudad. Qué es campo lo dice
  `campo.autopista` (campo-ruta.js), que mira 600 m: con la regla de las otras rutas, las colectoras de tierra contaban como barrio y una sola mano salía de tres. El hormigón de ese tramo no está en los datos y sigue de asfalto.

## Semáforos y columnas de luz (`semaforo.js`, `columna-luz.js`)
- En Panoramax los semáforos de Bahía Blanca y Mendoza son amarillos, con visera en cada luz y poste a franjas negras y amarillas. En el juego eran cajas negras lisas. Son las
  únicas dos ciudades con foto de un semáforo; el amarillo va en todo el país. En avenidas con dos carriles o más por mano hay otro colgado de un pescante, a 4,7 m del piso.
- La columna de luz era un caño de seis lados con una vara recta. Ahora tiene brida, tramo grueso, brazo curvo y artefacto con el vidrio abajo. Las mismas llamadas de dibujo.

## Vereda hasta la fachada (barrio.js)
- En General Espejo (Mendoza) la baldosa terminaba a 2,8 m y seguían 5 m de pasto hasta la pared. La rama de los edificios altos cortaba antes de llegar a esa tira. En las
  calles de centro sigue hasta la pared, si está a menos de 9,6 m.

## Asfalto de ruta demasiado negro
- Relación de luminancia entre asfalto y pintura blanca: de 0,14 a 0,60 en siete fotos; en el juego, 0,09 en la autopista y la RP 11 y 0,19 a 0,25 en la RP 36 y la RN 38. Se
  aclaró sólo el extremo oscuro (`variado` y `AUTOPISTA`, world.js).

## El medidor `seguir.mjs` tomaba el agua por calzada
- De los 8 "encima" de Córdoba, 7 eran la orilla nueva de La Cañada, 1,1 a 1,5 m abajo de la calle; el otro es de 21 cm entre dos calzadas. Ahora saltea los materiales del agua por nombre
  (`agua…`, `arroyo`, `orilla`, `lecho…`). El primer filtro buscaba sólo "agua" y no sacaba ninguno: se vio tirando rayos en esos puntos (`rayos` de `survey/vistas.mjs`).

## Puentes a nivel, contados
- `survey/cache/inspector/puentes.mjs` en Córdoba (9 tramos), Carlos Paz (6), Mendoza (14) y Salta (8): 37 tramos y ninguno con la calzada tapada. En Mendoza y Córdoba quedaban
  teselas por cargar cuando terminó.

## Lo que cuesta (`survey/ab.mjs cordoba`, con y sin mis cambios, pares alternados)
- **Carga.** Procesador hasta llegar, código final, cinco corridas por lado: 57,9 s sin y 59,6 con (+3 %). Una tanda anterior, de tres pares y con columnas más pesadas, dio 50 contra
  64; juntando las diez corridas de cada lado del día, 56,8 contra 62,4 (+10 %). Dos copias iguales variaron hasta 8 s entre sí. Es el costo de las veredas y el detalle.
- **Triángulos.** La primera versión de la columna tenía 150 y el cuadro subía de 3,3 a 3,9 M. Con 70 por columna y 84 por cabezal queda dentro de lo que varía sin sombra, y +4 a 6 % en la sombra.
- **Placa manejando.** 40 ms por cuadro sin y 49 con, promedio de cinco corridas; los tres pares de la última tanda coinciden y los dos de la anterior no. Los triángulos son casi
  los mismos, así que apunta al sombreador del asfalto: la junta y la grieta calculaban ruidos donde el resultado es cero. Ya no los calculan. **Ese arreglo no lo volví a medir.**

## Cordón cuneta por cuadra (`cuadra`, `solera`, `libre` y `codo`, asfalto-ciudad.js; `soleraDe`, `asfaltoCiudad` y `joints`, world.js)
- **Qué pasaba.** En el Centro Cívico de Bariloche había un trozo de solera junto a la senda y después nada (inspector 2). No la cortaba la senda. Eran cuatro cosas, todas generales:
  1. Se decidía cada 6 m, según hubiera casas cerca de ese pedazo: frente a una plaza o un lote vacío se prendía y se apagaba.
  2. La punta redonda de la calle que llega contaba como "otra calzada" en el cordón de enfrente.
  3. Con pisar otra calzada en un punto se perdían los 6 m enteros.
  4. El disco de asfalto de cada nudo (`joints`) la tapaba unos 4 m en cada quiebre y frente a cada calle que llega. Era lo que se veía ahí.
- **Qué se hizo.** Se decide una vez por cuadra (de cruce a cruce, siguiendo los tramos aunque estén dibujados al revés) y por costado: va si hay casas en la mitad del largo y ese
  lado lleva vereda en la mitad. Se corta justo donde empieza la otra calzada. El disco se achica donde la taparía y en el codo la solera dobla.
- **Comprobado.** Cuatro pruebas nuevas en `asfalto-ciudad.test.js`. Antes `survey/cache/calles/v17/bari-ida.jpg`, después `v18/bari-ida.jpg`; también `v18` de Lomas, Laferrere y Río Cuarto.
- **Falta.** En el borde de una tesela la cuadra se corta en dos y cada mitad puede decidir distinto. `ab.mjs` no se repitió después de este cambio.
- `seguir.mjs` después del cambio: Posadas sin defectos, Salta 1 hueco (igual), Bariloche 20 tapadas (eran 18, en los mismos lugares) y 11 encima (eran 12). Una corrida de Salta esperó
  280 s sin terminar de cargar y las dos siguientes cargaron bien; no se supo por qué.
- **Ojo:** el `timeout` del comando cuenta también la cola de la placa. Con 831 s de cola, uno de 900 mató la página a los 69 y salió "Target crashed".

## Recorrido final (`survey/seguir.mjs`, defectos al empezar y al terminar)
| Lugar | Antes | Después |
|---|---|---|
| Rosario | 37 huecos | ninguno |
| Córdoba | 2 tapadas, 1 encima | 1 encima |
| Mendoza | 19 huecos, 1 piso | 1 hueco, 1 piso |
| Posadas | 23 huecos | ninguno |
| Campana | 10 huecos | 1 hueco |
| Mar del Plata | 13 tapadas, 10 encima, 6 huecos, 3 quiebres | 11 tapadas, 10 encima, 1 hueco, 3 quiebres |
| Tucumán | 6 huecos | 2 huecos |
| Neuquén | 4 huecos, 2 pisos | 2 huecos, 2 pisos |
| Salta | 3 huecos | 1 hueco |
| Obelisco | 4 huecos, 2 anchos, 1 piso | 4 huecos, 1 piso |
| Bariloche | 17 tapadas, 12 encima, 3 huecos, 7 quiebres, 1 ancho | 18 tapadas, lo demás igual |
| Riestra | 7 encima, 1 tapada, 4 huecos, 2 quiebres, 1 ancho | 8 encima, 1 tapada, 3 huecos, 3 quiebres, 1 ancho |
| Escobar, RN 2, La Plata | 1 hueco; 4 huecos, 1 encima, 1 quiebre; 4 encima, 3 huecos | igual |

- Parte de los huecos del principio pueden ser cuadras que todavía cargaban: el medidor los cuenta igual y no se separó cuántos.
- El "encima" nuevo de Riestra es de 17 cm contra un umbral de 15.
- Ultra y Baja andan en Córdoba, un camino al lado de la autopista y la RP 65 (`survey/cache/calles/v9u`, `v9b`). En Ultra el borde recortado del manto de pasto muestra un
  contorno oscuro que en Baja no está: queda para el agente "suelo".

## Lo que falta
- Riestra y Av. Argentina: la rampa sigue llegando 1 m alta. Mar del Plata -38.006078,-57.545228: las dos avenidas a distinta altura.
- Golpes en la punta de los puentes de Campana y La Plata, y el cordón por lote en troncales.
- Zigzag de Pinamar, hormigón Córdoba–Rosario, y la ochava sin pavimentar hasta la fachada en Mendoza.

## Para otros
- **Agua:** juncos sueltos en medio de una plaza seca de Córdoba, -31.4165,-64.1835 (`survey/cache/calles/v14/cba.jpg`).
- **Agua:** un charco grande de agua sobre el terreno, pegado a la vereda, en Neuquén -38.9520,-68.0590 (`survey/cache/calles/v16/nqn.jpg`).
- **Datos:** el hormigón de la autopista Córdoba–Rosario no está en los datos locales y Overpass contestó "sin capacidad" las veces que probé.

## NaN en el horizonte
- `exp(-min(eI,eD)/.16)` del cordón cuneta, con uv extrapoladas en el borde del triángulo, daba infinito: rayitas negras con halo (hallazgo del inspector). Va con `max(0., …)` y las
  coordenadas de `roadMat` son `centroid varying`. No se comprobó si antes de esta ronda ya había alguna.
