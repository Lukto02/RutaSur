# Autódromos: Buenos Aires, Termas de Río Hondo y El Villicum

Cuenta en `autodromo.js` (sin navegador ni three), pista en `autodromo-pista.js`, tablero y fantasma en
`autodromo-ui.js`, datos en `public/autodromos/`, pruebas en `autodromo.test.js`. Sin puntos ni premios: tiempos y la
marca propia.

## Cómo se juega

- Se llega manejando por la calle de acceso o desde el mapa (aparecés en boxes). La R te deja en la pista, mirando para
  donde se corre.
- Al cruzar la meta arranca el reloj. Dos parciales por vuelta, con la diferencia contra tu mejor vuelta; el tablero la
  muestra también metro a metro.
- La mejor vuelta queda guardada por auto y circuito, y es el fantasma verde de las siguientes. El tablero dice con qué
  puesta a punto se hizo (de fábrica, pista, a medida).
- La vuelta se anula si cortás camino, si vas a contramano o si te vas a más de 45 m de la pista. La siguiente vale.
- Adentro no hay tránsito, máxima ni policía. En la leca se frena mucho, pero se sale en primera.

## Los circuitos

| Circuito | Largo en OSM | Oficial | Ancho | Meta |
|---|---|---|---|---|
| Gálvez N.º 6 (S de Senna) | 4.268 m | 4.259 m | 12 m; recta 16. Medido en la ortofoto | OSM |
| Gálvez N.º 12 (TC) | 5.264 m | 5.651 m, o 5.240 m la medida anterior | igual | OSM |
| Termas, Gran Premio | 4.816 m | 4.805 m | 16 m, de motogp.com | estimada |
| Villicum, Gran Premio | 4.279 m | 4.276 m | 14 m, estimado | estimada |
| Villicum, TC | 4.255 m | 4.254 m | igual | estimada |

Las fuentes y la lista de lo estimado están en cada archivo. El trazado es © colaboradores de OpenStreetMap (ODbL).
`datos/autodromos.mjs` los vuelve a armar.

## Decisiones

- **No se elige circuito.** Cada trazado del autódromo cuenta su vuelta a la vez y se muestra el que venís siguiendo. En
  Buenos Aires, seguir derecho o meterse en los mixtos ya decide.
- **Cortar es ganar metros afuera.** Con las cuatro ruedas afuera se compara lo que avanzó la vuelta con lo que anduvo el
  auto: 6 m ganados la anulan. Irse largo por afuera o pisar un piano no castiga, porque ya cuesta tiempo.
- **El fantasma son dos muestras por segundo**, unos 3,5 kB por vuelta. Entre muestras se interpola.
- **Todo se mide en metros de la pista**, no del mundo, que cambia de origen en cada viaje.
- **El terreno viene promediado en el archivo.** Con el relieve crudo, el ruido de la medición ondulaba el asfalto. A 170 m
  de la pista vuelve a ser el de siempre.
- **Las marcas del manejo de derrape van aparte**, porque es otra física.

## Qué quedó afuera

- La obra del Gálvez, empezada en enero de 2026: está el trazado anterior. El nuevo se agrega cuando esté en OSM.
- El túnel de boxes del Gálvez: el acceso llega a nivel, al borde de la pista en la horquilla.
- Peraltes (no hay datos), rivales, banderas, público y pórtico en Buenos Aires, donde no hay lugar entre pista y boxes.
- La leca de Termas y de Buenos Aires, que OSM no trae: ahí hay pasto y gomas.
