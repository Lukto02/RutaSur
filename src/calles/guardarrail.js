// Dónde lleva guardarraíl el borde de afuera de una autopista, y cómo es la chapa.
//
// Iba en todo el borde de toda motorway, porque así se ve en la Panamericana. En la llanura no hay ninguno: Córdoba-Villa María,
// Córdoba-Rosario y la RN 19 (tres fotos de tres) son calzada, banquina y pasto. Va donde salirse es peor que seguir derecho: en
// terraplén, al llegar a un puente o pasar por abajo de uno, donde el terreno cae, del lado de afuera de una curva y en la ciudad.
// Las rutas de campo tienen su propia cuenta (rutas-detalle-plan.js).

const GIRO = 80, // m de cada lado con que se mide la curva: los vértices de OSM vienen cada 15 a 50 m y uno solo mentía
  CURVA = 1 / 600;

/** r.dobla: curvatura con signo de cada tramo de autopista (> 0 dobla a la derecha de a → b), medida con sus vecinos. */
export function marcarCurvas(roads) {
  const suyos = roads.filter((r) => r[5] === "motorway" && !r.ramp),
    clave = (x, z) => Math.round(x * 10) + "," + Math.round(z * 10),
    nudos = new Map();
  for (const r of suyos)
    for (const [x, z] of [[r[0], r[1]], [r[2], r[3]]]) {
      const k = clave(x, z);
      nudos.has(k) ? nudos.get(k).push(r) : nudos.set(k, [r]);
    }
  const rumbo = (r) => Math.atan2(r[3] - r[1], r[2] - r[0]),
    largo = (r) => Math.hypot(r[2] - r[0], r[3] - r[1]);
  for (const r of suyos) {
    let giro = 0,
      m = largo(r);
    for (const adelante of [true, false]) {
      let q = r,
        h = rumbo(r),
        [x, z] = adelante ? [r[2], r[3]] : [r[0], r[1]];
      for (let d = 0; d < GIRO; ) {
        const otros = nudos.get(clave(x, z)).filter((o) => o !== q);
        if (otros.length !== 1) break; // punta de la tesela o empalme
        q = otros[0];
        const derecho = clave(q[0], q[1]) === clave(x, z) === adelante,
          g = rumbo(q) + (derecho ? 0 : Math.PI),
          a = Math.atan2(Math.sin(g - h), Math.cos(g - h));
        giro += adelante ? a : -a;
        h = g;
        d += largo(q);
        m += largo(q);
        [x, z] = clave(q[0], q[1]) === clave(x, z) ? [q[2], q[3]] : [q[0], q[1]];
        if (q === r) break;
      }
    }
    r.dobla = giro / Math.max(m, GIRO);
  }
}

/** ¿Va? urbana: la tesela; sube: m de terraplén; cae: m que baja el terreno al costado; puente: m al puente más cercano; lado: 1 derecha, -1 izquierda. */
export const lleva = ({ urbana, sube = 0, cae = 0, puente = Infinity, dobla = 0, lado = 1 }) =>
  !!urbana || sube > 0.8 || cae > 1.8 || puente < 45 || -dobla * lado > CURVA;

/** Metros de (x, z) al más cercano de los tramos. */
export function aTramo(x, z, tramos) {
  let m = Infinity;
  for (const r of tramos) {
    const dx = r[2] - r[0],
      dz = r[3] - r[1],
      k = Math.max(0, Math.min(1, ((x - r[0]) * dx + (z - r[1]) * dz) / (dx * dx + dz * dz || 1)));
    m = Math.min(m, Math.hypot(x - r[0] - k * dx, z - r[1] - k * dz));
  }
  return m;
}

// Doble onda: [hacia la calzada (-), alto]. Era una hoja lisa de 30 cm.
const ONDA = [[0.03, 0.53], [-0.05, 0.615], [0.03, 0.69], [-0.05, 0.765], [0.03, 0.85]];
/** La chapa de a a b. R(t, o, h): punto a o m de la cara de la baranda y h de alto; ka y kb: 1 a su altura, 0 enterrada (el terminal). */
export function chapa(lote, R, a, b, ka = 1, kb = 1) {
  for (let k = 1; k < ONDA.length; k++) {
    const [e0, h0] = ONDA[k - 1],
      [e1, h1] = ONDA[k];
    lote.quad(R(a, e0, h0 * ka), R(b, e0, h0 * kb), R(b, e1, h1 * kb), R(a, e1, h1 * ka), k % 2 ? 0x9ba1a4 : 0xc3c8ca);
  }
}
