// Evalúa el hormigón medido en la foto contra el etiquetado en OSM (public/osm/: hormigón en todas
// las calles, asfalto sólo en avenidas y rutas). Datos de survey/calzadas-check.mjs.
// Uso: node survey/hormigon-ajuste.mjs [survey/cache/calzadas-osm.json]
import fs from "node:fs";
import { classifySurface, pavedReference, SURFACE, SURFACE_RULE } from "../src/mapa/ortho-analysis.js";

const data = JSON.parse(fs.readFileSync(process.argv[2] || "survey/cache/calzadas-osm.json", "utf8"));
const AVENUES = new Set(["trunk", "primary", "secondary", "tertiary"]);
const empty = () => ({ tp: 0, fp: 0, fn: 0, tn: 0 });
const add = (m, pred, real) => m[pred ? (real ? "tp" : "fp") : real ? "fn" : "tn"]++;
const line = (m) =>
  `hormigón ${m.tp}/${m.tp + m.fn} · asfalto marcado hormigón ${m.fp}/${m.fp + m.tn} ` +
  `(${((100 * m.fp) / Math.max(1, m.fp + m.tn)).toFixed(1)} %) · precisión ` +
  `${((100 * m.tp) / Math.max(1, m.tp + m.fp)).toFixed(0)} %`;

for (const lum of [SURFACE_RULE.concrete, 150, 160, 170]) {
  const rule = { ...SURFACE_RULE, concrete: lum };
  const byClass = {},
    byCity = {},
    minor = { found: 0, total: 0 };
  for (const [city, tiles] of Object.entries(data))
    for (const t of tiles) {
      const ref = pavedReference(t.measured || []);
      for (const [paving, kind, , r, g, b] of t.paved || []) {
        const pred = classifySurface(r, g, b, 40, ref, rule) === SURFACE.concrete;
        if (AVENUES.has(kind) && (paving === 1 || paving === 3)) {
          add((byClass[kind] ||= empty()), pred, paving === 1);
          add((byCity[city] ||= empty()), pred, paving === 1);
        } else if (paving === 1) {
          minor.total++;
          if (pred) minor.found++;
        }
      }
    }
  console.log(`\nluminancia mínima ${lum}`);
  for (const [k, m] of Object.entries(byClass)) console.log("  ", k.padEnd(10), line(m));
  for (const [k, m] of Object.entries(byCity)) console.log("  ", k.padEnd(10), line(m));
  console.log("   calles comunes de hormigón encontradas:", minor.found, "/", minor.total);
}
