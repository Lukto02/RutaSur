// Página chica para mirar los modelos de rutas-vida.js sin cargar el juego: una ruta derecha con un lote de cada cosa y una
// tropa. La maneja survey/rutas-vida.mjs con window.ver({ que, noche, d, lado, alto }).
import * as T from "three";
import { NIGHT } from "../src/vehiculos/models.js";
import { buildCostado, Tropilla } from "../src/rutas/rutas-vida.js";
import { Costado } from "../src/rutas/rutas-vida-lote.js";
import { ESPECIES, vozAnimal, VOCES } from "../src/rutas/animales.js";

const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = T.ACESFilmicToneMapping;
document.body.append(renderer.domElement);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 2000),
  cielo = new T.HemisphereLight(0xcfe2ff, 0x8a7f62, 1.5),
  sol = new T.DirectionalLight(0xfff1d8, 3);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 200 });
scene.add(cielo, sol, sol.target);
const plano = (w, d, y, color) => {
  const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color }));
  m.position.y = y;
  m.receiveShadow = true;
  scene.add(m);
};
plano(4000, 900, -0.16, 0x7f8a4c);
plano(4000, 9, 0, 0x46474a);
plano(4000, 0.14, 0.01, 0xe8c34a);
// Los lotes, del lado de +z o -z de la ruta (que va por z = 0).
const LOTES = {};
let x = -1200;
const pone = (id, tipo, extra) => {
  const s = new Costado(tipo, (x += 160), -(4.5 + 3.2 + { parador: 13.5, puesto: 4, altar: 3.8, parada: 1.8, aviso: 0.4 }[tipo]), 0, { gap: 3.2, seed: 0, ...extra });
  buildCostado(s, scene, { height: (a, b) => (Math.abs(b) < 4.6 ? 0 : 0), roads: [[-2000, 0, 2000, 0, 9]], tierra: 0x8a7a62 });
  LOTES[id] = s;
};
for (let k = 0; k < 4; k++) pone("parador" + k, "parador", { seed: k, camiones: [{ plaza: 0, seed: 11 + k * 31 }, { plaza: 1, seed: 57 + k }, { plaza: 3, seed: 83 - k }] });
for (const v of ["salame", "naranjas", "tejidos", "fruta", "alfajores", "tortas"]) pone(v, "puesto", { vende: v });
for (const s of ["gauchito", "difunta"]) pone(s, "altar", { santo: s });
pone("parada", "parada", {});
for (const e of ["vaca", "oveja", "llama"]) pone("aviso-" + e, "aviso", { especie: e });
const view = new Tropilla(scene);

window.ver = ({ que, noche = 0, d = 20, lado = 0.35, alto = 1.7, foto = 1 }) => {
  NIGHT.value = noche;
  cielo.intensity = noche ? 0.12 : 1.5;
  sol.intensity = noche ? 0.08 : 3;
  scene.background = new T.Color(noche ? 0x0a0f1a : 0x9fc3e6);
  let px, pz;
  if (ESPECIES[que]) {
    (px = 0), (pz = 9);
    const lista = [];
    // Cinco: de frente, de perfil caminando, corriendo, pastando y echado; con pelo y manto distintos.
    for (let k = 0; k < 5; k++) lista.push({ especie: que, x: px + (k - 2) * (0.55 + 0.95 * ESPECIES[que].L), y: -0.16, z: pz + (k % 2) * 0.8, h: [0.6, 1.57, 1.57, 2.5, 1.1][k], talla: 1, pelo: ESPECIES[que].pelos[k % ESPECIES[que].pelos.length], fase: 0.7 + k * 1.1, trote: [0, 0.32, 0.7, 0, 0][k], cabeza: k === 3 ? 1 : 0, echado: k === 4 && ESPECIES[que].echa ? 1 : 0, manto: [0, 1, 0, 2, 0][k], gusto: 0.3, salto: 0 });
    view.set(lista);
  } else [px, pz] = [LOTES[que].x, LOTES[que].z];
  const s = Math.sign(-pz) || 1;
  camera.position.set(px + Math.sin(lado) * d, alto, pz + s * Math.cos(lado) * d);
  camera.lookAt(px, Math.min(2.2, d / 8), pz);
  sol.target.position.set(px, 0, pz);
  sol.position.set(px + 45, 60, pz + s * 40);
  renderer.render(scene, camera);
  return { draws: renderer.info.render.calls, tris: renderer.info.render.triangles };
};
// Volumen de cada voz (RMS y pico), sin parlante.
window.voces = async () => {
  const out = {};
  for (const e of Object.keys(VOCES)) {
    const ctx = new OfflineAudioContext(2, 48000 * 2, 48000);
    vozAnimal(ctx, ctx.destination, { especie: e, gan: 0.3 });
    const b = (await ctx.startRendering()).getChannelData(0);
    let s = 0,
      p = 0,
      n = 0;
    for (const v of b) if (Math.abs(v) > 1e-4) (s += v * v), n++, (p = Math.max(p, Math.abs(v)));
    out[e] = [+Math.sqrt(s / n).toFixed(3), +p.toFixed(3), +(n / 48000).toFixed(2)];
  }
  return out;
};
window.lista = true;
