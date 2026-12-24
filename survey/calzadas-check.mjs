// Junta, en varias ciudades con vuelo del IGN, el color medido de cada calzada y la superficie
// cargada en OSM (paved / unpaved) donde existe, y el hormigón, adoquín o asfalto de public/osm/.
// Sirve para ajustar classifySurface con datos.
// Uso, con el servidor en 5194: node survey/calzadas-check.mjs [nombre...] > survey/cache/calzadas.json
import { chromium } from "playwright";
import { orthoUrl } from "../src/mapa/ortho.js";
const spots = [
  ["escobar", -34.351408, -58.792659],
  ["tierra", -34.307157, -58.786511],
  ["cordoba", -31.4135, -64.1987],
  ["mendoza", -32.8908, -68.8443],
  ["salta", -24.7859, -65.4117],
  ["neuquen", -38.9516, -68.0591],
  ["santarosa", -36.6167, -64.2833],
  ["corrientes", -27.4692, -58.8306],
  ["posadas", -27.3671, -55.8961],
  ["trelew", -43.2489, -65.3051],
  ["sanluis", -33.3017, -66.3378],
  ["gallegos", -51.623, -69.2168],
  ["rosario", -32.9468, -60.6393],
  ["laplata", -34.9214, -57.9545],
  ["tucuman", -26.8241, -65.2226],
];
const tile = (lat, lon) => [
  Math.floor(((lon + 180) / 360) * 16384),
  Math.floor(
    ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) *
      16384,
  ),
];
const pick = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const out = {};
try {
  for (const [name, lat, lon] of spots) {
    if (pick.length && !pick.includes(name)) continue;
    if (!orthoUrl(...tile(lat, lon))) {
      console.error(name, "sin vuelo del IGN");
      continue;
    }
    const p = await browser.newPage({ viewport: { width: 640, height: 400 } });
    await p.goto(`${process.env.URL || "http://localhost:5194"}/?lat=${lat}&lon=${lon}&rumbo=0`);
    await p
      .waitForFunction(() => (globalThis.orthoStats || []).length >= 3, undefined, {
        timeout: 240000,
      })
      .catch(() => console.error(name, "menos de tres teselas a tiempo"));
    out[name] = await p.evaluate(() =>
      (globalThis.orthoStats || []).map((t) => ({
        i: t.i,
        j: t.j,
        labeled: t.labeled,
        measured: t.measured,
        paved: t.paved,
        furniture: t.furniture,
      })),
    );
    console.error(name, out[name].map((t) => t.labeled?.length).join(" "));
    await p.close();
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify(out));
