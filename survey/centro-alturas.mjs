// Pone en public/nueve/blocks.json (el centro porteño, district.js) las alturas medidas por el GCBA (public/tejido, CC-BY 2.5 AR).
// Las estimadas desde el satélite (GBA) daban 11 m de mediana y el microcentro salía de tres pisos, sin cañón.
//   node survey/centro-alturas.mjs entrada.json salida.json      (volver a correrlo si se rehace blocks.json; repetirlo no cambia nada)
import fs from "node:fs";
import zlib from "node:zlib";
import { medir } from "../src/mapa/tejido.js";
const [entra, sale] = process.argv.slice(2),
  I = JSON.parse(fs.readFileSync("public/tejido/indice.json", "utf8")),
  M = new Map(),
  tesela = (k) => (M.has(k) || M.set(k, fs.existsSync(`public/tejido/${k}.bin`) ? zlib.inflateSync(fs.readFileSync(`public/tejido/${k}.bin`)) : null), M.get(k)),
  metros = (b) => (b <= 100 ? b / 2 : 50 + (b - 100) * 1.5),
  RAD = Math.PI / 180, K = 6378137 * Math.cos(-34.603709 * RAD), Y = (a) => Math.log(Math.tan(Math.PI / 4 + (a * RAD) / 2)), Y0 = Y(-34.603709);
const altura = (x, z) => {
  const lon = -58.381627 + x / K / RAD, lat = (2 * Math.atan(Math.exp(Y0 - z / K)) - Math.PI / 2) / RAD,
    c = Math.floor(((lon - I.oeste) * I.kx) / I.paso), f = Math.floor(((I.norte - lat) * I.kz) / I.paso), a = Math.floor(c / I.lado), b = Math.floor(f / I.lado), d = tesela(a + "_" + b);
  return d ? metros(d[(f - b * I.lado) * I.lado + c - a * I.lado]) : 0;
};
const contains = (v, x, z) => {
  let si = false;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) if (v[i][1] > z !== v[j][1] > z && x < ((v[j][0] - v[i][0]) * (z - v[i][1])) / (v[j][1] - v[i][1]) + v[i][0]) si = !si;
  return si;
};
// Manchas del satélite que no son un edificio (sin edificio en OSM ni en la foto): centro en metros desde el Obelisco.
const FANTASMAS = [[1332, 496]]; // 2.666 m² entre los docks 6 y 7, sobre la Av. Moreau de Justo
const medio = (f, k) => { let s = 0, n = 0; for (let i = k; i < f.length; i += 2) (s += f[i] / 10), n++; return s / n; };
const filas = JSON.parse(fs.readFileSync(entra, "utf8")).filter((f) => !FANTASMAS.some(([x, z]) => Math.hypot(medio(f, 1) - x, medio(f, 2) - z) < 2)), cuantil = (l, q) => l.sort((a, b) => a - b)[Math.floor(l.length * q)] / 10,
  antes = filas.map((f) => f[0]);
let sin = 0, disparejos = 0;
for (const f of filas) {
  const v = [];
  for (let k = 1; k < f.length; k += 2) v.push([f[k] / 10, f[k + 1] / 10]);
  const m = medir(v, altura, contains);
  if (!m) { sin++; continue; }
  if (m.disparejo > 8) disparejos++;
  f[0] = Math.round(10 * Math.max(3.4, m.alto + 0.6));
}
const ahora = filas.map((f) => f[0]);
console.log("huellas", filas.length, "sin medida", sin, "disparejas", disparejos);
for (const q of [0.1, 0.25, 0.5, 0.75, 0.9, 0.99]) console.log("p" + q * 100, cuantil(antes, q), "→", cuantil(ahora, q));
fs.writeFileSync(sale, JSON.stringify(filas));
