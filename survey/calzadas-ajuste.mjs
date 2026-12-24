// Evalúa la clasificación de calzadas contra las etiquetas de OSM (paved / unpaved) que junta
// survey/calzadas-check.mjs. Compara la regla fija de color, la calibración con los ejemplos de la
// tesela sola y con los de todas las teselas del mismo vuelo, dejando afuera un tramo por vez.
// Uso: node survey/calzadas-ajuste.mjs [survey/cache/calzadas.json]
import fs from "node:fs";
import { classifySurface, calibrateSurfaces, SURFACE } from "../src/mapa/ortho-analysis.js";
import { orthoLayers } from "../src/mapa/ortho.js";

const data = JSON.parse(fs.readFileSync(process.argv[2] || "survey/cache/calzadas.json", "utf8"));
const empty = () => ({ tp: 0, fp: 0, fn: 0, tn: 0 });
const line = (m) =>
  `tierra ${m.tp}/${m.tp + m.fn} · pavimento marcado tierra ${m.fp}/${m.fp + m.tn} ` +
  `(${((100 * m.fp) / Math.max(1, m.fp + m.tn)).toFixed(1)} %) · precisión ` +
  `${((100 * m.tp) / Math.max(1, m.tp + m.fp)).toFixed(0)} %`;
const add = (m, pred, dirt) => m[pred ? (dirt ? "tp" : "fp") : dirt ? "fn" : "tn"]++;

// Tramos con la forma de world.js: sólo importan la clase, la etiqueta y el color.
const roadsOf = (t) =>
  (t.labeled || [])
    .filter(([, kind]) => kind === "minor" || kind === "service")
    .map(([surface, kind, w, r, g, b]) => {
      const road = [0, 0, 0, 0, w, kind];
      road.surface = surface;
      road.color = [r, g, b];
      return road;
    });
const flight = (t) => orthoLayers(t.i, t.j).at(-1);

const fixed = empty(),
  local = empty(),
  pooled = empty(),
  fallback = empty(),
  byCity = {};
let alone = 0,
  shared = 0,
  tiles = 0;
for (const [city, list] of Object.entries(data)) {
  const all = list.map((t) => ({ t, roads: roadsOf(t), key: flight(t) }));
  for (const { roads, key } of all) {
    tiles++;
    for (const r of roads)
      add(fixed, classifySurface(...r.color, 40) === SURFACE.dirt, r.surface === "unpaved");
    // Ejemplos de las otras teselas del mismo vuelo.
    const others = all.filter((o) => o.key === key && o.roads !== roads).flatMap((o) => o.roads);
    if (calibrateSurfaces(roads)) alone++;
    if (calibrateSurfaces([...roads, ...others])) shared++;
    const m = (byCity[city] ||= { local: empty(), pooled: empty() });
    for (const r of roads) {
      const own = roads.filter((q) => q !== r);
      const a = calibrateSurfaces(own),
        b = calibrateSurfaces([...own, ...others]);
      const dirt = r.surface === "unpaved";
      add(local, !!a && a(r.color), dirt);
      add(m.local, !!a && a(r.color), dirt);
      add(pooled, !!b && b(r.color), dirt);
      add(m.pooled, !!b && b(r.color), dirt);
      const c = a || b;
      add(fallback, !!c && c(r.color), dirt);
    }
  }
}
console.log("regla fija:                  ", line(fixed));
console.log(`tesela sola (${alone} de ${tiles} calibradas):  `, line(local));
console.log(`mismo vuelo (${shared} de ${tiles} calibradas): `, line(pooled));
console.log("vuelo si falta la tesela:     ", line(fallback));
for (const [city, m] of Object.entries(byCity))
  console.log("  ", city.padEnd(11), "sola", line(m.local), "\n  ", "".padEnd(11), "vuelo", line(m.pooled));
