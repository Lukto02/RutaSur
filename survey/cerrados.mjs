// Barrios cerrados de la tesela z14 de OpenFreeMap en (lat, lon): cada polígono de landuse (y de park,
// por si acaso) con cuántos tramos de calles privadas (transportation access=no, minor/service) tiene
// adentro, y cuántos de esos tramos quedan sin ningún polígono que los contenga. Para decidir de dónde
// sale el contorno del paredón. Uso: node survey/cerrados.mjs lat lon
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
const [lat, lon] = process.argv.slice(2, 4).map(Number);
const N = 16384;
const i = Math.floor(((lon + 180) / 360) * N),
  j = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * N);
const tj = await (await fetch("https://tiles.openfreemap.org/planet")).json();
const url = tj.tiles[0].replace("{z}", 14).replace("{x}", i).replace("{y}", j);
const layers = new VectorTile(new Pbf(new Uint8Array(await (await fetch(url)).arrayBuffer()))).layers;
const m = (40075016.7 * Math.cos((lat * Math.PI) / 180)) / N;
const ll = (x, y) => {
  const X = i + x / 4096,
    Y = j + y / 4096;
  return [((Math.atan(Math.sinh(Math.PI * (1 - (2 * Y) / N))) * 180) / Math.PI).toFixed(6), ((X / N) * 360 - 180).toFixed(6)];
};
const inRing = (ring, x, y) => {
  let c = false;
  for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
    const p = ring[a],
      q = ring[b];
    if (p.y > y !== q.y > y && x < ((q.x - p.x) * (y - p.y)) / (q.y - p.y) + p.x) c = !c;
  }
  return c;
};
// Tramos privados (punto medio) y públicos.
const priv = [];
const tr = layers.transportation;
const kinds = {};
for (let n = 0; n < tr.length; n++) {
  const f = tr.feature(n),
    p = f.properties;
  if (f.type !== 2) continue;
  const key = `${p.class}${p.access ? "/" + p.access : ""}`;
  kinds[key] = (kinds[key] || 0) + 1;
  if (p.access !== "no" || !["minor", "service"].includes(p.class)) continue;
  for (const line of f.loadGeometry())
    for (let k = 1; k < line.length; k++) priv.push({ x: (line[k - 1].x + line[k].x) / 2, y: (line[k - 1].y + line[k].y) / 2, hit: false });
}
console.log("calles:", JSON.stringify(kinds));
console.log("tramos privados:", priv.length);
for (const name of ["landuse", "park", "landcover"]) {
  const l = layers[name];
  if (!l) continue;
  for (let n = 0; n < l.length; n++) {
    const f = l.feature(n);
    if (f.type !== 3) continue;
    for (const ring of f.loadGeometry()) {
      let a = 0;
      for (let k = 0; k < ring.length; k++) {
        const p = ring[k],
          q = ring[(k + 1) % ring.length];
        a += p.x * q.y - q.x * p.y;
      }
      if (a < 0) continue; // agujeros (en las teselas MVT los exteriores van en sentido horario: área > 0 en y hacia abajo)
      const inside = priv.filter((s) => inRing(ring, s.x, s.y));
      if (inside.length < 3) continue;
      inside.forEach((s) => (s.hit = true));
      const area = (a / 2) * (m / f.extent) ** 2;
      const c = ring.reduce((s, p) => [s[0] + p.x / ring.length, s[1] + p.y / ring.length], [0, 0]);
      console.log(name, f.properties.class, f.properties.subclass || "", Math.round(area / 1e4) + " ha", inside.length, "privados", ll(...c).join(" "), f.properties.name || "");
    }
  }
}
console.log("privados fuera de todo polígono:", priv.filter((s) => !s.hit).length);
