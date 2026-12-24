// Busca distribuidores (racimos de ramas de enlace) alrededor de un punto, con la capa transportation
// del mapa base: centro de cada racimo, cuántas ramas tiene, cuántos tramos de puente y qué clases de
// calle toca. Para elegir dónde revisar rulos y bajadas (survey/vistas.mjs, survey/cenital.mjs).
// Uso: node survey/distribuidores.mjs lat lon [teselas_de_radio=1]
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";

const [lat, lon] = process.argv.slice(2, 4).map(Number),
  R = +(process.argv[4] || 1);
const url = (await (await fetch("https://tiles.openfreemap.org/planet")).json()).tiles[0];
const ci = Math.floor(((lon + 180) / 360) * 16384),
  cj = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 16384);
const toLL = (fi, fj) => [
  (Math.atan(Math.sinh(Math.PI * (1 - (2 * fj) / 16384))) * 180) / Math.PI,
  (fi / 16384) * 360 - 180,
];
const pts = [];
for (let i = ci - R; i <= ci + R; i++)
  for (let j = cj - R; j <= cj + R; j++) {
    const buf = await (await fetch(url.replace("{z}", 14).replace("{x}", i).replace("{y}", j))).arrayBuffer();
    const l = new VectorTile(new Pbf(new Uint8Array(buf))).layers.transportation;
    for (let k = 0; k < (l?.length || 0); k++) {
      const f = l.feature(k),
        p = f.properties;
      if (f.type !== 2 || !/motorway|trunk|primary|secondary/.test(p.class)) continue;
      for (const line of f.loadGeometry())
        for (const q of line) {
          if (q.x < 0 || q.y < 0 || q.x > 4096 || q.y > 4096) continue;
          pts.push({ fi: i + q.x / 4096, fj: j + q.y / 4096, ramp: !!p.ramp, bridge: p.brunnel === "bridge" || p.layer > 0, cls: p.class });
        }
    }
  }
// Racimos de vértices de rama a menos de ~250 m.
const m = (40075016.7 * Math.cos((lat * Math.PI) / 180)) / 16384; // metros por tesela
const ramps = pts.filter((p) => p.ramp),
  seen = new Set(),
  out = [];
for (const p of ramps) {
  if (seen.has(p)) continue;
  const group = [p];
  seen.add(p);
  for (let n = 0; n < group.length; n++)
    for (const q of ramps)
      if (!seen.has(q) && Math.hypot(q.fi - group[n].fi, q.fj - group[n].fj) * m < 120) {
        seen.add(q);
        group.push(q);
      }
  if (group.length < 8) continue;
  const fi = group.reduce((s, q) => s + q.fi, 0) / group.length,
    fj = group.reduce((s, q) => s + q.fj, 0) / group.length;
  const near = pts.filter((q) => Math.hypot(q.fi - fi, q.fj - fj) * m < 300);
  const [la, lo] = toLL(fi, fj);
  out.push([group.length, la.toFixed(6), lo.toFixed(6), "puentes", near.filter((q) => q.bridge).length, [...new Set(near.filter((q) => !q.ramp).map((q) => q.cls))].join("+"), "a", Math.round(Math.hypot(la - lat, (lo - lon) * Math.cos((lat * Math.PI) / 180)) * 111000) + " m"]);
}
out.sort((a, b) => b[0] - a[0]);
for (const o of out.slice(0, 25)) console.log(...o);
