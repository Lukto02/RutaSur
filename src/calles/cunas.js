// La cuña entre un ramal y la calzada de la que sale (o a la que entra) va pavimentada, como en cualquier autopista. Sin esto, entre la
// línea del ramal y la del último carril se veía el terreno, con pasto en Ultra (Panamericana en Maschwitz y en -34.4888, -58.5780).
import { closest } from "../fisica/physics.js";

const RECTO = 0.94, // casi paralelas
  CERCA = 5, // hasta este hueco, siempre; hasta ANCHA, sólo cerca de donde se juntan
  ANCHA = 7,
  LEJOS = 130,
  PASO = 2;
const troncal = (r) => r[5] === "motorway" || r[5] === "trunk" || r[5] === "primary";
const sirve = (r) => !r.bridge && !r.tunnel && !r.bajo && !r.foso && !r.dirt && !r.ring && (r.ramp || troncal(r));

/**
 * Las cuñas de una tesela: [a, b, c, d] con cada punto [x, y, z], del borde del ramal al de la otra calzada.
 * altura(r, x, z): la del asfalto del tramo r en ese punto. libre(x, z): si el punto del eje del ramal es de esta tesela
 * (por el ramal y no por la cuña: en el borde, la vecina no siempre lo conoce).
 */
export function cunas(roads, altura, libre = () => true) {
  const usan = roads.filter(sirve),
    ramales = usan.filter((r) => r.ramp),
    out = [];
  if (!ramales.length) return out;
  // Dónde se junta un ramal con la calzada principal.
  const punta = new Map(),
    clave = (x, z) => Math.round(x / 1.5) + "," + Math.round(z / 1.5);
  for (const r of usan) for (const [x, z] of [[r[0], r[1]], [r[2], r[3]]]) {
    const q = punta.get(clave(x, z)) || { x, z, ramal: false, tronco: false };
    q[r.ramp ? "ramal" : "tronco"] = true;
    punta.set(clave(x, z), q);
  }
  const juntas = [...punta.values()].filter((q) => q.ramal && q.tronco);
  ramales.forEach((r, n) => {
    const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
    if (L < 0.5) return;
    const dx = (r[2] - r[0]) / L,
      dz = (r[3] - r[1]) / L,
      m = L / 2 + 30,
      cx = (r[0] + r[2]) / 2,
      cz = (r[1] + r[3]) / 2;
    const otras = usan.filter((o) => {
      if (o === r || (o.ramp && ramales.indexOf(o) < n)) return false; // entre dos ramales, una sola vez
      const l = Math.hypot(o[2] - o[0], o[3] - o[1]) || 1;
      return Math.abs(((o[2] - o[0]) * dx + (o[3] - o[1]) * dz) / l) > RECTO && closest(cx, cz, o).d < m;
    });
    if (!otras.length) return;
    for (const s of [-1, 1]) {
      const nx = -dz * s,
        nz = dx * s,
        borde = (t) => {
          const px = r[0] + dx * t,
            pz = r[1] + dz * t;
          let mejor = null;
          for (const o of otras) {
            const q = closest(px, pz, o),
              g = q.d - r[4] / 2 - o[4] / 2;
            // De este lado y al costado, no contra la punta del tramo.
            if (q.d < 0.1 || ((q.x - px) * nx + (q.z - pz) * nz) / q.d < 0.97 || g > ANCHA || (mejor && g >= mejor.g)) continue;
            mejor = { g, o, q };
          }
          if (!mejor || mejor.g < 0.02) return null;
          const { g, o, q } = mejor;
          if (g > CERCA && !juntas.some((j) => Math.hypot(j.x - px, j.z - pz) < LEJOS)) return null;
          const mete = 0.12, // se monta un poco en las dos calzadas: sin rendija
            a = [px + nx * (r[4] / 2 - mete), 0, pz + nz * (r[4] / 2 - mete)],
            b = [q.x - nx * (o[4] / 2 - mete), 0, q.z - nz * (o[4] / 2 - mete)];
          a[1] = altura(r, a[0], a[2]);
          b[1] = altura(o, b[0], b[2]);
          // Con desnivel ya son dos caminos: ahí va el talud.
          if (Math.abs(a[1] - b[1]) > 0.12 + 0.12 * g || !libre(px, pz)) return null;
          return [a, b];
        };
      const N = Math.max(1, Math.ceil(L / PASO));
      let antes = borde(0);
      for (let k = 1; k <= N; k++) {
        const ya = borde((L * k) / N);
        if (antes && ya) out.push(s > 0 ? [antes[0], ya[0], ya[1], antes[1]] : [antes[1], ya[1], ya[0], antes[0]]);
        antes = ya;
      }
    }
  });
  return out;
}
