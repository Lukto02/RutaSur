// Vitrina de trucks.js: cada camión con un color de instancia, en fila, con el remolque enganchado.
// ?cam=frente|atras|lado|arriba  ?lod=1  ?t=semi-tolva,reparto,...  ?noche=1
// ?glb=/ruta/a.glb,/ruta/b.glb: los glb crudos (con sus materiales), para elegir modelos.
// ?quebrado=1: los semis con el remolque articulado 25° (para ver el enganche).
import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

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
sun.position.set(-30, 50, 35);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, far: 200 });
const hemi = new T.HemisphereLight(0xcce2ff, 0xe5c9bd, 0.75);
scene.add(sun, hemi);
const night = !!q.get("noche");
if (night) {
  sun.intensity = 0.05;
  hemi.intensity = 0.08;
  scene.background = new T.Color(0x0a0f1a);
}
const floor = new T.Mesh(new T.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x45474a, roughness: 0.9 }));
floor.receiveShadow = true;
scene.add(floor);
const colors = [0xe9ebec, 0x8e1c1e, 0x1f3a63, 0x2f6b3a, 0xc9a227, 0x16181b, 0xa7adb2, 0xd25a1c];
const GAP = 4.2;
let count = 0,
  maxL = 0;

if (q.get("glb")) {
  // Crudos: cada glb escalado a su caja, en fila.
  const loader = new GLTFLoader();
  const files = q.get("glb").split(",");
  let x = -((files.length - 1) * 6) / 2;
  for (const f of files) {
    const g = await loader.loadAsync(f);
    const o = g.scene;
    const box = new T.Box3().setFromObject(o);
    const s = box.getSize(new T.Vector3());
    if (s.x > s.z) o.rotation.y = Math.PI / 2;
    const box2 = new T.Box3().setFromObject(o);
    const s2 = box2.getSize(new T.Vector3());
    const L = +(q.get("L") || 7);
    const k = L / s2.z;
    o.scale.setScalar(k);
    const b3 = new T.Box3().setFromObject(o);
    const c = b3.getCenter(new T.Vector3());
    o.position.set(x - c.x, -b3.min.y, -c.z);
    o.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    scene.add(o);
    console.log(f, "tamaño", s2.toArray().map((v) => (v * k).toFixed(2)).join(" x "));
    x += 6;
    count++;
    maxL = Math.max(maxL, L);
  }
} else {
  const trucks = await import("../../src/vehiculos/trucks.js");
  const { NIGHT, modelMaterial } = await import("../../src/vehiculos/models.js");
  if (night) NIGHT.value = 1;
  const lod = q.get("lod") === "1" ? 1 : 0;
  const names = q.get("t") ? q.get("t").split(",") : trucks.TRUCK_NAMES;
  const bent = q.get("quebrado") ? (25 * Math.PI) / 180 : 0;
  await trucks.loadTrucks();
  let x = -((names.length - 1) * GAP) / 2;
  let i = 0;
  // De costado van uno detrás del otro (a lo largo de z), si no se taparían.
  const side = (q.get("cam") || "frente") === "lado";
  let zs = 0;
  for (const name of names) {
    const t = trucks.truckModel(name, { lod });
    if (!t) {
      console.log("sin modelo", name);
      continue;
    }
    const color = new T.Color(colors[i % colors.length]);
    // Una pieza sola, o tractor y remolque por separado (enganchados con trailerMatrix) para ver la
    // articulación. Todo centrado como el camión entero: trompa hacia +z.
    const pieces = t.tractor ? [t.tractor] : [t];
    let zo = 0;
    if (side) {
      x = 0;
      zo = zs - t.L / 2;
      zs -= t.L + 3;
    }
    const z0 = (t.tractor ? t.parts[0].z : 0) + zo;
    for (const p of pieces) {
      const mesh = new T.InstancedMesh(p.geometry, modelMaterial(p), 1);
      mesh.setMatrixAt(0, new T.Matrix4().makeTranslation(x, 0, z0));
      mesh.setColorAt(0, color);
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
    }
    if (t.trailer) {
      const tr = t.trailer;
      const trailer = new T.InstancedMesh(tr.geometry, modelMaterial(tr), 1);
      // Enganche: el perno (kingpin) del remolque sobre la quinta rueda del tractor (t.hitch).
      trailer.setMatrixAt(0, trucks.trailerMatrix(t, x, 0, z0, 0, bent));
      trailer.setColorAt(0, new T.Color(q.get("mismo") ? colors[i % colors.length] : colors[(i + 3) % colors.length]));
      trailer.castShadow = trailer.receiveShadow = true;
      scene.add(trailer);
    }
    const tris = t.geometry.attributes.position.count / 3;
    console.log(name, "L", t.L.toFixed(2), "W", t.W.toFixed(2), "H", t.H.toFixed(2), t.tractor ? `tractor ${t.tractor.L.toFixed(2)} remolque ${t.trailer.L.toFixed(2)}` : "", "tris", tris);
    const L = t.L;
    maxL = side ? -zs - 3 : Math.max(maxL, L);
    x += GAP;
    i++;
    count++;
  }
}
const cam = new T.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 800);
const v = q.get("cam") || "frente";
const span = count * GAP;
if (v === "frente") cam.position.set(6, 5, maxL / 2 + 4 + 1.25 * span);
else if (v === "atras") cam.position.set(-6, 5.5, -maxL / 2 - 4 - 1.25 * span);
else if (v === "arriba") cam.position.set(0.1, 20 + 2 * span, -maxL / 2);
else cam.position.set(4 + 0.85 * maxL, 2.6, -maxL / 2);
const look = v === "lado" ? new T.Vector3(0, 1.8, -maxL / 2) : new T.Vector3(0, 1.6, v === "atras" ? -maxL / 4 : maxL / 4);
if (q.get("x")) cam.position.x = +q.get("x");
cam.lookAt(look);
new HDRLoader().load("/nueve/sky.hdr", (hdr) => {
  hdr.mapping = T.EquirectangularReflectionMapping;
  scene.environment = hdr;
  scene.environmentIntensity = night ? 0.05 : 0.65;
  renderer.render(scene, cam);
  document.title = "listo";
});
