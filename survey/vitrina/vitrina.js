// Vitrina de los autos de vehicles.js con la luz del juego (sol, hemisferio y el HDR del cielo).
// http://localhost:5194/survey/vitrina/?cam=frente|atras|lado&lod=0|1
import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { KINDS, pickColor, shared, vehicleMaterial } from "../../src/vehiculos/vehicles.js";

const q = new URLSearchParams(location.search);
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const scene = new T.Scene();
scene.background = new T.Color(0xb3d7ef);
const sun = new T.DirectionalLight(0xffe1b6, 3.28);
sun.position.set(-30, 40, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 });
scene.add(sun, new T.HemisphereLight(0xcce2ff, 0xe5c9bd, 1.2));
const floor = new T.Mesh(new T.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x45474a, roughness: 0.9 }));
floor.receiveShadow = true;
scene.add(floor);
const mat = vehicleMaterial();
const kinds = Object.keys(KINDS);
let x = -((kinds.length - 1) * 3.2) / 2;
kinds.forEach((k, i) => {
  const mesh = new T.InstancedMesh(shared(k, { lod: +(q.get("lod") || 0) }), mat, 1);
  mesh.setMatrixAt(0, new T.Matrix4().makeTranslation(k === "bus" ? x + 1 : x, 0, k === "bus" ? -3 : 0));
  mesh.setColorAt(0, new T.Color(k === "bus" ? 0x1f5fb5 : pickColor([0, 70, 30, 65, 52, 80, 0][i])));
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  x += k === "bus" ? 4 : 3.2;
});
const cam = new T.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 500);
const v = q.get("cam") || "frente";
if (v === "frente") cam.position.set(4, 2.6, 13);
else if (v === "atras") cam.position.set(-4, 2.6, -13);
else cam.position.set(24, 2, 2);
cam.lookAt(0, 0.8, 0);
new HDRLoader().load("/nueve/sky.hdr", (hdr) => {
  hdr.mapping = T.EquirectangularReflectionMapping;
  scene.environment = hdr;
  scene.environmentIntensity = 0.65;
  renderer.render(scene, cam);
  document.title = "listo";
});
