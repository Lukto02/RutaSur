// Los edificios del centro sin el juego, por software. ?modo=muestra: cuatro de cada tipología en fila; ?modo=calle&x&z&rumbo:
// el distrito de verdad (metros relativos al Obelisco) con sus calles (survey/centro-calles.mjs). &noche=1. Lo usa centro.mjs.
import * as T from "three";
import { materialCentro } from "../src/centro/centro-muros.js";
import { addAtlas } from "../src/centro/district.js";
import { Malla, ficha, armar } from "../src/centro/centro-edificios.js";
import { tipologia } from "../src/centro/centro-tipos.js";
import { nightUniforms } from "../src/cielo/daylight.js";
const q = new URLSearchParams(location.search),
  num = (k, d) => (q.has(k) ? +q.get(k) : d),
  noche = num("noche", 0),
  W = num("w", 1500),
  H = num("h", 800),
  r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H);
r.shadowMap.enabled = true;
r.toneMapping = T.ACESFilmicToneMapping;
document.body.append(r.domElement);
const scene = new T.Scene(),
  mat = materialCentro(addAtlas),
  sky = new T.HemisphereLight(0xbfd8f5, 0x8a7f6a, noche ? 0.12 : 1.5),
  sun = new T.DirectionalLight(0xfff2dc, noche ? 0.05 : 3),
  piso = new T.Mesh(new T.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: 0x5e5d5a })),
  cam = new T.PerspectiveCamera(num("fov", 55), W / H, 0.3, 3000);
nightUniforms.night.value = noche;
scene.background = new T.Color(noche ? 0x05070d : 0x9fc4e8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.05;
piso.position.y = -0.24;
piso.receiveShadow = true;
scene.add(sky, sun, sun.target, piso);
let tri = 0;
const malla = (d, lod) => {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(d.position, 3));
  g.setAttribute("skin", new T.BufferAttribute(d.skin, 4));
  g.setAttribute("normal", new T.BufferAttribute(d.normal, 4, true));
  g.setAttribute("tono", new T.BufferAttribute(d.color, 4, true));
  g.setIndex(new T.BufferAttribute(d.indices, 1));
  const m = new T.Mesh(g, mat);
  m.castShadow = lod >= 3;
  m.receiveShadow = true;
  tri += d.indices.length / 3;
  return m;
};
let info = "";
if (q.get("modo") === "calle") {
  const x = num("x", 0), z = num("z", 0), a = (num("rumbo", 0) * Math.PI) / 180, alto = num("y", 1.6), mira = num("mira", 6);
  const rows = await (await fetch("/nueve/blocks.json")).json(),
    calles = await (await fetch("/survey/cache/centro/calles.json")).json(),
    w = new Worker(new URL("../src/centro/district.worker.js", import.meta.url), { type: "module" }),
    partes = new Map();
  let listo;
  const fin = new Promise((ok) => (listo = ok));
  w.onmessage = ({ data }) => {
    if (data.ready) return listo();
    if (partes.has(data.id)) scene.remove(partes.get(data.id));
    if (data.lod) {
      const m = malla(data, data.lod);
      partes.set(data.id, m);
      scene.add(m);
    }
  };
  if (q.get("lotes")) w.postMessage({ lotes: new Float32Array(q.get("lotes").split(",").map(Number)) });
  for (const l of calles) w.postMessage({ roads: new Float32Array(l) });
  const t0 = performance.now();
  w.postMessage({ rows, x, z });
  await fin;
  info = `${Math.round(performance.now() - t0)} ms`;
  cam.position.set(x, alto, z);
  cam.lookAt(x + Math.sin(a) * 40, alto + mira, z - Math.cos(a) * 40);
  // El asfalto de cada calle, para ubicarse.
  const pos = [];
  for (const l of calles) for (let k = 0; k < l.length; k += 5) {
    const [ax, az, bx, bz, hw] = l.slice(k, k + 5), L = Math.hypot(bx - ax, bz - az) || 1, nx = ((bz - az) / L) * (hw - 2.6), nz = (-(bx - ax) / L) * (hw - 2.6);
    pos.push(ax - nx, 0, az - nz, bx - nx, 0, bz - nz, bx + nx, 0, bz + nz, ax - nx, 0, az - nz, bx + nx, 0, bz + nz, ax + nx, 0, az + nz);
  }
  const g = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const calle = new T.Mesh(g, new T.MeshLambertMaterial({ color: 0x2c2c2e, side: T.DoubleSide }));
  calle.position.y = -0.2;
  calle.receiveShadow = true;
  scene.add(calle);
  sun.target.position.set(x, 0, z);
} else {
  // Muestra: edificios de 11 a 16 m de frente, esquina en los extremos, con la tipología pedida.
  const tipo = num("tipo", 1), lod = num("lod", 4), M = new Malla();
  let px = -34;
  const alturas = tipo === 5 ? [5.4, 8.6, 7.5, 9.2] : [16, 24, 31, 38];
  for (let i = 0, s = num("semilla", 1); i < 4; i++) {
    const ancho = [16, 11, 14, 18][i], h = alturas[i], x = px + ancho / 2, dentro = (u, v) => u > -34 && u < 25.02 && v < 0 && v > -20,
      ring = [[px, 0], [px + ancho, 0], [px + ancho, -18], [px, -18]];
    // Se corre la semilla hasta que salga la tipología buscada.
    let z = -9 - s * 0.1;
    while (tipologia(h, x + 5000, z, 0) && ficha({ ring, h, x: x + 5000, z }, ring, () => 0, () => 0).tipo !== tipo) z -= 0.1;
    const f = ficha({ ring, h, x: x + 5000, z }, ring, (u, v) => (dentro(u, v) && !(u > px && u < px + ancho) ? Math.max(3, h - 5) : 0), (u, v, c) => (c.nz > 0.5 || Math.abs(c.nx) > 0.5 ? 0 : Infinity));
    f.x = x;
    f.z = -9;
    armar(M, f, lod);
    info += ` ${f.pisos}p${f.remate ? "+r" : ""}`;
    px += ancho;
  }
  scene.add(malla(M.datos(), lod));
  const caja = new T.Mesh(new T.BoxGeometry(0.5, 1.75, 0.3).translate(-4, 0.6, 3), new T.MeshLambertMaterial({ color: 0xff7a1a }));
  scene.add(caja);
  cam.position.set(num("cx", -8), num("cy", 3), num("cz", tipo === 5 ? 34 : 48));
  cam.lookAt(num("mx", -5), num("my", tipo === 5 ? 5 : 15), 0);
}
sun.position.copy(sun.target.position).add(new T.Vector3(-60, 95, q.get("modo") === "calle" ? -45 : 75));
Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, far: 400 });
r.render(scene, cam);
r.render(scene, cam);
await new Promise((ok) => setTimeout(ok, 700));
r.render(scene, cam);
globalThis.__listo = `${tri} triángulos (sin contar el piso) · dibujados ${r.info.render.triangles} · ${info}`;
