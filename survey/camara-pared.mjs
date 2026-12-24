// La cámara de atrás contra edificios: pone el auto con la cola hacia una pared del centro y mira dónde queda la cámara. Además, la
// sombra: fps y cuántas veces por cuadro se dibuja.  GPU=1 node survey/camara-pared.mjs carpeta
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const dir = process.argv[2];
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 820, height: 480 } });
p.on("pageerror", (e) => console.log("ERROR", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=-34.59544&lon=-58.38306&calidad=alta&hora=15`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__ownModel, undefined, { timeout: 150000 });
await p.waitForTimeout(9000);
for (let i = 0; i < 3; i++) { await p.keyboard.press("KeyC"); await p.waitForTimeout(150); }
const base = await p.evaluate(() => [__car.x, __car.z, __car.h]);
for (const [k, g] of [90, -90, 180, 45].entries()) {
  await p.evaluate(([[x, z, h], g, k]) => { const c = __car, a = h + (g * Math.PI) / 180, l = k < 2 ? 5 : 0; c.x = x - Math.sin(a) * l; c.z = z + Math.cos(a) * l; c.h = a; c.vx = c.vz = 0; c.rigid = null; }, [base, g, k]);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${dir}/cam-${k}.jpg`, quality: 88, type: "jpeg" });
  console.log(g, await p.evaluate(() => "brazo " + Math.hypot(__camera.position.x - __car.x, __camera.position.z - __car.z).toFixed(1)));
}
await b.close();
