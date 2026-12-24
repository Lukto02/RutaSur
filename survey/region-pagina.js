// Una cuadra de casas por región, armada con el Neighborhood de verdad (suburb.js, regional.js) sobre un piso liso, para mirar los estilos sin
// cargar el mundo: ?r=quebrada,calchaqui,...   Es de día, sin árboles ni calle de verdad.
import * as T from "three";
import { Neighborhood } from "../src/barrios/suburb.js";
import { regional } from "../src/barrios/regional.js";
import { clima, wallClima } from "../src/barrios/desgaste.js";
const R = {
  quebrada: [-23.747, -65.4995], humahuaca: [-23.205, -65.349], calchaqui: [-25.12, -66.164], cafayate: [-26.073, -65.976], riojano: [-29.163, -67.497], barreal: [-31.65, -69.47],
  andino: [-40.157, -71.353], chalten: [-49.331, -72.886], esquel: [-42.911, -71.319], gales: [-43.289, -65.492], trelew: [-43.255, -65.31], patagonia: [-45.865, -67.481], gallegos: [-51.623, -69.216],
  fueguino: [-54.807, -68.308], misiones: [-27.486, -55.12], ibera: [-28.538, -57.172], pampeano: [-34.248, -59.472], moises: [-30.719, -61.476],
};
const lista = (new URLSearchParams(location.search).get("r") || Object.keys(R).join(",")).split(","),
  cols = Math.min(3, lista.length), W = 1920 / cols, H = 330, filas = Math.ceil(lista.length / cols);
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(1920, H * filas);
r.shadowMap.enabled = true;
r.toneMapping = T.ACESFilmicToneMapping;
r.setScissorTest(true);
document.body.append(r.domElement);
const escenas = lista.map((k) => {
  const ll = R[k], g = new T.Group(), casas = [], calle = [-500, 0, 500, 0, 9, "minor"];
  for (const s of [-1, 1])
    for (let i = 0, x = -30; x < 74; i++) {
      const w = 8 + ((i * 7 + (s > 0 ? 3 : 0)) % 5) * 1.6, retiro = i % 4 === 2 ? 11 : 7.6, f = i % 5 === 3 ? 2 : 1, z0 = s * retiro, z1 = s * (retiro + 11);
      casas.push({ vertices: [[x, z0], [x + w, z0], [x + w, z1], [x, z1]], h: f * 3.1 + 0.5 + (i % 3) * 0.2, x: x + w / 2, z: (z0 + z1) / 2, area: w * 11, coverage: 0.4 });
      x += w + (i % 3 === 1 ? 2.2 : 0);
    }
  const n = new Neighborhood(g, casas, [], () => 0, (x, z, q = 0) => Math.abs(z) < 4.5 + q && calle, [], { all: 200, shops: [] });
  n.ll = () => ll;
  casas.forEach((c, i) => (c.poiNear = i % 3 ? 0 : 5));
  const scene = new T.Scene();
  scene.background = new T.Color(0x86b4e0);
  const sol = new T.DirectionalLight(0xfff2dc, 3);
  sol.position.set(-50, 80, 45);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -80, right: 80, top: 60, bottom: -60, far: 300 });
  sol.shadow.normalBias = 0.05;
  const piso = (w, y, c) => { const m = new T.Mesh(new T.PlaneGeometry(400, w).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: c })); m.position.y = y; m.receiveShadow = true; scene.add(m); };
  piso(120, -0.03, 0x8d836c), piso(15, 0.03, regional(...ll).calle.vereda), piso(9, 0.06, 0x55565a);
  scene.add(new T.HemisphereLight(0xbfd8f5, 0x8a7f6a, 1.5), sol, g);
  for (let q = 0; q < 60; q++) n.update(-24, 0, 600);
  g.traverse((m) => m.isMesh && ((m.castShadow = true), (m.receiveShadow = true)));
  let tri = 0;
  g.traverse((m) => m.isMesh && (tri += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3));
  return { scene, ll, k, tri };
});
const pinta = () => escenas.forEach(({ scene, ll }, i) => {
  wallClima.value = clima(...ll);
  const cam = new T.PerspectiveCamera(58, W / H, 0.1, 500), x = (i % cols) * W, y = (filas - 1 - Math.floor(i / cols)) * H;
  cam.position.set(-24, 2, 1.5);
  cam.lookAt(6, 2.1, -0.6);
  r.setViewport(x, y, W, H), r.setScissor(x, y, W, H);
  r.render(scene, cam);
});
pinta();
setTimeout(() => { pinta(); globalThis.__listo = escenas.map((e) => `${e.k} ${e.tri}`).join(" · "); }, 6000);
