// Lista capas y propiedades de la tesela z14 de OpenFreeMap en (lat, lon).
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
const [lat, lon, filt] = process.argv.slice(2).map((v, k) => (k < 2 ? +v : v));
const N = 16384;
const i = Math.floor(((lon + 180) / 360) * N),
  j = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N);
const tj = await (await fetch("https://tiles.openfreemap.org/planet")).json();
const url = tj.tiles[0].replace("{z}", 14).replace("{x}", i).replace("{y}", j);
const buf = await (await fetch(url)).arrayBuffer();
const layers = new VectorTile(new Pbf(new Uint8Array(buf))).layers;
for (const [name, l] of Object.entries(layers)) {
  const keys = new Map();
  for (let n = 0; n < l.length; n++) {
    const p = l.feature(n).properties;
    for (const [k, v] of Object.entries(p)) {
      if (!keys.has(k)) keys.set(k, new Map());
      const m = keys.get(k);
      m.set(v, (m.get(v) || 0) + 1);
    }
  }
  console.log(`== ${name} (${l.length})`);
  for (const [k, m] of keys) {
    if (filt && !name.includes(filt)) continue;
    const vals = [...m].sort((a, b) => b[1] - a[1]).slice(0, 14);
    console.log("  ", k, vals.map(([v, c]) => `${v}:${c}`).join(" "));
  }
}
