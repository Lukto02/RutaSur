// Busca lugares por nombre en las teselas del mapa base alrededor de un punto.
// Uso: node survey/buscar.mjs lat lon texto [teselas_de_radio=2]
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";

const [lat, lon] = process.argv.slice(2, 4).map(Number),
  text = process.argv[4].toLowerCase(),
  R = +(process.argv[5] || 2);
const url = (await (await fetch("https://tiles.openfreemap.org/planet")).json()).tiles[0];
const ci = Math.floor(((lon + 180) / 360) * 16384),
  cj = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 16384);
const seen = new Set();
for (let i = ci - R; i <= ci + R; i++)
  for (let j = cj - R; j <= cj + R; j++) {
    const buf = await (await fetch(url.replace("{z}", 14).replace("{x}", i).replace("{y}", j))).arrayBuffer();
    const tile = new VectorTile(new Pbf(new Uint8Array(buf)));
    for (const name of Object.keys(tile.layers)) {
      const l = tile.layers[name];
      for (let k = 0; k < l.length; k++) {
        const f = l.feature(k);
        const n = String(f.properties.name || "");
        if (!n.toLowerCase().includes(text)) continue;
        const g = f.loadGeometry().flat(),
          x = g.reduce((s, p) => s + p.x, 0) / g.length,
          y = g.reduce((s, p) => s + p.y, 0) / g.length;
        const lo = ((i + x / 4096) / 16384) * 360 - 180,
          la = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (j + y / 4096)) / 16384))) * 180) / Math.PI;
        const key = name + n + la.toFixed(4);
        if (seen.has(key)) continue;
        seen.add(key);
        console.log(name, JSON.stringify(f.properties), la.toFixed(6), lo.toFixed(6));
      }
    }
  }
