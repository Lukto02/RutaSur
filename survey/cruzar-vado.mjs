// Cruza un vado manejando y saca fotos: la entrada, el medio y la salida.   GPU=1 node survey/cruzar-vado.mjs carpeta lat,lon,rumbo
import "./turno-gpu.mjs"; import fs from "node:fs"; import { chromium } from "playwright";
const dir = process.argv[2], [lat, lon, rumbo] = process.argv[3].split(","); fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1000, height: 600 } });
p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200))); p.on("console", (m) => m.type() === "error" && console.log("consola", m.text().slice(0, 300)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&hora=${process.env.HORA || 15}${process.env.CLIMA ? "&clima=" + process.env.CLIMA : ""}&policia=0&trafico=0`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => globalThis.__world && !__world.pending.size && document.querySelector("#coords")?.textContent, undefined, { timeout: 90000 }).catch(() => {}); await p.waitForTimeout(9000);
const V = await p.evaluate(() => { const c = __car, L = []; for (const t of __world.tiles.values()) for (const v of t.terrain?.vados || []) L.push([v.x, v.z, v.agua]); L.sort((a, b) => Math.hypot(a[0] - c.x, a[1] - c.z) - Math.hypot(b[0] - c.x, b[1] - c.z)); return L.slice(0, 4).map((v) => ({ x: v[0], z: v[1], ll: __world.ll(v[0], v[1]).map((q) => +q.toFixed(6)), d: +Math.hypot(v[0] - c.x, v[1] - c.z).toFixed(0), sobreElCamino: +(v[2] - 0.12 - __world.height(v[0], v[1])).toFixed(2) })); });
console.log(JSON.stringify(V)); for (let k = 0; k < +(process.env.CAM || 0); k++) { await p.keyboard.press("KeyC"); await p.waitForTimeout(300); } await p.screenshot({ path: dir + "/0.jpg", type: "jpeg", quality: 90 });
if (V[0]) {
  await p.keyboard.down("KeyW"); if (process.env.VEL) await p.evaluate((v) => { const c = __car; if (c.rb) { c.rb.V[0] = Math.sin(c.h) * v; c.rb.V[2] = -Math.cos(c.h) * v; } }, +process.env.VEL); let n = 1; const t0 = Date.now(); let antes = 1e9, ultima = 0;
  while (Date.now() - t0 < 25000 && n < 6) { const e = await p.evaluate(([x, z]) => ({ d: Math.hypot(__car.x - x, __car.z - z), v: Math.hypot(__car.vx, __car.vz), m: __car.mojado?.estado, n: __effects.list.length }), [V[0].x, V[0].z]);
    if (process.env.TRAS && n === 1 && !(e.d > antes + +process.env.TRAS)) { antes = Math.min(antes, e.d); await p.waitForTimeout(8); continue; }
    if ((e.m || (n > 1 && e.d < 25) || process.env.TRAS) && Date.now() - ultima > 120) { await p.screenshot({ path: `${dir}/${n++}.jpg`, type: "jpeg", quality: 90 }); ultima = Date.now(); console.log(JSON.stringify(e)); }
    if (e.d > antes + 45) break; antes = Math.min(antes, e.d); await p.waitForTimeout(40); }
  await p.keyboard.up("KeyW");
}
await b.close(); process.exit();
