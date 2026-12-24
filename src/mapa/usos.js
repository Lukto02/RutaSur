// Qué es cada edificio grande (más de 1500 m²) según OpenStreetMap: hipermercado, institución, galpón, terminal… (survey/grandes-osm.py →
// public/grandes.json). Sin esto toda planta de más de 4000 m² salía como un hipermercado de paneles lisos, también un convento de Santa Fe.
let tabla = null;
/** {uso: [lat, lon, ...]} con diferencias → Map("lat|lon" de a 0,02° → [[lat, lon, uso], ...]). */
export function abrir(datos) {
  const m = new Map();
  for (const [uso, l] of Object.entries(datos)) {
    let a = 0,
      b = 0;
    for (let k = 0; k < l.length; k += 2) {
      (a += l[k]), (b += l[k + 1]);
      const c = Math.floor(a / 200) + "|" + Math.floor(b / 200);
      if (!m.has(c)) m.set(c, []);
      m.get(c).push([a / 1e4, b / 1e4, uso]);
    }
  }
  return m;
}
/** Los de un cuadrado de lado `lado` con esquina en (X, Z), en metros: [[x, z, uso], ...]. `ll(x, z)` da [lat, lon]. */
export function enCuadro(m, X, Z, lado, ll) {
  const [n, o] = ll(X, Z),
    [s, e] = ll(X + lado, Z + lado),
    out = [];
  for (let a = Math.floor((s * 1e4) / 200); a <= Math.floor((n * 1e4) / 200); a++)
    for (let b = Math.floor((o * 1e4) / 200); b <= Math.floor((e * 1e4) / 200); b++)
      for (const [lat, lon, uso] of m.get(a + "|" + b) || []) out.push([X + ((lon - o) / (e - o)) * lado, Z + ((n - lat) / (n - s)) * lado, uso]);
  return out;
}
export async function cargarUsos(X, Z, lado, ll) {
  tabla ??= fetch("/grandes.json")
    .then((r) => r.json())
    .then(abrir)
    .catch(() => (tabla = null));
  const m = await tabla;
  return m ? enCuadro(m, X, Z, lado, ll) : [];
}
/** Marca las plantas que tienen un uso conocido. Los puntos vienen redondeados a 10 m: vale el que cae adentro o a menos de 9 m de un vértice. */
export function ponerUsos(houses, usos, contains) {
  if (!usos.length) return houses;
  for (const h of houses) {
    if ((h.area || 0) < 1000 || h.canopy || h.villa) continue;
    const R = Math.sqrt(h.area) * 1.5 + 10,
      u = usos.find(([x, z]) => Math.abs(x - h.x) < R && Math.abs(z - h.z) < R && (contains(h.vertices, x, z) || h.vertices.some(([a, b]) => Math.hypot(a - x, b - z) < 9)))?.[2];
    if (!u) continue;
    h.uso = u;
    if (u === "inst" || u === "terminal" || u === "pisos") {
      if (h.box) h.h = Math.max(6.5, h.antes || h.h);
      h.box = false;
      if (h.zone !== "retail") h.zone = undefined;
      h.institucion = true;
    } else if (u === "galpon") {
      if (h.box) h.h = Math.min(11, h.antes || h.h);
      h.box = false;
      h.zone = "industrial";
    } else if (u === "hiper" && !h.box && h.h <= 22 && h.area > 1500) {
      h.antes = h.h;
      h.h = Math.max(6.5, Math.min(13, h.h));
      h.box = true;
    }
  }
  return houses;
}
