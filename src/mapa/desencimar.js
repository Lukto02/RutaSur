// Una planta por lugar: lo que se encima se corta o se saca, y lo que no puede ser un edificio (astillas, agujas) también. Los contornos de
// OSM y las huellas de satélite no coinciden (2 a 6 m corridas), así que un edificio de OSM salía con otro atravesado. Sin three ni document
// (desencimar.test.js). Corre por tesela, antes de repartir villas y de cerrar los frentes. Ver README, "Casas encimadas".
import earcut from "earcut";

const CELDA = 32;
const sup = (v) => {
  let s = 0;
  for (let k = 0; k < v.length; k++) {
    const p = v[k],
      q = v[(k + 1) % v.length];
    s += p[0] * q[1] - q[0] * p[1];
  }
  return s / 2;
};
const perimetro = (v) => v.reduce((s, p, k) => s + Math.hypot(v[(k + 1) % v.length][0] - p[0], v[(k + 1) % v.length][1] - p[1]), 0);
const cajaDe = (v) => {
  const b = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, z] of v) (b[0] = Math.min(b[0], x)), (b[1] = Math.max(b[1], x)), (b[2] = Math.min(b[2], z)), (b[3] = Math.max(b[3], z));
  return b;
};
const seTocan = (a, b, m = 0) => a[0] - m < b[1] && b[0] - m < a[1] && a[2] - m < b[3] && b[2] - m < a[3];

/** Lo de `v` del lado positivo de la recta que pasa por (px, pz) con normal (nx, nz). */
function lado(v, px, pz, nx, nz) {
  const out = [];
  for (let k = 0; k < v.length; k++) {
    const p = v[k],
      q = v[(k + 1) % v.length],
      f = (p[0] - px) * nx + (p[1] - pz) * nz,
      g = (q[0] - px) * nx + (q[1] - pz) * nz;
    if (f >= 0) out.push(p);
    if (f >= 0 !== g >= 0) out.push([p[0] + ((q[0] - p[0]) * f) / (f - g), p[1] + ((q[1] - p[1]) * f) / (f - g)]);
  }
  return out;
}
const triangulos = (v) => {
  const t = earcut(v.flat()),
    out = [];
  for (let i = 0; i < t.length; i += 3) {
    const q = [v[t[i]], v[t[i + 1]], v[t[i + 2]]];
    if (sup(q) < 0) q.reverse();
    out.push(q);
  }
  return out;
};
/** m² que comparten la planta `v` y otra ya partida en triángulos. */
function comparten(v, tris) {
  let s = 0;
  for (const t of tris) {
    let q = v;
    for (let k = 0; k < 3 && q.length > 2; k++) {
      const a = t[k],
        b = t[(k + 1) % 3];
      q = lado(q, a[0], a[1], a[1] - b[1], b[0] - a[0]);
    }
    if (q.length > 2) s += Math.abs(sup(q));
  }
  return s;
}

/**
 * `casas`: [{ vertices, x, z, h, area?, osm?, tagged?, known? }]. `fijas`: plantas de OSM de la tesela de al lado (no salen en el resultado, pero
 * lo de acá les deja el lugar). Gana lo de OSM y, a igualdad, lo más grande; la que pierde se corta por la pared de la otra o se saca si
 * no queda un edificio. Una torre sobre su basamento (más alta y adentro, las dos de OSM) queda. Generador: una pausa por casa.
 */
export function* desencimarPasos(casas, fijas = []) {
  if (!casas?.length) return casas;
  const orden = casas.map((h, i) => ({ h, i, a: Math.abs(sup(h.vertices)), v: h.vertices, b: cajaDe(h.vertices) })).filter((q) => q.v.length > 2);
  const peso = (q) => (q.h.tagged ? 2 : 0) + (q.h.osm ? 2 : 0);
  orden.sort((p, q) => peso(q) - peso(p) || q.a - p.a || p.i - q.i);
  const grilla = new Map(),
    celdas = (b, f) => {
      for (let i = Math.floor(b[0] / CELDA); i <= Math.floor(b[1] / CELDA); i++) for (let j = Math.floor(b[2] / CELDA); j <= Math.floor(b[3] / CELDA); j++) f(i * 65536 + j);
    },
    poner = (q) => celdas(q.b, (k) => (grilla.get(k) || grilla.set(k, []).get(k)).push(q));
  for (const h of fijas) poner({ h, a: Math.abs(sup(h.vertices)), v: h.vertices, b: cajaDe(h.vertices), fija: true });
  const quedan = [];
  for (const q of orden) {
    yield;
    const { h } = q;
    if (h.canopy) {
      quedan.push(q);
      continue;
    }
    const cerca = new Set();
    celdas(q.b, (k) => grilla.get(k)?.forEach((o) => seTocan(q.b, o.b) && cerca.add(o)));
    let saca = false;
    for (const o of cerca) {
      if (!seTocan(cajaDe(q.v), o.b)) continue;
      o.tris ||= triangulos(o.v);
      let m2 = comparten(q.v, o.tris);
      if (m2 < 0.8) continue;
      const A = Math.abs(sup(q.v));
      if (m2 > 0.6 * A) {
        if (h.osm && o.h.osm && h.h > o.h.h + 3 && A < 0.8 * o.a) continue; // torre sobre basamento
        // El mismo edificio dos veces: queda el alto de verdad.
        if (!o.fija && !o.h.tagged && (h.tagged || (o.h.known === false && h.known !== false)) && A > 0.6 * o.a) (o.h.h = h.h), (o.h.known = true), (o.h.tagged = h.tagged);
        saca = true;
        break;
      }
      // Hasta tres cortes, cada uno por la pared de la otra que más deja (una planta en L puede pedir dos).
      for (let vez = 0; vez < 3 && m2 >= 0.8; vez++) {
        const s = Math.sign(sup(o.v)) || 1;
        let mejor = null,
          vale = 0;
        for (let k = 0; k < o.v.length; k++) {
          const a = o.v[k],
            b = o.v[(k + 1) % o.v.length],
            L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (L < 0.5) continue;
          const nx = (s * (b[1] - a[1])) / L,
            nz = (s * (a[0] - b[0])) / L,
            c = lado(q.v, a[0] + nx * 0.04, a[1] + nz * 0.04, nx, nz);
          if (c.length < 3) continue;
          const pisa = comparten(c, o.tris),
            n = Math.abs(sup(c)) - 3 * pisa;
          if (pisa < m2 - 0.4 && n > vale) (vale = n), (mejor = [c, pisa]);
        }
        if (!mejor) break;
        (q.v = mejor[0]), (m2 = mejor[1]);
      }
      const B = Math.abs(sup(q.v));
      if (m2 >= 0.8 || B < Math.max(14, 0.3 * q.a) || B / perimetro(q.v) < 0.9) {
        saca = true;
        break;
      }
    }
    if (saca) continue;
    q.b = cajaDe(q.v);
    poner(q);
    quedan.push(q);
  }
  const out = [];
  quedan.sort((p, q) => p.i - q.i);
  for (const q of quedan) {
    yield;
    const { h, v } = q,
      A = Math.abs(sup(v));
    if (!h.canopy) {
      // Astillas: restos del satélite, más chicos que un baño o más angostos que un pasillo.
      if (A < 9 || (2 * A) / perimetro(v) < 1.15) continue;
      if (h.h < 2.4) h.h = 3;
      // Agujas: 48 m de alto sobre 34 m² (Salta). Si no es parte de un edificio alto pegado, el alto lo da lo que hay de planta.
      const tope = A < 40 ? 6.8 : 3.4 * Math.sqrt(A);
      if (!h.tagged && h.h > tope) {
        let parte = false;
        celdas([q.b[0] - 1, q.b[1] + 1, q.b[2] - 1, q.b[3] + 1], (k) => {
          for (const o of grilla.get(k) || []) if (o !== q && o.h.h > h.h * 0.7 && o.a > A && seTocan(q.b, o.b, 0.8)) parte = true;
        });
        if (!parte) h.h = Math.max(3.4, tope);
      }
    }
    if (v !== h.vertices) {
      h.vertices = v;
      h.x = v.reduce((s, p) => s + p[0], 0) / v.length;
      h.z = v.reduce((s, p) => s + p[1], 0) / v.length;
      if (h.area) h.area = A;
    }
    out.push(h);
  }
  return out;
}
export function desencimar(casas, fijas) {
  const g = desencimarPasos(casas, fijas);
  let r;
  while (!(r = g.next()).done);
  return r.value;
}

/** Saca lo que el satélite (no OSM) o el cierre de frentes puso sobre las vías o en el agua. vias: [[[x, z], ...]]; agua(x, z).
 * hondo(x, z): donde no se apoya ni una esquina (más de un metro adentro del agua, o una fuente): en Córdoba había un local en el borde de una. */
export function fueraDeLugar(casas, { vias = [], agua = null, hondo = null, trocha = 1.9 } = {}) {
  const grilla = new Map();
  for (const v of vias)
    for (let k = 1; k < v.length; k++) {
      const s = [...v[k - 1], ...v[k]];
      for (let i = Math.floor((Math.min(s[0], s[2]) - 2) / CELDA); i <= Math.floor((Math.max(s[0], s[2]) + 2) / CELDA); i++)
        for (let j = Math.floor((Math.min(s[1], s[3]) - 2) / CELDA); j <= Math.floor((Math.max(s[1], s[3]) + 2) / CELDA); j++) {
          const q = i * 65536 + j;
          (grilla.get(q) || grilla.set(q, []).get(q)).push(s);
        }
    }
  const enVia = (x, z) =>
    grilla.get(Math.floor(x / CELDA) * 65536 + Math.floor(z / CELDA))?.some(([a, b, c, d]) => {
      const dx = c - a,
        dz = d - b,
        t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x - a - t * dx, z - b - t * dz) < trocha;
    });
  return casas.filter((h) => {
    if (h.osm) return true;
    let mojadas = 0,
      n = 0;
    for (let k = 0; k < h.vertices.length; k++) {
      const [a, b] = h.vertices[k],
        [c, d] = h.vertices[(k + 1) % h.vertices.length],
        m = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / 3));
      for (let i = 0; i < m; i++) {
        const x = a + ((c - a) * i) / m,
          z = b + ((d - b) * i) / m;
        if ((grilla.size && enVia(x, z)) || hondo?.(x, z)) return false;
        n++;
        if (agua?.(x, z)) mojadas++;
      }
    }
    return mojadas < n * 0.4 && !hondo?.(h.x, h.z); // o una planta grande con una fuente chica en el medio
  });
}
