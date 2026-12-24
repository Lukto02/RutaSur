// Los livianos de models.js en dos filas (costado y tres cuartos de atrás), con su material y el sol del juego.
import * as T from "three";
import { loadModels, fullGeometry, modelMaterial } from "../../src/vehiculos/models.js";
const names = new URLSearchParams(location.search).get("m").split(",");
const r = new T.WebGLRenderer({ antialias: true });
r.setSize(innerWidth, innerHeight);
r.toneMapping = T.ACESFilmicToneMapping;
r.shadowMap.enabled = true;
document.body.append(r.domElement);
const s = new T.Scene();
s.background = new T.Color(0xb3d7ef);
const sun = new T.DirectionalLight(0xfff1de, 4);
sun.position.set(20, 40, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 });
s.add(sun, new T.HemisphereLight(0xcce2ff, 0xb5a48f, 1.2));
const floor = new T.Mesh(new T.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: 0x77787a }));
floor.receiveShadow = true;
s.add(floor);
const models = await loadModels({ lod: true, names });
const per = Math.min(names.length, 2), all = [];
names.forEach((n, i) => {
  const m = models.get(n);
  if (!m) return;
  const g = fullGeometry(m);
  g.computeBoundingBox();
  const b = g.boundingBox, f = (v) => +v.toFixed(2);
  all.push(`${n}: ${f(b.max.x - b.min.x)} × ${f(b.max.y - b.min.y)} × ${f(b.max.z - b.min.z)} m, base ${f(b.min.y)}, ${g.attributes.position.count / 3} tri, ruedas ${JSON.stringify(m.wheels)?.slice(0, 160)}`);
  for (const k of [0, 1]) {
    const q = new T.InstancedMesh(g, modelMaterial(m), 1);
    const a = k ? 2.6 : Math.PI / 2;
    q.setMatrixAt(0, new T.Matrix4().makeRotationY(a).setPosition(((i % per) - (per - 1) / 2) * 11 + (k ? 5 : 0), 0, Math.floor(i / per) * -7));
    q.setColorAt(0, new T.Color(0xa01818));
    q.castShadow = q.receiveShadow = true;
    q.frustumCulled = false;
    s.add(q);
  }
});
const c = new T.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 300);
const lejos = Math.max(16, 11 * per);
c.position.set(2, 0.27 * lejos, lejos);
c.lookAt(2, 0.4, -3.5 * (Math.ceil(names.length / per) - 1));
r.render(s, c);
globalThis.__medidas = all.join("\n");
document.title = "listo";
