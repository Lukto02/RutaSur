// Muros de contención en las calles con desnivel de la ciudad: donde el suelo sube (o baja) de golpe pasada la vereda y no hay edificio,
// antes quedaba un talud de pasto de 45° en plena cuadra. Sale del relieve ya armado, así que vale para cualquier ciudad. Sin three ni
// document (contencion.test.js). Lo dibuja suburb.js, celda por celda.
export const FRENTE = 5.1, // m del cordón a la cara del muro: justo donde el relieve deja de ir a nivel (VEREDA, relieve.js)
  PASO = 3,
  MINIMO = 1.2,
  MAXIMO = 4.5;

/**
 * Tramos de muro a los dos lados de `roads` ([x1, z1, x2, z2, ancho, clase]). `libre(x, z)`: ahí puede ir (ni casa, ni calle, ni agua).
 * `calle(x, z)`: hay calzada; con otra calle arriba queda el talud, porque desde ella el relleno se veía como una losa (Ushuaia).
 * Devuelve [{ p: [x, z], q: [x, z], n: [nx, nz] hacia afuera de la calle, y: [y0, y1] al pie, alto: [h0, h1], fondo: [f0, f1], ys: suelo
 * del fondo, baja }]; `baja`: el terreno cae y va un antepecho. Generador: una pausa por calle.
 */
export function* contencion(roads, height, libre, urbana, calle = () => false) {
  const out = [];
  for (const r of roads) {
    yield;
    const dx = r[2] - r[0],
      dz = r[3] - r[1],
      L = Math.hypot(dx, dz);
    if (L < PASO || !urbana(r)) continue;
    const n = Math.max(1, Math.round(L / PASO)),
      D = r[4] / 2 + FRENTE;
    for (const s of [-1, 1]) {
      const nx = (-dz / L) * s,
        nz = (dx / L) * s;
      // El punto a t metros del principio, o null si ahí no va muro.
      const en = (t) => {
        const x = r[0] + (dx * t) / L + nx * D,
          z = r[1] + (dz * t) / L + nz * D;
        // Primero el desnivel: casi toda la ciudad es llana y ahí no hace falta preguntar qué hay (Jujuy, 4 s de carga).
        const y = height(x, z),
          h = [];
        let hay = false,
          mayor = 0;
        for (const k of [2, 4, 6]) mayor = Math.max(mayor, Math.abs((h[k] = height(x + nx * k, z + nz * k)) - y));
        if (mayor < 0.6) return null; // el muro más chico tiene 1,2 m
        for (let k = 1; k <= 6; k++) {
          h[k] ??= height(x + nx * k, z + nz * k);
          if (h[k] - y > k * 0.65 || y - h[k] > k * 0.45) hay = true;
        }
        return hay && libre(x, z) && libre(x + nx * 1.5, z + nz * 1.5) ? estaca(x, z, nx, nz, height, libre, calle, y, h) : null;
      };
      const tramo = (a, b) => out.push({ p: [a.x, a.z], q: [b.x, b.z], n: [nx, nz], y: [a.y, b.y], alto: [a.alto, b.alto], fondo: [a.fondo, b.fondo], ys: [a.ys, b.ys], baja: a.baja });
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const t = (L * i) / n,
          e = en(t);
        if (prev && e && prev.baja === e.baja) tramo(prev, e);
        else if (i && !prev !== !e) {
          // Punta: hasta donde llegue (la pared de la casa de al lado). Cortado en la última estaca quedaba una cuña de tierra a la vista.
          const paso = L / n,
            dir = e ? -1 : 1,
            t0 = e ? t : t - paso;
          let fin = null;
          for (let k = 0.3; k < paso; k += 0.3) {
            const q = en(t0 + dir * k);
            if (!q || q.baja !== (e || prev).baja) break;
            fin = q;
          }
          if (fin) e ? tramo(fin, e) : tramo(prev, fin);
        }
        prev = e;
      }
    }
  }
  return unir(out);
}

/** Junta los tramos seguidos de la misma recta mientras el pie, el alto y el fondo cambien parejo: en Jujuy eran 7.600 de 3 m. */
function unir(ms) {
  const out = [];
  for (const m of ms) {
    const u = out.at(-1);
    if (u && u.baja === m.baja && u.n[0] === m.n[0] && u.n[1] === m.n[1] && u.q[0] === m.p[0] && u.q[1] === m.p[1]) {
      const L0 = Math.hypot(u.q[0] - u.p[0], u.q[1] - u.p[1]),
        t = L0 / (L0 + Math.hypot(m.q[0] - m.p[0], m.q[1] - m.p[1]));
      const derecho = (k, tol) => Math.abs(u[k][0] + (m[k][1] - u[k][0]) * t - u[k][1]) < tol;
      if (L0 < 24 && derecho("y", 0.12) && derecho("alto", 0.35) && derecho("fondo", 0.7)) {
        Object.assign(u, { q: m.q, y: [u.y[0], m.y[1]], alto: [u.alto[0], m.alto[1]], fondo: [u.fondo[0], m.fondo[1]], ys: [u.ys[0], m.ys[1]] });
        continue;
      }
    }
    out.push(m);
  }
  return out;
}

function estaca(x, z, nx, nz, height, libre, calle, y, hs) {
  let top = y,
    low = y;
  for (let k = 1; k <= 6; k++) {
    if (!libre(x + nx * k, z + nz * k)) break;
    const h = hs[k];
    // Sólo lo empinado: un terreno que sube de a poco no lleva muro.
    if (h - y > k * 0.65) top = Math.max(top, h);
    if (y - h > k * 0.45) low = Math.min(low, h);
  }
  if (top - y >= MINIMO) {
    const alto = Math.min(MAXIMO, top - y);
    let fondo = 0.3;
    while (fondo < 7 && height(x + nx * fondo, z + nz * fondo) < y + alto - 0.05) fondo += 0.3;
    // Un talud tendido queda como talud: con muro, el relleno tapaba el cantero de la costanera de Ushuaia como una losa.
    if (fondo > alto * 1.6 + 0.4) return null;
    for (let k = 1; k <= 10; k += 1.5) if (calle(x + nx * (fondo + k), z + nz * (fondo + k))) return null;
    return { x, z, y, alto, fondo, ys: Math.max(y + alto - 0.05, Math.min(y + alto + 0.3, height(x + nx * fondo, z + nz * fondo))), baja: false };
  }
  if (y - low >= 1.4) return { x, z, y, alto: 0.95, fondo: 0.2, ys: y + 0.95, baja: true };
  return null;
}

/** Las caras de un tramo: [[cuatro puntas], qué] con qué = "cara", "tapa" (el relleno de atrás, un contrapiso) o "remate". */
export function caras(m) {
  const { p, q, n, y, alto } = m,
    en = ([x, z], f, h) => [x + n[0] * f, h, z + n[1] * f],
    y0 = y[0] + alto[0],
    y1 = y[1] + alto[1],
    out = [[[en(p, 0, y[0] - 0.6), en(q, 0, y[1] - 0.6), en(q, 0, y1), en(p, 0, y0)], "cara"]];
  // Remate: 12 cm de alto, 5 de vuelo.
  out.push([[en(p, -0.05, y0), en(q, -0.05, y1), en(q, -0.05, y1 + 0.12), en(p, -0.05, y0 + 0.12)], "remate"]);
  out.push([[en(p, -0.05, y0 + 0.12), en(q, -0.05, y1 + 0.12), en(q, 0.25, y1 + 0.12), en(p, 0.25, y0 + 0.12)], "remate"]);
  if (m.baja) out.push([[en(q, 0.2, y[1] - 1.5), en(p, 0.2, y[0] - 1.5), en(p, 0.2, y0), en(q, 0.2, y1)], "cara"]);
  else out.push([[en(p, 0.2, y0), en(q, 0.2, y1), en(q, m.fondo[1] + 0.3, m.ys[1]), en(p, m.fondo[0] + 0.3, m.ys[0])], "tapa"]);
  // Los costados, para que una punta suelta no muestre el hueco.
  for (const [o, h, b, f] of [[p, y0, y[0], m.fondo[0]], [q, y1, y[1], m.fondo[1]]])
    out.push([[en(o, 0, b - 0.6), en(o, m.baja ? 0.2 : f + 0.3, b - 0.6), en(o, m.baja ? 0.2 : f + 0.3, h), en(o, 0, h)], "cara"]);
  return out;
}
