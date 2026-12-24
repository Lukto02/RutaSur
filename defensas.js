// Defensas que chocan: las metálicas y los muros New Jersey de las autopistas y los bordes de los puentes
// (World.obstacles). Cada tramo se anota en el mismo lugar del código que lo dibuja (`pave` en world.js,
// `span` en bridges.js), así que donde no hay nada dibujado (bajadas, empalmes, ramas) no hay nada que choque.
//
// Guardan la altura absoluta a la que están: arriba de un puente no se choca con lo de la calle de abajo ni al
// revés. Por eso sólo las recibe quien dice a qué altura anda (`obstacles(x, z, R, lift)`): el tránsito, que
// sigue su carril y no sale de él, no las ve y no frena por ellas.
const CELL = 16,
  // Diferencia de altura con la que se tocan: el alto de una defensa. Con más, el parapeto de una rama que sube
  // 1,1 m por encima de la de al lado frenaba al que iba por la de abajo (Gral. Paz, -34.54526 -58.49484).
  REACH = 0.8;

export class Defensas {
  cells = new Map();
  all = [];
  /** Tramo de (ax, az) a (bx, bz), de r metros de medio espesor, apoyado a la altura y. */
  add(ax, az, bx, bz, r, y) {
    const o = [ax, az, bx, bz, r];
    o.y = y;
    this.all.push(o);
    for (let i = Math.floor((Math.min(ax, bx) - r) / CELL); i <= Math.floor((Math.max(ax, bx) + r) / CELL); i++)
      for (let j = Math.floor((Math.min(az, bz) - r) / CELL); j <= Math.floor((Math.max(az, bz) + r) / CELL); j++) {
        const k = i + "," + j;
        if (!this.cells.has(k)) this.cells.set(k, []);
        this.cells.get(k).push(o);
      }
  }
  /** Si hay una a menos de d metros de (x, z), a cualquier altura (los árboles no crecen encima). */
  touches(x, z, d) {
    for (let i = Math.floor((x - d) / CELL); i <= Math.floor((x + d) / CELL); i++)
      for (let j = Math.floor((z - d) / CELL); j <= Math.floor((z + d) / CELL); j++)
        for (const o of this.cells.get(i + "," + j) || []) {
          const u = o[2] - o[0],
            v = o[3] - o[1],
            t = Math.max(0, Math.min(1, ((x - o[0]) * u + (z - o[1]) * v) / (u * u + v * v || 1)));
          if (Math.hypot(o[0] + u * t - x, o[1] + v * t - z) < d + o[4]) return true;
        }
    return false;
  }
  /** Suma a `out` las que están a menos de R de (x, z) y a la altura y. */
  near(x, z, R, y, out) {
    const from = out.length;
    for (let i = Math.floor((x - R) / CELL); i <= Math.floor((x + R) / CELL); i++)
      for (let j = Math.floor((z - R) / CELL); j <= Math.floor((z + R) / CELL); j++)
        for (const o of this.cells.get(i + "," + j) || []) {
          const r = R + o[4];
          if (Math.abs(o.y - y) > REACH || x < Math.min(o[0], o[2]) - r || x > Math.max(o[0], o[2]) + r || z < Math.min(o[1], o[3]) - r || z > Math.max(o[1], o[3]) + r) continue;
          // Un tramo largo está en más de una celda.
          if (out.indexOf(o, from) < 0) out.push(o);
        }
  }
}

/**
 * Las de una tesela con sus empalmes: [...lists, empalmes]. Donde una sigue a otra de otro tipo (el muro de la rampa, el
 * New Jersey del cantero, la del puente) las caras no coinciden por 10 a 50 cm, y el auto que venía rozando una se
 * clavaba en la punta de la siguiente (de 100 a 28 km/h en la Panamericana, -34.35626 -58.79759). Un tramo de 3 m en diagonal une
 * cada punta con la línea de la otra: no se aparta de lo dibujado más que ese escalón.
 */
export function empalmar(...lists) {
  const joints = new Defensas(),
    ends = new Map(),
    each = lists.flatMap((d) => d.all).flatMap((o) => {
      const L = Math.hypot(o[2] - o[0], o[3] - o[1]);
      if (L < 0.5) return [];
      const ux = (o[2] - o[0]) / L,
        uz = (o[3] - o[1]) / L;
      // Cada punta, con el rumbo hacia adentro del tramo.
      return [
        { o, L, x: o[0], z: o[1], ux, uz },
        { o, L, x: o[2], z: o[3], ux: -ux, uz: -uz },
      ];
    });
  const cell = (v) => Math.floor(v / 2);
  for (const e of each) {
    const k = cell(e.x) + "," + cell(e.z);
    if (!ends.has(k)) ends.set(k, []);
    ends.get(k).push(e);
  }
  for (const e of each)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const f of ends.get(cell(e.x) + i + "," + (cell(e.z) + j)) || []) {
          if (f.o === e.o || Math.abs(f.o.y - e.o.y) > 0.6 || e.ux * f.ux + e.uz * f.uz > -0.9) continue;
          const dx = f.x - e.x,
            dz = f.z - e.z,
            side = Math.abs(-dx * e.uz + dz * e.ux);
          // Seguidas (sin escalón) o a más de lo que se corre una defensa de otra: nada.
          if (Math.abs(dx * e.ux + dz * e.uz) > 1.2 || side > 0.8 || side + Math.abs(e.o[4] - f.o[4]) < 0.04) continue;
          const back = Math.min(3, f.L);
          joints.add(e.x, e.z, f.x + f.ux * back, f.z + f.uz * back, (e.o[4] + f.o[4]) / 2, (e.o.y + f.o.y) / 2);
        }
  return [...lists, joints];
}
