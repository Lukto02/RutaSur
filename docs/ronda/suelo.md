# Suelo: cambios de material sin corte de tijera (ronda del 24/12)

Pedido del dueño: "falta mas blending en los cambios de textura de suelo no? Se ve muy duro como cambian".
**Orden:** primero la garita de la RN 2, con antes y después para mostrarle; con su visto bueno, todo el inventario.

## Inventario: qué se toca con qué y quién lo dibuja
| Par | Malla y código | Qué pasa hoy |
|---|---|---|
| Playa de garita, puesto, altar y parador contra pasto | `playa`, rutas-vida.js; material liso `pintado()` | Polígono de borde recto con puntas, sin textura. **El peor de cerca** |
| Camino de tierra o ripio contra pasto | `B.tierra`, `tierraMat` (world.js) | Se deshilacha con `discard`, a manchones duros |
| Zanja de calle de tierra contra campo | `B.verges`, cuneta-tierra.js | Igual, y del lado del campo queda una raya (RP 65) |
| Banquina y talud contra campo | roadside.js, borde-ruta.js | `discard`; donde la tira empieza o termina, corte derecho a lo ancho. Sin talud (montaña), borde recto |
| Asfalto de ruta contra banquina | `B.borde`, rutas-detalle.js | Mordidas con `discard`. Se ve bien |
| Manto de pasto de OSM contra suelo | `cover`, `coverMat`, borde-manto.js | **El peor de lejos** (RN 2, RP 36): otro verde y borde dentado. Diagonal recta, ver abajo |
| Pasto, tierra y roca en laderas | el sombreador del suelo (world.js) | Mezcla con ruido, pero la pendiente sale de la normal por vértice: en un corte de RP 65 (rumbos 180 a 270) se ven triángulos grandes en zigzag (aviso de naturaleza 2) |
| Arena contra pasto | el sombreador del suelo, `vOrilla` | Mezcla propia; la orilla es de "agua 2" |
| Balasto contra pasto | rail.js, lote `grass` | Cinta de 3,4 m de borde recto. Falta mirarlo en el juego |
| Estaciones, plazas de pueblo, cultivos, predio de aeropuerto | fuel.js, pueblos-kit.js, campo/, aeropuertos/ | Falta mirarlos en el juego |
| Cordón, vereda, hormigón, cantero, cancha | varios | Nítidos en la realidad: no se tocan |

**La diagonal recta de la RP 36** (había quedado sin explicar): los metros al borde van sólo en los vértices. En una franja angosta de pasto las tres puntas de un triángulo caen
en el contorno, así que da cero en todo el triángulo y se deshace entero, hasta el lado del vecino. Hay que partirlo por donde la distancia se aparta de la recta.

## La regla común (`src/terreno/mezcla-suelo.js`)
- Cada vértice lleva los metros al borde y el sombreador saca cuánto tapa. La línea entra y sale con ruido a tres escalas y, en la franja, manda la altura del grano: el pasto
  alto asoma entre la tierra. Vale 0 justo en el borde de la malla y 1 adentro.
- La malla se mezcla de verdad sobre lo que tiene abajo, así que el color del borde es siempre el de lo que hay del otro lado. Con `discard` el borde era duro a nivel de píxel.
- No escribe profundidad (en un cruce, la franja de un camino taparía el medio del otro) y no toca el alfa de la escena, que el agua usa de marca.

## Garita de la RN 2 y los demás lotes (en `src/`, esperando el visto bueno del dueño)
- `playa` (rutas-vida.js) lleva los metros al borde de cada vértice: contorno redondeado en el fondo y abierto contra el asfalto. Va en coordenadas del mundo con `playaMat`, que
  sale de `tierraMat` (world.js) con `materialPlaya`. Sin ese material (pruebas) queda como antes. cine-pasto.js lo toma como piso por `material.userData.piso`.
- Antes y después: `survey/cache/suelo/garita-antes-despues.jpg`. Prueba: `src/terreno/mezcla-suelo.test.js`; la de las distancias falla con el código viejo.
- En vivo, Alta, de día: garita y Escobar sin "Shader Error". Sin mirar todavía: puesto, altar y parador.

## La propuesta para el resto (en una copia, no en `src/`)
`survey/cache/rendimiento/copias/suelo-todo--my2crkba`: caminos de tierra, zanja, banquina y talud, manto de OSM, sobre el `src/` del 24/12 a la noche. Conserva el suelo en 25
bloques y el `cull` nuevos. Faltan en la copia: balasto, aeropuerto, playones, plazas, arrastre de tierra, orilla y ladera. Cuentan distinto y hay que ajustar
`cuneta-tierra.test.js` y `borde-manto.test.js`.
