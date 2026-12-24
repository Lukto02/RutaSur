// ¿El auto arranca sano? Abre el juego en cada dirección y avisa del primer NaN en el auto, con lo que tenía antes.
// Sin GPU=1 dibuja por software en chico: alcanza, porque lo que se mira es la física.
//   [GPU=1] [PUERTO=5197] node survey/arranque.mjs ["?destino=..."] ...      (sin nada: el arranque por defecto)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const urls = process.argv.length > 2 ? process.argv.slice(2) : [""];
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
let bad = 0;
for (const u of urls) {
  const p = await b.newPage({ viewport: process.env.GPU ? { width: 800, height: 480 } : { width: 320, height: 180 } });
  p.on("pageerror", (e) => console.log("ERROR " + e.stack.split("\n").slice(0, 4).join(" | ")));
  await p.addInitScript(() => {
    let car, prev;
    const look = () => {
      if (!car || window.__nan) return;
      const s = { x: car.x, z: car.z, h: car.h, vx: car.vx, vz: car.vz, yaw: car.yaw, lift: car.lift, P: car.rb?.P.slice(), V: car.rb?.V.slice(), W: car.rb?.W.slice(), Q: car.rb?.Q.slice(), e: car.rb?.wheels.map((w) => [w.e, w.w, w.on, w.px]), m: car.spec?.m, name: car.spec?.name, t: performance.now() | 0, flying: document.body.className };
      if (![s.x, s.z, s.h, s.vx, s.vz, s.yaw, ...(s.P || []), ...(s.V || [])].every(Number.isFinite)) window.__nan = { prev, now: s };
      prev = s;
    };
    Object.defineProperty(globalThis, "__car", { get: () => car, set: (c) => void (car = c) });
    const loop = () => (look(), requestAnimationFrame(loop));
    requestAnimationFrame(loop);
  });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/${u}`, { waitUntil: "commit", timeout: 60000 });
  await p.waitForFunction(() => window.__nan || (document.querySelector("#coords")?.textContent && !document.body.classList.contains("flying")), undefined, { timeout: 400000 });
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => ({ nan: window.__nan, v: document.querySelector("#speed").textContent, place: document.querySelector("#place").textContent, auto: window.__car && JSON.stringify({ x: __car.x, z: __car.z, vx: __car.vx, vz: __car.vz, lift: __car.lift, P: __car.rb?.P, V: __car.rb?.V, C: __car.spec, piso: [0, 1, -1].map((d) => [__world.height(__car.x + d, __car.z), __world.curb(__car.x + d, __car.z, 22), __world.bump(__car.x + d, __car.z)]) }, (k, v) => (typeof v === "number" && !Number.isFinite(v) ? String(v) : v)) }));
  if (r.v === "NaN") r.nan ||= "sólo al final: " + r.auto;
  if (r.nan) bad++;
  console.log(u || "(por defecto)", r.nan ? "NaN " + JSON.stringify(r.nan) : "bien", r.v, r.place);
  await p.close();
}
await b.close();
process.exitCode = bad ? 1 : 0;
