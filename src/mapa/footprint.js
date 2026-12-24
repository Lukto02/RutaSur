// Huellas de edificios contra las calles (district.worker.js). Un tramo de calle es
// [ax, az, bx, bz, hw]: el eje y el medio ancho de calzada más vereda.
// Distancia con signo de p al eje del tramo s (positiva a la izquierda) y su posición a lo largo.
export function along(s, x, z) {
  const L = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1,
    ux = (s[2] - s[0]) / L,
    uz = (s[3] - s[1]) / L;
  return { t: (x - s[0]) * ux + (z - s[1]) * uz, d: (x - s[0]) * -uz + (z - s[1]) * ux, L, nx: -uz, nz: ux };
}
const inside = (s, x, z) => {
  const a = along(s, x, z);
  return a.t > -0.5 && a.t < a.L + 0.5 && Math.abs(a.d) < s[4];
};
const area = (ring) => {
  let A = 0;
  for (let k = 0; k < ring.length; k++) {
    const a = ring[k],
      b = ring[(k + 1) % ring.length];
    A += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(A) / 2;
};
/**
 * Saca de una huella el lote [cx, cz, cos, sen, medio frente, medio fondo] (frente hacia +z local). Se corta entera por la
 * línea del lote que más edificio deje: al costado, del otro lado o por el fondo (`frente`: también por adelante). null si no
 * queda nada que valga.
 */
export function sinLote(ring, [cx, cz, c, s, hw, hd], frente = false) {
  const loc = ring.map(([x, z]) => [(x - cx) * c + (z - cz) * s, (z - cz) * c - (x - cx) * s]);
  const corte = (f) => {
    const out = [];
    for (let k = 0; k < loc.length; k++) {
      const a = loc[k],
        b = loc[(k + 1) % loc.length],
        fa = f(a),
        fb = f(b);
      if (fa >= 0) out.push(a);
      if (fa >= 0 !== fb >= 0) out.push([a[0] + ((b[0] - a[0]) * fa) / (fa - fb), a[1] + ((b[1] - a[1]) * fa) / (fa - fb)]);
    }
    return out;
  };
  // Lo que pisa: la huella recortada al rectángulo.
  let pisa = loc;
  for (const f of [(p) => p[0] + hw, (p) => hw - p[0], (p) => p[1] + hd, (p) => hd - p[1]]) {
    const antes = pisa;
    pisa = [];
    for (let k = 0; k < antes.length; k++) {
      const a = antes[k],
        b = antes[(k + 1) % antes.length],
        fa = f(a),
        fb = f(b);
      if (fa >= 0) pisa.push(a);
      if (fa >= 0 !== fb >= 0) pisa.push([a[0] + ((b[0] - a[0]) * fa) / (fa - fb), a[1] + ((b[1] - a[1]) * fa) / (fa - fb)]);
    }
    if (pisa.length < 3) return ring;
  }
  if (area(pisa) < 0.5) return ring;
  let best = null,
    A = Math.max(12, area(loc) * 0.2);
  for (const f of [(p) => p[0] - hw, (p) => -hw - p[0], (p) => -hd - p[1], ...(frente ? [(p) => p[1] - hd] : [])]) {
    const q = corte(f);
    if (q.length >= 3 && area(q) > A) (A = area(q)), (best = q);
  }
  return best && best.map(([u, v]) => [cx + u * c - v * s, cz + v * c + u * s]);
}
export function clipRing(ring, cx, cz, segs) {
  if (!segs.length) return ring;
  // Las caras que cruzan una calle se parten cada 2 m (si no, una esquina del edificio puede quedar
  // adentro con los dos vértices afuera).
  let out = [];
  for (let k = 0; k < ring.length; k++) {
    const a = ring[k],
      b = ring[(k + 1) % ring.length],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    out.push([a[0], a[1]]);
    let cross = false;
    for (let s = 0; s <= L && !cross; s += 1) {
      const x = a[0] + ((b[0] - a[0]) * s) / (L || 1),
        z = a[1] + ((b[1] - a[1]) * s) / (L || 1);
      cross = segs.some((g) => inside(g, x, z));
    }
    if (cross) for (let n = Math.ceil(L / 2), i = 1; i < n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  }
  let moved = false;
  for (const g of segs) {
    const c = along(g, cx, cz);
    // El centro del edificio sobre la calle (en el tramo): la huella está mal, no se dibuja.
    if (Math.abs(c.d) < g[4] && c.t > 0 && c.t < c.L) return null;
    const side = Math.sign(c.d) || 1;
    for (const p of out) {
      const a = along(g, p[0], p[1]);
      if (a.t < -0.5 || a.t > a.L + 0.5 || a.d * side >= g[4]) continue;
      const k = side * g[4] - a.d;
      p[0] += a.nx * k;
      p[1] += a.nz * k;
      moved = true;
    }
  }
  if (!moved) return ring;
  // Lo que queda, sin vértices repetidos; si quedó una lonja, nada.
  out = out.filter((p, i) => Math.hypot(p[0] - out[(i + 1) % out.length][0], p[1] - out[(i + 1) % out.length][1]) > 0.05);
  const before = area(ring);
  return out.length < 3 || area(out) < Math.max(12, before * 0.2) ? null : out;
}
