// Lo que OpenStreetMap sabe del campo, por tesela: public/campo/<x>-<y>.json (z11), armado de antemano con survey/osm-campo.py.
// © colaboradores de OpenStreetMap, ODbL. Aparte de rural.js para poder probarlo sin navegador.
import { remember } from "../mapa/lru.js";
import { adentro } from "../centro/centro-tipos.js";

const LADO = 262144;
const archivos = new Map();
const bajar = (a, b) =>
  remember(archivos, a + "-" + b, () => fetch(`/campo/${a}-${b}.json`, { signal: AbortSignal.timeout(15000) }).then((r) => (r.ok && /json/.test(r.headers.get("content-type") || "") ? r.json() : null)).catch(() => null), 8);

/** Lo de OSM de la tesela z14 (i, j): { invernaderos: [{ entero, ring }], solares: [ring], frutales: [{ que, ring }] }. at: de z14 al mundo. */
export async function ruralAt(i, j, at, leer = bajar) {
  const d = (await leer(i >> 3, j >> 3)) || {},
    i0 = (i >> 3) * 8,
    j0 = (j >> 3) * 8,
    k = 8 / LADO;
  const anillo = (v, n) => {
    const out = [];
    let a0 = Infinity,
      a1 = -Infinity,
      b0 = Infinity,
      b1 = -Infinity;
    for (; n + 1 < v.length; n += 2) {
      const a = i0 + v[n] * k,
        b = j0 + v[n + 1] * k;
      (a0 = Math.min(a0, a)), (a1 = Math.max(a1, a)), (b0 = Math.min(b0, b)), (b1 = Math.max(b1, b));
      out.push(at(a, b));
    }
    // Los que tocan la tesela.
    return a1 < i || a0 > i + 1 || b1 < j || b0 > j + 1 ? null : out;
  };
  const saca = (lista, n, f) => (lista || []).map((v) => [v, anillo(v, n)]).filter(([, q]) => q).map(([v, q]) => f(v, q));
  return {
    invernaderos: saca(d.i, 1, (v, ring) => ({ entero: v[0] === 0, ring })),
    solares: saca(d.s, 0, (v, ring) => ring),
    frutales: saca(d.f, 1, (v, ring) => ({ que: [null, "olivo", "vid", "citrico", "pepita", "carozo", "nogal", "yerba", "te"][v[0]], ring })),
  };
}
/** Saca las casas que son un invernadero de OSM: el mapa base y las huellas los traen como edificio. */
export const sinInvernaderos = (casas, datos) =>
  datos?.invernaderos.length ? casas.filter((h) => !datos.invernaderos.some((q) => adentro(q.ring, h.x, h.z) && (q.entero || (h.area ?? 0) > 180))) : casas;
/** Si (x, z) está en un parque solar o en un invernadero de OSM: la foto del IGN puede ser anterior y medir árboles que ya no están. */
export const enPredio = (datos, x, z) => !!datos && (datos.solares.some((r) => adentro(r, x, z)) || datos.invernaderos.some((q) => q.entero && adentro(q.ring, x, z)));
