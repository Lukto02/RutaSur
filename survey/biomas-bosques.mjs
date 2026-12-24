// Cuenta los bosques de la capa landcover (OpenMapTiles de OpenFreeMap) en la tesela z14 de un punto:
// clase y subclase (wood/forest). Para ver si hay plantaciones (landuse=forest → subclass forest).
// Uso: node survey/biomas-bosques.mjs lat lon
// Además: los puntos de rutas (trunk, primary, secondary) más cerca de una plantación, con la distancia en m,
// para elegir dónde capturar (pasarlos después por survey/ruta-cercana.mjs).
// SUB=vineyard busca viñedos (landcover farmland/vineyard) en vez de plantaciones; CLASES=trunk,primary,tertiary
// cambia las clases de calle.
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";

const [lat, lon] = process.argv.slice(2).map(Number);
const n = 2 ** 14,
  x = Math.floor(((lon + 180) / 360) * n),
  r = (lat * Math.PI) / 180,
  y = Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n);
const tj = await (await fetch("https://tiles.openfreemap.org/planet")).json();
const url = tj.tiles[0].replace("{z}", 14).replace("{x}", x).replace("{y}", y);
const buf = await (await fetch(url)).arrayBuffer();
const layers = new VectorTile(new Pbf(new Uint8Array(buf))).layers;
const count = {};
for (const name of ["landcover", "landuse", "park"]) {
  const l = layers[name];
  for (let k = 0; k < (l?.length || 0); k++) {
    const p = l.feature(k).properties,
      key = `${name}:${p.class}/${p.subclass ?? ""}`;
    count[key] = (count[key] || 0) + 1;
  }
}
console.log(x, y, count);
const ext = (f) => f.extent,
  toLL = (px, py, e) => {
    const lo = ((x + px / e) / n) * 360 - 180,
      la = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + py / e)) / n))) * 180) / Math.PI;
    return [la, lo];
  };
const forest = [];
for (let k = 0; k < (layers.landcover?.length || 0); k++) {
  const f = layers.landcover.feature(k);
  if (f.properties.subclass !== (process.env.SUB || "forest")) continue;
  for (const ring of f.loadGeometry()) for (const q of ring) forest.push(toLL(q.x, q.y, ext(f)));
}
const best = [];
for (let k = 0; k < (layers.transportation?.length || 0); k++) {
  const f = layers.transportation.feature(k);
  if (!(process.env.CLASES || "trunk,primary,secondary").split(",").includes(f.properties.class)) continue;
  for (const line of f.loadGeometry())
    for (const q of line) {
      const [la, lo] = toLL(q.x, q.y, ext(f));
      let d = Infinity;
      for (const [fa, fo] of forest) d = Math.min(d, Math.hypot((la - fa) * 111000, (lo - fo) * 111000 * Math.cos(r)));
      best.push({ d: Math.round(d), ll: [+la.toFixed(6), +lo.toFixed(6)], clase: f.properties.class });
    }
}
console.log(best.sort((a, b) => a.d - b.d).slice(0, 4));
