// Alturas medidas de los edificios de la Ciudad de Buenos Aires: Tejido urbano del GCBA (fotogrametría, CC-BY 2.5 AR), en una grilla de
// 2,5 m (survey/tejido-urbano.py → public/tejido). Los contornos que usa el juego (GBA, OSM) no traen altura confiable: en la Av. Santa Fe
// de Palermo donde hay torres de 12 pisos salían casas de uno y dos (survey/cache/azar4, s4_4).
const O = -58.535, N = -34.525, E = -58.332, S = -34.708;
const metros = (b) => (b <= 100 ? b / 2 : 50 + (b - 100) * 1.5);
let indice = null;
const teselas = new Map();
export const enTejido = (lat, lon) => lon > O && lon < E && lat < N && lat > S;

function tesela(base, a, b) {
  const k = a + "_" + b;
  if (!teselas.has(k)) {
    teselas.set(
      k,
      fetch(`${base}${k}.bin`)
        .then(async (r) => new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer()))
        .catch(() => (teselas.delete(k), null)),
    );
    // Cada una pesa 256 KB abierta: alcanza con las de alrededor.
    if (teselas.size > 16) teselas.delete(teselas.keys().next().value);
  }
  return teselas.get(k);
}
/** Alturas del cuadrado de lado `lado` con esquina en (X, Z): f(x, z) en metros, 0 sin edificio. null fuera de la Ciudad o sin red. `ll(x, z)` da [lat, lon]. */
export async function cargarTejido(X, Z, lado, ll, base = "/tejido/") {
  const p = ll(X, Z), q = ll(X + lado, Z), s = ll(X, Z + lado), t = ll(X + lado, Z + lado);
  if (/[?&]tejido=0/.test(globalThis.location?.search || "")) return null; // para comparar
  if (![p, q, s, t].some(([a, b]) => enTejido(a, b))) return null;
  try {
    indice ??= fetch(base + "indice.json").then((r) => r.json());
    const I = await indice,
      hay = new Set(I.teselas),
      col = (lon) => ((lon - I.oeste) * I.kx) / I.paso,
      fila = (lat) => ((I.norte - lat) * I.kz) / I.paso,
      lons = [p, q, s, t].map((v) => col(v[1])),
      lats = [p, q, s, t].map((v) => fila(v[0])),
      M = new Map(),
      espera = [];
    for (let a = Math.floor((Math.min(...lons) - 30) / I.lado); a <= Math.floor((Math.max(...lons) + 30) / I.lado); a++)
      for (let b = Math.floor((Math.min(...lats) - 30) / I.lado); b <= Math.floor((Math.max(...lats) + 30) / I.lado); b++)
        if (hay.has(a + "_" + b)) espera.push(tesela(base, a, b).then((d) => d && M.set(a * 4096 + b, d)));
    await Promise.all(espera);
    if (!M.size) return null;
    // En una tesela el paso de metros a grados es lineal al centímetro.
    const c0 = col(p[1]), cx = (col(q[1]) - c0) / lado, cz = (col(s[1]) - c0) / lado,
      f0 = fila(p[0]), fx = (fila(q[0]) - f0) / lado, fz = (fila(s[0]) - f0) / lado;
    return (x, z) => {
      const c = Math.floor(c0 + (x - X) * cx + (z - Z) * cz),
        f = Math.floor(f0 + (x - X) * fx + (z - Z) * fz),
        a = Math.floor(c / I.lado),
        b = Math.floor(f / I.lado),
        d = M.get(a * 4096 + b);
      return d ? metros(d[(f - b * I.lado) * I.lado + c - a * I.lado]) : 0;
    };
  } catch {
    indice = null;
    return null;
  }
}

/** Lo medido adentro de una planta: { alto: el de la mayor parte construida (m), disparejo: cuánto cambia, lleno: qué parte tiene edificio } */
export function medir(v, altura, contains) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of v) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (z0 = Math.min(z0, z)), (z1 = Math.max(z1, z));
  const paso = Math.max(1.5, Math.min(5, Math.max(x1 - x0, z1 - z0) / 16)),
    l = [];
  let n = 0;
  for (let x = x0 + paso / 2; x < x1; x += paso)
    for (let z = z0 + paso / 2; z < z1; z += paso) {
      if (!contains(v, x, z)) continue;
      n++;
      const h = altura(x, z);
      if (h > 0) l.push(h);
    }
  if (n < 3 || l.length < 0.3 * n) return null;
  l.sort((a, b) => a - b);
  // Un poco arriba de la mitad: el fondo del lote es más bajo que el cuerpo que da a la calle.
  return { alto: l[Math.floor(l.length * 0.62)], disparejo: l[Math.floor(l.length * 0.85)] - l[Math.floor(l.length * 0.15)], lleno: l.length / n };
}
/**
 * Pone las alturas medidas. Antes de refineSteps (`partir`): los contornos que juntan construcciones de distinta altura quedan para que splitMerged los parta en lotes.
 * Después, sin `partir`: la de cada pedazo.
 */
export function ponerAlturas(houses, altura, contains, partir = false) {
  if (!altura) return houses;
  for (const h of houses) {
    const m = medir(h.vertices, altura, contains);
    if (!m) continue;
    h.h = Math.max(3.4, m.alto + 0.6); // el tejido da 2,8 m por piso; arriba va el parapeto
    h.raw = 0;
    h.canopy = false;
    h.known = h.tagged = true;
    h.medido = true;
    if (partir && !h.osm && m.disparejo > 5) h.known = h.tagged = false;
  }
  return houses;
}
