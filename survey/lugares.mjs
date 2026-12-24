// Lista lugares de la tesela z14 de OpenFreeMap en (lat, lon) con su lat/lon: puntos de interés de
// una clase o subclase (school, kiosk, convenience, place_of_worship…) o "plaza" (landcover park,
// con su área). Para buscar dónde capturar. Uso: node survey/lugares.mjs lat lon clase
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
const [lat, lon] = process.argv.slice(2, 4).map(Number),
  what = process.argv[4];
const N = 16384;
const i = Math.floor(((lon + 180) / 360) * N),
  j = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N);
const tj = await (await fetch("https://tiles.openfreemap.org/planet")).json();
const url = tj.tiles[0].replace("{z}", 14).replace("{x}", i).replace("{y}", j);
const layers = new VectorTile(new Pbf(new Uint8Array(await (await fetch(url)).arrayBuffer()))).layers;
const ll = (f, p) => {
  const x = i + p.x / f.extent,
    y = j + p.y / f.extent;
  return [((Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / N))) * 180) / Math.PI).toFixed(6), ((x / N) * 360 - 180).toFixed(6)];
};
const m = (40075016.7 * Math.cos((lat * Math.PI) / 180)) / N;
if (what.startsWith("nombre:")) {
  // nombre:<texto>: barrios, localidades y lugares (capas place y poi) cuyo nombre lo contiene.
  const q = what.slice(7).toLowerCase();
  for (const name of ["place", "poi"]) {
    const l = layers[name];
    for (let n = 0; n < (l?.length || 0); n++) {
      const f = l.feature(n);
      if (!(f.properties.name || "").toLowerCase().includes(q)) continue;
      console.log(ll(f, f.loadGeometry()[0][0]).join(" "), name, f.properties.class, f.properties.name);
    }
  }
} else if (what.startsWith("calle:")) {
  // calle:<texto>: puntos de las calles cuyo nombre lo contiene (capa transportation_name).
  const l = layers.transportation_name,
    q = what.slice(6).toLowerCase();
  for (let n = 0; n < l.length; n++) {
    const f = l.feature(n);
    if (!(f.properties.name || "").toLowerCase().includes(q)) continue;
    const line = f.loadGeometry()[0];
    console.log(ll(f, line[Math.floor(line.length / 2)]).join(" "), f.properties.class, f.properties.name);
  }
} else if (what === "plaza") {
  const l = layers.landcover;
  for (let n = 0; n < l.length; n++) {
    const f = l.feature(n);
    if (f.type !== 3 || f.properties.subclass !== "park") continue;
    const ring = f.loadGeometry()[0];
    let a = 0,
      cx = 0,
      cy = 0;
    for (let k = 0; k < ring.length; k++) {
      const p = ring[k],
        q = ring[(k + 1) % ring.length];
      a += p.x * q.y - q.x * p.y;
      cx += p.x;
      cy += p.y;
    }
    const area = Math.abs(a / 2) * (m / f.extent) ** 2;
    console.log(ll(f, { x: cx / ring.length, y: cy / ring.length }).join(" "), Math.round(area), "m²", f.properties.name || "");
  }
} else {
  const l = layers.poi;
  for (let n = 0; n < l.length; n++) {
    const f = l.feature(n),
      p = f.properties;
    if (p.class !== what && p.subclass !== what) continue;
    console.log(ll(f, f.loadGeometry()[0][0]).join(" "), p.class, p.subclass, p.name || "");
  }
}
