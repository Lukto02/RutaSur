// La vía en los puentes grandes con ferrocarril (Zárate-Brazo Largo, Posadas-Encarnación). El mapa base trae el recorrido y el
// juego no dibujaba ninguna vía sobre puente: en Zárate faltaba medio tablero y el viaducto que corre al costado de la ruta.
// Altura: `riel` de puentes-grandes.js, que sale de la posición (las teselas pegan). Va en el lote sólido de la tesela, sin
// mallas nuevas. Por acá no se maneja; las columnas no chocan.
import { riel } from "./puentes-grandes.js";
const HORM = 0xa19c91,
  HORM2 = 0x878278,
  ROJO = 0x9c3d2a,
  PISO = 0x6d6a63,
  RIEL = 0x5a4a40,
  BARANDA = 0x6f4a3e,
  ANCHO = 2.35, // medio tablero
  TRAZO = 12;

/**
 * Generador (stepped). vias: caminos [[x, z], ...] de vía sobre puente; ocupa(x, z): si ahí abajo hay una calle;
 * calles(x, z): tramos de calle cercanos. La calzada del juego es más ancha que la real: la vía se corre lo justo hacia afuera.
 */
export function* viaEnPuente({ grandes, vias, solid, height, agua, ocupa, calles, inside }) {
  const separa = ([x, z], p) => {
    let mejor = null;
    for (const r of calles(x, z)) {
      if (r.grande !== p) continue;
      const a = r[2] - r[0],
        b = r[3] - r[1],
        f = Math.max(0, Math.min(1, ((x - r[0]) * a + (z - r[1]) * b) / (a * a + b * b || 1))),
        ex = x - r[0] - f * a,
        ez = z - r[1] - f * b,
        d = Math.hypot(ex, ez),
        falta = r[4] / 2 + 0.75 + ANCHO - d;
      if (d > 0.5 && falta > (mejor?.falta ?? 0)) mejor = { falta, x: ex / d, z: ez / d };
    }
    return mejor ? [x + mejor.x * mejor.falta, z + mejor.z * mejor.falta] : [x, z];
  };
  let n = 0;
  for (const p of grandes.lista) {
    const g = p.g;
    if (!g.tren) continue;
    const largo = g.luz / 2 + (g.costado || 0),
      en = (x, z) => {
        const a = x - p.x,
          b = z - p.z,
          d = Math.hypot(a, b),
          s = a * p.ux + b * p.uz < 0 ? -d : d;
        return { d, y: g.cota + riel(g, s) };
      };
    for (const via of vias) {
      if (!via.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 3400)) continue;
      for (let k = 1; k < via.length; k++) {
        const [x, z] = via[k - 1],
          [u, v] = via[k],
          L = Math.hypot(u - x, v - z);
        if (L < 0.2) continue;
        const m = Math.max(1, Math.round(L / TRAZO));
        for (let i = 0; i < m; i++) {
          const f = (i + 0.5) / m;
          if (!inside(x + (u - x) * f, z + (v - z) * f)) continue;
          const pa = separa([x + ((u - x) * i) / m, z + ((v - z) * i) / m], p),
            pb = separa([x + ((u - x) * (i + 1)) / m, z + ((v - z) * (i + 1)) / m], p),
            mx = (pa[0] + pb[0]) / 2,
            mz = (pa[1] + pb[1]) / 2,
            b = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
          if (b < 0.1) continue;
          const dx = (pb[0] - pa[0]) / b,
            dz = (pb[1] - pa[1]) / b;
          if ((++n & 15) === 0) yield true;
          const A = en(...pa),
            B = en(...pb);
          if (Math.min(A.d, B.d) > 3400) continue;
          const acero = Math.max(A.d, B.d) < largo + 2,
            // o: a la derecha; h: sobre el riel. Un poco pasado de las puntas, para que en las curvas no queden cuñas.
            P = (t, o, h) => [pa[0] + dx * t - dz * o, (t ? B.y : A.y) + h, pa[1] + dz * t + dx * o],
            faja = (o1, h1, o2, h2, col) => solid.quad(P(0, o1, h1), P(b, o1, h1), P(b, o2, h2), P(0, o2, h2), col),
            hondo = acero ? -2.7 : -2.3;
          faja(-ANCHO, -0.2, ANCHO, -0.2, PISO);
          for (const o of [-0.72, 0.72]) {
            faja(o - 0.05, 0, o + 0.05, 0, RIEL);
            for (const e of [-0.05, 0.05]) faja(o + e, -0.2, o + e, 0, RIEL);
          }
          for (const s of [-1, 1]) {
            faja(s * ANCHO, acero ? hondo : -0.75, s * ANCHO, 0.05, acero && g.tren.rojo ? ROJO : HORM);
            if (!acero) faja(s * 1.3, hondo, s * 1.3, -0.75, HORM2);
            for (const h of [0.55, 1.05]) faja(s * ANCHO, h, s * ANCHO, h + 0.06, BARANDA);
          }
          faja(-ANCHO, acero ? hondo : -0.75, ANCHO, acero ? hondo : -0.75, acero && g.tren.rojo ? 0x7d3122 : HORM2);
          if (!acero) faja(-1.3, hondo, 1.3, hondo, HORM2);
          // Pilas: una columna rectangular cada `pilas` metros a cada lado del tramo principal.
          const cada = 40,
            q = (d) => Math.floor((d - largo) / cada);
          if (acero || q(A.d) === q(B.d) || ocupa(mx, mz)) continue;
          const alto = (A.y + B.y) / 2 + hondo,
            pie = height(mx, mz) - 0.4,
            H = alto - pie;
          if (H < 0.8) continue;
          const w = 1.1 + H * 0.012,
            e = 0.7 + H * 0.012,
            C = (t, o, y) => [mx + dx * t - dz * o, y, mz + dz * t + dx * o],
            caja = (w, e, y1, y2) => {
              for (const s of [-1, 1]) {
                solid.quad(C(s * e, -w, y1), C(s * e, w, y1), C(s * e, w, y2), C(s * e, -w, y2), HORM2);
                solid.quad(C(-e, s * w, y1), C(e, s * w, y1), C(e, s * w, y2), C(-e, s * w, y2), HORM);
              }
            };
          caja(w, e, pie, alto - 0.9);
          caja(w + 0.5, e + 0.25, alto - 0.9, alto);
          const nivel = agua(mx, mz);
          if (nivel != null) caja(w + 1.4, e + 1.4, nivel - 1.5, nivel + 0.9);
        }
      }
    }
  }
}
