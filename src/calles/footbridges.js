// Pasarelas peatonales de OpenStreetMap (veredas, senderos o escaleras con bridge=yes) que pasan
// sobre una calle: unas 840 en el país cruzan autopistas, rutas y avenidas (Panamericana, Acceso
// Oeste, General Paz, Circunvalación de Córdoba y Rosario). Se arma una losa de hormigón de 2,4 m
// a 5,4 m sobre la calzada más alta que cruza, barandas de caño a los costados, columnas donde abajo
// no hay calzada (veredas y canteros) y una escalera en cada punta, hacia el lado libre.
// Datos © OpenStreetMap contributors, ODbL.

const CONCRETE = 0x9d9a93,
  CONCRETE_DARK = 0x7c7a74,
  STEEL = 0x5d666d,
  MESH = 0x464c50,
  STEP = 0xaaa69d;
const WIDTH = 2.4,
  CLEARANCE = 5.4,
  SLAB = 0.45;

/**
 * lines: [{ points: [[x, z], ...] }] de osm-details. height(x, z): terreno. roadTop(x, z): altura
 * de la calzada en ese punto o null si no hay calle. free(x, z, pad): que no haya calzada a `pad`
 * metros. solid: lote de mallas con color. inside(x, z): si el punto es de esta tesela (cada
 * pasarela la arma la tesela de su punto medio). Devuelve cuántas armó.
 */
export function footbridges({ lines, height, roadTop, free, solid, inside }) {
  let built = 0;
  for (const { points } of lines) {
    // Muestras cada 0,5 m sobre la línea.
    const samples = [];
    for (let k = 0; k + 1 < points.length; k++) {
      const [ax, az] = points[k],
        [bx, bz] = points[k + 1],
        L = Math.hypot(bx - ax, bz - az);
      if (L < 0.01) continue;
      for (let t = 0; t < L; t += 0.5)
        samples.push({ x: ax + ((bx - ax) * t) / L, z: az + ((bz - az) * t) / L, dx: (bx - ax) / L, dz: (bz - az) / L });
    }
    const [lx, lz] = points.at(-1);
    if (samples.length) samples.push({ ...samples.at(-1), x: lx, z: lz });
    if (samples.length < 6) continue;
    const middle = samples[samples.length >> 1];
    if (!inside(middle.x, middle.z)) continue;
    let top = -Infinity,
      ground = -Infinity,
      over = 0;
    for (const s of samples) {
      s.road = roadTop(s.x, s.z);
      s.ground = height(s.x, s.z);
      ground = Math.max(ground, s.ground);
      if (s.road != null) {
        over++;
        top = Math.max(top, s.road);
      }
    }
    // Sólo las que cruzan una calle (las de arroyos y canales quedan para otro día).
    if (over < 3) continue;
    // Una vereda que corre a lo largo de un puente no es una pasarela (Puente Colgante de Santa Fe: dos losas sobre la calzada).
    if (over > 80 && over > samples.length * 0.6) continue;
    const deck = Math.max(top, ground) + CLEARANCE;
    // Losa, vigas de borde y baranda, tramo por tramo de la línea.
    for (let k = 0; k + 1 < samples.length; k++) {
      const a = samples[k],
        b = samples[k + 1];
      if (Math.hypot(b.x - a.x, b.z - a.z) < 0.01) continue;
      const nx = -a.dz,
        nz = a.dx;
      const p = (s, o, y) => [s.x + nx * o, y, s.z + nz * o];
      const h = WIDTH / 2;
      solid.quad(p(a, -h, deck), p(b, -h, deck), p(b, h, deck), p(a, h, deck), STEP);
      solid.quad(p(a, -h, deck - SLAB), p(b, -h, deck - SLAB), p(b, h, deck - SLAB), p(a, h, deck - SLAB), CONCRETE_DARK);
      for (const side of [-1, 1]) {
        const o = side * h;
        solid.quad(p(a, o, deck - SLAB), p(b, o, deck - SLAB), p(b, o, deck + 0.12), p(a, o, deck + 0.12), CONCRETE);
        // Baranda: paño de reja (oscuro, como se ve contra el cielo en la Panamericana, foto pa1) y
        // pasamanos arriba.
        const r = side * (h - 0.08);
        solid.quad(p(a, r, deck + 0.12), p(b, r, deck + 0.12), p(b, r, deck + 1.25), p(a, r, deck + 1.25), MESH);
        solid.quad(p(a, r, deck + 1.25), p(b, r, deck + 1.25), p(b, r, deck + 1.33), p(a, r, deck + 1.33), STEEL);
      }
      // Parantes cada 2 m.
      if (k % 4 === 0)
        for (const side of [-1, 1]) {
          const r = side * (h - 0.08);
          const c = p(a, r, 0);
          box(solid, c[0], c[2], 0.05, 0.05, deck, deck + 1.33, STEEL, a.dx, a.dz);
        }
    }
    // Columnas: en las dos puntas y en los tramos libres de calzada, con 9 m o más entre una y otra.
    let last = -Infinity;
    samples.forEach((s, k) => {
      const end = k === 0 || k === samples.length - 1;
      if (!end && (k * 0.5 - last < 9 || !free(s.x, s.z, 0.8))) return;
      if (end && !free(s.x, s.z, 0.3)) return;
      last = k * 0.5;
      box(solid, s.x, s.z, 0.35, 0.35, s.ground - 0.3, deck - SLAB, CONCRETE, s.dx, s.dz);
    });
    // Escaleras: siguen la pasarela hacia afuera o, si ahí hay calzada, van de costado.
    for (const [s, sign] of [
      [samples[0], -1],
      [samples.at(-1), 1],
    ]) {
      const rise = deck - s.ground;
      const run = rise * 1.6;
      const dirs = [
        [s.dx * sign, s.dz * sign],
        [-s.dz, s.dx],
        [s.dz, -s.dx],
      ];
      const dir = dirs.find(([ux, uz]) => {
        for (let t = 1; t <= run + 1; t += 1) if (!free(s.x + ux * t, s.z + uz * t, 0.4)) return false;
        return true;
      });
      if (!dir) continue;
      stairs(solid, s, dir, deck, run, height);
    }
    built++;
  }
  return built;
}

// Prisma vertical de 2·hx por 2·hz (girado con el rumbo dx, dz) entre y0 e y1.
function box(batch, x, z, hx, hz, y0, y1, col, dx = 1, dz = 0) {
  const c = [
    [-hx, -hz],
    [hx, -hz],
    [hx, hz],
    [-hx, hz],
  ].map(([u, v]) => [x + dx * u - dz * v, z + dz * u + dx * v]);
  for (let k = 0; k < 4; k++) {
    const [ax, az] = c[k],
      [bx, bz] = c[(k + 1) % 4];
    batch.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], col);
  }
  batch.quad([c[0][0], y1, c[0][1]], [c[1][0], y1, c[1][1]], [c[2][0], y1, c[2][1]], [c[3][0], y1, c[3][1]], col);
}

// Escalera recta desde la punta de la pasarela (s) en la dirección dir: escalones de 17 cm, zancas
// de hormigón a los costados y baranda.
function stairs(batch, s, [ux, uz], deck, run, height) {
  const h = 0.75,
    nx = -uz,
    nz = ux;
  const n = Math.max(4, Math.round((deck - s.ground) / 0.17));
  const P = (t, o, y) => [s.x + ux * t + nx * o, y, s.z + uz * t + nz * o];
  // Descanso arriba.
  batch.quad(P(-0.6, -h, deck), P(0.6, -h, deck), P(0.6, h, deck), P(-0.6, h, deck), STEP);
  for (let k = 0; k < n; k++) {
    const t0 = 0.6 + (k * run) / n,
      t1 = 0.6 + ((k + 1) * run) / n,
      y0 = deck - (k * (deck - s.ground)) / n,
      y1 = deck - ((k + 1) * (deck - s.ground)) / n;
    batch.quad(P(t0, -h, y1), P(t1, -h, y1), P(t1, h, y1), P(t0, h, y1), STEP);
    batch.quad(P(t0, -h, y0), P(t0, h, y0), P(t0, h, y1), P(t0, -h, y1), CONCRETE);
  }
  const end = 0.6 + run;
  const g = height(s.x + ux * end, s.z + uz * end);
  for (const side of [-1, 1]) {
    const o = side * h;
    // Zanca: el costado de la escalera, de 40 cm, hasta el piso.
    batch.quad(P(0.6, o, deck + 0.15), P(end, o, g + 0.15), P(end, o, g - 0.25), P(0.6, o, deck - 0.4), CONCRETE_DARK);
    batch.quad(P(0.6, o, deck + 1.1), P(end, o, g + 1.1), P(end, o, g + 1.0), P(0.6, o, deck + 1.0), STEEL);
  }
  // Columna bajo el descanso.
  box(batch, s.x, s.z, 0.3, 0.3, s.ground - 0.3, deck - 0.3, CONCRETE, ux, uz);
}
