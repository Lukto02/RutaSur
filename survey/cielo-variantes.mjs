// Variantes del cielo de Alta en una sola página: una foto de cada una y su color arriba y abajo.
//   GPU=1 PUERTO=5197 node survey/cielo-variantes.mjs carpeta lat lon rumbo
import "./turno-gpu.mjs"; import fs from "node:fs"; import { chromium } from "playwright";
const [dir, lat, lon, rumbo] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1100, height: 640 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world && !__world.pending.size, undefined, { timeout: 30000 }).catch(() => {});
await p.waitForTimeout(6000); await p.keyboard.press("KeyH");
const N = (a, z, k) => `float cloud=smoothstep(${a},${z},sat)*${k};cloud=cloud*smoothstep(.02,.1,h);`;
const V = {
  hoy: [null, null],
  sinnube: [{ horizon: [0.24, 0.48, 1.05] }, "float cloud=0.;"],
  a: [{ zenith: [0.018, 0.075, 0.33], middle: [0.05, 0.17, 0.52], horizon: [0.13, 0.31, 0.68], haze: [0.3, 0.42, 0.6] }, N(".3", ".08", "min(1.,clouds*3.)")],
  c: [{ zenith: [0.014, 0.06, 0.27], middle: [0.036, 0.13, 0.42], horizon: [0.12, 0.28, 0.6], haze: [0.28, 0.4, 0.56] }, N(".22", ".05", "min(1.,clouds*3.4)")],
};
for (const k in V) {
  await p.evaluate(([u, g]) => { const m = __sky.material; globalThis.__fs ||= m.fragmentShader; m.fragmentShader = g ? globalThis.__fs.replace("float cloud=smoothstep(.5,.08,sat)*clouds*smoothstep(.02,.1,h);", g) : globalThis.__fs; if (g && m.fragmentShader === globalThis.__fs) console.log("sin cambio"); m.needsUpdate = true; for (const n in u || {}) { const v = m.uniforms[n].value; v.set(...u[n]); v.set = () => v; } }, V[k]);
  await p.waitForTimeout(900); await p.screenshot({ path: `${dir}/${k}.jpg`, type: "jpeg", quality: 90 });
}
await b.close(); process.exit();
