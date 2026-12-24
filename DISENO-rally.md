# Rally

Seis tramos de ripio de verdad en las sierras de Córdoba, contra el reloj, con un copiloto que canta las curvas.
Sin puntos, plata ni niveles: el tiempo, tres parciales y tu mejor marca por tramo y por auto.

## Cómo se juega

- **Llegar.** Menú, solapa Rally: "Correr" lleva el auto a la largada; "Marcar ruta" la marca en el GPS para ir manejando. A
  25 m de una largada aparece el cartel del tramo.
- **Largar.** Parado, derecho y antes de la línea: `E`. El copiloto canta la primera nota y cuenta 3, 2, 1, ¡ya! Moverse
  antes son 10 s y la cuenta sigue.
- **Correr.** Arriba, las tres próximas notas dibujadas, con color (rojo 1, 2 y horquilla; amarillo 3 y 4; verde 5 y 6) y
  distancia. La voz es la del navegador, en castellano. Si no hay ninguna instalada, queda el dibujo.
- **Salirse.** "¡Afuera!" y nada más: ya se pierde el tiempo de volver. Con `R` el auto vuelve al camino parado, con lo que
  tenga roto, y suma 10 s. Reaparecer más adelante de lo que se anduvo es cortar camino: 10 s más 1 s cada 15 m ganados.
- **Terminar.** La llegada es lanzada; después hay 130 m para frenar. Viajar por el mapa o alejarse 300 m abandona.

## Los tramos

| Tramo | Camino | Largo | Notas |
| --- | --- | --- | --- |
| Copina – El Cóndor | RP 14, camino viejo de las Altas Cumbres | 11,8 km, sube 580 m | 136 |
| Camino del Peregrino | RP 14, a Villa Cura Brochero | 10,5 km, baja 390 m | 77 |
| Capilla del Monte – San Marcos Sierras | RP E92 | 11,8 km | 109 |
| Ascochinga – La Cumbre | RP E66 | 11,6 km, sube 440 m | 85 |
| Cuchi Corral – Río Pintos | RP S-315 | 5,2 km, baja 330 m | 68 |
| Villa Amancay – Río Grande | RP 23 | 8,8 km, el rápido | 13 |

Son **pedazos** de caminos que figuran sin asfaltar en OpenStreetMap, no el trazado oficial de ninguna edición. Que por esas zonas
se corrió sale de Wikipedia (2016: El Cóndor–Copina, Mina Clavero–Giulio Cesare, Amboy–Santa Mónica; 2011: Ascochinga) y, para
Capilla–San Marcos, de notas de prensa del recorrido 2020. De Cuchi Corral–Río Pintos no hay fuente: está por el camino.

Datos: `public/rally/*.json`, 110 KB en total. Caminos © colaboradores de OpenStreetMap (ODbL), bajados el 22/12/2026, con los
números de cada vía. Alturas: Mapterhorn (Copernicus GLO-30) pasadas por `relieve.js` y `rasante.js`, las mismas del juego.

## Decisiones

- **Las notas se calculan** (`paceNotes`). El giro de cada vértice del mapa se reparte en el arco que cabe ahí; si no, cada
  punto parecía un quiebre. El número sale del radio que se puede trazar usando el ancho (hasta 14, 24, 40, 65 y 110 m):
  una curva corta y cerrada vale más que una larga del mismo radio.
- **1 es la más lenta y 6 la más rápida.** Horquilla: más de 130° con menos de 20 m de radio. "No cortar" sale del relieve a
  5 m del eje, del lado de adentro; "se cierra" y "se abre", de comparar la entrada con la salida.
- **Cuándo se canta.** A la distancia que se recorre mientras lo dice, más 1,4 s, más la frenada a 3,5 m/s². Las que están a
  menos de 40 m van juntas con "y", hasta tres. Si viene atrasado dice sólo lado y número. Muy rápido: "¡Frená!".
- **Camino cerrado.** Desde la cuenta hasta la llegada no aparece tránsito en el tramo y la policía no actúa.
- **Con daño.** `R` no arregla el auto, a diferencia del modo libre: si no, romperlo convendría.
- **Marca por modelo, no por puesta a punto.** El manejo de derrape lleva la suya aparte.

## Qué quedó afuera

- Público, cintas, banderilleros y autos que largan cada tanto. Los arcos no chocan.
- Fantasma de tu mejor vuelta, tramos de vuelta en el otro sentido y de noche con faros auxiliares.
- Guardaganados, tranqueras y vados: la consulta a OpenStreetMap falló dos veces y no se inventaron.
- Que las notas avisen el piso mojado: se cantan igual con lluvia.

## Pruebas

`node --test rally.test.js rally-pantalla.test.js`. Con `RALLY=1`, un conductor simulado corre los seis tramos con `rigid.js`
(unos 30 s) y muestra los tiempos.
