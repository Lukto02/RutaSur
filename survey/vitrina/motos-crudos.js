// Vitrina de motos crudas de Sketchfab (survey/cache/sketchfab/<n>/model.glb), cada una llevada a 1,9 m
// de largo, sin los planos de piso que traen algunas (el de moto125 mide 29 km y dejaba todo negro).
// ?m=titan160,rx115&cam=lado|frente|tres
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";

const q = new URLSearchParams(location.search);
const names = (q.get("m") || "moto125,moto001").split(",");
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const scene = new T.Scene();
scene.background = new T.Color(0xb3d7ef);
const sun = new T.DirectionalLight(0xffe1b6, 3.6);
sun.position.set(20, 40, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20 });
scene.add(sun, new T.HemisphereLight(0xcce2ff, 0xe5c9bd, 0.75));
const floor = new T.Mesh(new T.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x45474a, roughness: 0.9 }));
floor.receiveShadow = true;
scene.add(floor);
const STEP = 2.6;
const span = names.length * STEP;
const cam = new T.PerspectiveCamera(28, innerWidth / innerHeight, 0.1, 500);
const v = q.get("cam") || "lado";
// Las motos van en fila a lo largo de x. "lado": el largo también sobre x, vistas de costado; si no,
// el largo sobre z.
if (v === "lado") cam.position.set(0, 1.0, span * 0.62 + 1);
else if (v === "frente") cam.position.set(1.5, 1.6, span * 0.62 + 1);
else cam.position.set(-span * 0.2, 2.2, -span * 0.6 - 1);
cam.lookAt(0, 0.55, 0);
const loader = new GLTFLoader();
const info = [];
let x = -((names.length - 1) * STEP) / 2;
const jobs = names.map((n) => {
  const here = x;
  x += STEP;
  // ?dir=motos: los ya preparados de public/motos/.
  return loader.loadAsync(q.get("dir") ? `/${q.get("dir")}/${n}.glb` : `../cache/sketchfab/${n}/model.glb`).then((g) => {
    const o = g.scene;
    o.updateMatrixWorld(true);
    // Fuera los planos de piso: mallas planas (alto < 2 % del ancho) mucho más grandes que el resto.
    const meshes = [];
    o.traverse((m) => m.isMesh && meshes.push(m));
    const boxes = meshes.map((m) => new T.Box3().setFromObject(m));
    const sizes = boxes.map((b) => b.getSize(new T.Vector3()));
    const med = sizes.map((s) => Math.max(s.x, s.z)).sort((a, b) => a - b)[Math.floor(sizes.length / 2)];
    meshes.forEach((m, i) => {
      const s = sizes[i];
      const flat = s.y < 0.02 * Math.max(s.x, s.z);
      // El FZ16 trae además una caja de 12 triángulos que envuelve todo (material "Root").
      const tris = (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
      if ((flat && Math.max(s.x, s.z) > 3 * med) || (tris <= 12 && Math.max(s.x, s.y, s.z) > 3 * med) || /ground|floor|shadow/i.test(m.material?.name || "")) m.removeFromParent();
    });
    o.updateMatrixWorld(true);
    let box = new T.Box3().setFromObject(o);
    let size = box.getSize(new T.Vector3());
    const wrap = new T.Group();
    wrap.add(o);
    // Largo sobre x (la fila mira de costado).
    if (size.z > size.x) o.rotation.y = Math.PI / 2;
    // Unidades raras: si lo más alto es y... si el alto es el mayor, está parada sobre z (de Collada/Max).
    o.updateMatrixWorld(true);
    box = new T.Box3().setFromObject(o);
    size = box.getSize(new T.Vector3());
    const k = 1.9 / size.x;
    o.scale.multiplyScalar(k);
    o.updateMatrixWorld(true);
    box = new T.Box3().setFromObject(o);
    const c = box.getCenter(new T.Vector3());
    o.position.sub(new T.Vector3(c.x, box.min.y, c.z));
    if (v !== "lado") wrap.rotation.y = Math.PI / 2;
    wrap.position.x = here;
    o.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    scene.add(wrap);
    const s = box.getSize(new T.Vector3());
    info.push(`${n}: ${s.x.toFixed(2)} × ${s.y.toFixed(2)} × ${s.z.toFixed(2)} (escala ${k.toExponential(2)})`);
  });
});
new HDRLoader().load("/nueve/sky.hdr", async (hdr) => {
  hdr.mapping = T.EquirectangularReflectionMapping;
  scene.environment = hdr;
  scene.environmentIntensity = 0.65;
  const r = await Promise.allSettled(jobs);
  r.forEach((x, i) => x.status === "rejected" && console.log("ERR", names[i], x.reason));
  for (const s of info) console.log(s);
  renderer.render(scene, cam);
  document.title = "listo";
});
