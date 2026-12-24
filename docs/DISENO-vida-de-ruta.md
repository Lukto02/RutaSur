# Vida de ruta: nafta, peajes, controles y goma pinchada

Lógica en `vida.js` (sin navegador ni three), piezas en `vida-piezas.js`, lugares en `public/peajes.json`, pruebas en
`vida.test.js`. Nada cuesta plata ni suma puntos. Todo se hace **parando en el lugar** y, a lo sumo, con la **E**.

## Cómo se juega

- **Nafta.** El tanque baja según lo que entrega el motor. A menos del 12 % avisa una vez y la E marca la estación más
  cercana en el GPS. Parado al lado del surtidor se carga solo (unos 8 s). Si te quedás, W o S lo empujan a paso de hombre;
  parado, la E echa el bidón (5 l, 3 s) o, si ya lo usaste, llama al auxilio (10 l, 10 s).
- **Peajes.** Donde existen de verdad. Con telepase la barrera se abre sola pasando a menos de 50; sin telepase hay que
  parar un segundo en la cabina. A más velocidad se rompe la barrera y arranca la persecución de siempre.
- **Controles.** En rutas (no en autopistas), a 560-680 m: cartel con baliza, conos, patrullero y agente. A 330 m avisa y a
  110 el agente te hace seguir o parar. Miran faros rotos de noche, golpes muy visibles y escape "Libre": siempre te paran
  y te mandan al taller, sin castigo. Pasar sin parar, o a más de 65, es evadirlo y te siguen.
- **Goma.** Un cordón fuerte la revienta; el ripio a más de 80 la pincha cada tanto. El auto tira para ese lado y dobla
  menos. Fuera del carril y parado, la E pone el auxilio (6 s). Se repone al cargar nafta o en un taller; sin auxilio, la E
  pide ayuda (10 s).

## Qué viene prendido

| Ajuste | Viene | Por qué |
|---|---|---|
| Nafta | Consumo real | Un tanque del Gol son unos 750 km de ruta: casi no interrumpe. "Se gasta rápido" (×5) lo vuelve parte del viaje. |
| Peajes | Sí | Están en lugares fijos y se ven venir. |
| Telepase | Sí | Alcanza con aflojar. Apagado, hay que parar. |
| Controles | Sí | El primero a los 8-14 min de ruta y después cada 18-32. Necesitan la policía prendida. |
| Pinchaduras | Por golpes y ripio | Las causa cómo manejás. El azar (una cada 350 km) queda como opción. |

No hay control con otra persecución, con una goma pinchada, sin nafta ni a menos de 1.100 m de un peaje. Entre dos
pinchaduras de ripio o azar pasan por lo menos 10 min.

## Decisiones

- **El consumo sale de la física**: potencia entregada más roce del motor, sobre el rendimiento. La cilindrada se deduce del
  par de fábrica, así que un auto nuevo no necesita más datos que el tanque.
- **Las cabinas van sobre los carriles que arma el juego**, no sobre los de OpenStreetMap: el tránsito pasa sin tocarlas. Por
  eso la plaza tiene los carriles de la ruta y no los 8 o 15 de la real.
- **La barrera es pared por debajo de 9 km/h** y se rompe por encima. No está en `World.obstacles`: el tránsito guarda por
  dónde pasa y la habría tomado como calle cortada.
- **Los controles no tienen lugar fijo**: se ubican adelante, en un tramo recto, con la banquina libre y pareja.
- **Volver a aparecer (R) arregla las gomas**, como ya arreglaba los golpes. El tanque no se llena con R.

## Qué quedó afuera

Plata y multas, filas en la cabina, playas de peaje anchas, peajes en puentes y autopistas elevadas, controles en
autopistas, pinchaduras en el manejo de derrape (no tiene ruedas separadas) y el sonido de motor apagado.
