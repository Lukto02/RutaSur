// Calles (mapa base) adentro de los barrios populares cerca de un punto: para elegir dónde mirar.
//   node survey/barrios-calles.mjs lat lon [largo mínimo] → barrio, tipo, década, densidad | clase, piso, lat, lon, rumbo, largo
import { readFileSync } from "node:fs";
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import { zonesFrom } from "../src/barrios/villa.js";
const [lat, lon, min = 40] = process.argv.slice(2).map(Number);
const n = 2 ** 14,
  i = Math.floor(((lon + 180) / 360) * n),
  j = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n),
  m = 40075016.7 / n * Math.cos((lat * Math.PI) / 180);
const at = (a, b) => [(a - i) * m, (b - j) * m];
const zonas = zonesFrom(JSON.parse(readFileSync(`public/villa/${i >> 3}-${j >> 3}.json`, "utf8")), i, j, at);
for (const z of zonas?.zones || []) console.log("barrio", z.id, z.kind, z.decade, z.density + " viv/ha", z.box.map(Math.round).join(" "));
const t = (await (await fetch("https://tiles.openfreemap.org/planet")).json()).tiles[0];
const buf = await (await fetch(t.replace("{z}", 14).replace("{x}", i).replace("{y}", j))).arrayBuffer();
const capa = new VectorTile(new Pbf(new Uint8Array(buf))).layers.transportation;
for (let k = 0; k < capa.length; k++) {
  const f = capa.feature(k);
  for (const linea of f.loadGeometry())
    for (let q = 1; q < linea.length; q++) {
      const [a, b] = [linea[q - 1], linea[q]].map((p) => at(i + p.x / f.extent, j + p.y / f.extent)),
        L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < min) continue;
      const x = (a[0] + b[0]) / 2,
        z = (a[1] + b[1]) / 2,
        zona = zonas?.at(x, z);
      if (!zona) continue;
      const la = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (j + z / m)) / n))) * 180) / Math.PI;
      console.log(zona.id, zona.kind, "|", f.properties.class, f.properties.subclass || "", f.properties.surface || "", la.toFixed(6), (((i + x / m) / n) * 360 - 180).toFixed(6), Math.round(((Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI + 360) % 360), Math.round(L));
    }
}
