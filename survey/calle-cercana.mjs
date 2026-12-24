// Calles de un pueblo con casas a los dos lados, para comparar arquitectura: como ruta-cercana.mjs, pero la calle más poblada cerca del centro.
//   node survey/calle-cercana.mjs lat lon      → lat,lon,rumbo (survey/comparar-lote.mjs)
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";

const [lat, lon, radio = 1] = process.argv.slice(2);
const N = 16384,
  fi = ((+lon + 180) / 360) * N,
  fj = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N,
  S = (40075016.7 * Math.cos((lat * Math.PI) / 180)) / N;
const url = (await (await fetch("https://tiles.openfreemap.org/planet")).json()).tiles[0];
const ll = (x, z) => [(Math.atan(Math.sinh(Math.PI * (1 - (2 * (fj + z / S)) / N))) * 180) / Math.PI, ((fi + x / S) * 360) / N - 180];
const limpio = (r) => String(r || "").replace(/\s/g, "").toUpperCase();
const lineas = [],
  casas = [];
for (let di = -radio; di <= radio; di++)
  for (let dj = -radio; dj <= radio; dj++) {
    const i = Math.floor(fi) + di,
      j = Math.floor(fj) + dj;
    const buf = await fetch(url.replace("{z}", 14).replace("{x}", i).replace("{y}", j)).then((r) => r.arrayBuffer()).catch(() => null);
    if (!buf) continue;
    const { layers } = new VectorTile(new Pbf(new Uint8Array(buf)));
    const cada = (capa, fn) => {
      for (let n = 0; n < (layers[capa]?.length || 0); n++) {
        const f = layers[capa].feature(n);
        fn(f.properties, f.loadGeometry().map((r) => r.map((p) => [(i - fi + p.x / f.extent) * S, (j - fj + p.y / f.extent) * S])));
      }
    };
    cada("transportation", (p, g) => {
      if (["minor", "tertiary", "secondary"].includes(p.class) && p.surface !== "unpaved" && !p.brunnel) for (const l of g) lineas.push([p, l]);
    });
    cada("building", (p, g) => casas.push(...g.map((r) => r[0])));
  }
const puntos = [];
for (const [p, l] of lineas)
  for (let k = 0; k + 1 < l.length; k++) {
    const [a, b] = [l[k], l[k + 1]],
      largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (largo < 60) continue;
    const x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2;
    puntos.push({ p, x, z, largo, casas: casas.filter((c) => Math.hypot(c[0] - x, c[1] - z) < 60).length, rumbo: ((Math.atan2(b[0] - a[0], a[1] - b[1]) * 180) / Math.PI + 360) % 360 });
  }
puntos.sort((a, b) => b.casas - Math.hypot(b.x, b.z) / 40 - a.casas + Math.hypot(a.x, a.z) / 40);
for (const q of puntos.slice(0, 3)) console.log(`${ll(q.x, q.z).map((v) => v.toFixed(6)).join(",")},${q.rumbo.toFixed(0)}  ${q.p.ref || ""} ${q.p.class} recta de ${q.largo.toFixed(0)} m, ${q.casas} edificios a 60 m, a ${(Math.hypot(q.x, q.z) / 1000).toFixed(1)} km`);
