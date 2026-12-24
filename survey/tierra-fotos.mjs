// Panorámicas 360 de Panoramax sobre calles de tierra (surface=unpaved en OpenMapTiles), para comparar
// la zanja de las calles de tierra del conurbano con una foto (comparar.mjs). Recorre una grilla de cajas
// de ~1,5 km alrededor de (lat, lon) y, para cada foto, mira la calle más cercana en la tesela z14.
// Uso: node survey/tierra-fotos.mjs lat lon [lado=3 cajas por lado]
// Agente mapa (tanda 7).
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
const [lat0, lon0, n = 3] = process.argv.slice(2).map(Number);
const N = 16384;
const tj = await (await fetch("https://tiles.openfreemap.org/planet")).json();
const tiles = new Map();
async function layer(i, j) {
  const k = i + "," + j;
  if (!tiles.has(k)) {
    const url = tj.tiles[0].replace("{z}", 14).replace("{x}", i).replace("{y}", j);
    const buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
    tiles.set(k, new VectorTile(new Pbf(buf)).layers.transportation);
  }
  return tiles.get(k);
}
// La calle más cercana a (lat, lon) y a cuántos metros: [d, clase, unpaved, rumbo].
async function nearest(lat, lon) {
  const fx = ((lon + 180) / 360) * N,
    fy = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N;
  const i = Math.floor(fx),
    j = Math.floor(fy);
  const L = await layer(i, j);
  const m = (40075016.7 * Math.cos((lat * Math.PI) / 180)) / N;
  let best = [Infinity];
  for (let f = 0; f < L.length; f++) {
    const ft = L.feature(f);
    if (ft.type !== 2) continue;
    for (const line of ft.loadGeometry())
      for (let k = 1; k < line.length; k++) {
        const ax = (i + line[k - 1].x / ft.extent - fx) * m,
          az = (j + line[k - 1].y / ft.extent - fy) * m,
          bx = (i + line[k].x / ft.extent - fx) * m,
          bz = (j + line[k].y / ft.extent - fy) * m,
          len = Math.hypot(bx - ax, bz - az);
        if (len < 1) continue;
        const ux = (bx - ax) / len,
          uz = (bz - az) / len,
          s = Math.max(0, Math.min(len, -ax * ux - az * uz)),
          d = Math.hypot(ax + ux * s, az + uz * s);
        if (d < best[0]) best = [d, ft.properties.class, ft.properties.surface === "unpaved", ((Math.atan2(ux, -uz) * 180) / Math.PI + 360) % 360];
      }
  }
  return best;
}
const step = 0.014;
const found = [];
for (let a = -n; a <= n; a++)
  for (let b = -n; b <= n; b++) {
    const la = lat0 + a * step,
      lo = lon0 + b * step;
    const bbox = [lo - step / 2, la - step / 2, lo + step / 2, la + step / 2].map((v) => v.toFixed(5)).join(",");
    let feats = [];
    try {
      feats = (await (await fetch(`https://api.panoramax.xyz/api/search?bbox=${bbox}&limit=200`)).json()).features || [];
    } catch {
      continue;
    }
    // Una foto cada ~50 m alcanza: las de una misma pasada están cada 5 a 10 m.
    const seen = [];
    for (const f of feats) {
      if (f.properties["pers:interior_orientation"]?.field_of_view !== 360) continue;
      const [plon, plat] = f.geometry.coordinates;
      if (seen.some(([x, y]) => Math.hypot((x - plon) * 92000, (y - plat) * 111000) < 50)) continue;
      seen.push([plon, plat]);
      const [d, cls, dirt, deg] = await nearest(plat, plon);
      if (dirt && d < 6) found.push([plat, plon, cls, deg, f.properties.datetime?.slice(0, 10)]);
    }
  }
for (const [la, lo, cls, deg, date] of found)
  console.log(la.toFixed(6), lo.toFixed(6), cls + "~", "rumbo", Math.round(deg) + "°", date || "");
if (!found.length) console.log("ninguna panorámica 360 sobre calles de tierra en la zona");
