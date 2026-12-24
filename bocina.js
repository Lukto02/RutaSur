// Donde el asfalto sigue como tierra más angosta (la salida de un pueblo): la tierra arranca del ancho del asfalto y se va cerrando.
// Con el ancho de golpe, una avenida de 10 m terminaba en un borde recto y del medio salía un camino de 6 m (Av. Cincuentenario, Santa Fe).

const LARGO = 12;

/**
 * Cuánto se ensancha de cada lado el tramo de tierra `seg` ([x, z, u, v, ancho, ...]) en sus dos puntas. en(px, pz): los tramos que llegan
 * a ese punto. Sólo si uno asfaltado sigue de frente (hasta 40°); en una T, la tierra entra con su ancho.
 */
export function bocas(seg, en) {
  const [x, z, u, v, w] = seg,
    L = Math.hypot(u - x, v - z) || 1,
    dx = (u - x) / L,
    dz = (v - z) / L;
  return [[x, z, 1], [u, v, -1]].map(([px, pz, s]) => {
    let mas = 0;
    for (const r of en(px, pz)) {
      if (r === seg || r.dirt || r[5] === "track" || r.bridge || r.ramp || r[4] <= w + 1) continue;
      const l = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1,
        sale = Math.hypot(r[0] - px, r[1] - pz) < Math.hypot(r[2] - px, r[3] - pz) ? 1 : -1;
      // Los dos rumbos, alejándose de la punta: de frente dan opuestos.
      if ((((r[2] - r[0]) * dx + (r[3] - r[1]) * dz) / l) * sale * s < -Math.cos((40 * Math.PI) / 180)) mas = Math.max(mas, (r[4] - w) / 2);
    }
    return Math.min(mas, 4);
  });
}
/** El ensanche (m de cada lado) a t metros del comienzo de un tramo de largo L. */
export function ensanche([a, b], t, L) {
  const D = Math.min(LARGO, L),
    k = (d) => {
      const q = Math.max(0, Math.min(1, 1 - d / D));
      return q * q * (3 - 2 * q);
    };
  return Math.max(a && a * k(t), b && b * k(L - t));
}

// Autopistas: donde cambia la cantidad de carriles (5 a 3 en la Illia, a la altura del Barrio 31) la calzada más angosta arranca con el
// ancho de la otra y se cierra a lo largo de la cadena, 12 m por cada metro que pierde. `seg.cuna`: [medio ancho de más, s al comienzo, sentido, largo].
const TRONCO = (r) => (r[5] === "motorway" || r[5] === "trunk") && !r.ramp && !r.foso && !!r.oneway;
const siguen = (seg, r, px, pz) => {
  // Los dos rumbos alejándose de la punta: de frente dan opuestos (hasta 40°).
  const rumbo = (q) => {
    const L = Math.hypot(q[2] - q[0], q[3] - q[1]) || 1,
      s = Math.hypot(q[0] - px, q[1] - pz) < Math.hypot(q[2] - px, q[3] - pz) ? 1 : -1;
    return [(s * (q[2] - q[0])) / L, (s * (q[3] - q[1])) / L];
  };
  const a = rumbo(seg),
    b = rumbo(r);
  return a[0] * b[0] + a[1] * b[1] < -0.77;
};
// Ramas: igual, sólo donde siguen derecho y cambian de carriles (nudo de dos tramos): en la Illia y en Gral. Paz saltaban 3,6 m.
const RAMA = (r) => !!r.ramp && !!r.oneway && !r.foso && !r.dirt;
export function acunar(roads, en) {
  let n = 0;
  for (const seg of roads) {
    // En avenida (9 de Julio, Libertador) no: tiene la colectora pegada y el ensanche se le metía adentro.
    const rama = RAMA(seg),
      sirve = (r, x, z) => (rama ? RAMA(r) && en(x, z).length === 2 : TRONCO(r));
    if (!rama && (!TRONCO(seg) || seg[5] !== "motorway")) continue;
    for (const punta of [0, 1]) {
      const px = seg[punta * 2],
        pz = seg[punta * 2 + 1];
      let mas = 0;
      for (const r of en(px, pz)) if (r !== seg && sirve(r, px, pz) && siguen(seg, r, px, pz)) mas = Math.max(mas, (r[4] - seg[4]) / 2);
      if (mas < 0.4) continue;
      const D = Math.max(24, mas * 2 * 12);
      let q = seg,
        p = punta,
        s = 0;
      for (let k = 0; k < 40 && q && s < D; k++) {
        const L = Math.hypot(q[2] - q[0], q[3] - q[1]);
        (q.cuna ??= []).push(p ? [mas, s + L, -1, D] : [mas, s, 1, D]);
        n++;
        s += L;
        const x = q[(1 - p) * 2],
          z = q[(1 - p) * 2 + 1],
          de = q;
        q = en(x, z).find((r) => r !== de && r[5] === seg[5] && sirve(r, x, z) && Math.abs(r[4] - seg[4]) < 0.8 && siguen(de, r, x, z));
        if (q) p = Math.hypot(q[0] - x, q[1] - z) < Math.hypot(q[2] - x, q[3] - z) ? 0 : 1;
      }
    }
  }
  return n;
}
/** Para el relieve, que se arma antes que las cuñas: el ancho de cada rama con lo que se va a ensanchar (r.ancho). Sin esto el talud tapaba el borde. */
export function ensancharRamas(roads) {
  const clave = (x, z) => Math.round(x * 4) + "," + Math.round(z * 4),
    nudo = new Map(),
    copias = [];
  for (const r of roads) {
    if (r[5] !== "motorway" && r[5] !== "trunk") continue;
    const c = Object.assign(r.slice(0, 6), { ramp: r.ramp, oneway: r.oneway, foso: r.foso, dirt: r.dirt, de: r });
    c[4] = r.ancho || r[4];
    copias.push(c);
    for (const k of [clave(r[0], r[1]), clave(r[2], r[3])]) nudo.has(k) ? nudo.get(k).push(c) : nudo.set(k, [c]);
  }
  acunar(copias.filter(RAMA), (x, z) => nudo.get(clave(x, z)) || []);
  for (const c of copias) if (c.cuna) c.de.ancho = c[4] + 2 * Math.max(cunaEn(c, 0), cunaEn(c, Math.hypot(c[2] - c[0], c[3] - c[1])));
}
/** Metros de más de cada lado, a t metros del comienzo del tramo. */
export function cunaEn(seg, t) {
  let m = 0;
  for (const [mas, s0, dir, D] of seg.cuna || []) {
    const q = Math.max(0, Math.min(1, 1 - (s0 + dir * t) / D));
    m = Math.max(m, mas * q * q * (3 - 2 * q));
  }
  return m;
}
/** Lo mismo en el punto del tramo más cercano a (x, z). */
export function cunaCerca(r, x, z) {
  if (!r.cuna) return 0;
  const dx = r[2] - r[0],
    dz = r[3] - r[1],
    L = Math.hypot(dx, dz) || 1;
  return cunaEn(r, Math.max(0, Math.min(L, ((x - r[0]) * dx + (z - r[1]) * dz) / L)));
}
