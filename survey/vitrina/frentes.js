// Cuadras de mentira con las casas de suburb.js de verdad (Neighborhood.build), la luz y el post-proceso del
// juego, sin mapa: se ve en segundos lo que en el juego tarda minutos. Una imagen por escena.
// ?e=centro-cba,barrio-moron&hora=14.5&w=1100 (ver ESCENAS). Ver survey/frentes.mjs.
import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { AMBIENT, daylight } from "../../src/cielo/daylight.js";
import { Post, makeSun } from "../../src/graficos/post.js";
import { Neighborhood } from "../../src/barrios/suburb.js";

// ll: punto (define la región); pisos: altura de cada lote en pisos; ancho: frente de los lotes; via: clase
// de la calle; cob: parte construida; locales: negocios a menos de 40 m; loma: pendiente a lo largo;
// ojo: cámara [x, y, z] y mira [x, y, z] (la calle va por el eje x, de z -5 a 5).
export const ESCENAS = {
  "centro-cba": { ll: [-31.419, -64.193], pisos: [9, 2, 11, 5, 1, 12, 8, 2, 10, 6], ancho: 14, via: "secondary", cob: 0.6, locales: 6, loma: 0.05 },
  "centro-ros": { ll: [-32.948, -60.652], pisos: [2, 7, 1, 2, 9, 3, 1, 2, 5, 2, 2, 8], ancho: 10, via: "minor", cob: 0.6, locales: 2 },
  "centro-bb": { ll: [-38.72, -62.26], pisos: [1, 2, 1, 1, 2, 1, 3, 1, 2, 1, 1, 2], ancho: 11, via: "tertiary", cob: 0.6, locales: 6 },
  "barrio-moron": { ll: [-34.65, -58.62], pisos: [1, 1, 2, 1, 1, 2, 1, 1, 1, 2, 1, 1], ancho: 9, via: "minor", cob: 0.4, locales: 0 },
  "bloque-gba": { ll: [-34.65, -58.62], pisos: [1, 2, 1], ancho: 42, via: "minor", cob: 0.5, locales: 1 },
  echesortu: { ll: [-32.948, -60.675], pisos: [1, 2, 1, 1, 2, 1, 2, 1, 1, 2, 1, 1], ancho: 9, via: "minor", cob: 0.5, locales: 0 },
  "echesortu-lejos": { ll: [-32.948, -60.675], pisos: [1, 2, 1, 1, 2, 1, 2, 1, 1, 2, 1, 1], ancho: 9, via: "minor", cob: 0.5, locales: 0, ojo: [-190, 1.6, 1], mira: [0, 4, -10], fov: 14 },
  troncos: { ll: [-38.016, -57.559], pisos: [2, 2, 2, 1, 2, 2, 2, 1, 2, 2], ancho: 11, sep: 4, retiro: 11, via: "minor", cob: 0.25, locales: 0 },
  loma: { ll: [-31.40, -64.21], pisos: [1, 1, 2, 1, 1, 2, 1, 4, 1, 2], ancho: 11, via: "secondary", cob: 0.6, locales: 4, loma: 0.09 },
};
const q = new URLSearchParams(location.search),
  names = (q.get("e") || Object.keys(ESCENAS).join(",")).split(","),
  hour = Number(q.get("hora")) || 14.5,
  W = Number(q.get("w")) || 1100,
  H = Math.round(W * 0.56);
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H);
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFShadowMap;
const L = daylight(hour);
r.toneMappingExposure = L.exposure;
const s = new T.Scene(),
  sun = makeSun(L.sunColor, L.sunIntensity);
sun.position.copy(L.dir).multiplyScalar(150);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.normalBias = 0.06;
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 400 });
s.add(sun, new T.HemisphereLight(L.hemiSky, L.hemiGround, L.hemiIntensity));
s.background = new T.Color().setRGB(...L.sky.horizon);
const post = new Post(r);
s.environment = await new HDRLoader().loadAsync("/nueve/sky.hdr");
s.environment.mapping = T.EquirectangularReflectionMapping;
s.environmentIntensity = AMBIENT;
const out = document.createElement("canvas"),
  ctx = out.getContext("2d");
out.width = W;
out.height = H * names.length;
document.body.append(out);
const info = [];
let first = true;
for (const [i, name] of names.entries()) {
  const E = ESCENAS[name],
    group = new T.Group(),
    ground = (x) => (E.loma || 0) * x,
    houses = [];
  for (const side of [-1, 1]) {
    let x = (-E.pisos.length * (E.ancho + (E.sep || 0))) / 2 + (side > 0 ? 3 : 0);
    E.pisos.forEach((_, k) => {
      const f = E.pisos[side < 0 ? k : (k * 5 + 3) % E.pisos.length],
        w = E.ancho * (0.85 + 0.3 * ((k * 7 + (side > 0 ? 3 : 0)) % 5) / 4),
        z0 = side * (E.retiro || 8),
        z1 = side * ((E.retiro || 8) + 14 + (k % 3) * 2),
        v = [[x, z0], [x + w, z0], [x + w, z1], [x, z1]];
      houses.push({ vertices: v, h: f * 3.1 + 0.4, x: x + w / 2, z: (z0 + z1) / 2, area: w * Math.abs(z1 - z0), coverage: E.cob });
      x += w + (E.sep || 0);
    });
  }
  const road = [-500, 0, 500, 0, 10, E.via],
    overlaps = (x, z, pad = 0) => Math.abs(z) < 5 + pad && road,
    shops = [];
  for (let k = 0; k < (E.locales ? 150 : 0); k++) shops.push({ x: 9999, z: 9999 });
  const n = new Neighborhood(group, houses, [], ground, overlaps, [], { all: 200, shops });
  for (const h of houses) h.poiNear = E.locales;
  n.ll = () => E.ll;
  const t0 = performance.now();
  n.update(0, 0, 400);
  const ms = performance.now() - t0;
  const tilt = Math.atan(E.loma || 0);
  for (const [z, w, y, c] of [[0, 10, 0, 0x55565a], [-6.5, 3, 0.15, 0xaca79c], [6.5, 3, 0.15, 0xaca79c], [-40, 64, -0.02, 0x6f7a4e], [40, 64, -0.02, 0x6f7a4e]]) {
    const m = new T.Mesh(new T.PlaneGeometry(600, w).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: c }));
    m.position.set(0, y, z);
    m.rotation.z = tilt;
    m.receiveShadow = true;
    group.add(m);
  }
  s.add(group);
  const ex = E.ojo?.[0] ?? -38,
    cam = new T.PerspectiveCamera(E.fov || 50, W / H, 0.1, 900);
  cam.position.set(ex, (E.ojo?.[1] ?? 1.6) + ground(ex), E.ojo?.[2] ?? 3);
  cam.lookAt(...(E.mira || [-8, 5 + ground(-8), -12]));
  cam.updateMatrixWorld();
  if (first) {
    // Las texturas de walls.js se piden al compilar: un cuadro de prueba y a esperarlas.
    post.render(s, cam);
    await new Promise((ok) => setTimeout(ok, 2500));
    first = false;
  }
  r.shadowMap.needsUpdate = true;
  post.render(s, cam);
  ctx.drawImage(r.domElement, 0, i * H);
  ctx.fillStyle = "#ff0";
  ctx.font = "16px sans-serif";
  ctx.fillText(name, 8, i * H + 20);
  let tri = 0;
  group.traverse((m) => m.geometry?.index && (tri += m.geometry.index.count / 3));
  info.push(`${name}: ${houses.length} casas, ${tri} triángulos, ${group.children.length - 5} mallas, armado ${ms.toFixed(0)} ms`);
  s.remove(group);
}
globalThis.__medidas = info.join("\n");
document.title = "listo";
