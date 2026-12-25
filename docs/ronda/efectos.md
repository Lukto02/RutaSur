# Efectos: petardeo, partículas y sonido (24/12)

**Falta el oído de una persona.** El sonido se juzgó sólo con medidas; nadie lo escuchó. Lo visual, con capturas en secuencia.

## Petardeo

### Qué pasaba
- **Sonaba tapado.** De 25 estampidos de un Gol preparado, sólo 5 sobresalían más de 9 dB del motor. En una grabación real (Audi R8) sobresalen de 20 a 35 dB.
  Además eran opacos: casi toda la energía por debajo de 700 Hz.
- **La llama era una bola.** Un disco blanco dentro de otro naranja, siempre igual, cortado en una raya contra el piso, que no alumbraba nada.
- **Salía adelantada.** En el cuadro en que nacía se movía una vez de más: medio metro a 100 km/h.

### Qué se hizo
- **Cuándo** (`src/sonido/escape.js`): nafta sin quemar en el caño, temperatura del caño y una probabilidad por cada pulso de escape. Frío casi no petardea; al
  soltar a fondo, sí; en crucero, nunca. `update` devuelve `{ f, en, azul }`: fuerza, en qué instante del cuadro y qué mezcla (0 rica y naranja, 1 azul).
- **Cómo suena** (`public/sonido/motores.js`, `petardeos.bin`, `calle.js`): 40 estampidos grabados, mezclados de a varios a distinto tono, con un golpe grave
  sintetizado. La cola sale de las paredes que hay de verdad alrededor (`paredes`, `src/sonido/sound.js`).
- **Cómo se ve** (`src/vehiculos/effects.js`): una lengua de fuego que nace en la boca, con el borde comido por ruido, azul pegado al caño y de blanco a rojo
  hacia la punta. De una a tres por estampido, más humo u hollín; en los fuertes, brasas.
- **Brasas:** de ninguna a siete por boca, de 1,5 a 4 mm, cada una con su largo, su rumbo y su temperatura; van de amarillo a rojo, y cada golpe contra el
  piso las enfría o las apaga.
- **Luz:** pide prestada la `LampBounce` que menos alumbra (una luz nueva obliga a recompilar todos los materiales). Sólo donde el perfil tiene `rebote`.
- **Mismo instante:** la llama espera `en` más la demora de la salida de audio (`sound.demora`), y mientras tanto viaja con el auto.
- **De dónde sale:** `car.userData.bocas` (`src/vehiculos/escapes.js`, del agente autos), con su dirección y con el cabeceo del auto: al soltar, la cola
  sube unos centímetros y la llama nacía debajo del caño. Los rivales de picadas también, por la boca del modelo que se ve (`bocasDe`); los modelos que no
  están en `escapes.js`, atrás a la derecha.
- **Diésel preparado:** casi no petardea; larga humo negro a fondo desde abajo.

### Cuántos por vez (`node survey/petardeo-cuando.mjs`; percentiles 10, 50 y 90)

| Situación | Estampidos |
|---|---|
| Soltar a fondo, caliente, escape libre | 5 / 8 / 12 |
| Lo mismo, frío | 0 / 0 / 2 |
| Admisión y escape (0,4) | 2 / 3 / 6 |
| Cambio a fondo | 1 / 3 / 5 |
| Bajada larga en retención | 6 / 9 / 13 |
| Crucero | 0 |
| Diésel preparado, soltar | 0 / 1 / 2 |

La variación de los intervalos va de 0,85 a 1,43 (una metralleta pareja daría 0). Los autos de serie dan 0 por esta vía.

### Cola según el lugar (dB a 25 / 50 / 100 / 200 / 400 ms del golpe; `survey/petardeo-eco.mjs`)

| Lugar | dB |
|---|---|
| Campo abierto | -24 / -33 / -47 / -58 / -90 |
| Barrio | -21 / -20 / -30 / -37 / -57 |
| Entre edificios | -15 / -12 / -19 / -24 / -37 |
| Bajo un puente | -7 / -12 / -15 / -18 / -27 |
| Grabación real en una calle | -5 / -8 / -13 / -19 / -27 |

Entre edificios el juego queda más seco que esa grabación.

## Las demás partículas (todos los perfiles)
- Bollos con volumen: borde comido por ruido, luz del sol de costado y a contraluz. Antes eso era sólo de Ultra.
- Se borran de a poco contra el piso y se apoyan en él, en vez de cortarse en una raya. Se los lleva el viento.
- La goma quemada nace tenue y a ras del piso, atrás de la rueda, y toma cuerpo en medio segundo; la estela de lluvia es más densa y con gotas; las chispas, más finas,
  y las que pasan a un metro de la cámara ya no son ladrillos.
- De noche, las luces de cola tiñen el humo.
- Se dibujan con el color premultiplicado: el fuego suma luz y el humo tapa, en el mismo dibujo.

## Sonido
- Rodadura del ripio y la tierra con granos sueltos, siseo en mojado (y menos chillido), admisión que pulsa en los preparados, bocanada de aire al cruzarse con
  otro vehículo, y eco de calle, edificios y puentes también para la bocina, los choques y el motor.
- Turbo, válvula de descarga, viento y cambios ya estaban: no se rehicieron.

### Los dos caminos del audio, en el navegador (`node survey/sonido-camino.mjs --puerto 5197`)

| | Ralentí | A fondo | Pico del motor soltando | Pico de los estampidos | Muestras en el tope |
|---|---|---|---|---|---|
| Con AudioWorklet | -29,9 dB | -13,2 dB | 0,27 | 0,36 a 0,98 | 0 |
| Sin AudioWorklet | -29,9 dB | -12,5 dB | 0,25 | hasta 0,99 | 0 |

Los dos cargan `motores.bin` y `petardeos.bin`, sin errores en la consola. Diez estampidos por camino, de fuerza 0,2 a 1, con el volumen
al máximo y un Gol girando a 4500. Los picos se toman con una ventana de 170 ms que a veces no agarra el golpe: valen como mínimo.
Vite arma la lista de `public/` al arrancar: si se agrega un archivo ahí, hay que reiniciar el servidor o el juego queda mudo.

## Costo (Alta, 960 × 540; peor caso: 400 de humo llenando el cuadro)

| | Sin partículas | Con 400 | Diferencia |
|---|---|---|---|
| Antes | 5,4 ms | 6,4 ms | 1,0 ms |
| Ahora | 5,8 ms | 7,2 ms | 1,4 ms |

Con la placa compartida entre varios agentes: el renglón "sin partículas" también se mueve, así que la diferencia entre los dos es orientativa.
Mover las partículas en la CPU cuesta lo mismo que antes (0,05 a 0,06 ms). Un derrape largo junta unas 180.

## Cómo se comprueba
- Pruebas: `src/sonido/*.test.js` y `src/vehiculos/effects.test.js`.
- `GPU=1 TURNOS_GPU=4 node survey/efectos.mjs llama:22 brasas:22 rival:22 quieto:15 goma:15 agua:15:lluvia choque:15 tierra:15 costo:15::atras` (con `ANTES=1`, lo de antes; `rival` acepta `MODELO=p208`).
  El reloj lo lleva la prueba: cuadros a 1/60 s aunque la placa esté ocupada.

## Crédito
Estampidos: "Audi R8 Idling Reving Backfire.wav", de Jonas_Jocys (freesound.org/s/457733), CC BY 4.0. Está en `public/sonido/creditos.html`.

## Qué falta
- **Que alguien lo escuche.**
- El humo negro de la Hilux preparada se ve poco (`survey/cache/efectos/arranca-15-hilux.jpg`).
- La luz de la llama no llega a las paredes ni a otros autos lejanos, y no existe en los perfiles sin `rebote`.
