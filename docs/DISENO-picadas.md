# Picadas

La lógica está en `picadas.js` (sin navegador ni three.js) y sus pruebas en `picadas.test.js`. Es sandbox: hay tiempos, quién ganó y tu mejor marca por modelo; no hay puntos, plata ni progresión.

## Cómo se juega

**En el semáforo.** Estás primero en la fila, en rojo, con otro carril de tu mano al lado. A veces llega de atrás un auto preparado: color vivo, escape abierto, petardeos. Se pone a la par y acelera en vacío.

- **Aceptar:** `Espacio` + `W` (o `S` + `W`): suben las vueltas y el auto no se mueve. También sirve la bocina (`Q`).
- **Ignorarlo:** no hacer nada. Con el verde se va y listo.
- **Largar:** con el verde, soltás el freno y seguís con `W`.
- **Largada en falso:** moverse más de 0,8 m antes del verde. No vale, y el rival se queda.

**En la ruta.** Entre 40 y 130 km/h, en una recta, se te arrima uno. Aceptás igual con la bocina; él toca tres bocinazos y largan al tercero. Si la ruta es de un carril por mano, aparece adelante y despacio: te ponés a la par por la contramano. Si viene alguien de frente, él afloja y no vale.

**Solo.** Desde parado y a fondo también se miden el 0-100 y los 400 m. Avisa nada más que cuando mejorás.

## Decisiones

| Tema | Qué se hizo | Por qué |
|---|---|---|
| Quién maneja al rival | Sigue siendo un auto de `city.js`; `picadas.js` le cambia la aceleración, la velocidad y cuándo larga | Ya sabe frenar, seguir al de adelante y respetar semáforos. No atropella a nadie sin código nuevo |
| Cuánto anda | Ficha de `tuned`, elegida pareja con tu auto (94 a 101 % de tus 400 m en los papeles) | En la calle pierde medio segundo entre la reacción y el tránsito. Así se gana y se pierde |
| Errores | Reacción de 0,2 a 0,46 s; a veces se duerme, patina o pasa tarde un cambio | Que no sea un robot |
| Largo | Hasta 400 m, cortados antes del próximo semáforo que vaya a estar en rojo, una curva o un cruce grande, con lugar para frenar. Menos de 100 m, no hay picada | En las calles reales casi nunca entran 400 m: lo común es 150 a 250. En la ruta, de 200 a 800 |
| Cuándo aparece | Una suerte por rojo: 45 % de noche, 11 % de día; la mitad con el auto de fábrica | De noche más, sin que sea en todos los semáforos |
| Fila y cruce | Sólo si los dos están primeros. El que cruza tarde sigue teniendo prioridad para el rival | Con uno adelante no hay largada |
| Policía | Con un patrullero a menos de 60 m nadie te busca. Si los ve corriendo, es la infracción `picada`: te persiguen a vos y el rival se borra | `police.js` persigue sólo al jugador |
| Marcas | `localStorage`, `picadas:<modelo>`. No cuentan en modo derrape | Es otra física |

## Qué quedó afuera

- Que la policía persiga al rival: `police.js` necesitaría un objetivo que no sea el jugador.
- Picadas de más de dos y público. Los rivales con nombre, el respeto que se juega y el historial ya están (`src/modos/ambiente.js`).
- Marcas separadas por puesta a punto: hoy el Gol de fábrica y el preparado comparten la del modelo.
