// Entradas a una localidad por sus rutas: junta las líneas con `ref` del mapa base (capa
// transportation_name) en 5 × 5 teselas z14 alrededor de (lat, lon) y, para cada ruta, da los
// puntos a `dist` metros del centro con el rumbo hacia el centro (para abrir el juego ahí con
// ?lat=..&lon=..&rumbo=..).
// Uso: node survey/entradas.mjs lat lon [dist=1500] [ref]
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";

const [lat, lon, dist = 1500] = process.argv.slice(2, 5).map(Number);
const only = process.argv[5];
const url = (await (await fetch("https://tiles.openfreemap.org/planet")).json()).tiles[0];
const N = 16384;
const fi = ((lon + 180) / 360) * N,
  fj = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N;
const S = (40075016.7 * Math.cos((lat * Math.PI) / 180)) / N;
const ll = (x, z) => [
  (Math.atan(Math.sinh(Math.PI * (1 - (2 * (fj + z / S)) / N))) * 180) / Math.PI,
  ((fi + x / S) * 360) / N - 180,
];
const lines = [];
const places = [];
for (let di = -2; di <= 2; di++)
  for (let dj = -2; dj <= 2; dj++) {
    const i = Math.floor(fi) + di,
      j = Math.floor(fj) + dj;
    const buf = await fetch(url.replace("{z}", 14).replace("{x}", i).replace("{y}", j))
      .then((r) => r.arrayBuffer())
      .catch(() => null);
    if (!buf) continue;
    const t = new VectorTile(new Pbf(new Uint8Array(buf)));
    const pt = (l, p) => [(i + p.x / l.extent - fi) * S, (j + p.y / l.extent - fj) * S];
    const ln = t.layers.transportation_name;
    for (let k = 0; k < (ln?.length || 0); k++) {
      const f = ln.feature(k),
        p = f.properties;
      if (!p.ref || f.type !== 2) continue;
      for (const g of f.loadGeometry()) lines.push({ ref: p.ref, cls: p.class, pts: g.map((q) => pt(ln, q)) });
    }
    const pl = t.layers.place;
    for (let k = 0; k < (pl?.length || 0); k++) {
      const f = pl.feature(k),
        p = f.properties;
      const [x, z] = pt(pl, f.loadGeometry()[0][0]);
      places.push(`${p.class} ${p.name} (${Math.round(Math.hypot(x, z))} m)`);
    }
  }
console.log("lugares:", places.join(" · "));
// Cruces del círculo de radio dist con cada línea.
const seen = [];
for (const { ref, cls, pts } of lines) {
  if (only && ref !== only) continue;
  for (let k = 1; k < pts.length; k++) {
    const [x, z] = pts[k - 1],
      [u, v] = pts[k];
    const a = Math.hypot(x, z) - dist,
      b = Math.hypot(u, v) - dist;
    if (a * b > 0) continue;
    const t = a / (a - b || 1),
      px = x + (u - x) * t,
      pz = z + (v - z) * t;
    if (seen.some(([r, q, w]) => r === ref && Math.hypot(q - px, w - pz) < 150)) continue;
    seen.push([ref, px, pz]);
    const [la, lo] = ll(px, pz);
    // Rumbo hacia el centro, desde el norte en sentido horario (z del mundo crece hacia el sur).
    const rumbo = Math.round(((Math.atan2(-px, pz) * 180) / Math.PI + 360) % 360);
    // Rumbo de la ruta en ese punto, en el sentido que se acerca al centro.
    let rx = u - x,
      rz = v - z;
    if (b > a) (rx = -rx), (rz = -rz);
    const ruta = Math.round(((Math.atan2(rx, -rz) * 180) / Math.PI + 360) % 360);
    console.log(`${ref} ${cls} ${la.toFixed(6)} ${lo.toFixed(6)} rumbo-ruta ${ruta} (al centro ${rumbo})`);
  }
}
