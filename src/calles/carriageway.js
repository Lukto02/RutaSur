// Ancho de cada calzada según sus carriles. El mapa base sólo da la clase, y antes cada tramo tomaba
// el ancho de una calle de doble mano de su clase. Una avenida o ruta con cantero son dos tramos de
// mano única (uno por sentido) y cada uno salía de 12 m: las dos calzadas se pisaban y quedaba
// una sola mancha de asfalto con las líneas de una cruzando la otra (la RP 25 bajo la
// Panamericana). Las ramas de la autopista, de un carril, también salían de 12 m.

export const WIDTHS = {
  motorway: 12,
  trunk: 14,
  primary: 12,
  secondary: 10,
  tertiary: 9,
  minor: 7,
  service: 5,
  track: 4,
};
// Ruta de campo de doble mano, un carril por sentido: sólo la calzada, sin el lugar para estacionar de una avenida.
// Pliegos de Vialidad: 7,30 m con banquina de 2,50 y 6,70 con 3,30 en rutas nacionales; hasta 6,30 en una provincial de
// Mendoza (RP 177). En montaña las tablas de Rühle bajan hasta 6 m con banquina de 1,25.
export const RURAL_WIDTHS = { trunk: 7.3, primary: 7.3, secondary: 6.7, tertiary: 6.3 };
const ROUTE = new Set(["motorway", "trunk"]);
const ARTERY = new Set(["primary", "secondary", "tertiary"]);

/**
 * Carriles y ancho de un tramo. cls: clase del mapa base. oneway: 1, -1 o 0. ramp: rama de enlace.
 * lanes: carriles de OSM (0 o undefined si no hay). Devuelve { lanes, width } (lanes 0 = sin dato
 * y sin pintura de carriles propia).
 * campo: 0 en la ciudad, 1 en el campo (campo-ruta.js); en el medio, el ancho pasa de uno al otro de a poco.
 */
export function carriageway(cls, oneway, ramp, lanes, campo = 0) {
  const n = lanes > 0 ? Math.min(lanes, 6) : 0;
  if (ramp && (ROUTE.has(cls) || ARTERY.has(cls))) {
    const k = n || 1;
    return { lanes: k, width: k * 3.6 + 1.6 };
  }
  if (oneway && ROUTE.has(cls)) {
    // Sin dato: tres carriles por mano en la ciudad y dos en el campo (Córdoba–Rosario, foto de Panoramax: dos de 3,65 y banquina asfaltada).
    const k = n || (cls === "motorway" && campo <= 0.5 ? 3 : 2);
    return { lanes: k, width: k * 3.6 + 2.4 };
  }
  // En OSM "lanes" cuenta sólo los carriles de circulación, no el de estacionamiento. Una calzada
  // de mano única de un carril salía de 4,3 m; en La Plata (Av. 60, foto lp1) tiene un carril y
  // autos estacionados, ~7 m. Con un carril se suma el de estacionamiento.
  if (oneway && ARTERY.has(cls)) {
    const k = n || 2;
    return { lanes: k, width: k === 1 ? 6.6 : k * 3.3 + 1 };
  }
  // Doble mano: el ancho de siempre, salvo que OSM diga cuatro carriles o más.
  if (n >= 4 && (ROUTE.has(cls) || ARTERY.has(cls)))
    return { lanes: n, width: Math.min(24, n * 3.3 + 1) };
  const ruta = RURAL_WIDTHS[cls];
  if (campo > 0 && ruta && !oneway) return { lanes: n, width: WIDTHS[cls] + (ruta + (n === 3 ? 3.3 : 0) - WIDTHS[cls]) * campo };
  return { lanes: n, width: WIDTHS[cls] };
}
