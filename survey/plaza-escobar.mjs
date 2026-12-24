// Plaza San Martín de Escobar: las mismas tomas que las fotos de referencia, con una sola carga del juego.
//    GPU=1 PUERTO=5197 node survey/plaza-escobar.mjs carpeta hora vista,vista...      (GPU=1 pasa por la fila)
// Ejes: u hacia Tapia de Cruz (sudeste) y v hacia Yrigoyen (nordeste), en metros desde el centro de la fuente, como la foto de
// marzo de 2025 desde el dron (nota de DIA 32 sobre la arboleda): u a la derecha y v arriba. `y`, sobre el suelo.
import "./turno-gpu.mjs";
import fs from "node:fs";
import { chromium } from "playwright";
const LAT = -34.346035, LON = -58.794402, RUMBO = (130.6 * Math.PI) / 180, K = 111320;
const VISTAS = {
  dron: { de: [0, 0], a: [0, 0], y: 300, fov: 18, arriba: true }, // la toma del dron
  norte: { de: [0, 0], a: [0, 0], y: 420, fov: 29.5, norte: true }, // ±110 m, norte arriba: para poner al lado de la satelital
  fuente: { de: [3, -25], a: [2, 4], y: 15, ay: 0, fov: 58 }, // «actual-1»
  iglesia: { de: [-14, 0], a: [40, 0], y: 17, ay: 14, fov: 62 }, // «actual-2»
  piramide: { de: [21, 15], a: [50, 38], y: 1.7, ay: 1.6, fov: 58 }, // «sendero»
  bustos: { de: [1, -21], a: [1, -50], y: 1.7, ay: 1.6, fov: 62 }, // «sendero de arbustos»
  olmos: { de: [-62, -30], a: [-62, 20], y: 1.7, ay: 2.4, fov: 62 }, // «túnel natural»
  eugenia: { de: [57, -53], a: [44, -40], y: 1.7, ay: 3, fov: 62 }, // esquina de Tapia de Cruz y Asborno
  centro: { de: [16, -9], a: [-2, 2], y: 1.7, ay: 1.8, fov: 62 }, // la fuente a la altura de los ojos
  estrada: { de: [-68, -28], a: [-62, 30], y: 1.9, ay: 3, fov: 75 }, // desde el auto, Panoramax 491bd594
  yrigoyen: { de: [-72, 54], a: [60, 50], y: 1.9, ay: 2, fov: 70 }, // esquina de Estrada: la calle a nivel
  esquina: { de: [-69, 44], a: [-60, 62], y: 1.9, ay: 2.4, fov: 70 }, // desde el auto, Panoramax c6ca140c
  tapia: { de: [66, -45], a: [54, 34], y: 1.9, ay: 4, fov: 70 }, // desde el auto por la avenida
  asborno: { de: [-55, -58], a: [40, -44], y: 1.9, ay: 4, fov: 70 },
  madre: { de: [-66, 4], a: [-53, -5], y: 1.8, ay: 1.8, fov: 60 },
};
const [dir, hora, cuales] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const ll = ([u, v]) => {
  const e = u * Math.sin(RUMBO) - v * Math.cos(RUMBO), n = u * Math.cos(RUMBO) + v * Math.sin(RUMBO);
  return [LAT + n / K, LON + e / K / Math.cos((LAT * Math.PI) / 180)];
};
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1200, height: 750 } }), T0 = Date.now();
p.on("pageerror", (e) => console.log("ERROR", e.stack.split("\n").slice(0, 5).join(" | ")));
p.on("console", (m) => /CONTEXT_LOST|Shader Error|lugar/i.test(m.text()) && console.log(m.text().slice(0, 400)));
p.on("requestfailed", (r) => /localhost/.test(r.url()) && console.log("no cargó", r.url().slice(0, 160)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=-34.34664&lon=-58.79392&rumbo=41&calidad=${process.env.CALIDAD || "alta"}&hora=${hora}&policia=0`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car, undefined, { timeout: 100000 });
await p.waitForFunction(() => __world.tile(__car.x, __car.z)?.ortho, undefined, { timeout: 40000 }).catch(() => console.log("SIN ORTOFOTO"));
await p.waitForTimeout(6000);
await p.waitForFunction(() => { const v = globalThis.__hitos; return !v || (!v.armando && ![...v.vivos.values()].some((q) => q.cargando)); }, undefined, { timeout: 25000 }).catch(() => console.log("sin armar"));
await p.keyboard.press("KeyH");
await p.waitForTimeout(500);
await p.evaluate(async () => {
  // El juego, quieto: los cuadros los pide esta prueba.
  globalThis.__raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => ((globalThis.__cb = f), 0);
  await new Promise((r) => setTimeout(r, 300));
});
for (const n of cuales.split(",")) {
  const V = VISTAS[n];
  if (!V) { console.log("no hay", n); continue; }
  const r = await p.evaluate(async ([o, m, V, rumbo]) => {
    const C = __camera, W = __world, l0 = W.ll(0, 0), k = 111319.5, X = ([la, lo]) => [(lo - l0[1]) * k * Math.cos((l0[0] * Math.PI) / 180), -(la - l0[0]) * k];
    const [x, z] = X(o), [u, v] = X(m), f0 = [C.fov, C.far, C.near];
    W.cull(x, z, 2500);
    C.matrixAutoUpdate = true;
    C.position.set(x, W.height(x, z) + V.y, z);
    const v0 = rumbo - Math.PI / 2;
    C.up.set(...(V.norte ? [0, 0, -1] : V.arriba ? [Math.sin(v0), 0, -Math.cos(v0)] : [0, 1, 0]));
    C.lookAt(u, W.height(u, v) + (V.ay ?? 0), v);
    C.fov = V.fov; C.far = 6000; C.updateProjectionMatrix(); C.updateMatrixWorld(true);
    // Las luces de la calle siguen a la cámara en el bucle del juego (nearLamps de main.js), que acá está quieto.
    const { nightUniforms: N } = await import("/src/cielo/daylight.js"), P = N.lampPos.value, L = [];
    for (const t of W.tiles.values()) for (let i = 0; i < (t.lamps?.length || 0); i += 3) { const [a, y, c] = [t.lamps[i], t.lamps[i + 1], t.lamps[i + 2]]; L.push([Math.hypot(a - x, c - z), a, y, c]); }
    L.sort((a, b) => a[0] - b[0]);
    P.forEach((q, i) => L[i]?.[0] < 160 ? (q.set(L[i][1], L[i][2] - 0.4, L[i][3], 1 - L[i][0] / 160), (q.alto = L[i][2] - 0.4 - W.height(L[i][1], L[i][3]))) : q.set(0, -1e5, 0, 0));
    __hitos.t = 0; __hitos.update(1, W, C);
    __coche.visible = false;
    __draw(); __renderer.info.reset(); __draw();
    const d = __renderer.domElement.toDataURL("image/jpeg", 0.92), i = { ...__renderer.info.render };
    [C.fov, C.far, C.near] = f0; C.updateProjectionMatrix();
    return [d, i.calls, i.triangles];
  }, [ll(V.de), ll(V.a), V, RUMBO]);
  fs.writeFileSync(`${dir}/${n}.jpg`, Buffer.from(r[0].split(",")[1], "base64"));
  console.log(n, "dibujos", r[1], "triángulos", r[2]);
}
await b.close();
console.log("total", Date.now() - T0, "ms");
process.exit();
