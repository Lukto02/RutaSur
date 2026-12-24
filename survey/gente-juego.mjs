// La gente en el juego: cuántos hay, cómo se ven y que se aparten de un auto subido a la vereda.
//    GPU=1 PUERTO=5197 node survey/gente-juego.mjs carpeta
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const dir = process.argv[2] || "survey/cache/gente-juego";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ headless: !process.env.GPU, args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width: 1100, height: 640 } });
for (const [n, lat, lon, hora, clima] of [["palermo", -34.5795, -58.4245, 13, ""], ["rosario", -32.9468, -60.6393, 18, ""], ["cordoba", -31.4167, -64.1836, 12, "lluvia"]]) {
  const page = await context.newPage(), errores = new Map();
  page.on("pageerror", (e) => errores.set(e.message, (errores.get(e.message) || 0) + 1));
  page.on("console", (m) => /Shader Error|CONTEXT_LOST/.test(m.text()) && errores.set(m.text().slice(0, 200), 1));
  try {
    await page.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=media&hora=${hora}${clima ? "&clima=" + clima : ""}&gente=1`, { waitUntil: "commit", timeout: 60000 });
    await page.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 90000 });
    await page.waitForTimeout(9000);
    await page.screenshot({ path: `${dir}/${n}-capo.jpg`, type: "jpeg", quality: 88 });
    // Al lado de la persona más cercana de adelante, mirándola, y después el auto encima de la vereda a 50 km/h.
    const r = await page.evaluate(async () => {
      const L = __gente.list, por = L.map((g) => [Math.hypot(g.x - __car.x, g.z - __car.z), g]).sort((a, b) => a[0] - b[0]);
      const cuadros = [];
      let t = performance.now();
      for (let i = 0; i < 60; i++) { await new Promise(requestAnimationFrame); const u = performance.now(); cuadros.push(u - t); t = u; }
      cuadros.sort((a, b) => a - b);
      const g = por[Math.min(2, por.length - 1)]?.[1];
      if (!g) return { gente: L.length };
      const a = Math.random() * 0, h = Math.atan2(g.x - __car.x, -(g.z - __car.z));
      Object.assign(__car, { x: g.x - Math.sin(h) * 9, z: g.z + Math.cos(h) * 9, h, vx: 0, vz: 0, yaw: 0, rb: null });
      return { gente: L.length, cerca: por.slice(0, 4).map((q) => +q[0].toFixed(0)), ms: +cuadros[30].toFixed(1), p95: +cuadros[57].toFixed(1) };
    });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}/${n}-cerca.jpg`, type: "jpeg", quality: 88 });
    const toque = await page.evaluate(async () => {
      const h = __car.h;
      Object.assign(__car, { vx: Math.sin(h) * 14, vz: -Math.cos(h) * 14, rb: null });
      let min = 9;
      for (let i = 0; i < 50; i++) {
        await new Promise(requestAnimationFrame);
        for (const g of __gente.list) {
          const dx = g.x - __car.x, dz = g.z - __car.z, a = Math.abs(dx * Math.sin(__car.h) - dz * Math.cos(__car.h)), b = Math.abs(dx * Math.cos(__car.h) + dz * Math.sin(__car.h));
          min = Math.min(min, Math.hypot(Math.max(0, a - 1.95), Math.max(0, b - 0.85)));
        }
      }
      return +min.toFixed(2);
    });
    await page.screenshot({ path: `${dir}/${n}-susto.jpg`, type: "jpeg", quality: 88 });
    console.log(n, JSON.stringify(r), "lo más cerca de la chapa (m):", toque, JSON.stringify([...errores]));
  } catch (e) {
    console.log(n, "FALLÓ", e.message.split("\n")[0], JSON.stringify([...errores]));
  }
  await page.close();
}
await browser.close();
