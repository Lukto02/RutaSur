// Equipamiento de barrio que el mapa base trae como punto o polígono y el juego no dibujaba:
// - plazas (leisure=park de OSM, capa landcover "park"): bancos a lo largo de las diagonales, juegos
//   (hamacas y tobogán sobre arena) y, en las grandes, el mástil con la bandera en el medio, como la
//   plaza de cualquier pueblo o barrio;
// - kioscos y almacenes (poi convenience / kiosk): la heladera de bebidas sobre la vereda, contra la
//   línea municipal.
// Sin marcas (heladera roja lisa) y sin choques: son chicos y quedan fuera de la calzada.

// Caja de lados 2·hx × hy × 2·hz con la base en (x, y, z), girada `angle` (radianes, sobre y).
function box(batch, x, y, z, hx, hy, hz, angle, color, top = color) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const P = (u, v, h) => [x + u * c - v * s, y + h, z + u * s + v * c];
  const q = [
    [-hx, -hz],
    [hx, -hz],
    [hx, hz],
    [-hx, hz],
  ];
  for (let k = 0; k < 4; k++) {
    const [u0, v0] = q[k],
      [u1, v1] = q[(k + 1) % 4];
    batch.quad(P(u0, v0, 0), P(u1, v1, 0), P(u1, v1, hy), P(u0, v0, hy), color);
  }
  batch.quad(P(-hx, -hz, hy), P(hx, -hz, hy), P(hx, hz, hy), P(-hx, hz, hy), top);
}
// Caño de sección cuadrada de a a b ([x, y, z]).
function bar(batch, a, b, r, color) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2],
    L = Math.hypot(dx, dy, dz) || 1;
  // Dos perpendiculares cualquiera al eje.
  let ux = -dz,
    uy = 0,
    uz = dx;
  if (Math.hypot(ux, uz) < 1e-6) [ux, uy, uz] = [1, 0, 0];
  const lu = Math.hypot(ux, uy, uz);
  [ux, uy, uz] = [(ux / lu) * r, (uy / lu) * r, (uz / lu) * r];
  const vx = ((dy * uz - dz * uy) / L),
    vy = ((dz * ux - dx * uz) / L),
    vz = ((dx * uy - dy * ux) / L);
  const off = [
    [ux, uy, uz],
    [vx, vy, vz],
    [-ux, -uy, -uz],
    [-vx, -vy, -vz],
  ];
  for (let k = 0; k < 4; k++) {
    const p = off[k],
      q = off[(k + 1) % 4];
    batch.quad(
      [a[0] + p[0], a[1] + p[1], a[2] + p[2]],
      [a[0] + q[0], a[1] + q[1], a[2] + q[2]],
      [b[0] + q[0], b[1] + q[1], b[2] + q[2]],
      [b[0] + p[0], b[1] + p[1], b[2] + p[2]],
      color,
    );
  }
}
const shoelace = (ring) => {
  let a = 0,
    cx = 0,
    cz = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x0, z0] = ring[j],
      [x1, z1] = ring[i],
      f = x0 * z1 - x1 * z0;
    a += f;
    cx += (x0 + x1) * f;
    cz += (z0 + z1) * f;
  }
  return a ? { area: Math.abs(a / 2), x: cx / (3 * a), z: cz / (3 * a) } : { area: 0, x: 0, z: 0 };
};
// Semilla de un lugar: la misma plaza sale igual en cada carga y en cada PC.
const seedOf = (x, z) => Math.abs(Math.round(x * 7.3 + z * 13.1)) % 9973;

// Banco de plaza: listones de madera sobre dos patas de hormigón, mirando a (fx, fz).
function bench(batch, x, y, z, angle) {
  for (const u of [-0.75, 0.75]) box(batch, x + Math.cos(angle) * u, y, z + Math.sin(angle) * u, 0.07, 0.42, 0.22, angle, 0x9a968c);
  box(batch, x, y + 0.42, z, 0.95, 0.05, 0.22, angle, 0x7a5a3c);
  // Respaldo, del lado de atrás.
  const bx = x - Math.sin(angle) * -0.2,
    bz = z + Math.cos(angle) * -0.2;
  box(batch, bx, y + 0.5, bz, 0.95, 0.38, 0.03, angle, 0x7a5a3c);
}
// Mástil de 9 m con la bandera argentina izada, en un pedestal.
function mast(batch, x, y, z, angle) {
  box(batch, x, y - 0.1, z, 0.9, 0.5, 0.9, angle, 0xcfcac0);
  bar(batch, [x, y + 0.4, z], [x, y + 9.4, z], 0.06, 0xe2e2de);
  // El paño, de 1,9 × 1,2 m, ondea (panos.js): lo suma el lote al terminar.
  (batch.panos ||= []).push({ p: [x, y + 9.35, z], w: 1.9, h: 1.2 });
}
// Juegos: hamacas (pórtico de 2,4 m con dos asientos) y tobogán, sobre un arenero.
function playground(batch, x, y, z, angle) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const at = (u, v, h) => [x + u * c - v * s, y + h, z + u * s + v * c];
  // Arenero apenas sobre el pasto.
  batch.quad(at(-4.5, -3.5, 0.17), at(4.5, -3.5, 0.17), at(4.5, 3.5, 0.17), at(-4.5, 3.5, 0.17), 0xc9b48c);
  // Hamacas: dos patas en A a cada punta y el travesaño.
  const frame = 0xd9452f;
  for (const u of [-3.6, -0.6])
    for (const v of [-0.8, 0.8]) bar(batch, at(u, v, 0.1), at(u, 0, 2.4), 0.04, frame);
  bar(batch, at(-3.6, 0, 2.4), at(-0.6, 0, 2.4), 0.045, frame);
  for (const u of [-2.9, -1.3]) {
    for (const du of [-0.22, 0.22]) bar(batch, at(u + du, 0, 2.4), at(u + du, 0, 0.55), 0.008, 0x55585a);
    box(batch, ...at(u, 0, 0.5), 0.25, 0.04, 0.12, angle, 0x2f5f9e);
  }
  // Tobogán: escalera, plataforma a 1,5 m y la bajada de chapa.
  const tube = 0x2f7f4a;
  for (const v of [-0.3, 0.3]) bar(batch, at(1.2, v, 0.1), at(1.6, v, 1.5), 0.03, tube);
  for (let h = 0.4; h < 1.5; h += 0.3) bar(batch, at(1.2 + (h / 1.4) * 0.4, -0.3, h), at(1.2 + (h / 1.4) * 0.4, 0.3, h), 0.015, tube);
  box(batch, ...at(1.85, 0, 1.45), 0.3, 0.05, 0.32, angle, 0xe0b52a);
  batch.quad(at(2.15, -0.3, 1.5), at(2.15, 0.3, 1.5), at(4.3, 0.3, 0.3), at(4.3, -0.3, 0.3), 0xe0b52a);
  for (const v of [-0.32, 0.32]) bar(batch, at(2.15, v, 1.65), at(4.3, v, 0.45), 0.02, 0xe0b52a);
}

const adentro = (ring, x, z) => {
  let si = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, d] = ring[j];
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) si = !si;
  }
  return si;
};
/**
 * Plazas: rings = anillos [[x, z], ...] de los parques de la tesela. Sólo las de una a seis
 * manzanas (1.500 a 25.000 m²): los parques grandes no tienen el armado de plaza.
 */
export function plazas({ rings, height, batch, inside = () => true, libre = () => true, bancos = [] }) {
  let count = 0;
  for (const ring of rings) {
    if (ring.length < 4) continue;
    const { area, x, z } = shoelace(ring);
    if (area < 1500 || area > 25000 || !inside(x, z)) continue;
    const seed = seedOf(x, z);
    // Diagonales: del centro a cada vértice (en una plaza de manzana, a las cuatro esquinas).
    const corners = ring.length > 9 ? ring.filter((_, k) => k % Math.ceil(ring.length / 8) === 0) : ring;
    const y0 = (px, pz) => height(px, pz) - 0.16;
    // Senderos: hasta cuatro, a las puntas más lejanas y bien separados entre sí. Con uno por vértice, un contorno irregular tenía nueve y
    // los bancos se amontonaban en el medio.
    const rumbos = [];
    for (const [vx, vz] of [...corners].sort((p, q) => Math.hypot(q[0] - x, q[1] - z) - Math.hypot(p[0] - x, p[1] - z))) {
      const L = Math.hypot(vx - x, vz - z),
        a = Math.atan2(vz - z, vx - x);
      if (rumbos.length < 4 && L >= 14 && rumbos.every((r) => Math.cos(r.a - a) < 0.6)) rumbos.push({ a, L });
    }
    // Un banco cada 12 m, una vez de cada lado, mirando al sendero; nunca a menos de 7 m de otro (tampoco de la plaza de al lado: el mapa
    // a veces trae el mismo parque dos veces).
    const tope = Math.min(16, Math.max(2, Math.round(area / 450)));
    let puestos = bancos.filter(([p, q]) => adentro(ring, p, q)).length;
    for (let t = 9, side = 1; puestos < tope && rumbos.some((r) => t < r.L - 5); t += 12, side = -side)
      for (const { a, L } of rumbos) {
        if (t >= L - 5 || puestos >= tope) continue;
        const ux = Math.cos(a),
          uz = Math.sin(a),
          bx = x + ux * t - uz * side * 1.8,
          bz = z + uz * t + ux * side * 1.8;
        // El anillo de OSM a veces incluye una calle interna o la bocacalle: bancos en el medio del asfalto (Santa Fe, Mendoza).
        if (!adentro(ring, bx, bz) || !libre(bx, bz, 1.2) || bancos.some(([p, q]) => (p - bx) ** 2 + (q - bz) ** 2 < 49)) continue;
        bancos.push([bx, bz]);
        puestos++;
        bench(batch, bx, y0(bx, bz), bz, a + (side > 0 ? Math.PI : 0));
      }
    const [fx, fz] = corners[0],
      angle = Math.atan2(fz - z, fx - x);
    if (area > 4000 && libre(x, z, 1.5)) mast(batch, x, y0(x, z), z, angle);
    // Los juegos, en el cuarto de plaza entre la primera y la segunda diagonal.
    const [gx, gz] = corners[1 % corners.length],
      mx = (fx + gx) / 2,
      mz = (fz + gz) / 2,
      px = x + (mx - x) * 0.55,
      pz = z + (mz - z) * 0.55;
    if (Math.hypot(mx - x, mz - z) > 18 && seed % 5) playground(batch, px, y0(px, pz), pz, angle + Math.PI / 4);
    count++;
  }
  return count;
}

/**
 * Entrada de barrio cerrado o country: en cada portón de OSM (barrier=gate, poi "gate") sobre una
 * calle que lleva a calles de acceso privado (r.private, a menos de 60 m), la garita de la guardia
 * a un costado (blanca, con ventanal corrido y losa que vuela) y la barrera levantada. Devuelve
 * [[portónX, portónZ, garitaX, garitaZ]] (world.js los guarda en tile.spots para las capturas).
 */
export function gatehouses({ points, roads, height, batch }) {
  const placed = [];
  const priv = roads.filter((r) => r.private);
  if (!priv.length) return placed;
  for (const { x, z } of points) {
    if (!priv.some((r) => Math.hypot((r[0] + r[2]) / 2 - x, (r[1] + r[3]) / 2 - z) < 60 + Math.hypot(r[2] - r[0], r[3] - r[1]) / 2)) continue;
    let best = null;
    for (const r of roads) {
      if (r.bridge || r.ramp || r[5] === "path") continue;
      const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
      if (L < 3) continue;
      const ux = (r[2] - r[0]) / L,
        uz = (r[3] - r[1]) / L,
        t = Math.max(0, Math.min(L, (x - r[0]) * ux + (z - r[1]) * uz)),
        d = Math.hypot(r[0] + ux * t - x, r[1] + uz * t - z);
      if (d < 6 && (!best || d < best.d)) best = { r, ux, uz, t, d };
    }
    if (!best || placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 25)) continue;
    const { r, ux, uz, t } = best,
      cx = r[0] + ux * t,
      cz = r[1] + uz * t,
      // Del lado derecho entrando (de la semilla, para no depender del sentido del dibujo).
      side = seedOf(cx, cz) % 2 ? 1 : -1,
      o = r[4] / 2 + 2.2,
      gx = cx - uz * side * o,
      gz = cz + ux * side * o,
      angle = Math.atan2(uz, ux),
      y = height(gx, gz) - 0.1;
    placed.push([x, z, gx, gz]);
    box(batch, gx, y, gz, 1.4, 0.3, 1.4, angle, 0x9e9a91);
    box(batch, gx, y + 0.3, gz, 1.25, 0.9, 1.25, angle, 0xeeece6);
    // Ventanal oscuro de los cuatro lados y el muro arriba.
    box(batch, gx, y + 1.2, gz, 1.27, 1.0, 1.27, angle, 0x2c3a44);
    box(batch, gx, y + 2.2, gz, 1.25, 0.35, 1.25, angle, 0xeeece6);
    box(batch, gx, y + 2.55, gz, 1.75, 0.14, 1.75, angle, 0xd9d6cf, 0x8f8b84);
    // Barrera: poste al borde de la calzada y el brazo blanco y rojo levantado.
    const px = cx - uz * side * (r[4] / 2 + 0.5),
      pz = cz + ux * side * (r[4] / 2 + 0.5),
      py = height(px, pz);
    box(batch, px, py, pz, 0.2, 1.0, 0.2, angle, 0xe0b52a);
    const arm = Math.min(r[4], 6),
      lean = 0.25;
    for (let k = 0; k < 6; k++) {
      const s0 = (k / 6) * arm,
        s1 = ((k + 1) / 6) * arm;
      bar(
        batch,
        [px + uz * side * s0 * lean, py + 1.0 + s0 * 0.97, pz - ux * side * s0 * lean],
        [px + uz * side * s1 * lean, py + 1.0 + s1 * 0.97, pz - ux * side * s1 * lean],
        0.05,
        k % 2 ? 0xd23a2e : 0xf2f2ee,
      );
    }
  }
  return placed;
}

/**
 * Heladera de bebidas en la vereda de cada kiosco o almacén: points = [{ x, z }]. Se pone contra
 * la línea municipal de la calle más cercana (a 2,4 m del cordón), de frente a la calzada.
 * Devuelve [[x, z]] de cada heladera.
 */
export function kiosks({ points, roads, height, batch }) {
  const placed = [];
  placed.motos = []; // { P, fx, fz, seed } de motos.js `parkedMotos` (agente "motos")
  for (const { x, z } of points) {
    let best = null;
    for (const r of roads) {
      if (r.bridge || r.ramp || !["minor", "tertiary", "secondary", "primary"].includes(r[5])) continue;
      const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
      if (L < 6) continue;
      const ux = (r[2] - r[0]) / L,
        uz = (r[3] - r[1]) / L,
        t = (x - r[0]) * ux + (z - r[1]) * uz;
      if (t < 4 || t > L - 4) continue;
      const d = (x - r[0]) * -uz + (z - r[1]) * ux;
      if (Math.abs(d) > r[4] / 2 + 25) continue;
      if (!best || Math.abs(d) < Math.abs(best.d)) best = { r, ux, uz, t, d };
    }
    if (!best) continue;
    const { r, ux, uz, t, d } = best,
      side = Math.sign(d) || 1,
      o = r[4] / 2 + 2.4,
      fx = r[0] + ux * t - uz * side * o,
      fz = r[1] + uz * t + ux * side * o;
    if (placed.some(([px, pz]) => Math.hypot(px - fx, pz - fz) < 6)) continue;
    placed.push([fx, fz]);
    // De espaldas a la pared: el frente de vidrio mira a la calle (hacia -side de la normal).
    const angle = Math.atan2(uz, ux),
      y = height(fx, fz) + 0.1;
    box(batch, fx, y, fz, 0.38, 1.85, 0.34, angle, 0xc8202a, 0xb81c25);
    // Frente: vidrio oscuro con los estantes y el cartel blanco arriba.
    const nx = uz * side,
      nz = -ux * side,
      F = (u, h) => [fx + ux * u + nx * 0.345, y + h, fz + uz * u + nz * 0.345];
    batch.quad(F(-0.3, 0.15), F(0.3, 0.15), F(0.3, 1.55), F(-0.3, 1.55), 0x27323a);
    for (let h = 0.45; h < 1.5; h += 0.35) batch.quad(F(-0.3, h), F(0.3, h), F(0.3, h + 0.12), F(-0.3, h + 0.12), [0x6f8a3a, 0xd68a2a, 0x8c2a2e][Math.round(h * 3) % 3]);
    batch.quad(F(-0.36, 1.6), F(0.36, 1.6), F(0.36, 1.8), F(-0.36, 1.8), 0xf3f1ec);
    // Motos (agente "motos"): en tres de cada cuatro kioscos, de 1 a 3 sobre la vereda a 1,1 m del
    // cordón, a un costado de la heladera, de culata a la calle y en diagonal (las de los clientes y el
    // delivery). Sólo los lugares: world.js las arma con motos.js `parkedMotos` y les da choque.
    const seed = Math.abs(Math.round(fx * 13.1) * 7919 + Math.round(fz * 7.7) * 104729);
    if (seed % 4) {
      const n = 1 + (seed % 3),
        dir = Math.floor(seed / 8) % 2 ? 1 : -1;
      for (let k = 0; k < n; k++) {
        const u = dir * (1.4 + k * 1.05),
          mo = r[4] / 2 + 1.1;
        if (t + u < 2 || t + u > Math.hypot(r[2] - r[0], r[3] - r[1]) - 2) break;
        const mx = r[0] + ux * (t + u) - uz * side * mo,
          mz = r[1] + uz * (t + u) + ux * side * mo;
        placed.motos.push({ P: [mx, height(mx, mz) + 0.1, mz], fx: ux * 0.5 * dir - nx * 0.87, fz: uz * 0.5 * dir - nz * 0.87, seed: seed + k });
      }
    }
  }
  return placed;
}

// Punto adentro de un anillo [[x, z]] (par-impar).
function within(ring, x, z) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [p, q] = ring[j];
    if (b > z !== q > z && x < ((p - a) * (z - b)) / (q - b) + a) c = !c;
  }
  return c;
}

/**
 * Barrios cerrados y countries. OSM no trae el paredón (barrier=wall no llega a las teselas de
 * OpenMapTiles), pero casi todos están dibujados como landuse=residential, y adentro sus calles son
 * de acceso privado (r.private): un anillo de landuse residential con al menos 4 tramos privados y el
 * doble de privados que públicos (minor y service con el punto medio adentro) es un barrio cerrado.
 * rings: los anillos de landuse residential de la tesela; inside(x, z): si el punto es de esta tesela
 * (cada tesela pone el paredón de su parte: el anillo llega recortado con un margen).
 * Devuelve { rings: [{ ring, box }] (todos, para marcar las casas de adentro: house.gated),
 * pieces: [{ a: [x, z], b: [x, z], nx, nz, seed }] } con los tramos del paredón de a 4 m como mucho,
 * del anillo de afuera (un barrio dibujado adentro de otro no lleva paredón propio), con la normal
 * (nx, nz) hacia adentro. Donde el anillo cruza una calle queda la abertura (la entrada, con la garita
 * de gatehouses); donde va por el eje de una calle pública paralela, se corre hacia adentro hasta
 * detrás de la vereda, y si la calle paralela es privada (la de ronda), hacia afuera de ella.
 */
export function gated({ rings, roads, inside, skip = () => false }) {
  const found = [];
  for (const ring of rings) {
    if (ring.length < 4) continue;
    let A = 0;
    for (let k = 0; k < ring.length; k++) {
      const [x0, z0] = ring[k],
        [x1, z1] = ring[(k + 1) % ring.length];
      A += x0 * z1 - x1 * z0;
    }
    // Exterior (en las teselas va en sentido horario con z hacia el sur: área positiva) de 3 ha o más;
    // el resto del tamaño se decide abajo, con las calles contadas.
    if (A / 2 < 30000) continue;
    const xs = ring.map((q) => q[0]),
      zs = ring.map((q) => q[1]),
      box = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    let priv = 0,
      pub = 0,
      odd = 0;
    for (const r of roads) {
      if (r[5] !== "minor" && r[5] !== "service") continue;
      const mx = (r[0] + r[2]) / 2,
        mz = (r[1] + r[3]) / 2;
      if (mx < box[0] || mx > box[1] || mz < box[2] || mz > box[3] || !within(ring, mx, mz)) continue;
      if (r.private) priv++;
      else pub++;
      if (r.private && skip(mx, mz)) odd++;
    }
    // skip: barrios populares del RENABAP (villa.js). Hay villas y asentamientos del conurbano con los
    // pasillos cargados como acceso privado (en Pilar, captura t5/paredon: salía como country).
    // Tamaño: 8 ha o más, o de 3 a 8 ha con una red privada densa (20 tramos o más). Con 0,5 ha entraban
    // manzanas con un pasaje privado (Caballito, 4 ha, junto a las vías); en Nordelta hay barrios de 4 a
    // 6 ha con 30 a 67 tramos privados que sí son cerrados (survey/cerrados.mjs). Un barrio partido por
    // el borde de la tesela puede quedar con un pedazo chico en la de al lado, sin paredón ahí.
    const big = A / 2 >= 80000 || priv >= 20;
    if (big && priv >= 4 && priv >= 2 * pub && odd < priv * 0.2) found.push({ ring, box, area: A / 2 });
  }
  const pieces = [];
  // Dos barrios pegados comparten el lado: un solo paredón (en Nordelta, 18 barrios en una tesela,
  // salía doble y titilando). Puntos medios en una grilla de 2 m.
  const grid = new Map(),
    key = (x, z) => Math.round(x / 2) + "," + Math.round(z / 2);
  const taken = (x, z) => {
    const i = Math.round(x / 2),
      j = Math.round(z / 2);
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++) if (grid.get(i + u + "," + (j + v))?.some(([a, b]) => Math.hypot(a - x, b - z) < 1.6)) return true;
    return false;
  };
  for (const g of found) {
    const v = g.ring;
    // Adentro de otro más grande: sin paredón propio. Se prueba un punto 1 m hacia adentro del primer lado.
    {
      const [x0, z0] = v[0],
        [x1, z1] = v[1],
        L = Math.hypot(x1 - x0, z1 - z0) || 1,
        px = (x0 + x1) / 2 - (z1 - z0) / L,
        pz = (z0 + z1) / 2 + (x1 - x0) / L;
      if (found.some((o) => o !== g && o.area > g.area && px >= o.box[0] && px <= o.box[1] && pz >= o.box[2] && pz <= o.box[3] && within(o.ring, px, pz)))
        continue;
    }
    const seed = seedOf(v[0][0], v[0][1]);
    const near = roads.filter(
      (r) => r[5] !== "path" && !r.bridge && Math.max(r[0], r[2]) > g.box[0] - 30 && Math.min(r[0], r[2]) < g.box[1] + 30 && Math.max(r[1], r[3]) > g.box[2] - 30 && Math.min(r[1], r[3]) < g.box[3] + 30,
    );
    for (let k = 0; k + 1 < v.length; k++) {
      const [x0, z0] = v[k],
        [x1, z1] = v[k + 1],
        L = Math.hypot(x1 - x0, z1 - z0);
      if (L < 0.5) continue;
      const ux = (x1 - x0) / L,
        uz = (z1 - z0) / L,
        nx = -uz,
        nz = ux,
        n = Math.ceil(L / 4);
      for (let q = 0; q < n; q++) {
        const ax = x0 + (ux * L * q) / n,
          az = z0 + (uz * L * q) / n,
          bx = x0 + (ux * L * (q + 1)) / n,
          bz = z0 + (uz * L * (q + 1)) / n,
          mx = (ax + bx) / 2,
          mz = (az + bz) / 2;
        if (!inside(mx, mz)) continue;
        let gap = false,
          out = 0,
          inn = 0;
        for (const r of near) {
          const RL = Math.hypot(r[2] - r[0], r[3] - r[1]);
          if (RL < 0.5) continue;
          const rx = (r[2] - r[0]) / RL,
            rz = (r[3] - r[1]) / RL,
            t = Math.max(0, Math.min(RL, (mx - r[0]) * rx + (mz - r[1]) * rz)),
            cx = r[0] + rx * t,
            cz = r[1] + rz * t,
            d = Math.hypot(mx - cx, mz - cz),
            half = r[4] / 2;
          if (d > half + 4.5) continue;
          // Una calle que cruza el anillo: abertura.
          if (Math.abs(ux * rx + uz * rz) < 0.8) {
            if (d < half + 2) gap = true;
            continue;
          }
          // Paralela: s es dónde queda el paredón respecto del eje, positivo hacia adentro.
          const s = (mx - cx) * nx + (mz - cz) * nz;
          if (r.private) inn = Math.min(inn, -(half + 1.5) - s);
          else out = Math.max(out, half + 3.3 - s);
        }
        if (gap) continue;
        const shift = out > 0 ? out : inn,
          px = mx + nx * shift,
          pz = mz + nz * shift;
        if (taken(px, pz)) continue;
        const k = key(px, pz);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push([px, pz]);
        pieces.push({ a: [ax + nx * shift, az + nz * shift], b: [bx + nx * shift, bz + nz * shift], nx, nz, seed });
      }
    }
  }
  return { rings: found.map(({ ring, box }) => ({ ring, box })), pieces };
}
/**
 * Puesto de diarios (OSM shop=newsagent, poi "newsagent"): en Buenos Aires son casillas de chapa
 * verde oscuro sobre la vereda, del lado del cordón, de unos 2,4 × 1,2 m y 2,3 m de alto, con las
 * dos hojas del frente abiertas hacia los costados, las revistas colgadas en el frente y el techo que
 * vuela. points = [{ x, z }]; se pone en la calle más cercana (sólo si es de 9 m o más: en una calle
 * angosta el punto es un local con vidriera, no un puesto), a 1 m del cordón, con el frente hacia la
 * vereda. Devuelve [[x, z]] de cada puesto. Sin choques, como la heladera.
 */
export function newsstands({ points, roads, height, batch }) {
  const placed = [];
  for (const { x, z } of points) {
    let best = null;
    for (const r of roads) {
      if (r.bridge || r.ramp || !["minor", "tertiary", "secondary", "primary"].includes(r[5]) || r.private) continue;
      const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
      if (L < 6) continue;
      const ux = (r[2] - r[0]) / L,
        uz = (r[3] - r[1]) / L,
        t = (x - r[0]) * ux + (z - r[1]) * uz;
      if (t < 3 || t > L - 3) continue;
      const d = (x - r[0]) * -uz + (z - r[1]) * ux;
      if (Math.abs(d) > r[4] / 2 + 18) continue;
      if (!best || Math.abs(d) < Math.abs(best.d)) best = { r, ux, uz, t, d };
    }
    if (!best || best.r[4] < 9) continue;
    const { r, ux, uz, t, d } = best,
      side = Math.sign(d) || 1,
      o = r[4] / 2 + 1.05,
      cx = r[0] + ux * t - uz * side * o,
      cz = r[1] + uz * t + ux * side * o;
    if (placed.some(([px, pz]) => Math.hypot(px - cx, pz - cz) < 10)) continue;
    placed.push([cx, cz]);
    const angle = Math.atan2(uz, ux),
      y = height(cx, cz) + 0.12,
      green = 0x24432f;
    // Casilla, zócalo y techo que vuela (box: medidas a la mitad, a lo largo de la calle en x).
    box(batch, cx, y, cz, 1.2, 0.25, 0.6, angle, 0x2b2d2c);
    box(batch, cx, y + 0.25, cz, 1.2, 2.0, 0.6, angle, green, 0x1d3626);
    box(batch, cx, y + 2.25, cz, 1.4, 0.1, 0.8, angle, 0x1f3828, 0x2d5139);
    // Frente hacia la vereda (lejos del cordón): normal (nx, nz).
    const nx = -uz * side,
      nz = ux * side,
      F = (u, h, out = 0.605) => [cx + ux * u + nx * out, y + h, cz + uz * u + nz * out];
    // Revistas colgadas en tres filas y los diarios abajo.
    const colors = [0xd8402f, 0xf0d24a, 0x3a6fb5, 0xeeeeea, 0x8a3c8c, 0x2f9a5a, 0xe98a2c];
    let k = Math.abs(Math.round(cx * 3.1 + cz * 1.7));
    for (const [h0, h1] of [[1.55, 1.95], [1.1, 1.5], [0.65, 1.05]])
      for (let u = -1.05; u < 1.0; u += 0.35, k++) batch.quad(F(u, h0), F(u + 0.3, h0), F(u + 0.3, h1), F(u, h1), colors[k % colors.length]);
    batch.quad(F(-1.1, 0.35), F(1.1, 0.35), F(1.1, 0.6), F(-1.1, 0.6), 0xe6e2d6);
    // Las dos hojas abiertas, a 45° hacia afuera, con revistas del lado de la vereda.
    for (const e of [-1, 1]) {
      const hx = cx + ux * e * 1.2 + nx * 0.6,
        hz = cz + uz * e * 1.2 + nz * 0.6,
        tipx = hx + (ux * e + nx) * 0.64,
        tipz = hz + (uz * e + nz) * 0.64;
      batch.quad([hx, y + 0.3, hz], [tipx, y + 0.3, tipz], [tipx, y + 2.15, tipz], [hx, y + 2.15, hz], green);
      for (const [h0, h1] of [[1.5, 1.95], [0.95, 1.4]]) {
        const a = 0.18,
          b = 0.78,
          P = (f, h) => [hx + (tipx - hx) * f + nx * 0.02, y + h, hz + (tipz - hz) * f + nz * 0.02];
        batch.quad(P(a, h0), P(b, h0), P(b, h1), P(a, h1), colors[k++ % colors.length]);
      }
    }
  }
  return placed;
}
/** Si (x, z) cae adentro de alguno de los barrios cerrados de gated().rings. */
export function gatedAt(rings, x, z) {
  return !!rings?.some(({ ring, box }) => x >= box[0] && x <= box[1] && z >= box[2] && z <= box[3] && within(ring, x, z));
}
