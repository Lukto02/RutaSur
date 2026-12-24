// Captura de un auto estacionado de cerca (con textura), para comparar el lado del atlas de los livianos:
//   GPU=1 PUERTO=5197 [ATLAS=2048] [DIST=3] node survey/auto-cerca.mjs salida.jpg lat lon
// Busca el estacionado con textura más cercano al jugador (las mallas de parkedMeshes, models.js) y pone
// la cámara a DIST metros de su centro, en diagonal adelante a la izquierda, a 1,5 m del piso.
// ATLAS=2048 arranca la página con globalThis.__atlasLod (models.js ATLAS_LOD). Agente rendimiento.
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";

const [out, lat, lon] = process.argv.slice(2);
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
p.on("pageerror", (e) => console.error(e.message));
if (process.env.ATLAS) await p.addInitScript((n) => (globalThis.__atlasLod = n), +process.env.ATLAS);
await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&calidad=alta`, { timeout: 180000 });
await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 200000 });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 200000 }).catch(() => {});
await p.waitForTimeout(8000);
const auto = await p.evaluate((dist) => {
  const cam = globalThis.__camera,
    R = globalThis.__renderer;
  let best = null;
  globalThis.__scene.traverse((o) => {
    const lod = o.userData.lod;
    if (!lod || o !== lod.near || !(o.material?.map?.image?.width > 64)) return;
    for (let i = 0; i < lod.xz.length / 2; i++) {
      const d = Math.hypot(lod.xz[2 * i] - cam.position.x, lod.xz[2 * i + 1] - cam.position.z);
      if (!best || d < best.d) best = { d, o, i };
    }
  });
  if (!best) return null;
  const m = best.o.userData.lod.matrices.subarray(16 * best.i, 16 * best.i + 16);
  // Columna z de la matriz: hacia dónde mira el auto; columna x: su izquierda.
  const fx = m[8], fz = m[10], lx = m[0], lz = m[2], P = [m[12], m[13], m[14]];
  const k = dist / Math.SQRT2;
  const eye = [P[0] + k * (fx + lx), P[1] + 1.5, P[2] + k * (fz + lz)],
    at = [P[0], P[1] + 0.7, P[2]];
  const draw = R.render.bind(R);
  R.render = (s, c) => {
    if (c === cam) {
      c.position.set(...eye);
      c.up.set(0, 1, 0);
      c.lookAt(...at);
      c.updateMatrixWorld();
      globalThis.__sky?.position.copy(c.position);
    }
    draw(s, c);
  };
  // Que no pase a caja: todos con el modelo.
  globalThis.__parkedNear = 1e9;
  return { lejos: Math.round(best.d), atlas: best.o.material.map.image.width, triangulos: best.o.geometry.index ? best.o.geometry.index.count / 3 : best.o.geometry.attributes.position.count / 3 };
}, +(process.env.DIST || 3));
console.log("auto:", JSON.stringify(auto));
await p.waitForTimeout(3000);
await p.keyboard.press("KeyH");
await p.waitForTimeout(800);
await p.screenshot({ path: out, type: "jpeg", quality: 92 });
await browser.close();
console.log(out, "ok");
