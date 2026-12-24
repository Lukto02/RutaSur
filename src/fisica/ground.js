// Lo que se pisa por encima de la calle: veredas, cordones, esquinas redondeadas, isletas de las
// rotondas y cabezas de cantero. Se guardan los mismos triángulos que se dibujan (Batch.ground en
// world.js, la vereda de barrio.js), así lo que siente el auto es exactamente lo que se ve.
//
// Antes el auto andaba a la altura del terreno en todos lados: subía a la vereda sin escalón y
// quedaba hundido 15 cm en ella, y cruzaba las isletas como si fueran asfalto.
export class Ground {
  // Los triángulos van seguidos en un solo arreglo de 32 bits (la precisión con que se dibujan) y cada celda de 8 m guarda su posición. Con un
  // arreglo por triángulo eran 65 MB en el conurbano.
  cells = new Map();
  tris = new Float32Array(576);
  n = 0;
  // Triángulo [x, y, z] × 3. Sólo los que miran para arriba (las caras del cordón no: en planta no
  // tienen área).
  add(a, b, c) {
    const ux = b[0] - a[0],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vz = c[2] - a[2];
    const area = ux * vz - uz * vx;
    if (Math.abs(area) < 0.004) return;
    // Pendiente: que no sea una cara casi vertical (normal con componente y chica).
    const uy = b[1] - a[1],
      vy = c[1] - a[1];
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    if (Math.abs(ny) < 0.7 * Math.hypot(nx, ny, nz)) return;
    const o = this.n;
    if (o + 9 > this.tris.length) {
      const mas = new Float32Array(Math.ceil((this.tris.length * 1.5) / 9) * 9);
      mas.set(this.tris);
      this.tris = mas;
    }
    const t = this.tris;
    t[o] = a[0], t[o + 1] = a[1], t[o + 2] = a[2];
    t[o + 3] = b[0], t[o + 4] = b[1], t[o + 5] = b[2];
    t[o + 6] = c[0], t[o + 7] = c[1], t[o + 8] = c[2];
    this.n = o + 9;
    const x0 = Math.floor(Math.min(a[0], b[0], c[0]) / 8),
      x1 = Math.floor(Math.max(a[0], b[0], c[0]) / 8),
      z0 = Math.floor(Math.min(a[2], b[2], c[2]) / 8),
      z1 = Math.floor(Math.max(a[2], b[2], c[2]) / 8);
    for (let i = x0; i <= x1; i++)
      for (let j = z0; j <= z1; j++) {
        const k = i * 1048576 + j,
          l = this.cells.get(k);
        if (l) l.push(o);
        else this.cells.set(k, [o]);
      }
  }
  // Altura más alta en (x, z) entre los triángulos que quedan de `base` - 0,3 a `base` + 0,3 (así
  // no cuentan el techo de un poste ni algo de un puente de arriba). -Infinity si no hay ninguno.
  at(x, z, base) {
    let best = -Infinity;
    const l = this.cells.get(Math.floor(x / 8) * 1048576 + Math.floor(z / 8));
    if (l)
      for (const o of l) {
        const y = height(this.tris, x, z, o);
        if (y !== null && y > best && y > base - 0.3 && y < base + 0.3) best = y;
      }
    return best;
  }
}

// Altura del triángulo en (x, z) por coordenadas baricéntricas, o null si cae afuera.
export function height(t, x, z, o = 0) {
  const ax = t[o],
    az = t[o + 2],
    bx = t[o + 3],
    bz = t[o + 5],
    cx = t[o + 6],
    cz = t[o + 8];
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(d) < 1e-9) return null;
  const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d,
    l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d,
    l3 = 1 - l1 - l2;
  const e = -1e-6;
  if (l1 < e || l2 < e || l3 < e) return null;
  return l1 * t[o + 1] + l2 * t[o + 4] + l3 * t[o + 7];
}

/**
 * El pavimento tal como se dibuja (calzadas, esquinas, uniones, rotondas), en celdas de medio metro: la única verdad para
 * saber si algo cae sobre la calle. Los anchos de los tramos no alcanzan: las ochavas y los ensanches de las esquinas se
 * dibujan más grandes y ahí quedaban árboles, semáforos y carteles en el asfalto.
 */
export class Pavimento {
  bloques = new Map(); // de 32 × 32 celdas (16 m)
  poner(i, j) {
    const k = (i >> 5) * 1048576 + (j >> 5);
    let b = this.bloques.get(k);
    if (!b) this.bloques.set(k, (b = new Uint8Array(1024)));
    b[(i & 31) * 32 + (j & 31)] = 1;
  }
  celda(i, j) {
    const b = this.bloques.get((i >> 5) * 1048576 + (j >> 5));
    return b ? b[(i & 31) * 32 + (j & 31)] : 0;
  }
  // Mismo enganche que Ground: Batch.tri lo llama por cada triángulo.
  add(a, b, c) {
    const ax = a[0] * 2, az = a[2] * 2, bx = b[0] * 2, bz = b[2] * 2, cx = c[0] * 2, cz = c[2] * 2;
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 0.02) return;
    const j0 = Math.ceil(Math.min(az, bz, cz) - 0.5), j1 = Math.floor(Math.max(az, bz, cz) - 0.5);
    // Por renglones: se resuelve el tramo de cada fila en vez de preguntar celda por celda.
    for (let j = j0; j <= j1; j++) {
      const z = j + 0.5;
      let lo = Infinity, hi = -Infinity;
      for (const [px, pz, qx, qz] of [[ax, az, bx, bz], [bx, bz, cx, cz], [cx, cz, ax, az]]) {
        if ((pz > z) === (qz > z)) continue;
        const x = px + ((z - pz) / (qz - pz)) * (qx - px);
        if (x < lo) lo = x;
        if (x > hi) hi = x;
      }
      for (let i = Math.ceil(lo - 0.5); i <= hi - 0.5; i++) this.poner(i, j);
    }
  }
  /** ¿Hay pavimento a menos de `pad` metros de (x, z)? (con la precisión de media celda). */
  cerca(x, z, pad = 0) {
    const i = Math.floor(x * 2), j = Math.floor(z * 2);
    if (this.celda(i, j)) return true;
    const r = Math.floor(Math.max(0, pad) * 2 + 0.5), lim = pad * pad;
    for (let u = -r; u <= r; u++)
      for (let v = -r; v <= r; v++) {
        if (!this.celda(i + u, j + v)) continue;
        const dx = (i + u + 0.5) / 2 - x, dz = (j + v + 0.5) / 2 - z;
        if (dx * dx + dz * dz < lim) return true;
      }
    return false;
  }
}
