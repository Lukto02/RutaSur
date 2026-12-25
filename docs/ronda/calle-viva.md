# Calle viva

Sigue a gente.md y manejo.md. Capturas y medidas en `survey/cache/calle-viva/`. La herramienta nueva es `survey/calle-viva.mjs`: pone al lado del auto, adentro del
juego, lo que se le pida (un colectivo con las puertas abiertas, una tropa de guanacos, un carancho, la puerta de una escuela, un taxi, el rival con la policía atrás)
y le saca una foto.

## 1. Autos como bloques

- Qué pasaba: en `j3b.jpg` y `lafe-mate.jpg` hay autos que son la silueta de lejos, en primer plano.
- Por qué: el detalle de los estacionados se decide desde el auto del jugador (`parkedLod`), y la herramienta llevaba la cámara a más de 65 m. Jugando no pasa: en Alta y a
  90 km/h la silueta más cercana a la cámara estuvo a 65,6 m en Mendoza y a 65,3 m en Laferrere (`survey/bloques.mjs`), y todo el tránsito tenía su modelo.
- Qué se hizo: `gente-cerca.mjs` y `calle-viva.mjs` corren ese límite hasta donde mira la cámara y hacen repartir los estacionados de nuevo. El juego no se tocó.

## 2. Colectivos y camiones

- Curvas hechas de tramos cortos: el corrimiento por un estacionado se hacía entero en el vértice. `coser` (city.js) lo reparte para atrás, 12 cm por metro.
- En mano única, al estacionado del cordón izquierdo se lo pasa por la derecha (`der` en `profile`). Antes sólo se corrían a la izquierda.
- Donde ninguna manera de doblar entra (`noEntra`, largos.js), la esquina queda anotada en la calle (`noCabe`) y el largo sigue por otra. Son 2 de las 6 esquinas del semi
  en Córdoba: por eso "pisa el cordón en un tercio" sigue saliendo en `esquinas-largos.mjs`, que las prueba todas, pero ya no las toma si tiene otra salida.
- Una avenida que se abre en dos con más carriles que los que llegan (Vélez Sarsfield y San Juan, Córdoba): cada uno elegía rama, y el colectivo del carril derecho cruzaba por
  delante del que se abría. Ahora un solo carril puede ir para los dos lados.
- Medidas con `LARGOS=0.3 SEMILLAS=24 node survey/transito-real.mjs 100 28 <lugar>`: 9 lugares, 216 corridas por versión, las mismas semillas. Media por semilla (los 9 lugares juntos) y
  desvío entre semillas; p, por permutación adentro de cada lugar.

| | base 6a2333d2 | ahora | p |
|---|---|---|---|
| sólidos | 22,5 ± 4,5 | 4,5 ± 1,7 | < 0,001 |
| trabados (total) | 7 | 0 | 0,02 |
| cruzados | 4,00 ± 1,7 | 4,21 ± 2,2 | 0,78 |
| atravesados | 2,00 ± 1,3 | 1,88 ± 1,7 | 0,84 |
| pisados | 4,9 ± 2,3 | 4,8 ± 2,3 | 0,89 |

- El "35 a 43" de cruzados era azar: un total de 10 semillas se mueve ±6. Lo mismo el "30 a 23" de atravesados: no es una mejora. Repetida con 24 semillas contra el estado en que empezó
  este agente (con CRIOLLO=1): cruzados 85 y 98 (p 0,42), atravesados 60 y 53 (p 0,61), sólidos 166 y 114 (p 0,002).
- Para mirar si alguien sigue: en el Obelisco los cruzados suben en las dos comparaciones (11 a 18 y 7 a 14). Con 9 lugares alguno sale así por azar, pero no está descartado.

## 3. Colectivos urbanos y hormigonero

- `src/vehiculos/urbanos.js`: dos carrocerías hechas por código (una de piso bajo de 11,5 m y una corta de motor adelante de 9,7 m), cuatro pinturas. Sin marcas. De cerca 12 mil
  triángulos, de lejos 2.900. Pasajeros en las ventanillas.
- Cada carrocería trae sus vanos (`model.vanos`): las hojas que se pliegan y el lugar por donde sube y baja la gente salen de ahí (`puertas-colectivo.js`, `colectivos.js`).
- El tambor del hormigonero gira en el sombreador (`eje.w` 4 en RODAR, models.js; `TAMBOR` lo mueve fleet.js), 4 vueltas por minuto, y se queda quieto si no hay nadie al volante.

## 4. Policía tras el rival

- `src/policia/caza.js`: cuando cae la policía en una picada, un móvil se le va atrás al otro. Si lo pierde de vista 5,5 s se escapa; si queda parado 1,6 s con el móvil al lado, lo agarran
  y se avisa. El rival acorralado cruza sin esperar el verde si la esquina está libre.
- De paso: el 208 y la Hilux de la policía ya no se cargaban. `DEL_ARRANQUE` (models.js) se arma antes de que fleet.js los dé de alta, y todo patrullero era el Corolla, hasta en la tierra.
  Arreglado en fleet.js, con su prueba.

## 5. Animales

- El punteado blanco de las crines era el tinte interpolado entre la mancha y el pelo: ahora se multiplica en el vértice (`pelaje`, animales-cuerpos.js).
- Dónde sale cada uno, con los avistajes de GBIF por zona: guanaco y choique en la estepa del sur (en Santa Cruz y el sur del Chubut, 955 y 5.222 registros), guanaco en el monte de La Pampa y
  Cuyo, vicuña en la Puna (especie nueva, 187), ñandú en la pampa del este y en los campos de Entre Ríos y Corrientes (3.382) y casi nada al oeste de Buenos Aires (34).
- Mirados en el juego, el guanaco y la vicuña salían demasiado naranjas y de plástico a 5 m: pelo más pardo y con mechones.
- Los pájaros de la banquina (caranchos, teros) no se vieron nunca: donde no hay vereda `World.curb` da -Infinity y quedaban a esa altura. Arreglado en pajaros.js, con prueba.
- La cotorra ya no sale en la estepa, la Puna, los Andes ni el bosque andino (`SIN_COTORRA`, pajaros.js).

## 6. Motociclistas

- Todo en la misma malla: cada pieza lleva su código y el sombreador esconde la que a ése no le toca. Casco cerrado, abierto o sin casco (13 %), franja, mochila común o la cuadrada del
  reparto, mangas de otro color, pantalón. El acompañante tiene su propia suerte.

## 7. Lo demás

- Taxis por ciudad (`src/transito/taxis.js`): negro y amarillo en Buenos Aires, Rosario, Mendoza y Mar del Plata; amarillo en Córdoba, con remises verdes; blanco en La Plata, Berazategui, San Juan y
  Bariloche; rojo oscuro en Salta. Más taxis en el centro que en un barrio. Fuentes en el archivo. El modelo es el Corolla de siempre con otro color y otro cartel.
- La librea salía de `police.lugar`: con la policía apagada en las opciones, todo el país tenía taxis porteños. Ahora sale del mundo. El modelo de ciudad se baja recién ahí, y hasta que está no
  sale ninguno (irían sin cartel); cuando llega, parte de los particulares que no se ven se cambian por taxis (`llegoTaxi`, city.js): si no, quieto en Córdoba no pasaba uno en 90 s.
- El que barre agarra el palo con las dos manos (una estaba a 35 cm) y ya no lleva la cartera colgada (gente-dibujo.js, con prueba).
- Escuelas: a la hora de entrar y de salir se juntan chicos con sus madres, padres y abuelos en la puerta (`enEscuela`, gente.js), en las casas que OSM marca como escuela. Si la puerta
  da a una peatonal o al medio de la manzana, en la vereda de al lado o en la esquina (en Córdoba no se juntaba nadie).
- Hora pico (`horaPico`, gente.js): las colas de las paradas crecen de 7 a 8:36 y de 17 a 19:24. El tope de gente es el mismo, así que no cuesta más.
- El repartidor en bici no se veía nunca: `caja` en un vehículo de city.js es la cabina del peaje y el tránsito se la borraba en el primer paso. Ahora la seña es `reparto` (ciclistas.js, con prueba).
- Nadie se queda parado ni barre arriba de las vías de un paso a nivel (`enVias`).
- La hora pico de los autos, la doble fila y las ferias de las plazas ya estaban (`hourly`, criollo.js, barrios/calle-viva.js) y no se tocaron.

## 8. El congelamiento con la primera persona

Cuesta de Miranda, 900 m a 60 km/h, medidor del inspector 2 (una corrida de cada una; los tiempos incluyen lo que suma el medidor):

| | peor cuadro | segundo | cuadros de más de 150 ms |
|---|---|---|---|
| Antes | 18.499 ms (gente) | 5.533 ms (su sombra) | 7 |
| Sombreador corto y precarga | 2.017 ms | 1.567 ms (su sombra) | 5 |
| Más el arreglo de las sombras | 2.083 ms | 1.567 ms | 6 |
| Más los huesos en flotantes | 333 ms | 317 ms | 4 |

Eran cuatro causas, una atrás de la otra:

1. El sombreador de la gente repetía todas las poses 8 veces al desplegarse en Direct3D. `mueve` (gente-dibujo.js) lleva el punto y la normal juntos y se llama dos veces: compilarlo pasó de
   10,0 a 2,0 s, y su sombra de 3,6 a 1,7. En la lámina de 48 personas y 16 poses, ningún píxel difiere más de 12 niveles sobre 255.
2. Las mallas se armaban con la primera persona. Ahora `preparar` pide los cuerpos al empezar a cargar y `load` (main.js) los espera hasta 4 s: se compilan atrás de la pantalla de carga. Lo que se
   cuelga tarde de cualquier grupo espera su programa (`arrivals.vigila`, del agente de rendimiento).
3. Ninguna sombra precompilada servía: three dibuja el mapa de sombras sin la niebla de la escena, y la niebla va en la clave del programa. `precompileFor` compila las sombras aparte
   (`sinNiebla`, prepare.js). Además la segunda pasada, la de la noche, no preparaba ninguna.
4. Un atributo de vértices entero sin normalizar: Direct3D arma otra versión del sombreador en el primer dibujo aunque el programa esté listo (2.642 ms contra 69 a 96 en el banco).

Al arrancar: Lomas 0,5 s de peor cuadro (el inspector midió 6,1) y Caballito 0,5 (3,2), sin programas nuevos manejando. Medidos antes del punto 4.
La corrida de 333 ms no contaba personas; en otra, de 533 ms, había una dibujada a 313 m y ningún programa de gente se compiló manejando.
Pruebas: gente.test.js (atributos, el sombreador no repite las poses, `preparar` y el orden en `load`), prepare.test.js (sombras, y las de rendimiento para lo que se cuelga tarde).

## 9. Qué se vio en el juego y qué no

- En el juego (survey/cache/calle-viva/): urbanos con las puertas abiertas (j2), hormigonero con el tambor en dos posiciones (j7/mza3), cisterna y O 405 (j1), el móvil corriendo al rival hasta
  acorralarlo (j7/mza-rival*), caballos sin punteado (j3), guanacos, ñandúes y jote (j5, j6/scruz), vicuñas, llamas y un altar con dos personas (j6/puna), carancho, tero y cotorra (j7/scruz), motos con
  cascos, mochila y gorro (j3, j5/mza2), taxi blanco de La Plata (j6/lp), amarillo de Córdoba (j7/cba), salida de escuela en La Plata (j6/lp), la de Córdoba (j7/cba5), el que barre (j6/esc), el repartidor en bici (j8/esc).
- Sólo en láminas: los urbanos de frente, de atrás y del lado izquierdo.
- Herramienta: `survey/calle-viva.mjs` (en el encabezado, qué se le puede pedir).
