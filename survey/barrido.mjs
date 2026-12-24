// El desenfoque de movimiento a velocidad: acelera derecho y captura.  GPU=1 PUERTO=5197 node survey/barrido.mjs salida.jpg lat lon rumbo km/h [calidad]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [sale, lat, lon, rumbo, kmh, cal = "alta"] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on("console", (m) => /Shader Error|ERROR:/.test(m.text()) && console.log(m.text().slice(0, 400)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${cal}&hora=14${process.env.TRAFICO ? "" : "&trafico=0"}&policia=0&blur=1`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car && globalThis.__world && !__world.pending.size, undefined, { timeout: 70000 }).catch(() => {});
await p.waitForTimeout(5000);
for (let i = 0; i < 3; i++) await p.keyboard.press("KeyC"), await p.waitForTimeout(300); // la de seguimiento
await p.waitForTimeout(2500);
await p.keyboard.down("KeyW");
const r = await p.waitForFunction((v) => { const q = globalThis.__car; return Math.hypot(q.vx, q.vz) * 3.6 > v; }, +kmh, { timeout: 40000 }).then(() => "llegó", () => "no llegó");
await p.screenshot({ path: sale, type: "jpeg", quality: 90 });
console.log(sale, r, await p.evaluate(() => (Math.hypot(__car.vx, __car.vz) * 3.6).toFixed(0) + " km/h"));
await b.close(); process.exit();
