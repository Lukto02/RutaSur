// El piso del centro porteño (la zona de district.js): dónde hay plaza de verdad y el piso de Florida y Lavalle.
import { CALLES } from "./centro-tipos.js";
import { buildZone } from "./district-zone.js";
import { mallaPeatonal } from "../calles/peatonales.js";
export { buildZone };

/**
 * Dónde se le cree el verde a la foto, para el sombreador del suelo (world.js, canal azul de `vegeta`): 255 en las plazas y los canteros
 * de OSM y fuera del centro, 0 en lo demás. La foto de 8 m por píxel mezcla las copas con la vereda y el microcentro salía con
 * manchones de pasto al pie de los edificios. `rings`: los contornos verdes en coordenadas del mundo; (cx, cz), el Obelisco.
 */
export function mascaraVerde(rings, X, Z, S, cx, cz, N = 256) {
  const M = new Uint8Array(N * N),
    p = S / N,
    SUB = 3;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (!buildZone(X + (i + 0.5) * p - cx, Z + (j + 0.5) * p - cz)) M[j * N + i] = 255;
  // Por renglones: los cruces de cada contorno con tres líneas por píxel, y lo que queda adentro, en tercios de píxel.
  const n = new Uint8Array(N * N);
  for (const r of rings) {
    let z0 = Infinity, z1 = -Infinity;
    for (const [, z] of r) (z0 = Math.min(z0, z)), (z1 = Math.max(z1, z));
    const j0 = Math.max(0, Math.floor(((z0 - Z) / p) * SUB)), j1 = Math.min(N * SUB - 1, Math.floor(((z1 - Z) / p) * SUB));
    for (let j = j0; j <= j1; j++) {
      const z = Z + ((j + 0.5) / SUB) * p, xs = [];
      for (let k = 0, q = r.length - 1; k < r.length; q = k++) if (r[k][1] > z !== r[q][1] > z) xs.push(r[k][0] + ((z - r[k][1]) * (r[q][0] - r[k][0])) / (r[q][1] - r[k][1]));
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, Math.ceil(((xs[k] - X) / p) * SUB - 0.5)), b = Math.min(N * SUB - 1, Math.floor(((xs[k + 1] - X) / p) * SUB - 0.5));
        for (let i = a; i <= b; i++) n[Math.floor(j / SUB) * N + Math.floor(i / SUB)]++;
      }
    }
  }
  for (let k = 0; k < n.length; k++) if (n[k]) M[k] = Math.max(M[k], Math.min(255, (n[k] * 255) / (SUB * SUB)));
  return M;
}

/** Florida y Lavalle; cuelga de la raíz del distrito (metros desde el Obelisco). */
export function pisoPeatonal() {
  const m = mallaPeatonal([CALLES.florida, CALLES.lavalle], { paso: 1e4 });
  m.name = "Centro · peatonales";
  m.position.y = -0.03; // apenas abajo del asfalto de las que cruzan (0) y arriba del terreno
  return m;
}
/**
 * Puerto Madero, del lado del río: torres de vidrio y hormigón claro sobre veredas casi sin locales (Olga Cossettini, Juana Manso,
 * Pierina Dealessi). Marca las casas de la zona (suburb.js: `vidriado`, true en las altas). (cx, cz), el Obelisco.
 */
export function marcarMadero(houses, cx, cz) {
  for (const h of houses || []) {
    const x = h.x - cx,
      z = h.z - cz;
    if (x > 1500 && x < 2450 && z > -900 && z < 2100) h.vidriado = h.h > 20;
  }
  return houses;
}
/** Casco viejo (San Telmo y el sur de Monserrat): veredas de un metro y medio, casi sin árboles salvo en las avenidas. Factor para los de vereda. */
export const arbolCasco = (x, z, clase) => (x > 330 && x < 1330 && z > 620 && z < 2650 && (clase === "minor" || clase === "tertiary") ? 0.12 : 1);
