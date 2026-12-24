// Con qué auto viene la policía. Antes era siempre el mismo Corolla, también por un camino de tierra. Acá está cada móvil (el modelo, la
// barra de luces y cómo anda) y cuál sale según el lugar: camioneta en el campo y en la tierra, auto en la ciudad. Los colores son de la
// fuerza que corresponde (provincial, de la Ciudad, Gendarmería en las rutas del norte y de la cordillera). Lo usan police.js, patrulla.js,
// city.js (`spawnCop`) y fleet.js. Nada de esto depende del navegador.
import { enCABA } from "../barrios/regional.js";

// El techo blanco y la barra que se le agregan al modelo de calle (`roof` de MODELS, models.js; fleet.js los da de alta).
const techo = (y, sign) => ({ c: [0.82, 0.84, 0.86], y, sign, bar: [0.03, 0.05, 0.12] });

/**
 * motor: W/kg, empuje máximo (m/s²), aire y roce, como MOTOR de patrulla.js; piso: lo que cambia de PISO. La camioneta es más lerda en el
 * asfalto (tope, ~170 km/h, y dobla menos) y mucho mejor en la tierra y el pasto; los autos, al revés.
 * modelo: el de models.js (`de`: el auto de calle del que sale). barra: alto y z de la baliza (fleet.js), en los ejes del auto.
 */
export const MOVILES = {
  corolla: { modelo: "patrullero", kind: "sedan", barra: [1.44, -0.1], motor: { w: 88, a: 4.9, aire: 0.00046, roce: 0.15 }, piso: {} },
  p208: { modelo: "movil_p208", de: "p208", techo: techo(1.34, [1, 0.08, 0.22, 1.49, -0.2]), kind: "hatch", barra: [1.5, 0.2], motor: { w: 80, a: 4.9, aire: 0.00048, roce: 0.15 }, piso: { asfalto: { lat: 8.5 } } },
  hilux: {
    modelo: "movil_hilux",
    de: "hilux",
    techo: techo(1.5, [1.15, 0.09, 0.26, 1.66, 0.2]),
    kind: "pickup",
    barra: [1.67, -0.2],
    motor: { w: 80, a: 4.6, aire: 0.0006, roce: 0.16 },
    piso: { asfalto: { lat: 7.5, freno: 7.4 }, tierra: { lat: 5.4, freno: 5.2, tira: 3.8, sigue: 4.4, vmax: 31 }, pasto: { lat: 5, freno: 4.8, tira: 3.3, sigue: 3.8, vmax: 27 } },
  },
};

export const FUERZAS = {
  provincial: { nombre: "Policía provincial", color: 0x16356f },
  ciudad: { nombre: "Policía de la Ciudad", color: 0x1b2433 },
  gendarmeria: { nombre: "Gendarmería", color: 0x2c4a2e },
};

/** Quién patrulla en (lat, lon) una calle `e` de city.js. Sin lugar (pruebas), la provincial. */
export function fuerza(lugar, e = null) {
  if (!lugar) return "provincial";
  const { lat, lon } = lugar;
  if (enCABA(lat, lon)) return "ciudad";
  // Gendarmería: rutas nacionales cerca de la frontera (el norte, el litoral y la cordillera).
  if (e?.rural && e.rank >= 4 && !e.seg?.dirt && (lat > -25.8 || lon > -56.6 || lon < -69.2)) return "gendarmeria";
  return "provincial";
}

/** Qué móvil sale en esa calle. azar: 0 a 1. */
export function movil(e, azar, quien = "provincial") {
  const seg = e?.seg;
  if (seg?.dirt) return azar < 0.9 ? "hilux" : "corolla";
  if (quien === "gendarmeria") return azar < 0.75 ? "hilux" : "corolla";
  // Autopista: autos, que son los que llegan. Ruta: mitad y mitad.
  if (e?.kind === "motorway") return azar < 0.12 ? "hilux" : azar < 0.3 ? "p208" : "corolla";
  if (e?.rural || seg?.campo) return azar < 0.5 ? "hilux" : azar < 0.6 ? "p208" : "corolla";
  return azar < 0.42 ? "p208" : azar < 0.86 ? "corolla" : "hilux";
}

const PISOS = new Map();
/** El piso `base` (PISO de patrulla.js) para ese móvil. */
export function pisoDe(nombre, piso, base) {
  const k = nombre + piso;
  let p = PISOS.get(k);
  if (!p) PISOS.set(k, (p = { ...base, ...MOVILES[nombre]?.piso[piso] }));
  return p;
}
