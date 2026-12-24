// Un lugar hecho a mano, solo, sobre un piso liso: seis vistas (frente, tres cuartos, atrás, de arriba, de lejos y de noche).
// Al lado va una persona de 1,75 m y un auto de 4,4 × 1,5 m (cajas naranjas) para la escala. En celeste, la huella; en rojo, los choques.
import * as T from "three";
import { HITOS, Hito } from "../src/hitos/hitos.js";
import { nuevoKit } from "../src/hitos/hitos-kit.js";
import { NIGHT } from "../src/vehiculos/models.js";
const q = new URLSearchParams(location.search),
  f = HITOS.find((f) => f.id === q.get("id")),
  W = 640,
  H = 400,
  r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W * 3, H * 2);
r.shadowMap.enabled = true;
r.toneMapping = T.ACESFilmicToneMapping;
document.body.append(r.domElement);
const M = (await import(`../src/hitos/${f.zona}-modelos.js`)).default,
  h = new Hito({ ...f, rumbo: 0 }, { x: 0, z: 0 }),
  k = nuevoKit(h);
for (const _ of M[f.id](k));
const cerca = new T.Group().add(...k.cerca.mallas(true)),
  lejos = new T.Group().add(...k.lejos.mallas(false)),
  scene = new T.Scene(),
  sky = new T.HemisphereLight(0xbfd8f5, 0x8a7f6a, 1.5),
  sun = new T.DirectionalLight(0xfff2dc, 3),
  R = Math.max(h.reach, f.alto * 0.6, 8);
sun.position.set(-0.7 * R * 2, R * 2.4, -1.1 * R * 2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -R * 1.5, right: R * 1.5, top: R * 1.5, bottom: -R * 1.5, far: R * 8 });
sun.shadow.normalBias = 0.05;
const piso = new T.Mesh(new T.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: 0x7d8468 })),
  esc = new T.Group(),
  naranja = new T.MeshLambertMaterial({ color: 0xff7a1a });
piso.position.y = -0.02;
piso.receiveShadow = true;
const borde = Math.min(-2, ...h.lotes.map((q) => q.z - (q.r || q.hd))) - 4;
esc.add(new T.Mesh(new T.BoxGeometry(0.5, 1.75, 0.3).translate(-4, 0.875, borde), naranja), new T.Mesh(new T.BoxGeometry(4.4, 1.5, 1.8).translate(2, 0.75, borde), naranja));
const lineas = (lista, color) => {
  for (const q of lista) {
    const g = q.r ? new T.CylinderGeometry(q.r, q.r, 0.6, 24) : new T.BoxGeometry(q.hw * 2, 0.6, q.hd * 2),
      l = new T.LineSegments(new T.EdgesGeometry(g), new T.LineBasicMaterial({ color }));
    l.position.set(q.x, 0.3, q.z);
    if (!q.r) l.rotation.y = -Math.atan2(q.s, q.c);
    esc.add(l);
  }
};
lineas(h.lotes, 0x19c8ff);
lineas(h.solidos, 0xff2020);
scene.add(sky, sun, piso, cerca, lejos, esc);
const cam = new T.PerspectiveCamera(45, W / H, 0.3, 9000),
  y = f.alto * 0.45,
  D = Math.max(f.alto * 1.5, h.reach * 1.5, 14);
r.setScissorTest(true);
const vista = (i, pos, { far = false, noche = false, fov = 45, mira = [0, y, 0] } = {}) => {
  cerca.visible = !far;
  lejos.visible = far;
  NIGHT.value = noche ? 1 : 0;
  sky.intensity = noche ? 0.12 : 1.5;
  sun.intensity = noche ? 0.05 : 3;
  scene.background = new T.Color(noche ? 0x05070d : 0x9fc4e8);
  cam.fov = fov;
  cam.updateProjectionMatrix();
  cam.position.set(...pos);
  cam.lookAt(...mira);
  const a = [(i % 3) * W, (1 - Math.floor(i / 3)) * H, W, H];
  r.setViewport(...a);
  r.setScissor(...a);
  r.render(scene, cam);
};
vista(0, [0, 2.2, -D * 1.1]);
vista(1, [D * 0.8, D * 0.35 + 2, -D * 0.8]);
vista(2, [-D * 0.7, 3, D * 0.9]);
vista(3, [0, D * 1.9, -D * 0.5], { mira: [0, 0, 0] });
vista(4, [D * 0.8, D * 0.35 + 2, -D * 0.8], { far: true });
vista(5, [D * 0.45, 2.5, -D], { noche: true });
const p = (l) => `${Math.round(l.triangulos)} triángulos, ${l.dibujos} dibujos`,
  caja = new T.Box3().setFromObject(cerca);
globalThis.__listo = `${f.nombre} · cerca: ${p(k.cerca)} · lejos: ${p(k.lejos)} · alto real del modelo ${caja.max.y.toFixed(1)} m (ficha: ${f.alto})`;
