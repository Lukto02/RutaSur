// Hoja de modelos de los centros de los pueblos sobre un piso liso (pueblos-edificios.js, pueblos-plaza.js): ?hoja=iglesias&noche=0|1&lejos=0|1
import * as T from "three";
import { Obra } from "../src/pueblos/pueblos-kit.js";
import * as E from "../src/pueblos/pueblos-edificios.js";
import { plaza } from "../src/pueblos/pueblos-plaza.js";
import { carteles } from "../src/pueblos/pueblos.js";
import { NIGHT } from "../src/vehiculos/models.js";
const q = new URLSearchParams(location.search),
  noche = q.get("noche") === "1",
  lejos = q.get("lejos") === "1",
  igl = (tipo, w, d, seed, estilo = "pampeano", marcas = 3) => [tipo, w > 12 ? 1.15 : 1.5, (k, l, c) => E.iglesia(k, l, { tipo, w, d, seed, estilo, marcas, poblacion: 9000, cartel: c })],
  mun = (tipo, w, d, seed, estilo = "pampeano", poblacion = 9000) => [tipo, 1.1, (k, l, c) => E.municipio(k, l, { tipo, w, d, seed, estilo, marcas: 1, poblacion, cartel: c })],
  cuadra = (n) => [[-n, -n], [n, -n], [n, n], [-n, n]],
  pl = (estilo, n, seed, poblacion, sendas = [], detalles = []) => [estilo + " " + poblacion, 0.75, (k, l, c) => plaza(k, l, { ring: cuadra(n), sendas, detalles, principal: true, pueblo: "Rauch", poblacion, estilo, seed, suelo: () => 0, cartel: c })],
  una = (nombre, f, z = 1.2) => [nombre, z, function* (k, l, c) { f(k, l, c); yield; }];
const HOJAS = {
  catedrales: [["dostorres", 35, 72, 5, "noa"], ["dostorres", 26, 60, 9, "litoral"], ["clasica", 20, 48, 3, "pampeano"], ["moderna", 26, 60, 1, "cuyo"], ["moderna", 21, 60, 2, "patagonia"], ["romanica", 22, 44, 4, "cuyo"]].map(([tipo, w, d, seed, estilo]) => [tipo, 1.15, (k, l, c) => E.iglesia(k, l, { tipo, w, d, seed, estilo, marcas: 3, poblacion: 200000, cartel: c })]),
  ciudad: [pl("noa", 50, 5, 180000, [[2.8, [[-50, 0], [50, 0]]]].map(([w, p]) => ({ w, p }))), pl("cuyo", 55, 11, 520000), pl("pampeano", 50, 5, 9000)],
  iglesias: [igl("gotica", 14, 30, 5), igl("clasica", 14, 28, 3), igl("romanica", 15, 32, 4), igl("dostorres", 20, 38, 9), igl("colonial", 14, 30, 8, "noa"), igl("colonial", 7, 16, 4, "quebrada", 0), igl("chapa", 8, 14, 3, "patagonia", 0), igl("madera", 9, 18, 6, "andino", 0), igl("moderna", 13, 22, 1), igl("moderna", 12, 22, 2), igl("gotica", 10, 20, 12, "nea", 0), igl("clasica", 9, 20, 17, "pampeano", 0)],
  publicos: [mun("salamone", 42, 18, 2), mun("salamone", 34, 16, 7), mun("italiana", 26, 18, 6), mun("italiana", 18, 14, 9, "litoral", 3000), mun("cabildo", 20, 14, 4, "noa"), mun("moderna", 24, 14, 5), mun("sureña", 18, 11, 8, "patagonia"), ["estación", 0.8, (k, l, c) => E.estacion(k, l, { w: 26, d: 8, seed: 5, letrero: "RAUCH", cartel: c })], una("galpón", (k, l) => E.galpon(k, l, { w: 30, d: 11, seed: 3 })), una("tanque ff.cc.", (k, l) => E.tanque(k, l, { seed: 1, ferroviario: true }), 2), una("tanque", (k, l, c) => E.tanque(k, l, { seed: 4, cartel: c, letrero: "RAUCH" })), una("portal Salamone", (k, l, c) => E.portal(k, l, { seed: 4, salamone: true, cartel: c }), 1.6)],
  detalle: [pl("pampeano", 26, 5, 15000), pl("noa", 26, 6, 5000), pl("cuyo", 26, 11, 20000, [], [[5, 0, 0], [7, 14, 3], [6, -13, 2]]), pl("litoral", 26, 21, 900), pl("nea", 26, 33, 3000), pl("andino", 26, 40, 3000)].map(([a, , f]) => [a, 2.6, f]),
  plazas: [pl("pampeano", 50, 5, 15000), pl("noa", 40, 6, 5000), pl("patagonia", 45, 7, 5000), pl("nea", 50, 8, 60000), pl("cuyo", 50, 11, 20000, [], [[5, 0, 0]]), pl("quebrada", 25, 12, 1500)],
}[q.get("hoja") || "iglesias"];
const cols = HOJAS.length > 6 ? 4 : 3,
  filas = Math.ceil(HOJAS.length / cols),
  W = 1920 / cols,
  H = cols === 4 ? 400 : 460,
  r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(1920, H * filas);
r.shadowMap.enabled = true;
r.toneMapping = T.ACESFilmicToneMapping;
document.body.append(r.domElement);
NIGHT.value = noche ? 1 : 0;
const scene = new T.Scene(),
  sun = new T.DirectionalLight(0xfff2dc, noche ? 0.05 : 3);
scene.background = new T.Color(noche ? 0x05070d : 0x9fc4e8);
sun.position.set(-60, 90, -70);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, far: 300 });
sun.shadow.normalBias = 0.05;
const piso = new T.Mesh(new T.PlaneGeometry(500, 500, 40, 40).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: 0x7d8468 })),
  gente = new T.Mesh(new T.BoxGeometry(0.5, 1.75, 0.3).translate(0, 0.875, 0), new T.MeshLambertMaterial({ color: 0xff7a1a }));
piso.position.y = -0.02;
piso.receiveShadow = true;
scene.add(new T.HemisphereLight(0xbfd8f5, 0x8a7f6a, noche ? 0.12 : 1.5), sun, piso, gente);
r.setScissorTest(true);
const out = [];
const armados = HOJAS.map(([nombre, zoom, f]) => {
  const k = new Obra(),
    l = new Obra(),
    textos = [];
  let peor = 0,
    t = performance.now(),
    t0 = t;
  for (const _ of f(k, l, (texto, x, y, z, w, h, o) => textos.push({ texto, y: k.o[1] + y, x: k.mundo(x, z)[0], z: k.mundo(x, z)[1], h: Math.atan2(k.s, k.c), w, alto: h, ...o }))) (peor = Math.max(peor, performance.now() - t)), (t = performance.now());
  const m = (lejos ? l : k).malla(true),
    g = new T.Group().add(...[m, lejos ? null : carteles(textos)].filter(Boolean));
  out.push(`${nombre}: ${k.triangulos} / ${l.triangulos} tri, ${(performance.now() - t0).toFixed(0)} ms (paso ${peor.toFixed(0)})`);
  return { g, zoom, m };
});
// Las texturas se piden al compilar: una pasada, esperar y dibujar de nuevo.
for (const pasada of [0, 1]) {
  armados.forEach(({ g, zoom, m }, i) => {
    scene.add(g);
    const c = new T.Box3().setFromBufferAttribute(m.geometry.attributes.position),
      s = c.getSize(new T.Vector3()),
      D = Math.max(s.x, s.y, s.z * 0.8) * 1.45 / zoom * (HOJAS.length > 6 ? 1.15 : 0.9),
      cam = new T.PerspectiveCamera(42, W / H, 0.3, 3000),
      arriba = ["plazas", "ciudad"].includes(q.get("hoja"));
    gente.position.set(3.5, 0, c.min.z - 1.5);
    cam.position.set(D * 0.42, arriba ? D * 0.42 : s.y * 0.35 + 2, c.min.z * (arriba ? 0.5 : 1) - D * 0.85);
    cam.lookAt(0, arriba ? 0 : s.y * 0.42, 0);
    const a = [(i % cols) * W, (filas - 1 - Math.floor(i / cols)) * H, W, H];
    r.setViewport(...a);
    r.setScissor(...a);
    r.render(scene, cam);
    scene.remove(g);
  });
  if (!pasada) await new Promise((ok) => setTimeout(ok, 1500));
}
globalThis.__listo = out.join("\n");
