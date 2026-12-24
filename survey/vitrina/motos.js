// Vitrina de motos.js: adelante cada tipo con piloto, reparto y acompañante (un color por fila);
// atrás, estacionadas con la pata de costado. ?cam=tres|lado|frente|atras&noche=1&lod=1
import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { NIGHT } from "../../src/vehiculos/models.js";
import { MOTOS, loadedMotos, loadMotos, parkedMotos } from "../../src/vehiculos/motos.js";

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
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15 });
const hemi = new T.HemisphereLight(0xcce2ff, 0xe5c9bd, 0.75);
scene.add(sun, hemi);
if (q.get("noche")) {
  NIGHT.value = 1;
  sun.intensity = 0.05;
  hemi.intensity = 0.08;
  scene.background = new T.Color(0x0a0f1a);
}
const floor = new T.Mesh(new T.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x45474a, roughness: 0.9 }));
floor.receiveShadow = true;
scene.add(floor);
await loadMotos({ lod: q.get("lod") !== "0" });
const colors = [0x9a1c1c, 0x1f3a63, 0x16181b, 0xd8dadc, 0x2f6b3a, 0xc9a227, 0x5a5d62, 0xb5651d, 0x7d1f5a];
const types = Object.keys(MOTOS);
const m4 = new T.Matrix4();
types.forEach((type, i) => {
  ["", "-reparto", "-dos"].forEach((suffix, j) => {
    const model = loadedMotos.get(type + suffix);
    if (!model) return;
    const inst = new T.InstancedMesh(model.full, model.material, 1);
    inst.setMatrixAt(0, m4.makeTranslation((i - (types.length - 1) / 2) * 2.2, 0, -j * 2.6));
    inst.setColorAt(0, new T.Color(colors[(i + j) % colors.length]));
    inst.castShadow = inst.receiveShadow = true;
    scene.add(inst);
    if (!suffix) console.log(type, "triángulos", model.full.attributes.position.count / 3, "L", model.L, "W", model.W.toFixed(2));
  });
});
// Estacionadas: una fila atrás, cada una mirando al cordón a 45°.
const parked = [];
for (let k = 0; k < 8; k++) parked.push({ P: [(k - 3.5) * 1.1, 0, -9.5], fx: Math.sin(-0.7), fz: Math.cos(-0.7), seed: k * 7.3 + 1, color: colors[k % colors.length] });
for (const m of parkedMotos(parked)) scene.add(m);
const cam = new T.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 500);
const v = q.get("cam") || "tres";
if (v === "tres") cam.position.set(7, 3.2, 7);
else if (v === "lado") cam.position.set(16, 1.6, -3.5);
else if (v === "frente") cam.position.set(0, 2.2, 10);
else if (v === "faros") cam.position.set(0, 1.1, 5.5);
else if (v === "cerca") cam.position.set(-7.2, 1.3, 1.2);
else if (v === "estac") cam.position.set(0, 2.2, -3.5);
else if (v === "dos") cam.position.set(-1.1, 1.9, -9.2);
else cam.position.set(-4, 3, -17);
// cerca: de costado, la columna de la izquierda (la Cub y la Wave con piloto, reparto y acompañante).
// dos: de atrás y arriba, la fila con acompañante (dónde se agarra).
if (v === "cerca") cam.lookAt(-3.3, 0.75, -1.6);
else if (v === "dos") cam.lookAt(-1.1, 0.9, -5.2);
else if (v === "estac") cam.lookAt(0, 0.6, -9.5);
else cam.lookAt(0, 0.6, v === "atras" ? -4 : -3);
new HDRLoader().load("/nueve/sky.hdr", (hdr) => {
  hdr.mapping = T.EquirectangularReflectionMapping;
  scene.environment = hdr;
  scene.environmentIntensity = q.get("noche") ? 0.05 : 0.65;
  renderer.render(scene, cam);
  document.title = "listo";
});
