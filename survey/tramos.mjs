// Tramos del mapa base cerca de un punto: clase, mano, carriles, puente, nombre y distancia.
// Uso: node survey/tramos.mjs lat lon [radio_m]
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";

const [lat, lon, radius = 80] = process.argv.slice(2).map(Number);
const url = (await (await fetch("https://tiles.openfreemap.org/planet")).json()).tiles[0];
const fi = ((lon + 180) / 360) * 16384,
  fj = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 16384;
const i = Math.floor(fi),
  j = Math.floor(fj);
const buf = await (await fetch(url.replace("{z}", 14).replace("{x}", i).replace("{y}", j))).arrayBuffer();
const tile = new VectorTile(new Pbf(new Uint8Array(buf)));
const m = (40075016.7 * Math.cos((lat * Math.PI) / 180)) / 16384 / 4096; // metros por unidad
const px = (fi - i) * 4096,
  py = (fj - j) * 4096;
const names = [];
const ln = tile.layers.transportation_name;
for (let k = 0; k < (ln?.length || 0); k++) {
  const f = ln.feature(k);
  names.push([f.properties.name, f.loadGeometry()]);
}
const l = tile.layers.transportation;
for (let k = 0; k < l.length; k++) {
  const f = l.feature(k),
    p = f.properties;
  if (f.type !== 2) continue;
  for (const g of f.loadGeometry()) {
    let best = Infinity;
    for (let a = 1; a < g.length; a++) {
      const dx = g[a].x - g[a - 1].x,
        dy = g[a].y - g[a - 1].y,
        t = Math.max(0, Math.min(1, ((px - g[a - 1].x) * dx + (py - g[a - 1].y) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(px - g[a - 1].x - t * dx, py - g[a - 1].y - t * dy));
    }
    if (best * m > radius) continue;
    console.log(
      Math.round(best * m) + " m",
      JSON.stringify(p),
      "puntos",
      g.length,
      "rumbo",
      Math.round((Math.atan2(g.at(-1).x - g[0].x, -(g.at(-1).y - g[0].y)) * 180) / Math.PI),
    );
  }
}
