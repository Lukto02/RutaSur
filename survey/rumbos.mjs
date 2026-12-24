// Rumbo (grados desde el norte, en el sentido de las agujas) de las calles a menos de R m de (lat, lon),
// leído de la tesela z14 de OpenFreeMap. Para revisar con qué calle alinea comparar.mjs la cámara.
// Uso: node survey/rumbos.mjs lat lon [R=40]
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
const [lat, lon, R = 40] = process.argv.slice(2).map(Number);
const N = 16384;
const fx = ((lon + 180) / 360) * N,
  fy = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N;
const i = Math.floor(fx),
  j = Math.floor(fy);
const tj = await (await fetch("https://tiles.openfreemap.org/planet")).json();
const url = tj.tiles[0].replace("{z}", 14).replace("{x}", i).replace("{y}", j);
const layer = new VectorTile(new Pbf(new Uint8Array(await (await fetch(url)).arrayBuffer()))).layers.transportation;
// Metros por unidad de tesela z14.
const m = (40075016.7 * Math.cos((lat * Math.PI) / 180)) / N;
const out = [];
for (let n = 0; n < layer.length; n++) {
  const f = layer.feature(n);
  if (f.type !== 2) continue;
  for (const line of f.loadGeometry())
    for (let k = 1; k < line.length; k++) {
      const p = line[k - 1],
        q = line[k],
        ax = (i + p.x / f.extent - fx) * m,
        az = (j + p.y / f.extent - fy) * m,
        bx = (i + q.x / f.extent - fx) * m,
        bz = (j + q.y / f.extent - fy) * m,
        L = Math.hypot(bx - ax, bz - az);
      if (L < 1) continue;
      const ux = (bx - ax) / L,
        uz = (bz - az) / L,
        s = Math.max(0, Math.min(L, -ax * ux - az * uz)),
        d = Math.hypot(ax + ux * s, az + uz * s);
      if (d > R) continue;
      const deg = ((Math.atan2(ux, -uz) * 180) / Math.PI + 360) % 180,
        px = ax + ux * s,
        pz = az + uz * s,
        // Punto más cercano de la calle y rumbo desde ahí hacia (lat, lon).
        near = `${(lat - pz / 111320).toFixed(6)},${(lon + px / (111320 * Math.cos((lat * Math.PI) / 180))).toFixed(6)}`,
        back = ((Math.atan2(-px, pz) * 180) / Math.PI + 360) % 360;
      // Las de acceso privado (barrios cerrados) con "/no", como en world.js r.private.
      // Las de tierra (surface=unpaved, world.js r.dirt) con "~".
      const cls = f.properties.class + (f.properties.access ? "/" + f.properties.access : "") + (f.properties.surface === "unpaved" ? "~" : "");
      out.push([d, cls, f.properties.name || "", deg, near, back]);
    }
}
out.sort((a, b) => a[0] - b[0]);
for (const [d, c, name, deg, near, back] of out.slice(0, 20))
  console.log(d.toFixed(1).padStart(5), "m", c.padEnd(10), deg.toFixed(0).padStart(4) + "°", "desde", near, "mirando a", back.toFixed(0) + "°", name);
