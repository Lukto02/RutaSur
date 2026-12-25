# Manejo, tránsito y mecánicas (ronda del 24/12)

Ajustes > Manejo: **Caja** (automática, secuencial, con embrague), **Conductores** (argentinos o prolijos) y **Auto fantasma**. Con caja automática la física es
la de antes: `manejo`, `caja-auto`, `sensacion` y `freno-mano` dieron iguales byte a byte.

## Las fichas contra lo publicado
Lo medido en `survey/arranque.mjs` y `manejo.mjs`, contra pruebas de revistas. Nada quedó afuera de lo razonable y no se tocó ninguna ficha.

| | juego 0 a 100 / máx. / 100 a 0 | publicado |
|---|---|---|
| Gol | 11,1 s / 178 km/h / 43 m | Autotest: Gol Trend 11,8 s y 169; MY19 automático 11,1 s y 39,9 m |
| Corolla | 10,8 s / 194 / 42 m | Autotest 10,1 s y 42,9 m; Autoweb 2011 10,0 s, 200 y 41 m |
| Hilux | 10,7 s / 175 / 44 m | Autotest SRX manual 11,3 s y 42,4 m; Autoweb 12,2 s |
| Renault 12 | 15,2 s / 150 | Parabrisas, TS: 15,3 s y 149,6 |
| Uno | 14,6 s / 156 | Uno Furgão 1.3: 14 s; Palio 1.3: 14,8 s y 155 |
| 504 | máx. 167 | Parabrisas: 163,6 (SE) y 175,2 (TN) |

Sin cifra medida encontrada: 208 1.6, Ka, furgón, y el agarre lateral de todos.

## Caja en la mano (`src/fisica/caja.js`, `src/interfaz/caja-mandos.js`)
- **Secuencial**: I sube y K baja; el embrague lo hace la caja. **Con embrague**: además J, y 1 a 6 y 0 para poner la marcha directo. Joystick: RB, LB y stick derecho abajo.
- El embrague es un disco que pasa hasta cierto par y si no patina. De ahí salen solos calarse, arrancar, hacerlo patinar, rebajar, arrancar empujado en una
  bajada y rodar con el embrague pisado en una cuesta. Sin embrague la caja rasca, salvo que las vueltas coincidan. No deja bajar a una marcha que pasaría de vueltas.
- El tablero marca la marcha en ámbar, con flecha, cuando conviene cambiar.
- **Trampas.** (1) El auto aparecía en primera y se calaba solo: motor nuevo y parado va a punto muerto. (2) Apretar J y el cambio juntos rascaba, porque el pedal
  tarda una décima en bajar: ahora el cambio espera hasta 0,3 s. (3) `vida.js` sin nafta y marcha atrás sacaba el freno y dejaba el acelerador, porque
  suponía los pedales dados vuelta de la automática.

## Conductores argentinos (`src/transito/criollo.js`, `city.criollo`)
- Uno de cada tres autos o motos no pone el guiño. En amarillo, el apurado pasa sólo si cruza antes del rojo. Por la izquierda, el que viene más rápido se pega y
  hace luces. El taxi (y algún auto) para en doble fila con balizas, lejos de la esquina, y los de atrás lo pasan.
- En la ruta, el camión o el colectivo le canta el paso al que viene atrás: guiño derecho, dale; izquierdo, no. El izquierdo es ley (24.449, art. 42 f); el derecho es costumbre.
- Con "Prolijos" no hace nada. Siete lugares por cuatro semillas, prolijos / argentinos: toques 23 / 15, fuertes 16 / 11, clavadas 273 / 284, trabados 6 / 8.

## Fantasma del rally (`src/modos/rally.js`)
Tu mejor pasada con ese auto se guarda y se corre contra ella, con el mismo auto transparente de los autódromos. Va en metros del tramo, así que sirve aunque el
mundo tenga otro origen. Las marcas de antes no lo tienen: aparece desde la próxima mejor.

## Empalmes de autopista (`city.js`, `empalme` y `zip`)
- **Qué pasaba.** Dos calzadas casi paralelas que se juntan llegan cada una centrada en su eje, y los últimos 60 m se pisan. Las filas se cruzaban y se frenaban a cero.
- **Qué se hizo.** Cada fila se corre de a poco hacia donde va a seguir (`r.va`). Se cede también al que se cruza aunque salga por otro carril, y al de la rama que ya pisa
  la fila. El que tiene fila propia no espera a los demás en el nudo.
- **Medido** en Gral. Paz, 8 semillas de 180 s: toques 14 a 3, frenazos 789 a 377, clavadas 51 a 23. Con "Argentinos", que es lo que viene puesto:
  3, 513 y 30.

## Esquinas a la izquierda
- **Qué pasaba.** El auto apuntaba demasiado lejos y salía 0,8 m por afuera de su carril, contra los estacionados.
- **Qué se hizo.** Mira más cerca al entrar y al salir. Los de más de 6,5 m no, porque necesitan abrirse.
- **Medido** con "Prolijos", roces con algo fijo, 120 s: Escobar (24 semillas) 96 a 42, y los de autos de 46 a 6; Rosario (24) 12 y 12; Mendoza (40) 23 y 24.
- **En Rosario no cambió.** Once de los doce son de colectivos y camiones en calles de 7 m, y así siguen.
- **Trampa.** Con 12 semillas Mendoza parecía empeorar de 4 a 10. Era azar: con 40 da igual. Menos de 20 casos no alcanza para decidir.

## El estacionado chocado (`src/vehiculos/parked.js`, `src/barrios/barrio.js`)
Volvía sano y en su lugar cuando la celda del barrio se rearmaba. `parked.js` guarda los últimos 300 golpeados y `vuelven` los deja corridos y abollados.

## Lo que ya estaba
`w.roll` ya se sumaba una sola vez y `separate` ya miraba los acoplados. Faltaba la prueba: está en `city.test.js` y falla si se rompe cualquiera de los dos.

## Cómo se comprobó
- Cada arreglo lleva su prueba, y se vio fallar rompiendo esa línea en memoria (`survey/cache/manejo-ronda/mutar.mjs`, con `ARCHIVO`, `DE` y `A`).
- `survey/persecuciones.mjs`, 48 corridas, antes y ahora: patrullero a la vista 85 y 84 %, escapes 38 y 40 %, capturas 2 y 2 %.
- `CRIOLLO=1 node survey/transito-real.mjs` prende las mañas en el banco de tránsito.

## Falta
- Los colectivos y camiones que rozan en calles angostas: tendrían que abrirse antes de doblar, invadiendo el otro carril si está libre.
- Trabados: en esta ronda dan un poco más (Mendoza 11 a 14 en 40 semillas; siete lugares por cuatro, 3 a 6),
  aunque el Obelisco con doce da 4 y 4. Puede ser azar; no está demostrado.
- Policía, picadas y aquaplaning no se tocaron en esta ronda.
- La caja no se probó con un joystick de verdad, sólo con la prueba de los mandos.

---

# Manejo, segundo agente

## Colectivos y camiones que doblan (`src/transito/largos.js`)
- **Qué pasaba.** Doblaban como un auto: la cola cortaba por adentro, se subía al cordón y rozaba lo estacionado.
- **Qué se hizo.** El largo gira sobre el eje de atrás. Antes de la esquina ensaya cuánto abrirse para que ni la trompa ni la cola toquen nada, y toma del otro
  carril lo que le haga falta si está libre.
- **Medido.** Esquinas de colectivo que tocan o pisan el cordón: de 46 a 90 % según la calle a 0 a 6 %. Camiones: de 3 a 35 % a 0 a 4 %. El semirremolque en Córdoba sigue en 33 %.
- Ocho lugares por 24 semillas de 120 s, contra 6a2333d2 (Mendoza, Obelisco, Rosario, Palermo, Escobar, Gral. Paz, La Plata, Córdoba):

| | trabados | roces con algo fijo | toques entre autos | fuertes | frenazos | clavadas |
|---|---|---|---|---|---|---|
| Antes | 8 | 235 | 186 | 109 | 18.922 | 1.815 |
| Ahora | 8 | 83 | 119 | 65 | 19.364 | 1.738 |

En Rosario, los roces con algo fijo bajan de 12 a 2. En La Plata quedan 47 de 81, y es donde más hay.

## La parada (`colectivos.js`, `puertas-colectivo.js`, `pasajeros.js`)
- Se arrima al cordón si no hay estacionados, para, abre las puertas con el soplido del aire, las cierra, pone el guiño izquierdo y busca lugar. Si nadie afloja
  a los tres segundos (menos el apurado), se manda igual en cuanto el que viene puede frenar. Los de atrás ceden o tocan bocina según el carácter.
- Los que esperaban en la parada hacen fila y suben por adelante; por el medio bajan hasta tres. Después vuelven a ser gente de `gente.js`.
- **Trampas.** (1) El lugar para salir se medía sólo hacia atrás: con una fila que no se corta esperaba para siempre. (2) Con 0,4 m menos de aire al pasar, una fila de
  diez autos daba 53 toques contra el colectivo parado; ahora da 0 en calles de 7, 9 y 10 m.

## Los trabados
Era azar, y en parte el medidor. Con 24 semillas por lugar dan 8 y 8. Además `transito-real.mjs` dejaba el auto propio estacionado en (0, 0), en plena calle, y varios
de los trabados eran la cola atrás de él: ahora lo corre de la calle, salvo con `YO=calle`. Quedan dos esquinas de Mendoza, (-102, 99) y (-60, 109), donde se repite uno
tapado, y también pasaba antes.

## Policía (`reparto.js`, `police.js`, `patrulla.js`, `radio-policia.js`)
- **Presión.** De 0 a 1: sube mientras te ven y con cada infracción, baja si los perdés. De ahí salen el nivel, cuánto duran los ataques, los relevos y los cortes. Ya no hay escalones por reloj.
- **Se reparten.** Al medio minuto se suma otro que va por la calle paralela, uno por costado; si doblás para su lado, aparece de frente. Si para eso tiene que pegar la vuelta, no lo hace.
- **Cortes.** Eligen el lugar donde hace rato que no hay por dónde salir y la calle angosta antes que la ancha. Comprueban que el que corta llegue de verdad por las calles.
- **Vista.** Pasados cinco segundos sin verte, si andás tranquilo te reconocen a 55 m, y estacionado a 22. Si chocás o te subís a la vereda mientras te buscan, un vecino puede avisar.
- **Búsqueda.** Cada uno revisa cuadras distintas y uno espera en la salida más probable.
- **Trampa.** Los que iban por la paralela pegaban la vuelta en calles de 7 m: las marchas atrás subieron de 8,8 a 14,1 cada mil segundos de patrulla. Con lo de arriba quedaron en 10,7.

| | a la vista | escapes | capturas | marchas atrás por corrida |
|---|---|---|---|---|
| 48 corridas de 90 s (ciudad y autopista), antes | 84 % | 40 % | 2 % | 0,6 |
| ahora | 83 % | 38 % | 4 % | 0,9 |
| 48 corridas de 170 s (también ruta), antes | 84 % | 48 % | 8 % | 0,9 |
| ahora | 84 % | 46 % | 17 % | 1,2 |

Escapar sigue igual de posible. En las largas te detienen el doble de veces (de 4 a 8 en 48: son pocas para asegurarlo).

## Picadas (`src/modos/ambiente.js`, `picadas.js`, `picadas-panel.js`)
- Nueve rivales con nombre, auto, color, preparación y manera de correr: uno larga antes del verde, otro no erra un cambio, a otro le sobra motor y le patinan las gomas. Los más pesados aparecen con más respeto.
- Se juega respeto, que se guarda (`picadas:ambiente`) con las últimas 40 picadas. Perder saca la mitad y no baja de cero. Con uno que te debe, la revancha vale una vez y media;
  ganarle siempre al mismo cada vez suma menos. Si cae la policía, es nula.
- Pantalla nueva en la pausa, "Picadas": rivales con su ficha, historial y marcas.
- **Trampas.** (1) El ansioso no arrancaba: `city.js` lo frenaba en el rojo. (2) Sacar los tiempos de los nueve juntos eran 30 ms en un cuadro: ahora se saca uno cada cuarto de segundo.

## Cómo se comprobó
- Cada regla lleva su prueba (`largos`, `colectivos`, `pasajeros`, `reparto`, `ambiente`, `picadas`), y las principales se vieron fallar con `mutar.mjs` (`survey/cache/manejo2/mutaciones.sh`).
- `city.tick`, mediana por cuadro, con la PC cargada: Obelisco 5,8 a 9,1 ms antes y 6,9 a 9,5 ahora; Rosario 1,0 a 1,4 y 0,9 a 1,3.
- `survey/persecuciones.mjs` con `TRABAS=1` ahora da también los segundos de patrulla, para comparar por tiempo y no por corrida.

## Falta
- El semirremolque que dobla en Córdoba y los roces de La Plata.
- Sólo un modelo de colectivo tiene puertas que se abren.
- La policía no persigue al rival de la picada.
