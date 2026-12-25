# Gente, animales, motos y camiones (ronda del 24/12)

## Lo que se veía mal, por lo que más se nota desde el auto
1. Peatones: muñecos de tubos sin cara, con cuatro prendas y todos de la misma edad. Eran lo más pobre de la calle.
2. Ciclistas: cabeza lisa, cuerpo de cilindros, una caja apoyada en el aire; y la cabeza y el manubrio **giraban para el lado contrario** (signo de `gira2`).
3. Perros y animales de campo: cajas con patas rígidas.
4. En la ruta los colectivos eran el urbano O 405; no había micros. Los camiones ya eran buenos, pero en la calle sólo se veían tres repartos.
5. Lotes de la ruta (parador, puesto, garita, altar) sin una sola persona. Banderas de los altares quietas.
6. Pájaros: tres especies de un solo tono; nada en el cielo del campo ni en la costa.

## Qué se hizo
- **Personas** (`src/gente/gente-dibujo.js`, `ropa.js`): diez cuerpos de MakeHuman (CC0) con la misma topología en una textura; cada persona es una mezcla de dos. Quince prendas de arriba y
  abajo, calzados, peinados y gorros que el sombreador muestra u oculta. `vestir()` elige por edad, clima, hora, centro o barrio y oficio: guardapolvo con mochila a la hora de la escuela, obrero de
  mameluco o casco, oficina, deporte, jubilado con boina. Tres niveles de detalle y sombra con la figura de lejos.
- **Acciones**: mate en la vereda con sillas (se vuelcan si las chocás), barrer, pasear el perro con correa, ir acompañado, parar el colectivo, brazos cruzados. La reacción al auto sigue siendo la de `gente.js`.
- **Pies en el piso**: `apoyar` leía la altura cada 30 cm y para atrás: subiendo, los pies iban hasta 9 cm adentro del suelo. Ahora mira adelante e interpola; el cordón sigue siendo un escalón.
- **Ciclistas** (`en-bici.js`): el que va arriba es una persona de las nuevas (pose 14), con piernas y brazos resueltos en el sombreador hacia pedales y puños. A más de 76 m, o si el archivo no
  cargó, vuelve el muñeco. Bici con pedales, faro, portaequipaje y guardabarros; casco de ciclista; caja de reparto con breteles.
- **Animales** (`src/rutas/animales-cuerpos.js`): ocho cuerpos hechos por código (vaca, caballo, oveja, llama, guanaco, cabra, perro, ñandú), que doblan rodillas, pastan, se echan y tienen mantos. El guanaco es especie
  nueva de la estepa. Si `cuerpos.bin` falta o no es válido se dibujan los de antes.
- **La tropa que nacía a más de 420 m quedaba a la altura cero** (enterrada, o invisible en lugares altos) hasta que uno se acercaba. Es de antes de esta ronda; ahora nace apoyada.
- **Lugareños** (`src/rutas/lugarenos.js`): puestero y clientes, mesas del parador a la hora de comer y el parrillero, gente en la garita y en los altares. Esquivan al auto y vuelven.
- **Garitas en subida**: la losa se apoyaba a la altura del centro del lote y el ripio la tapaba (la gente sin pies). Se apoya en el punto más alto que cubre (`alturaLote`).
- **Micros** (`src/vehiculos/micros.js`): uno y dos pisos, cuatro libreas inventadas, nueve colores. Son los colectivos de rutas y autopistas; las líneas que pasan por autopista siguen con el urbano.
- **Camiones** (`camiones-obra.js`): hormigonero y cisterna chico; el volcador, que existía y no salía nunca, entra en la mezcla; la jaula lleva hacienda. Once colores de línea urbana en vez de cinco.
- **Pájaros**: carancho y tero en la banquina, gaviota en la costa, jotes planeando en círculos. Al final de una calle la bandada podía nacer a 26 m del auto; corregido.
- **Mate y vidrieras**: pedían sólo el carril de vereda pegado a la casa; con rejas estaba ocupado y no aparecía nadie. Toman el más arrimado que esté libre. Además el mate y la escoba
  pedían una zona sin negocios: Laferrere (0,85 de "centro") nunca los tenía. Ahora se decide por cuadra: sin un negocio a 40 m, y nunca entre torres.

## Descarga
Nada se suma a la carga inicial. `gente/cuerpos.bin` (1,69 MB) y `gente/ropa.webp` (0,33 MB) se piden cuando hay una persona para dibujar; `animales/cuerpos.bin` (0,58 MB), con el primer perro o animal.
En una ciudad eso pasa enseguida después de arrancar. Créditos: `public/gente/creditos.html` y `public/animales/creditos.html`. Una gorra quedó afuera: su propio archivo decía AGPL, aunque el paquete fuera CC0.

## Cómo se revisa
- `GPU=1 TURNOS_GPU=4 node survey/gente-cerca.mjs carpeta nombre,lat,lon,hora,camina+mate+bici+tropa+lote+micro` busca en el juego a quien haga eso y lo fotografía. No usar el campo `alto` de la persona para la cámara: es el salto.
- `node survey/gente.mjs bici|pajaros|cuerpos|acciones|retrato-chico` las figuras solas, sin placa. `node survey/camiones.mjs lado 0 hormigonero,micro-dos-pisos`.
- Los cuerpos se rehacen con `survey/gente-cuerpos.py` + `survey/gente-armar.mjs`, y los animales con `survey/animales-cuerpos.mjs` (100 s).

## Medidas
`survey/gente-costo.mjs` prende y apaga las mallas de personas, ciclistas, perros, animales y pájaros en la misma página (1920x1080, calidad alta, PC compartida con otros agentes):

| | ms por cuadro (con / sin) | triángulos | dibujos |
|---|---|---|---|
| Laferrere, 60 personas, 25 dibujadas | 36,7 / 37,1 | 2,51 M / 2,64 M (el tránsito cambió entre medio) | 781 / 779 |
| Obelisco, 34 personas, 11 dibujadas, nivel medio hasta 28 m | 34,6 / 33,1 | 1,31 / 1,23 M | 546 / 542 |
| Obelisco, nivel medio hasta 20 m (lo que quedó) | 31,3 / 31,3 | 1,49 / 1,40 M | 550 / 546 |

Triángulos por persona: 23.452 a menos de 9 m, 8.478 hasta 20 m, 1.433 hasta 90 m.

`survey/ab.mjs` contra la copia de antes (`antes-gente`), una corrida de cada una. La copia es de todo el juego: **entran los cambios de los demás agentes**.

| | tri/cuadro | dibujos | geometría | texturas | JS | pestaña |
|---|---|---|---|---|---|---|
| Obelisco, sin gente | 1,43 → 1,39 M | 704 → 675 | 111 → 122 MB | 489 → 489 | 827 → 846 | 1597 → 1654 |
| Laferrere, sin gente | 2,42 → 3,20 M | 770 → 885 | 178 → 168 MB | 463 → 463 | 1208 → 1165 | 1999 → 1902 |
| Laferrere, con gente, perros y animales | 2,45 → 3,39 M | 773 → 769 | 193 → 143 MB | 463 → 480 | 1152 → 1179 | 2124 → 1944 |

El aumento de triángulos de Laferrere manejando sale igual **sin** gente, así que no viene de las personas. Parado en el mismo lugar y con el mismo azar (`survey/tri-por-nombre.mjs`) da 2,73 → 2,60 M:
el aumento aparece sólo en el recorrido y no quedó atribuido; esa versión también tuvo cuadros más lentos (41 → 56 ms de media), con la PC muy cargada. Hay que repetirlo con la máquina libre.
El Obelisco con gente no terminó: la versión de ahora pasó los 120 s de espera mientras corrían las pruebas completas. Después cargó bien en `gente-costo`, pero ese `ab` no se repitió.

## Falta
- **Visto en el juego**: Laferrere (mate, parada, caminata), Obelisco de noche, Escobar, Bariloche en subida, Córdoba, Mendoza, Mar del Plata, Salta, Trelew; en la RN 2 tropa de caballos, camiones,
  micro, garita y puesto; en la RN 119 (Mercedes, Corrientes) un parador al mediodía. En Copina, Posadas y varios puntos de la Patagonia cargó pero no apareció lo que se buscaba.
- **Sin ver en el juego** (sí en láminas): guanacos y ñandúes, caranchos y jotes, repartidor en bici, barrer, gente en los altares, hormigonero y cisterna.
- Motos: no se tocaron; ya tenían modelo de cerca, piloto y versión de lejos. Falta variedad de cascos y mochilas del piloto.
- Un solo modelo de colectivo urbano (O 405). El tambor del hormigonero no gira y no hay camión mosquito.
- Con el brazo levantado puede asomar un poco de piel por el hombro de algunas prendas.
- Las sillas del mate y la escoba salen sólo si la cuadra no tiene negocios; en lugares chicos con los datos de comercios incompletos puede haber mate enfrente de un local.
