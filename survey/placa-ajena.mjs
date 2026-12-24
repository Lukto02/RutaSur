// Imita una placa que interpola con error: los números de forma de las partículas llegan un pelo corridos. Cruza el agua y saca fotos.
//   GPU=1 PUERTO=5197 node survey/placa-ajena.mjs carpeta lat,lon,rumbo [calidad]     (VIEJO=1: sin el margen, para ver el defecto)
import "./turno-gpu.mjs";
import fs from "node:fs";
import { chromium } from "playwright";
const [dir, lugar, cal = "ultra"] = process.argv.slice(2), [lat, lon, rumbo] = lugar.split(",");
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1000, height: 600 } });
p.on("console", (m) => m.type() === "error" && !/Failed to load/.test(m.text()) && console.log("consola", m.text().slice(0, 300)));
await p.route(/\/effects\.js/, async (r) => {
  const q = await r.fetch(); let s = await q.text(), n = s.length;
  s = s.replace("form=floor(way.w);", "form=floor(way.w)*1.0000005;");
  if (s.length === n) console.log("NO SE PUDO CORRER EL NÚMERO");
  if (process.env.VIEJO) s = s.replace("abs(form-3.)<.5", "form==3.").replace("abs(form-4.)<.5", "form==4.");
  await r.fulfill({ response: q, body: s });
});
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${cal}&hora=15&policia=0&trafico=0`, { waitUntil: "commit" });
await p.waitForFunction(() => globalThis.__world && !__world.pending.size && document.querySelector("#coords")?.textContent, undefined, { timeout: 30000 }).catch(() => {});
await p.waitForTimeout(6000);
// Láminas y gotas puestas a mano al lado del auto: siempre las mismas, sin depender de llegar al agua.
console.log(await p.evaluate(() => { const c = __car, E = globalThis.__effects; if (!E) return "sin __effects"; const y = __world.height(c.x, c.z), fx = Math.sin(c.h), fz = -Math.cos(c.h); globalThis.__lanza = () => { for (const l of [-1, 1]) for (const k of ["cortina", "gota", "tierra"]) for (let i = 0; i < 5; i++) E.add(k, c.x + fx * (5 + i) - fz * l * 2, y + 0.5, c.z + fz * (5 + i) + fx * l * 2, -fz * l * 2, 2.5, fx * l * 2, y); }; __lanza(); return "ok"; }));
await p.waitForTimeout(260);
await p.screenshot({ path: `${dir}/${process.env.VIEJO ? "viejo" : "nuevo"}.jpg`, type: "jpeg", quality: 90 });
await b.close();
process.exit();
