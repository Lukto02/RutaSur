// Muestrario de edificios armados con el Neighborhood de verdad (suburb.js) sobre un piso liso, para mirar cada tipo sin cargar el mundo.
//   ?ll=-31.42,-64.19 (la región) &hora=dia|noche &que=casas,medios,torres,industria,escuela,hospital,hiper,plaza (qué manzanas) &detalle=0 (de lejos)
import * as T from "three";
import { Neighborhood } from "../src/barrios/suburb.js";
import { regional } from "../src/barrios/regional.js";
import { clima, wallClima } from "../src/barrios/desgaste.js";
import { nightUniforms } from "../src/cielo/daylight.js";
const q = new URLSearchParams(location.search), ll = (q.get("ll") || "-34.35,-58.79").split(",").map(Number), W = 1280, H = 720;
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H);
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFSoftShadowMap;
r.toneMapping = T.ACESFilmicToneMapping;
document.body.append(r.domElement);
const casas = [], calles = [];
const rect = (x, z, w, d, h, o = {}) => casas.push({ vertices: [[x, z], [x + w, z], [x + w, z + d], [x, z + d]], h, x: x + w / 2, z: z + d / 2, area: w * d, coverage: 0.5, ...o });
// Cada manzana: una vereda de enfrente (z < 0) y una de este lado (z > 0) de una calle de 9 m que corre en x.
const MANZANAS = {
  casas(x) { for (const s of [-1, 1]) for (let i = 0, u = 0; u < 84; i++) { const w = 8 + ((i * 7 + (s > 0 ? 3 : 0)) % 5) * 1.6, d = 13 + (i % 4) * 3; rect(x + u, s > 0 ? 7.6 : -7.6 - d, w, d, (i % 4 === 3 ? 2 : 1) * 3.1 + 0.5, { poiNear: i % 3 ? 0 : 5 }); u += w; } },
  medios(x) { for (const s of [-1, 1]) for (let i = 0, u = 0; u < 90; i++) { const w = 9 + ((i * 5 + (s > 0 ? 2 : 0)) % 4) * 3, d = 18 + (i % 3) * 5, p = [4, 6, 2, 5, 8, 3, 7][(i + (s > 0 ? 3 : 0)) % 7]; rect(x + u, s > 0 ? 7.6 : -7.6 - d, w, d, p * 3.1 + 0.4, { poiNear: 4 }); u += w; } },
  torres(x) { for (const s of [-1, 1]) for (let i = 0, u = 0; u < 90; i++) { const w = 12 + (i % 3) * 5, d = 20 + (i % 2) * 6, p = [12, 9, 15, 2, 10, 13][(i + (s > 0 ? 2 : 0)) % 6]; rect(x + u, s > 0 ? 7.6 : -7.6 - d, w, d, p * 3 + 0.4, { poiNear: 4 }); u += w + (i % 3 === 2 ? 6 : 0); } },
  industria(x) { for (const s of [-1, 1]) for (let i = 0, u = 0; u < 120; i++) { const w = [26, 40, 22, 34][(i + (s > 0 ? 1 : 0)) % 4], d = [40, 48, 30, 60][i % 4]; rect(x + u, s > 0 ? 9 : -9 - d, w, d, [7, 9.5, 6, 8][i % 4], { zone: "industrial", coverage: 0.4 }); u += w + (i % 2 ? 5 : 0); } },
  escuela(x) { rect(x, -7.6 - 24, 46, 24, 7, { school: true }); rect(x + 52, -7.6 - 20, 34, 20, 4.2, { school: true }); rect(x, 7.6, 40, 22, 4.4, { school: true }); rect(x + 48, 7.6, 14, 28, 10, { church: true }); },
  hospital(x) { rect(x, -10 - 26, 70, 26, 17, { institucion: true, uso: "inst", publico: "hospital" }); rect(x + 8, 10, 26, 30, 7, { publico: "comisaria" }); },
  hiper(x) { rect(x, -24 - 60, 90, 60, 10, { box: true, uso: "hiper" }); rect(x, 8, 60, 45, 9, { box: true, uso: "hiper" }); },
  plaza(x) { const c = [x + 30, -30]; casas.push({ vertices: Array.from({ length: 12 }, (_, k) => [c[0] + 6 * Math.cos((k * Math.PI) / 6), c[1] + 6 * Math.sin((k * Math.PI) / 6)]), h: 9, x: c[0], z: c[1], area: 108, coverage: 0.02, osm: true, glorieta: true }); },
};
const orden = (q.get("que") || "casas,medios,torres,industria,escuela,hospital,hiper").split(",");
const inicio = {};
orden.forEach((k, i) => (MANZANAS[k]((inicio[k] = i * 170)), 0));
const calle = [-500, 0, 2000, 0, 9, "secondary"];
const g = new T.Group(), n = new Neighborhood(g, casas, [], () => 0, (x, z, p = 0) => Math.abs(z) < 4.5 + p && calle, [], { all: 200, shops: [] });
n.ll = () => ll;
if (q.get("poi") !== "0") for (const c of casas) c.poiNear ??= 0;
const scene = new T.Scene();
scene.background = new T.Color(q.get("hora") === "noche" ? 0x070b14 : 0x86b4e0);
nightUniforms.night.value = q.get("hora") === "noche" ? 1 : 0;
const sol = new T.DirectionalLight(0xfff2dc, q.get("hora") === "noche" ? 0.05 : 3);
sol.castShadow = true;
sol.shadow.mapSize.set(4096, 4096);
Object.assign(sol.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, far: 500 });
sol.shadow.normalBias = 0.06;
const piso = (w, y, c) => { const m = new T.Mesh(new T.PlaneGeometry(3000, w).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: c })); m.position.y = y; m.receiveShadow = true; scene.add(m); };
piso(400, -0.03, 0x7d8a5c), piso(15.2, 0.03, regional(...ll).calle.vereda), piso(9, 0.06, 0x55565a);
scene.add(new T.HemisphereLight(0xbfd8f5, 0x8a7f6a, q.get("hora") === "noche" ? 0.1 : 1.5), sol, sol.target, g);
wallClima.value = clima(...ll);
const cam = new T.PerspectiveCamera(60, W / H, 0.1, 900);
/** Una vista de la manzana `k`: ojo y mira relativos a su comienzo. Devuelve los triángulos de lo armado. */
globalThis.__vista = async (k, ojo, mira, fov = 60, cerca = true) => {
  const x0 = inicio[k];
  for (const c of [...n.cells.values()]) c.detailVersion ??= undefined;
  for (let i = 0; i < 40; i++) n.update(x0 + ojo[0] + (cerca ? 0 : 400), cerca ? ojo[2] : 0, 900);
  g.traverse((m) => m.isMesh && ((m.castShadow = true), (m.receiveShadow = true)));
  cam.fov = fov;
  cam.updateProjectionMatrix();
  cam.position.set(x0 + ojo[0], ojo[1], ojo[2]);
  cam.lookAt(x0 + mira[0], mira[1], mira[2]);
  sol.target.position.set(x0 + 45, 0, 0);
  sol.position.set(x0 + 45 - 90, 160, 110);
  for (let i = 0; i < 3; i++) { r.render(scene, cam); await new Promise((f) => setTimeout(f, i ? 60 : 500)); }
  let tri = 0, by = 0;
  g.traverse((m) => { if (!m.isMesh) return; tri += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; for (const a of Object.values(m.geometry.attributes)) by += a.array.byteLength; });
  return `${k}: ${Math.round(tri)} tri, ${(by / 1e6).toFixed(1)} MB, dibujados ${r.info.render.triangles}`;
};
globalThis.__listo = true;
