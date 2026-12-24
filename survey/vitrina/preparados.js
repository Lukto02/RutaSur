// Vitrina de models.js: cada modelo instanciado con un color (fila de adelante) y, atrás, el cuerpo
// solo con las ruedas separadas 0,6 m hacia afuera (para ver que se cortaron bien).
// ?cam=frente|atras|lado
import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { NIGHT, fullGeometry, loadModels, modelMaterial } from "../../src/vehiculos/models.js";

const q = new URLSearchParams(location.search);
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const scene = new T.Scene();
scene.background = new T.Color(0xb3d7ef);
const sun = new T.DirectionalLight(0xffe1b6, 3.6);
sun.position.set(-20, 40, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 });
const hemi = new T.HemisphereLight(0xcce2ff, 0xe5c9bd, 0.75);
scene.add(sun, hemi);
// ?noche=1: faros y ópticas prendidos (NIGHT de models.js) con la luz casi apagada.
if (q.get("noche")) {
  NIGHT.value = 1;
  sun.intensity = 0.05;
  hemi.intensity = 0.08;
  scene.background = new T.Color(0x0a0f1a);
}
const floor = new T.Mesh(new T.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x45474a, roughness: 0.9 }));
floor.receiveShadow = true;
scene.add(floor);
const colors = [0xe9ebec, 0x8e1c1e, 0x1f3a63, 0x2f6b3a, 0x16181b, 0xa7adb2, 0xc9a227];
const models = await loadModels({ lod: q.get("lod") === "1", ...(q.get("m") ? { names: q.get("m").split(",") } : {}) });
let x = -((models.size - 1) * 3.2) / 2;
let i = 0;
for (const [name, m] of models) {
  const inst = new T.InstancedMesh(fullGeometry(m), modelMaterial(m), 1);
  inst.setMatrixAt(0, new T.Matrix4().makeTranslation(x, 0, 0));
  inst.setColorAt(0, new T.Color(colors[i % colors.length]));
  inst.castShadow = inst.receiveShadow = true;
  scene.add(inst);
  // Cuerpo y ruedas sueltas, atrás.
  const mat = modelMaterial(m);
  const body = new T.InstancedMesh(m.body, mat, 1);
  body.setMatrixAt(0, new T.Matrix4().makeTranslation(x, 0, -7));
  body.setColorAt(0, new T.Color(colors[i % colors.length]));
  scene.add(body);
  for (const w of m.wheels) {
    const wm = new T.InstancedMesh(w.geometry, mat, 1);
    wm.setMatrixAt(0, new T.Matrix4().makeTranslation(x + w.x + Math.sign(w.x) * 0.6, w.y, w.z - 7));
    wm.setColorAt(0, new T.Color(0xffffff));
    scene.add(wm);
  }
  console.log(name, "tris", fullGeometry(m).attributes.position.count / 3, "ruedas", m.wheels.length, m.wheels[0]?.added ? "agregadas" : "propias", m.wheels.map((w) => [w.x, w.y, w.z, w.r].map((v) => v.toFixed(2)).join("/")).join(" "));
  x += 3.2;
  i++;
}
const cam = new T.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 500);
const v = q.get("cam") || "frente";
if (v === "frente") cam.position.set(4, 4, 8 + 1.9 * models.size);
else if (v === "atras") cam.position.set(-4, 4.4, -16 - 1.9 * models.size);
else cam.position.set(22, 2.5, -3);
cam.lookAt(0, 0.6, -2);
new HDRLoader().load("/nueve/sky.hdr", (hdr) => {
  hdr.mapping = T.EquirectangularReflectionMapping;
  scene.environment = hdr;
  scene.environmentIntensity = 0.65;
  renderer.render(scene, cam);
  document.title = "listo";
});
