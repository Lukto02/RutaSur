// Vitrina de los glb bajados de Sketchfab, normalizados a su largo, con la luz del juego.
// ?m=gol,r12,...&cam=frente|atras|lado&dir=cache/sketchfab (modelo crudo) o public/autos.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";

const q = new URLSearchParams(location.search);
const names = (q.get("m") || "gol,r12,fiat128,hilux,p208,corolla,kangoo").split(",");
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const scene = new T.Scene();
scene.background = new T.Color(0xb3d7ef);
const sun = new T.DirectionalLight(0xffe1b6, 3.6);
sun.position.set(-20, 40, -25);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 });
scene.add(sun, new T.HemisphereLight(0xcce2ff, 0xe5c9bd, 0.75));
const floor = new T.Mesh(new T.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x45474a, roughness: 0.9 }));
floor.receiveShadow = true;
scene.add(floor);
const cam = new T.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 500);
const v = q.get("cam") || "frente";
const span = names.length * 3.4;
if (v === "frente") cam.position.set(3, 2.4, span * 0.95);
else if (v === "atras") cam.position.set(-3, 2.4, -span * 0.95);
else cam.position.set(Math.max(span * 0.9, 10), 1.5, 0);
cam.lookAt(0, 0.7, 0);
const dir = q.get("dir") || "../cache/sketchfab";
const loader = new GLTFLoader();
let x = -((names.length - 1) * 3.4) / 2;
const jobs = names.map((n, i) => {
  const here = x;
  x += 3.4;
  return loader.loadAsync(dir === "../cache/sketchfab" ? `${dir}/${n}/model.glb` : `${dir}/${n}.glb`).then((g) => {
    const o = g.scene;
    o.updateMatrixWorld(true);
    let box = new T.Box3().setFromObject(o);
    const size = box.getSize(new T.Vector3());
    // Si el largo está en x, se gira para que quede en z.
    if (size.x > size.z) {
      o.rotation.y = Math.PI / 2;
      o.updateMatrixWorld(true);
      box = new T.Box3().setFromObject(o);
    }
    const s = box.getSize(new T.Vector3());
    const k = dir === "../cache/sketchfab" ? 4.2 / s.z : 1;
    const wrap = new T.Group();
    wrap.add(o);
    o.scale.multiplyScalar(k);
    o.updateMatrixWorld(true);
    box = new T.Box3().setFromObject(o);
    const c = box.getCenter(new T.Vector3());
    o.position.sub(new T.Vector3(c.x, box.min.y, c.z));
    wrap.position.x = here;
    o.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    scene.add(wrap);
  });
});
new HDRLoader().load("/nueve/sky.hdr", async (hdr) => {
  hdr.mapping = T.EquirectangularReflectionMapping;
  scene.environment = hdr;
  scene.environmentIntensity = 0.65;
  await Promise.allSettled(jobs);
  renderer.render(scene, cam);
  document.title = "listo";
});
