// El auto propio de cerca, sin el juego: hoja de tomas en un solo lienzo (survey/propio.mjs). ?antes=1: los módulos de /antes (para comparar).
import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
const Q = new URLSearchParams(location.search),
  // En una variable: escrita en el import, Vite la busca al servir y, si no está, tapa el juego con su cartel de error.
  ANTES = "/antes/survey/vitrina/autos-modulos.js?v=1",
  M = Q.get("antes") ? await import(/* @vite-ignore */ ANTES) : await import("./autos-modulos.js");
const { makeCar, damage, repair, chapaDe, tuned, STOCK, cine, aplicaCine, cineAutos: C } = M,
  { NIGHT, loadModels, brakeGeometry, modelMaterial, giroEnFreno, RUNNING } = M.modelos;
const R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.toneMapping = T.ACESFilmicToneMapping;
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(),
  sun = new T.DirectionalLight(0xffe9cc, 3.4),
  hemi = new T.HemisphereLight(0xcce2ff, 0xb5a99d, 0.7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.06; // como en el juego (main.js): con menos, los cromados salían con puntitos
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 40 });
scene.add(sun, sun.target, hemi);
const piso = new T.Mesh(new T.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x54565a, roughness: 0.92 }));
piso.receiveShadow = true;
piso.geometry.computeBoundingSphere();
scene.add(piso);
for (let k = 0; k < 14; k++) {
  const h = 4 + ((k * 37) % 9),
    b = new T.Mesh(new T.BoxGeometry(9, h, 9), new T.MeshStandardMaterial({ color: [0xb9a58c, 0x8c9a8a, 0xc9c5bb, 0x9b6a50][k % 4], roughness: 0.9 }));
  b.geometry.computeBoundingSphere();
  b.position.set(k % 2 ? 15 : -15, h / 2, -45 + 7 * k);
  scene.add(b);
}
// ?modelos=carpeta: los completos de otra carpeta (recién salidos de survey/autos-pulir.mjs, sin pisar public/autos).
if (Q.get("modelos")) T.DefaultLoadingManager.setURLModifier((u) => u.replace("/autos/", `/${Q.get("modelos")}/`));
const { car, wheels, choose } = makeCar();
scene.add(car);
const cam = new T.PerspectiveCamera(32, 1.6, 0.05, 900);
const env = await new HDRLoader().loadAsync("/nueve/sky.hdr");
env.mapping = T.EquirectangularReflectionMapping;
scene.environment = env;
scene.background = env;
const VISTAS = {
  tres4: [[-3.3, 1.35, -4.3], [0, 0.6, -0.1]],
  atras: [[2.7, 1.5, 4.7], [0, 0.65, 0.2]],
  cola: [[0, 1.75, 5.6], [0, 0.75, 0]],
  lado: [[-6.4, 1.2, 0], [0, 0.65, 0]],
  der: [[6.4, 1.2, 0], [0, 0.65, 0]],
  faro: [[-1.75, 0.95, -3.1], [-0.55, 0.62, -1.75]],
  farol: [[1.5, 0.95, 3.4], [0.55, 0.72, 1.9]],
  rueda: [[-2.3, 0.6, -1.9], [-0.7, 0.34, -1.25]],
  ruedat: [[-2.3, 0.6, 2.1], [-0.7, 0.34, 1.25]],
  vidrio: [[-2.6, 1.55, -1.1], [0, 0.95, 0.15]],
  vidrio2: [[2.3, 1.45, -1.9], [0, 0.95, 0.1]],
  luneta: [[0.7, 1.75, 4.1], [0, 0.95, 0.6]],
  frente: [[0, 1.25, -5.8], [0, 0.6, 0]],
  arriba: [[-1.6, 2.9, -3.4], [0, 0.7, -0.2]],
  adentro: [[0.42, 1.18, 0.55], [-0.2, 0.95, -0.8]],
  juego: [[0, 2.3, 6.8], [0, 1.0, -4]],
  t34: [[-3.1, 1.5, -3.7], [0, 0.65, -0.3]],
  c34: [[-3.1, 1.6, 3.9], [0, 0.7, 0.3]],
  trompa: [[-1.6, 0.95, -3.3], [0, 0.6, -1.3]],
  techo: [[-0.01, 9.5, 0.6], [0, 0.7, 0]],
  bajoT: [[-2.2, 0.35, -3.0], [0, 0.5, -1.4]],
  bajoC: [[-2.2, 0.35, 3.0], [0, 0.5, 1.4]],
  puesto: [[0.05, 1.32, -0.15], [-0.35, 0.95, 0.35]],
  atrasInt: [[0.0, 1.25, -0.35], [0, 0.85, 1.2]],
  culo: [[-1.7, 1.15, 3.4], [0, 0.75, 1.2]],
};
// Rayas reflejadas (?cebra en la toma): las ondas y los pliegues de la chapa se ven como quiebres de las rayas.
const cebra = new T.ShaderMaterial({
  side: T.DoubleSide,
  vertexShader: "varying vec3 n,p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}",
  fragmentShader: "varying vec3 n,p;void main(){vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.),V=normalize(p-cameraPosition),R=reflect(V,N);float s=smoothstep(-.12,.12,sin(18.*R.y+3.*R.x));gl_FragColor=vec4(vec3(.08+.8*s)*(gl_FrontFacing?vec3(1.):vec3(1.,.45,.35)),1.);}",
});
const sonda = new C.Sonda(R, scene);
/** toma: { auto, color, vista, altura (mm), tope (0 a 1), giro, noche, freno, golpe, ultra, lat } */
let liviano = null;
const moto = async (n) => (await import("../../src/vehiculos/motos.js")).loadMotos().then((m) => m.get(n));
globalThis.__foto = async (t, w, h) => {
  if (liviano) scene.remove(liviano), liviano.geometry.dispose(), (liviano = null);
  car.visible = !t.liviano;
  let model;
  if (t.liviano) {
    // El del tránsito, como en fleet.js: una instancia, la trompa a -z y las luces en el atributo.
    model = t.auto.startsWith("moto-") ? await moto(t.auto.slice(5)) : (await loadModels({ lod: true, names: [t.auto] })).get(t.auto);
    liviano = new T.InstancedMesh(brakeGeometry(model, 1).rotateY(Math.PI), model.material || modelMaterial(model), 1);
    liviano.setMatrixAt(0, new T.Matrix4());
    liviano.setColorAt(0, new T.Color(t.color ?? { taxi: 0x111111, patrullero: 0x1f3a63 }[t.auto] ?? 0x8e1c1e));
    liviano.geometry.attributes.brake.setX(0, t.apagado ? 0 : t.freno || t.guino ? giroEnFreno(!!t.freno, t.guino || 0) : RUNNING);
    liviano.castShadow = liviano.receiveShadow = true;
    liviano.frustumCulled = false;
    scene.add(liviano);
  } else model = await choose(t.auto, t.color ?? 0x8e1c1e);
  // El tuneo del taller (estetica.js): { llanta: 2, vinilo: 1... }; sin nada, de fábrica.
  if (!t.liviano && car.userData.viste) {
    const { FABRICA, JUEGOS } = await import("../../src/taller/estetica.js");
    car.userData.viste({ ...(JUEGOS[t.juego] || FABRICA), color: t.color ?? 0x8e1c1e, patente: "", ...t.estetica });
  }
  repair(car);
  NIGHT.value = t.noche ? 1 : 0;
  sun.intensity = t.noche ? 0.05 : 3.4;
  hemi.intensity = t.noche ? 0.06 : 0.7;
  scene.environmentIntensity = t.noche ? 0.03 : 0.65;
  scene.backgroundIntensity = t.noche ? 0.02 : 1;
  R.toneMappingExposure = t.noche ? 1.4 : 0.95;
  sun.position.set(...(t.sol || [-9, 14, -7]));
  const s = tuned(t.auto, { ...STOCK, altura: t.altura || 0, direccion: 1 }),
    sube = (t.tope || 0) * (s.travel + 0.04) || 0;
  // Como main.js: la carrocería baja `ride`; a tope, las ruedas suben contra el auto.
  car.position.y = -sube;
  car.updateMatrixWorld();
  for (const part of [car.userData.body, car.userData.lamps]) if (part) part.position.y = s.ride || 0;
  for (const { pivot, wheel, z } of wheels) {
    pivot.userData.y0 ??= pivot.position.y;
    pivot.position.y = pivot.userData.y0 + Math.min(0.15, sube);
    wheel.rotation.x = 0.3;
    pivot.rotation.y = z < 0 ? -(t.giro || 0) * s.steer : 0;
  }
  const p = { steer: (t.giro || 0) * s.steer, ay: t.lat || 0, ax: t.ax || 0, spec: s, h: 0, x: 0, z: 0 };
  car.userData.acomoda?.(p, 1, { solo: !!t.solo, transparente: !t.opaco, noche: t.noche ? 1 : 0, freno: !!t.freno, atras: !!t.atras, guino: t.guino || 0 });
  car.userData.lights.emissive.setRGB(2.4, 0.09, 0.07).multiplyScalar(t.freno ? 1 + 0.4 * (t.noche || 0) : 0.35 * (t.noche || 0));
  if (t.golpe) damage(p, car, { v: t.golpe, at: t.en || [-0.5, -1.9], n: t.hacia || [0.25, 0.97] }), car.userData.acomoda?.(p, 1, { solo: !!t.solo });
  for (const [k, e] of t.vidrios || []) chapaDe(car).vidrio(k, e);
  aplicaCine(!!t.ultra, [scene]);
  cam.aspect = w / h;
  // Los largos (colectivo, camiones): las vistas, estiradas.
  const l = Math.max(1, (model?.L || 4) / 4.6),
    v = (VISTAS[t.vista] || t.vista).map((q) => (l > 1.1 ? q.map((x, k) => x * (k === 1 ? 1 + (l - 1) * 0.45 : l)) : q));
  cam.position.fromArray(v[0]);
  cam.fov = t.fov || 32;
  cam.near = t.near || 0.05;
  cam.up.set(0, t.arribaZ ? 0 : 1, t.arribaZ ? -1 : 0);
  cam.lookAt(...v[1]);
  // Lo que se abre: { capo, puertaI, puertaD }, 0 a 1 (aberturas.js).
  for (const k of ["capo", "puertaI", "puertaD"]) car.userData.vestidor?.aberturas?.pone(k, t.abre?.[k] || 0);
  car.userData.vestidor?.anda(t.noche ? 1 : 0, car.userData.sombra);
  cam.updateProjectionMatrix();
  scene.updateMatrixWorld(true);
  if (t.ultra) {
    sonda.completas = 0;
    sonda.cara = 0;
    for (let k = 0; k < 12; k++) sonda.paso({ car, piso: 0, fuera: [car], luces: [] });
  }
  scene.overrideMaterial = t.cebra ? cebra : null;
  R.setSize(w, h, false);
  R.info.reset();
  R.render(scene, cam);
  return { dibujos: R.info.render.calls, tris: R.info.render.triangles, modelo: model?.name };
};
globalThis.__hoja = async (tomas, w, h, columnas) => {
  const c = document.createElement("canvas"),
    x = c.getContext("2d");
  c.width = w * columnas;
  c.height = h * Math.ceil(tomas.length / columnas);
  const info = [];
  for (const [i, t] of tomas.entries()) {
    info.push(await __foto(t, w, h));
    const X = (i % columnas) * w,
      Y = Math.floor(i / columnas) * h;
    x.drawImage(R.domElement, X, Y, w, h);
    x.font = "bold 15px Arial";
    x.fillStyle = "#0008";
    x.fillRect(X, Y, 8 + 8.6 * (t.texto || t.auto).length, 22);
    x.fillStyle = "#fff";
    x.fillText(t.texto || t.auto, X + 5, Y + 16);
  }
  return { url: c.toDataURL("image/jpeg", 0.9), info };
};
Object.assign(globalThis, { __T: T, __R: R, __escena: scene, __camara: cam, __coche: car, __wheels: wheels, __cine: cine });
document.title = "listo";
