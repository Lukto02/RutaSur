// Ficha de cada auto con la luz, el cielo y el post-proceso del juego (daylight.js y post.js de verdad):
// una fila por modelo y una columna por vista. ?m=gol,p208&nivel=lod|completo|caja|propio|crudo&hora=14.5&color=a01818
// &vistas=frente,lado,atras,arriba. En m, "v:sedan" es el de vehicles.js. Ver survey/ficha.mjs.
import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { NIGHT, MODELS, fullGeometry, impostorGeometry, impostorMaterial, brakeGeometry, loadModels, loadedLod, loaded, modelMaterial } from "../../src/vehiculos/models.js";
import { AMBIENT, daylight } from "../../src/cielo/daylight.js";
import { Post, makeSun } from "../../src/graficos/post.js";
import { shared, vehicleGeometry, vehicleMaterial } from "../../src/vehiculos/vehicles.js";
import { makeCar } from "../../src/vehiculos/car.js";

const q = new URLSearchParams(location.search);
const names = (q.get("m") || Object.keys(MODELS).join(",")).split(","),
  level = q.get("nivel") || "lod",
  views = (q.get("vistas") || "frente,lado,atras").split(","),
  hour = Number(q.get("hora")) || 14.5,
  color = new T.Color("#" + (q.get("color") || "a01818")),
  W = Number(q.get("w")) || 560,
  H = Math.round(W * 0.52),
  zoom = Number(q.get("zoom")) || 1;
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H);
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFShadowMap;
const L = daylight(hour);
r.toneMappingExposure = L.exposure;
const s = new T.Scene();
const sun = makeSun(L.sunColor, L.sunIntensity);
sun.position.copy(L.dir);
sun.castShadow = L.sunIntensity > 0.05;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.06;
sun.shadow.bias = -0.0002;
sun.shadow.radius = 1.6;
sun.shadow.camera.near = 0.5;
const hemi = new T.HemisphereLight(L.hemiSky, L.hemiGround, L.hemiIntensity);
s.add(sun, hemi);
s.background = new T.Color().setRGB(...L.sky.horizon);
NIGHT.value = L.night;
const post = new Post(r);
post.final.uniforms.bloomStrength.value = 0.05 + 0.3 * L.night;
const floor = new T.Mesh(new T.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x5a5b5c, roughness: 0.95 }));
floor.receiveShadow = true;
s.add(floor);
s.environment = await new HDRLoader().loadAsync("/nueve/sky.hdr");
s.environment.mapping = T.EquirectangularReflectionMapping;
s.environmentIntensity = AMBIENT * (1 - L.night * 0.9);
if (level !== "propio") await loadModels({ lod: level !== "completo", names: names.filter((n) => MODELS[n]) });
const out = document.createElement("canvas"),
  ctx = out.getContext("2d");
out.width = W * views.length;
out.height = H * names.length;
document.body.append(out);
const info = [];
for (const [i, name] of names.entries()) {
  const group = new T.Group();
  let g, model;
  if (level === "crudo") {
    // El glb como viene, con sus materiales, para saber qué es del modelo y qué de prepare().
    const { scene } = await new GLTFLoader().loadAsync(`/autos/${name}.glb`);
    let bx = new T.Box3().setFromObject(scene), sz = bx.getSize(new T.Vector3());
    const turn = new T.Group().add(scene);
    turn.rotation.y = (sz.x > sz.z ? Math.PI / 2 : 0) + (MODELS[name].yaw * Math.PI) / 180;
    turn.scale.setScalar(MODELS[name].L / Math.max(sz.x, sz.z));
    turn.updateMatrixWorld(true);
    bx.setFromObject(turn);
    turn.position.set(-(bx.min.x + bx.max.x) / 2, -bx.min.y, -(bx.min.z + bx.max.z) / 2);
    group.add(turn);
    bx = bx.getSize(new T.Vector3());
    g = new T.BoxGeometry(bx.x, bx.y, bx.z).translate(0, bx.y / 2, 0);
  } else if (level === "propio") {
    const own = makeCar();
    await own.choose(name, Number("0x" + (q.get("color") || "a01818")));
    own.car.rotation.y = Math.PI;
    group.add(own.car);
    model = loaded.get(name);
    g = fullGeometry(model);
  } else {
    model = (level === "completo" ? loaded : loadedLod).get(name);
    // Con &marcha=1, como los del tránsito (de noche, luces prendidas).
    g = model ? (q.get("marcha") ? brakeGeometry(model, 1) : fullGeometry(model)) : name === "v:taxi" ? vehicleGeometry("sedan", { taxi: true, lod: 1 }) : shared(name.slice(2), { lod: level === "completo" ? 0 : 1 });
    const mesh = new T.InstancedMesh(g, model ? modelMaterial(model) : vehicleMaterial(), 1);
    mesh.setMatrixAt(0, new T.Matrix4());
    mesh.setColorAt(0, color);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    if (level === "caja") {
      // La silueta lejana en las vistas con asterisco: &vistas=lado,lado*.
      const far = new T.InstancedMesh(impostorGeometry("ficha:" + name, g, model?.atlas), impostorMaterial(), 1);
      info.push(name + " silueta " + far.geometry.attributes.position.count / 3 + " tri");
      {
        far.setMatrixAt(0, new T.Matrix4());
        far.setColorAt(0, color);
        far.frustumCulled = false;
        far.receiveShadow = true;
        group.add(far);
        group.userData = { mesh, far };
      }
    }
  }
  s.add(group);
  const b = new T.Box3().setFromBufferAttribute(g.attributes.position),
    size = b.getSize(new T.Vector3()),
    f = (v) => +v.toFixed(2);
  info.push(`${name}: ancho ${f(size.x)} alto ${f(size.y)} largo ${f(size.z)} base ${f(b.min.y)} tri ${g.attributes.position.count / 3} ruedas ${(model?.wheels || []).map((w) => [w.x, w.y, w.z, w.r].map(f).join("/")).join(" ")}`);
  views.forEach((v, j) => {
    if (group.userData.far) {
      group.userData.mesh.visible = !v.endsWith("*");
      group.userData.far.visible = v.endsWith("*");
    }
    const cam = new T.PerspectiveCamera(24, W / H, 0.1, 400),
      d = (size.z * 2.35) / zoom,
      // Rumbo de la cámara alrededor del auto (0 = de frente) y altura.
      [a, h] = { frente: [0.62, 0.25], lado: [Math.PI / 2, 0.12], lado2: [-Math.PI / 2, 0.12], atras: [Math.PI - 0.62, 0.25], atras2: [Math.PI + 0.62, 0.25], frente2: [-0.62, 0.25], cola: [Math.PI, 0.12], trompa: [0, 0.12], arriba: [Math.PI / 2, 2.5] }[v.replace("*", "")];
    cam.position.set(Math.sin(a) * d, d * h + 0.4, Math.cos(a) * d);
    cam.lookAt(0, size.y * 0.42, 0);
    cam.updateMatrixWorld();
    r.shadowMap.needsUpdate = true;
    // Baja (sin post): ?baja=1.
    post.render(s, cam);
    ctx.drawImage(r.domElement, j * W, i * H);
  });
  ctx.fillStyle = "#fff";
  ctx.font = "16px sans-serif";
  ctx.fillText(name + " · " + level + " · " + hour, 8, i * H + 20);
  s.remove(group);
}
globalThis.__medidas = info.join("\n");
document.title = "listo";
