# Interfaz (ronda del 24/12)

Área: `src/interfaz`, `src/style.css`, `index.html`, `src/viajes`. Capturas en `survey/cache/interfaz/`: `antes/`, `antes-tel/`, `lento-a1/` son de antes; el resto, de después.
Las de `antes/` ya tenían el minimapa nuevo.

## Tablero de manejo

| Qué se veía | Por qué | Qué se hizo |
| --- | --- | --- |
| Velocidad, vueltas y marcha ilegibles sobre asfalto claro o senda peatonal | Letra blanca con sombra, sin fondo | `tablero.js`: reloj con las vueltas en arco, la velocidad en el medio y la marcha abajo, sobre un disco oscuro del tamaño del arco que se deshace abajo |
| La barra de vueltas no decía cuántas eran | Sólo iba de 0 a 100 % | La escala se arma con el corte del motor que se maneja, un número cada mil y lo de arriba del 84 % en rojo. Se rearma sólo al cambiar de auto |
| Minimapa de calles grises sobre negro | No dibujaba otra cosa | `minimapa.js`: verdes, agua, cinco anchos de calle y tierra aparte. El camino lleva borde oscuro y el destino, un anillo |
| Nafta y motor, una raya de 3 px | Misma barra que las fichas | Más alta y con los cuartos marcados |

El disco usa `z-index: -1`; `#dash` necesita `isolation: isolate`, o se va atrás del dibujo del juego y no se ve.

## Descubrir lo nuevo

- `pistas.js`: siete líneas (cámara, taller, balizas, picadas, caja, conductores, viajes). Cada una sale una sola vez, cuando viene al caso, con 75 s de manejo en el medio y nunca con
  policía, picada, rally o vuelta en pista. Lo que el jugador ya usó no se cuenta. Se guardan en `localStorage.pistas`.
- Al elegir caja secuencial o con embrague, la tira de teclas vuelve un rato con I, K y J.
- Con embrague el auto arranca en punto muerto y acelerar no lo movía sin decir por qué: ahora sale "En punto muerto · Pisá el embrague (J) y poné primera (I)" (dos veces como mucho) y
  la flecha al lado de la N.
- Controles: grupos Manejo, Cámara, Caja manual y Juego en columnas, con una aclaración donde hace falta. A 1280 no entraba y ahora entra.

## Pantallas

| Qué se veía | Por qué | Qué se hizo |
| --- | --- | --- |
| En Controles y Créditos la flecha no corría la hoja, y a un enlace de Créditos no se llegaba | El cursor sólo iba a botones, y medía como una sola caja un enlace partido en dos renglones | `ui.js`: sin nada que enfocar corre la hoja; un enlace partido se mide por renglón |
| Solapas cortadas a pico contra las teclas Q y E (taller) | La tira corre por abajo de las teclas | Si quedan solapas a la derecha, la que asoma se apaga antes de la E; la Q quedó alineada con el margen |
| En el mapa, el alfiler tapaba la flecha propia | "Estás acá" pone el alfiler en el mismo punto | No se dibuja en ese caso |
| Teléfono parado: "Ir a un lugar al azar" abajo de Satélite/Calles, y los créditos del mapa tapados por las fichas | Posiciones fijas | Al azar aparece al tocar el buscador; los créditos van arriba |
| En los autódromos, los botones de arriba tapaban el reloj de la vuelta después de tocar uno | El botón se quedaba con el foco y la barra no se iba | Suelta el foco al tocarlo con el mouse; con teclado, el reloj baja |

El encuadre de Viajes que dejaba afuera el norte era de la herramienta de capturas, que achicaba la ventana con el mapa ya encuadrado. No había nada que arreglar en el juego.

## Viaje por satélite

**Qué pasaba:** cada cuadro del mapa aparecía cuando llegaba, así que con la red lenta se veían rectángulos nítidos sobre lo borroso, y al final un disco nítido de ortofoto.

**Qué se hizo:** `Telon` (`swoop-plan.js`) espera a que un nivel tenga toda la pantalla (o 4 s con el 60 %) y lo hace entrar entero en 0,6 s. Alrededor de un hueco se atenúa, y si queda menos de
la mitad se va. La ortofoto pierde foco hacia afuera en vez de cortarse.

**Cómo se probó:** `survey/viaje-lento.mjs` corre el viaje solo, con la red frenada. A 2 Mbps, a 1 Mbps con el IGN colgado y a 60 Mbps no quedaron bordes a pico. A 60 Mbps con la placa la nitidez en
la bajada es parecida a la del último commit (`HEAD=1`). En la subida se ve azul liso en vez de cuadros sueltos.

## Herramientas

- `survey/ui-fotos.mjs`: todas las pantallas en varios tamaños con una sola carga, y avisa textos cortados, tapados, afuera o con poco contraste. `SIN=1` no usa la placa.
- `survey/ui-cursor.mjs`: prueba las cuatro flechas desde cada cosa enfocable y dice a qué no se llega.
- `survey/viaje-lento.mjs`: el viaje con la red frenada.

## Un arreglo en `world.js`

El juego no cargaba en Escobar ("Cannot access 'bus' before initialization"): `aguaDeTesela` llamaba a `overlaps` antes de que existieran `pavimento` y `bus`. Se subió esa declaración. En ese
momento `overlaps` todavía no ve andenes ni pavimento.

## Costo

En el Obelisco a 1920x1080 en Alta, de a turnos en la misma página: con el reloj, 24 a 29 cuadros por segundo; sin el reloj, 24 a 33; sin tablero, 24 a 30. La diferencia queda adentro del
ruido (la placa la usaban otros cuatro procesos). En estilos, el reloj suma a lo sumo 0,2 ms por cuadro de unos 35. `mini()` tardó 52 y 126 ms en 20 s de manejo, contra 60 y 75 de la copia base.

## Qué falta

- Las pistas tienen su prueba, pero no se vieron salir en una partida larga.
- El viaje con red frenada se probó en su página suelta, no adentro del juego.
- En el teléfono la caja manual no tiene botones, y Controles sólo habla de teclado y joystick.
- En el teléfono parado, la lista de Viajes muestra sólo una parte del país en el mapa: no se puede alejar más.
