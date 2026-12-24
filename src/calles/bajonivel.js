// Pasos bajo nivel: la calzada baja en trinchera, pasa por debajo de la vía o de la calle y vuelve a subir.
// El recorrido, el ancho y lo hondo los calcula survey/osm-calles.py con la red entera ("bn" en public/osm/), porque el
// túnel de OSM suele ser sólo el pedazo tapado y las rampas llegan hasta la esquina siguiente, muchas veces en la
// tesela de al lado: así las dos teselas de un borde arman lo mismo.
//
// El terreno (World.height) queda a nivel: es la calle la que está hundida (`rise` negativo, rasante.js), así que las
// vías, las calles y las casas de arriba no se enteran, y el auto, el tránsito y el GPS siguen la altura de la calle
// como en un puente. Lo dibujado del suelo se recorta en las rampas (`recortar`).
const VISTO = 0.14; // m de hondo desde los que hay que abrir el suelo (se dibuja 16 cm bajo la calle)
export const LOSA = 0.6, // entre la calle de arriba y el cielorraso
  PARED = 0.14; // de la calzada a la cara del muro
const MURO = 0.2,
  BARANDA = 0.85;

const sobre = (p, x, z) => {
  // Punto más cercano de la polilínea: distancia, posición (índice con fracción) y dirección.
  let best = { d: Infinity };
  for (let k = 1; k < p.length; k++) {
    const dx = p[k][0] - p[k - 1][0],
      dz = p[k][1] - p[k - 1][1],
      l = dx * dx + dz * dz || 1e-9,
      t = Math.max(0, Math.min(1, ((x - p[k - 1][0]) * dx + (z - p[k - 1][1]) * dz) / l)),
      d = Math.hypot(p[k - 1][0] + dx * t - x, p[k - 1][1] + dz * t - z);
    if (d < best.d) best = { d, s: k - 1 + t, dx: dx / Math.sqrt(l), dz: dz / Math.sqrt(l) };
  }
  return best;
};
const caja = (b, x, z, m) => {
  if (!b.caja) {
    const xs = b.points.map((p) => p[0]),
      zs = b.points.map((p) => p[1]);
    b.caja = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  }
  return x > b.caja[0] - m && x < b.caja[1] + m && z > b.caja[2] - m && z < b.caja[3] + m;
};
const corre = (b, x, z, u, v, near) => {
  const mx = (x + u) / 2,
    mz = (z + v) / 2;
  if (!caja(b, mx, mz, near)) return null;
  const q = sobre(b.points, mx, mz),
    L = Math.hypot(u - x, v - z) || 1;
  return q.d < near && Math.abs((u - x) * q.dx + (v - z) * q.dz) / L > 0.9 ? q : null;
};

/** Los pedazos de un túnel del mapa base que se dibujan ([] si ninguno: los largos y los que no tienen lugar). */
export function admitidos(path, bajos) {
  const out = [];
  let seguido = null;
  for (let k = 1; k < path.length; k++) {
    if (bajos.some((b) => corre(b, ...path[k - 1], ...path[k], 3))) {
      if (!seguido) out.push((seguido = [path[k - 1]]));
      seguido.push(path[k]);
    } else seguido = null;
  }
  return out;
}

/** Vértices donde empieza cada rampa y en las dos bocas, así el resto de la calle sigue siendo una calle común. */
export function partir(path, bajos) {
  for (const b of bajos) {
    if (!b.hondo) continue;
    for (const [n, p] of b.cortes) {
      if (!path.some((q) => caja(b, q[0], q[1], 150))) break;
      for (let k = 1; k < path.length; k++) {
        const [x, z] = path[k - 1],
          [u, v] = path[k],
          L = Math.hypot(u - x, v - z);
        if (L < 3) continue;
        const t = ((p[0] - x) * (u - x) + (p[1] - z) * (v - z)) / L,
          d = Math.abs((p[0] - x) * (v - z) - (p[1] - z) * (u - x)) / L;
        if (t < 1.5 || t > L - 1.5 || d > 1.5) continue;
        const q = b.points[Math.max(0, n - 1)],
          w = b.points[Math.min(b.points.length - 1, n + 1)],
          l = Math.hypot(w[0] - q[0], w[1] - q[1]) || 1;
        if (Math.abs((w[0] - q[0]) * (u - x) + (w[1] - q[1]) * (v - z)) / l / L < 0.9) continue;
        path = [...path.slice(0, k), [x + ((u - x) * t) / L, z + ((v - z) * t) / L], ...path.slice(k)];
        break;
      }
    }
  }
  return path;
}

/**
 * Después de graduar: r.foso = { h: hondura cada ~1 m, tapa, ancho } en los tramos hundidos. r.start y r.end dejan de ser
 * cero para que veredas, cercos, pozos y el tránsito los traten como lo que son: calzadas a otra altura.
 */
export function marcar(roads, bajos) {
  const hondos = bajos.filter((b) => b.hondo);
  if (!hondos.length) return 0;
  let n = 0;
  for (const r of roads) {
    if (r.bridge) continue;
    for (const b of hondos) {
      if (!corre(b, r[0], r[1], r[2], r[3], 1.3)) continue;
      const L = Math.hypot(r[2] - r[0], r[3] - r[1]),
        m = Math.max(1, Math.ceil(L)),
        h = r.foso?.h ?? new Float32Array(m + 1);
      let peor = 0,
        lejos = 0;
      for (let k = 0; k <= m; k++) {
        const q = sobre(b.points, r[0] + ((r[2] - r[0]) * k) / m, r[1] + ((r[3] - r[1]) * k) / m),
          i = Math.min(b.h.length - 2, Math.floor(q.s)),
          y = q.d < 2.5 ? b.h[i] + (b.h[i + 1] - b.h[i]) * (q.s - i) : 0;
        lejos = Math.max(lejos, q.d < 2.5 || q.s < 0.01 || q.s > b.points.length - 1.01 ? 0 : q.d);
        h[k] = Math.max(h[k], y);
        peor = Math.max(peor, y);
      }
      if (peor < 0.02 || lejos) continue;
      const medio = sobre(b.points, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2).s;
      r.foso = { h, ancho: Math.min(r.foso?.ancho ?? 99, b.ancho), tapa: r.foso?.tapa || (medio > b.bocas[0] - 1e-3 && medio < b.bocas[1] + 1e-3), peor: Math.max(peor, r.foso?.peor || 0) };
      r.lengthM ??= L;
      r.start ||= -1e-6;
      r.end ||= -1e-6;
      r.dirt = false;
      n++;
    }
  }
  return n;
}

/** Hondura (m, positiva) a t metros del comienzo. */
export function hondura(r, t) {
  const { h } = r.foso,
    k = Math.max(0, Math.min(h.length - 1, (t / (r.lengthM || 1)) * (h.length - 1))),
    i = Math.min(h.length - 2, Math.floor(k));
  return h[i] + (h[i + 1] - h[i]) * (k - i);
}

/** El ancho de la trinchera, y el de la calle que corre pegada a ella (la colectora del sapito, de una sola mano). */
export function angostar(roads) {
  const fosos = roads.filter((r) => r.foso);
  for (const f of fosos) f[4] = Math.min(f[4], f.foso.ancho);
  for (const f of fosos) {
    if (f.foso.tapa) continue;
    const L = f.lengthM,
      ux = (f[2] - f[0]) / L,
      uz = (f[3] - f[1]) / L;
    for (const r of roads) {
      if (r.foso || r.bridge || r[6] > f[7] + 14 || r[7] < f[6] - 14 || r[8] > f[9] + 14 || r[9] < f[8] - 14) continue;
      const l = Math.hypot(r[2] - r[0], r[3] - r[1]);
      if (l < 4 || Math.abs((r[2] - r[0]) * ux + (r[3] - r[1]) * uz) / l < 0.8) continue;
      let cerca = Infinity,
        lado = 0;
      for (let k = 0; k <= 8; k++) {
        const x = r[0] + ((r[2] - r[0]) * k) / 8 - f[0],
          z = r[1] + ((r[3] - r[1]) * k) / 8 - f[1],
          t = x * ux + z * uz,
          o = -x * uz + z * ux;
        if (t < 0 || t > L || hondura(f, t) < 0.3) continue;
        if (Math.abs(o) < cerca) [cerca, lado] = [Math.abs(o), o];
      }
      if (cerca > 14) continue;
      const libre = 2 * (cerca - f[4] / 2 - PARED - MURO - 0.1);
      if (libre < r[4]) r[4] = Math.max(2.8, libre);
      // De ese lado está la baranda: sin vereda (facesHighway, world.js).
      if (cerca - f[4] / 2 - r[4] / 2 < 6) (r.facing ||= [])[Math.sign(lado) * Math.sign((r[2] - r[0]) * ux + (r[3] - r[1]) * uz) > 0 ? 0 : 1] = true;
    }
  }
}

const HORMIGON = 0x9b978e,
  CLARO = 0xb5b1a7,
  OSCURO = 0x6f6c66;
/**
 * Muros, baranda, cielorraso y frentes del trozo a..b de un tramo hundido. pt(t, o, h): como en pave, h sobre la calzada.
 * hueco: recibe los cuadriláteros [x, z] × 4 del suelo que hay que abrir. defensas: donde se anota lo que choca.
 */
export function trinchera(r, a, b, pt, solid, defensas, hueco) {
  const w = r[4] / 2 + PARED,
    da = hondura(r, a),
    db = hondura(r, b);
  if (Math.max(da, db) < VISTO) return;
  const cara = (o, a0, a1, b0, b1, col) => solid.quad(pt(a, o, a0), pt(b, o, b0), pt(b, o, b1), pt(a, o, a1), col),
    piso = (o, e, ya, yb, col) => solid.quad(pt(a, o, ya), pt(b, o, yb), pt(b, e, yb), pt(a, e, ya), col);
  const tapa = r.foso.tapa,
    // Sobre el cordón de la rampa que recién empieza no hay baranda: crece con lo hondo.
    alto = (d) => (tapa ? -LOSA : BARANDA * Math.min(1, Math.max(0, (d - 0.15) / 0.5)));
  for (const s of [-1, 1]) {
    piso(s * (r[4] / 2 - 0.02), s * w, 0.12, 0.12, CLARO);
    cara(s * (r[4] / 2 - 0.02), -0.05, 0.12, -0.05, 0.12, OSCURO);
    cara(s * w, 0, da + alto(da), 0, db + alto(db), HORMIGON);
    if (!tapa) {
      piso(s * w, s * (w + MURO), da + alto(da), db + alto(db), CLARO);
      cara(s * (w + MURO), da - 0.3, da + alto(da), db - 0.3, db + alto(db), HORMIGON);
    }
    const p = pt(a, s * (w + MURO / 2), 0),
      q = pt(b, s * (w + MURO / 2), 0);
    defensas.add(p[0], p[2], q[0], q[2], MURO / 2, (p[1] + q[1]) / 2);
    if (!tapa && (da + db) / 2 > 0.6) defensas.add(p[0], p[2], q[0], q[2], MURO / 2, (p[1] + q[1] + da + db) / 2);
  }
  if (tapa) {
    // Cielorraso, y los tubos de luz a los costados.
    solid.quad(pt(a, -w, da - LOSA), pt(a, w, da - LOSA), pt(b, w, db - LOSA), pt(b, -w, db - LOSA), OSCURO);
    for (const s of [-1, 1]) piso(s * (w - 0.35), s * (w - 0.2), da - LOSA - 0.04, db - LOSA - 0.04, 0xfff3d6);
  } else hueco.push([pt(a, -w - 0.08, 0), pt(b, -w - 0.08, 0), pt(b, w + 0.08, 0), pt(a, w + 0.08, 0)].map((p) => [p[0], p[2]]));
}
/** El frente de una boca, en la punta t de un tramo tapado: viga con la franja de altura máxima y baranda arriba. */
export function boca(r, t, pt, solid, defensas) {
  const w = r[4] / 2 + PARED + MURO,
    d = hondura(r, t),
    afuera = t < r.lengthM / 2 ? -1 : 1,
    q = (y0, y1, dt, col) => solid.quad(pt(t + dt, -w, y0), pt(t + dt, w, y0), pt(t + dt, w, y1), pt(t + dt, -w, y1), col);
  q(d - LOSA - 0.15, d + BARANDA, 0, HORMIGON);
  q(d + 0.1, d + BARANDA, -afuera * MURO, HORMIGON);
  solid.quad(pt(t, -w, d + BARANDA), pt(t, w, d + BARANDA), pt(t - afuera * MURO, w, d + BARANDA), pt(t - afuera * MURO, -w, d + BARANDA), CLARO);
  // Chebrón amarillo y negro.
  const n = Math.max(4, Math.round((w * 2) / 0.6)),
    y0 = d - LOSA - 0.12,
    y1 = d - LOSA + 0.23;
  for (let k = 0; k < n; k++) {
    const o0 = -w + (2 * w * k) / n,
      o1 = -w + (2 * w * (k + 1)) / n;
    solid.quad(pt(t + afuera * 0.03, o0, y0), pt(t + afuera * 0.03, o1, y0), pt(t + afuera * 0.03, o1, y1), pt(t + afuera * 0.03, o0, y1), k % 2 ? 0x26241f : 0xe0b330);
  }
  const p = pt(t - (afuera * MURO) / 2, -w, d),
    e = pt(t - (afuera * MURO) / 2, w, d);
  defensas.add(p[0], p[2], e[0], e[2], MURO / 2, (p[1] + e[1]) / 2);
}

// ---- Abrir el suelo dibujado ----
// Lo que queda de un triángulo (polígono [x, z, pesos...]) afuera de un convexo: por cada lado, el pedazo de afuera sale entero.
function afueraDe(poligono, convexo) {
  let adentro = poligono;
  const out = [];
  for (let k = 0; k < convexo.length && adentro.length > 2; k++) {
    const [ax, az] = convexo[k],
      [bx, bz] = convexo[(k + 1) % convexo.length],
      lado = (p) => (bx - ax) * (p[1] - az) - (bz - az) * (p[0] - ax);
    const si = [],
      no = [];
    for (let i = 0; i < adentro.length; i++) {
      const p = adentro[i],
        q = adentro[(i + 1) % adentro.length],
        u = lado(p),
        v = lado(q);
      (u >= 0 ? si : no).push(p);
      if (u >= 0 !== v >= 0) {
        const t = u / (u - v),
          m = p.map((c, n) => c + (q[n] - c) * t);
        si.push(m);
        no.push(m);
      }
    }
    if (no.length > 2) out.push(no);
    adentro = si;
  }
  return adentro.length > 2 ? out : null; // null: no se tocan
}
const areaDe = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
export class Huecos {
  lista = [];
  push(q) {
    if (Math.abs(areaDe(q)) < 0.02) return;
    if (areaDe(q) < 0) q.reverse();
    const xs = q.map((p) => p[0]),
      zs = q.map((p) => p[1]);
    this.lista.push({ q, caja: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] });
  }
  /** Pedazos (cada vértice: [x, z, peso a, b, c]) que quedan de un triángulo, o null si ninguno lo toca. */
  resta(a, b, c) {
    const x0 = Math.min(a[0], b[0], c[0]), x1 = Math.max(a[0], b[0], c[0]), z0 = Math.min(a[1], b[1], c[1]), z1 = Math.max(a[1], b[1], c[1]);
    const g = (this.total ??= this.lista.reduce((s, h) => [Math.min(s[0], h.caja[0]), Math.max(s[1], h.caja[1]), Math.min(s[2], h.caja[2]), Math.max(s[3], h.caja[3])], [Infinity, -Infinity, Infinity, -Infinity]));
    if (x0 > g[1] || x1 < g[0] || z0 > g[3] || z1 < g[2]) return null;
    let quedan = null;
    for (const h of this.lista) {
      if (x0 > h.caja[1] || x1 < h.caja[0] || z0 > h.caja[3] || z1 < h.caja[2]) continue;
      const antes = quedan || [[[a[0], a[1], 1, 0, 0], [b[0], b[1], 0, 1, 0], [c[0], c[1], 0, 0, 1]]],
        luego = [];
      let toca = false;
      for (const p of antes) {
        const r = afueraDe(p, h.q);
        if (r) {
          toca = true;
          luego.push(...r);
        } else luego.push(p);
      }
      if (toca) quedan = luego;
    }
    return quedan;
  }
  /** Una malla con índice: atributos { nombre: [datos, n] }. Devuelve { index, atributos } con los vértices nuevos al final, o null. */
  malla(index, atributos) {
    if (!this.lista.length) return null;
    const pos = atributos.position[0],
      out = [],
      extra = Object.fromEntries(Object.keys(atributos).map((k) => [k, []]));
    let n = pos.length / 3,
      toco = false;
    for (let k = 0; k < index.length; k += 3) {
      const t = [index[k], index[k + 1], index[k + 2]],
        r = this.resta(...t.map((i) => [pos[i * 3], pos[i * 3 + 2]]));
      if (!r) {
        out.push(...t);
        continue;
      }
      toco = true;
      for (const p of r) {
        for (const v of p)
          for (const [k, [d, m]] of Object.entries(atributos)) for (let c = 0; c < m; c++) extra[k].push(d[t[0] * m + c] * v[2] + d[t[1] * m + c] * v[3] + d[t[2] * m + c] * v[4]);
        for (let i = 2; i < p.length; i++) out.push(n, n + i - 1, n + i);
        n += p.length;
      }
    }
    if (!toco) return null;
    return { index: Uint32Array.from(out), atributos: Object.fromEntries(Object.entries(atributos).map(([k, [d, m]]) => { const a = new Float32Array(d.length + extra[k].length); a.set(d); a.set(extra[k], d.length); return [k, [a, m]]; })) };
  }
  /** Un lote de triángulos sueltos (Batch de world.js, con sus partes). */
  lote(batch) {
    if (!this.lista.length) return;
    for (const b of batch.parts?.values() ?? [batch]) {
      const sale = { pos: [], col: [], uv: [] },
        conUv = b.uv.length === (b.pos.length / 3) * 2;
      let toco = false;
      for (let k = 0; k < b.pos.length; k += 9) {
        const r = this.resta([b.pos[k], b.pos[k + 2]], [b.pos[k + 3], b.pos[k + 5]], [b.pos[k + 6], b.pos[k + 8]]);
        if (!r) continue;
        toco = true;
        const i = k / 3;
        for (const p of r)
          for (let j = 2; j < p.length; j++)
            for (const v of [p[0], p[j - 1], p[j]])
              for (const [d, m, o] of [[b.pos, 3, sale.pos], [b.col, 3, sale.col], ...(conUv ? [[b.uv, 2, sale.uv]] : [])]) for (let c = 0; c < m; c++) o.push(d[i * m + c] * v[2] + d[(i + 1) * m + c] * v[3] + d[(i + 2) * m + c] * v[4]);
        // El original, a un punto (no se corren los demás).
        for (let c = 3; c < 9; c++) b.pos[k + c] = b.pos[k + (c % 3)];
      }
      if (toco) for (const k of ["pos", "col", "uv"]) if (k !== "uv" || conUv) for (const v of sale[k]) b[k].push(v);
    }
  }
}
