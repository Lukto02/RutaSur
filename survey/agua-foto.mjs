// El color de los lagos y ríos anchos en la foto satelital del juego (Sentinel-2 cloudless de EOX), medido adentro del agua del mapa base y guardado en
// src/terreno/agua-foto.js: el juego no baja nada de más y dos teselas vecinas leen lo mismo.   node survey/agua-foto.mjs [cuadros.json]
// Dos servicios que el juego ya usa, de a 6 pedidos por vez; lo bajado queda en survey/cache/agua2/z9/.
import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import sharp from "sharp";
import fs from "node:fs";
import { rasterize } from "../src/terreno/relieve.js";
const Z = 9, N = 2 ** Z, DIR = "survey/cache/agua2/z9/", PASO = 32;
fs.mkdirSync(DIR, { recursive: true });
const template = (await (await fetch("https://tiles.openfreemap.org/planet")).json()).tiles[0];
const lonDe = (x) => (x / N) * 360 - 180, latDe = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / N))) * 180) / Math.PI;
const yDe = (lat) => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * N; };
const baja = async (url, f) => {
  if (fs.existsSync(DIR + f)) return fs.readFileSync(DIR + f);
  for (let k = 0; ; k++) {
    const r = await fetch(url).catch(() => null);
    if (r?.ok || r?.status === 204) { const b = Buffer.from(await r.arrayBuffer()); fs.writeFileSync(DIR + f, b); return b; }
    if (k > 3) throw new Error(url + " " + r?.status);
    await new Promise((ok) => setTimeout(ok, 1500 * (k + 1)));
  }
};
// El país, a lo ancho: [lat, oeste, este].
const ANCHO = [[-21.7, -67.3, -62], [-24, -68.7, -57], [-26, -69, -53.6], [-28, -69.7, -53.5], [-31, -71, -57], [-35, -70.7, -56.3], [-38.5, -71.5, -57], [-41, -72.2, -61.8], [-44, -72.4, -63.4], [-47, -72.7, -65.3], [-50, -73.7, -67.3], [-52.5, -72.5, -67.8], [-55.2, -72, -63.6]];
const lados = (lat) => { let k = 1; while (k < ANCHO.length - 1 && ANCHO[k][0] > lat) k++; const [a, o, e] = ANCHO[k - 1], [b, p, f] = ANCHO[k], t = Math.min(1, Math.max(0, (a - lat) / (a - b))); return [Math.min(o, p) * 1 + 0 * t, Math.max(e, f)]; };
const lista = [];
for (let y = Math.floor(yDe(-21.7)); y <= Math.floor(yDe(-55.1)); y++) { const [o, e] = lados(latDe(y + 0.5)); for (let x = Math.floor(((o + 180) / 360) * N); x <= Math.floor(((e + 180) / 360) * N); x++) lista.push([x, y]); }
console.log(lista.length, "cuadros");
const out = { lake: [], river: [] };
let hechos = 0, fotos = 0;
async function cuadro([x, y]) {
  const buf = await baja(template.replace("{z}", Z).replace("{x}", x).replace("{y}", y), `${x}-${y}.pbf`), W = buf.length ? new VectorTile(new Pbf(new Uint8Array(buf))).layers.water : null;
  let foto = null;
  for (const cls of ["lake", "river"]) {
    const m = new Uint8Array(65536);
    for (let k = 0; k < (W?.length || 0); k++) {
      const f = W.feature(k), c = f.properties.class;
      if (f.type !== 3 || f.properties.intermittent || (cls === "river" ? c !== "river" : c !== "lake" && c !== "lagoon" && c !== "reservoir")) continue;
      const r = rasterize(f.loadGeometry().map((q) => q.map((p) => [(p.x / W.extent) * 256, (p.y / W.extent) * 256])), 0, 0, 256, 256, 1);
      for (let i = 0; i < 65536; i++) if (r[i]) m[i] = 1;
    }
    const cel = new Map();
    for (let j = 1; j < 255; j++) for (let i = 1; i < 255; i++) {
      const q = j * 256 + i;
      if (m[q] && m[q + 1] && m[q - 1] && m[q + 256] && m[q - 256] && (cls === "river" || (m[q + 257] && m[q - 257] && m[q + 255] && m[q - 255]))) { const c = (j / PASO | 0) * 8 + (i / PASO | 0); (cel.get(c) || cel.set(c, []).get(c)).push(q); }
    }
    for (const px of cel.values()) {
      if (px.length < 12) continue; // un brazo angosto: los bordes ensucian el color
      if (!foto) { foto = await sharp(await baja(`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/${Z}/${y}/${x}.jpg`, `${x}-${y}.jpg`)).removeAlpha().raw().toBuffer(); fotos++; }
      const med = [0, 1, 2].map((c) => px.map((q) => foto[q * 3 + c]).sort((a, b) => a - b)[px.length >> 1]), luz = px.map((q) => foto[q * 3] + foto[q * 3 + 1] + foto[q * 3 + 2]).sort((a, b) => a - b), n = px.length;
      // Seco, con hielo o mitad tierra: la foto no dice de qué color es el agua.
      if (Math.max(...med) > 165 || luz[Math.floor(n * 0.85)] - luz[Math.floor(n * 0.15)] > 110) continue;
      out[cls].push([latDe(y + px.reduce((s, q) => s + (q >> 8) + 0.5, 0) / n / 256), lonDe(x + px.reduce((s, q) => s + (q & 255) + 0.5, 0) / n / 256), ...med, n]);
    }
  }
  if (++hechos % 100 === 0) console.log(hechos, "fotos", fotos, "lagos", out.lake.length, "ríos", out.river.length);
}
const cola = [...lista];
await Promise.all(Array.from({ length: 6 }, async () => { while (cola.length) await cuadro(cola.shift()).catch((e) => console.log("FALTA", e.message)); }));
for (const c of ["lake", "river"]) out[c].sort((a, b) => b[0] - a[0] || a[1] - b[1]);
fs.writeFileSync("survey/cache/agua2/foto.json", JSON.stringify(out));
console.log("lagos", out.lake.length, "ríos", out.river.length);
// A una tabla corta: de los puntos vecinos de color parecido queda uno. Nueve letras por punto: lat, lon (centésimas de grado) y rojo, verde y azul de a 5.
const cod = (v, n) => Math.max(0, Math.round(v)).toString(36).padStart(n, "0").slice(-n);
const textos = {};
for (const c of ["lake", "river"]) {
  const quedan = [];
  for (const p of [...out[c]].sort((a, b) => b[5] - a[5])) {
    const k = Math.cos((p[0] * Math.PI) / 180);
    if (!quedan.some((q) => Math.hypot(q[0] - p[0], (q[1] - p[1]) * k) < 0.15 && Math.hypot(q[2] - p[2], q[3] - p[3], q[4] - p[4]) < 16)) quedan.push(p);
  }
  textos[c] = quedan.sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((p) => cod(-p[0] * 100, 3) + cod(-p[1] * 100, 3) + p.slice(2, 5).map((v) => cod(v / 5, 1)).join("")).join("");
  console.log(c, quedan.length, "puntos");
}
const lineas = (t) => (t.match(/.{1,171}/g) || []).map((l) => `  "${l}"`).join(" +\n");
fs.writeFileSync("survey/cache/agua2/agua-foto-datos.txt", `const LAGOS =\n${lineas(textos.lake)};\nconst RIOS =\n${lineas(textos.river)};\n`);
