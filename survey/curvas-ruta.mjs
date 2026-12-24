// Curvas cerradas de las rutas alrededor de un lugar, para elegir desde dónde mirar guardarraíles y chevrones:
//   node survey/curvas-ruta.mjs lat lon [teselas alrededor]
// Imprime radio, clase y lat,lon,rumbo 90 m antes de cada curva (el mapa base, OpenFreeMap).
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
const [lat, lon, n = 2] = process.argv.slice(2).map(Number),
  N = 16384,
  ti = Math.floor(((lon + 180) / 360) * N),
  tj = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N),
  { tiles } = await (await fetch("https://tiles.openfreemap.org/planet")).json(),
  S = (40075016.7 * Math.cos((lat * Math.PI) / 180)) / N,
  geo = (x, z) => [(Math.atan(Math.sinh(Math.PI * (1 - (2 * (tj + z / S)) / N))) * 180) / Math.PI, ((ti + x / S) / N) * 360 - 180],
  out = [];
for (let i = -n; i <= n; i++)
  for (let j = -n; j <= n; j++) {
    const r = await fetch(tiles[0].replace("{z}", 14).replace("{x}", ti + i).replace("{y}", tj + j));
    if (!r.ok) continue;
    const l = new VectorTile(new Pbf(new Uint8Array(await r.arrayBuffer()))).layers.transportation;
    for (let k = 0; k < (l?.length || 0); k++) {
      const f = l.feature(k),
        p = f.properties;
      if (!["trunk", "primary", "secondary"].includes(p.class) || p.ramp) continue;
      for (const line of f.loadGeometry()) {
        const pts = line.map((q) => [(i + q.x / f.extent) * S, (j + q.y / f.extent) * S]),
          cum = [0];
        for (let a = 1; a < pts.length; a++) cum.push(cum[a - 1] + Math.hypot(pts[a][0] - pts[a - 1][0], pts[a][1] - pts[a - 1][1]));
        const en = (d) => {
          let a = 1;
          while (a < cum.length - 1 && cum[a] < d) a++;
          const t = (d - cum[a - 1]) / (cum[a] - cum[a - 1] || 1);
          return [0, 1].map((e) => pts[a - 1][e] + (pts[a][e] - pts[a - 1][e]) * t);
        };
        const rumbo = (d) => {
          const a = en(d - 12),
            b = en(d + 12);
          return Math.atan2(b[0] - a[0], -(b[1] - a[1]));
        };
        for (let d = 110; d < cum.at(-1) - 40; d += 40) {
          const g = Math.abs(((rumbo(d + 25) - rumbo(d - 25) + 9.4248) % 6.2832) - 3.1416);
          if (g > 50 / 260) out.push({ R: Math.round(50 / g), clase: p.class, ref: p.surface || "", at: [...geo(...en(d - 90)).map((v) => +v.toFixed(6)), Math.round(((rumbo(d - 90) * 180) / Math.PI + 360) % 360)].join(",") });
        }
      }
    }
  }
out.sort((a, b) => a.R - b.R);
console.log(out.slice(0, 25).map((o) => `R ${o.R} ${o.clase} ${o.ref} ${o.at}`).join("\n"));
