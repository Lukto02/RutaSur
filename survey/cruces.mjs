// Busca cruces para revisar en vista cenital (survey/cenital.mjs) alrededor de un punto, con la capa
// transportation del mapa base: rotondas (anillos cerrados chicos), empalmes de rampas con calles
// (motorway_link / trunk_link que tocan una calle que no es rampa) y esquinas de avenidas (nudos donde
// llegan 3 o más tramos y alguno es primary o secondary).
// Uso: node survey/cruces.mjs lat lon [teselas_de_radio=1]
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";

const [lat, lon] = process.argv.slice(2, 4).map(Number),
  R = +(process.argv[4] || 1);
const url = (await (await fetch("https://tiles.openfreemap.org/planet")).json()).tiles[0];
const ci = Math.floor(((lon + 180) / 360) * 16384),
  cj = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 16384);
const toLL = (i, j, x, y) => [
  (Math.atan(Math.sinh(Math.PI * (1 - (2 * (j + y / 4096)) / 16384))) * 180) / Math.PI,
  ((i + x / 4096) / 16384) * 360 - 180,
];
const nodes = new Map(),
  rings = [];
for (let i = ci - R; i <= ci + R; i++)
  for (let j = cj - R; j <= cj + R; j++) {
    const buf = await (await fetch(url.replace("{z}", 14).replace("{x}", i).replace("{y}", j))).arrayBuffer();
    const l = new VectorTile(new Pbf(new Uint8Array(buf))).layers.transportation;
    if (!l) continue;
    for (let k = 0; k < l.length; k++) {
      const f = l.feature(k),
        cls = f.properties.class + (f.properties.ramp ? "_link" : "");
      if (!/motorway|trunk|primary|secondary|tertiary|minor/.test(cls)) continue;
      for (const line of f.loadGeometry()) {
        const a = line[0],
          b = line.at(-1);
        if (line.length > 4 && a.x === b.x && a.y === b.y) {
          const xs = line.map((p) => p.x),
            ys = line.map((p) => p.y),
            span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
          // A z14 un píxel de tesela son ~2,4 m · cos(lat): rotondas de 15 a 120 m.
          if (span > 6 && span < 50) {
            const mx = xs.reduce((s, v) => s + v, 0) / xs.length,
              my = ys.reduce((s, v) => s + v, 0) / ys.length;
            rings.push([...toLL(i, j, mx, my), cls]);
          }
        }
        for (const p of line) {
          if (p.x < 0 || p.y < 0 || p.x > 4096 || p.y > 4096) continue;
          const key = i + ":" + j + ":" + p.x + ":" + p.y;
          if (!nodes.has(key)) nodes.set(key, { ll: toLL(i, j, p.x, p.y), cls: [] });
          nodes.get(key).cls.push(cls);
        }
      }
    }
  }
const seen = new Set(),
  uniq = (ll) => {
    const k = ll.map((v) => v.toFixed(3)).join();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  };
for (const [la, lo, cls] of rings) if (uniq([la, lo])) console.log("rotonda", cls, la.toFixed(6), lo.toFixed(6));
for (const { ll, cls } of nodes.values()) {
  if (cls.length < 2) continue;
  const ramp = cls.some((c) => c.endsWith("_link")),
    street = cls.some((c) => !c.endsWith("_link"));
  const kind =
    ramp && street
      ? "rampa"
      : cls.length >= 3 && cls.some((c) => /primary|secondary/.test(c))
        ? "esquina"
        : null;
  if (kind && uniq(ll)) console.log(kind, cls.join("+"), ll[0].toFixed(6), ll[1].toFixed(6));
}
