// Edificios sobre el agua. Los que dibuja OSM ahí son de verdad: el del muelle del lago Lácar en San Martín de los Andes, la toma de agua de
// Corrientes. (Los del satélite que caen en el agua son errores y los saca desencimar.js.) Se armaban con el piso en el fondo del lago y asomaba
// sólo el techo. Van sobre una plataforma con pilotes, por encima del pelo de agua, y una pasarela hasta la orilla más cercana. Sin three.
import { dentro } from "./vecinas.js";

const SOBRE = 1.1, // m del piso sobre el agua
  VEREDA = 1.5, // m de plataforma alrededor de la planta
  LARGA = 90, // m de pasarela como mucho: más lejos de la orilla queda sola
  ANCHO = 1.1; // m, medio ancho de la pasarela

/** El punto de la orilla más cercano a una planta: { x, z, desde: [x, z] del borde de la planta }, o nada. */
function orillaDe(v, x, z, agua) {
  let mejor = null;
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * 2 * Math.PI, ux = Math.cos(a), uz = Math.sin(a);
    let sale = 0;
    for (let r = 1; r < LARGA + 60; r += 0.5) {
      const X = x + ux * r, Z = z + uz * r;
      if (dentro(v, X, Z)) { sale = r; continue; }
      if (r - sale >= (mejor ? mejor.largo : LARGA)) break;
      if (agua.orilla(X, Z) > -1) continue;
      mejor = { largo: r - sale, x: X, z: Z, desde: [x + ux * sale, z + uz * sale] };
      break;
    }
  }
  return mejor;
}

/** Los edificios de OSM con la mitad o más de la planta en el agua: [{ v, y, nivel, orilla, caja }]. agua: con orilla(x, z) y nivel(x, z) (agua.js). */
export function muellesDe(casas, agua) {
  const out = [];
  if (!agua) return out;
  for (const h of casas) {
    if (!h.osm || agua.orilla(h.x, h.z) < 0) continue;
    const v = h.vertices, mojadas = v.filter(([x, z]) => agua.orilla(x, z) > 0).length, nivel = agua.nivel(h.x, h.z);
    if (mojadas * 2 < v.length || nivel == null) continue;
    h.sobreAgua = true; // una toma de agua o una sala de bombas: sin local al azar (suburb.js)
    const xs = v.map((p) => p[0]), zs = v.map((p) => p[1]), m = VEREDA + 0.4;
    out.push({ v, x: h.x, z: h.z, nivel, y: nivel + SOBRE, orilla: orillaDe(v, h.x, h.z, agua), caja: [Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m] });
  }
  return out;
}

/** La altura del suelo para armar los edificios: la plataforma en los muelles, y la de siempre en lo demás. */
export function sueloCon(height, muelles) {
  if (!muelles.length) return height;
  return (x, z) => {
    for (const m of muelles) if (x > m.caja[0] && x < m.caja[2] && z > m.caja[1] && z < m.caja[3]) return m.y;
    return height(x, z);
  };
}

/** La plataforma, los pilotes y la pasarela. add(cara, color); suelo: la altura del terreno. madera: en los lagos del sur; si no, hormigón. */
export function armarMuelle(add, m, suelo, madera) {
  const { v, x, z, y, nivel } = m, piso = madera ? 0x8a7559 : 0xaaa59a, canto = madera ? 0x5f4d39 : 0x86827a, n = v.length, fondo = nivel - 2.5,
    giro = Math.sign(v.reduce((s, [a, b], k) => s + a * v[(k + 1) % n][1] - b * v[(k + 1) % n][0], 0)) || 1;
  const pilote = (a, b, alto) => {
    const q = madera ? 0.14 : 0.2, E = [[-q, -q], [q, -q], [q, q], [-q, q]].map(([i, j]) => [a + i, b + j]);
    for (let k = 0; k < 4; k++) { const [c, d] = E[k], [e, f] = E[(k + 1) % 4]; add([[c, fondo, d], [e, fondo, f], [e, alto, f], [c, alto, d]], canto); }
  };
  // La plataforma: una franja por lado, corrida hacia afuera por la bisectriz.
  const afuera = v.map(([a, b], k) => {
    const [p, q] = v[(k + n - 1) % n], [c, d] = v[(k + 1) % n], L = Math.hypot(a - p, b - q) || 1, M = Math.hypot(c - a, d - b) || 1;
    let nx = giro * ((b - q) / L + (d - b) / M), nz = -giro * ((a - p) / L + (c - a) / M);
    const s = Math.hypot(nx, nz) || 1, t = VEREDA * Math.min(2, 2 / s);
    return [a + (nx / s) * t, b + (nz / s) * t];
  });
  const alto = y - 0.03;
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n, [a, b] = v[k], [c, d] = v[j], [e, f] = afuera[k], [g, h] = afuera[j], L = Math.hypot(g - e, h - f);
    add([[a, alto, b], [c, alto, d], [g, alto, h], [e, alto, f]], piso);
    add([[e, alto - 0.35, f], [g, alto - 0.35, h], [g, alto, h], [e, alto, f]], canto);
    const t = Math.max(1, Math.round(L / 3.5));
    for (let i = 0; i < t; i++) pilote(e + ((g - e) * i) / t, f + ((h - f) * i) / t, alto - 0.05);
  }
  if (!m.orilla) return;
  // La pasarela, en tramos de 3 m, con barandas; entra 1 m en la plataforma y 1,5 m en la orilla.
  const [px, pz] = m.orilla.desde, L = Math.hypot(m.orilla.x - px, m.orilla.z - pz) || 1, ux = (m.orilla.x - px) / L, uz = (m.orilla.z - pz) / L,
    fin = L + 1.5, tierra = Math.max(nivel + 0.3, suelo(px + ux * fin, pz + uz * fin) + 0.05), t = Math.max(1, Math.round(fin / 3)),
    P = (s, o, h) => [px + ux * s - uz * o, h, pz + uz * s + ux * o], alt = (s) => alto + (tierra - alto) * Math.max(0, Math.min(1, s / fin));
  for (let i = 0; i < t; i++) {
    const a = (fin * i) / t, b = (fin * (i + 1)) / t, ha = alt(a) + 0.01, hb = alt(b) + 0.01;
    add([P(a, -ANCHO, ha), P(b, -ANCHO, hb), P(b, ANCHO, hb), P(a, ANCHO, ha)], piso);
    for (const o of [-ANCHO, ANCHO]) {
      add([P(a, o, ha - 0.25), P(b, o, hb - 0.25), P(b, o, hb), P(a, o, ha)], canto);
      if (a < VEREDA) continue;
      for (const h of [0.5, 0.95]) add([P(a, o, ha + h), P(b, o, hb + h), P(b, o, hb + h + 0.08), P(a, o, ha + h + 0.08)], canto);
      add([P(a - 0.05, o, ha), P(a + 0.05, o, ha), P(a + 0.05, o, ha + 1.03), P(a - 0.05, o, ha + 1.03)], canto);
      if (i % 2 === 0 && a < L - 1) { const [q, , r] = P(a, o * 0.85, 0); pilote(q, r, ha - 0.2); }
    }
  }
}
