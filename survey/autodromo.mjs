// Los autódromos en pantalla: boxes, la pista andando y desde arriba.
//    GPU=1 PUERTO=5197 node survey/autodromo.mjs carpeta
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const dir = process.argv[2] || "survey/cache/autodromo";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width: 1100, height: 640 } });
for (const [n, lat, lon] of [["termas", -27.511356, -64.918517], ["galvez", -34.695298, -58.462091], ["villicum", 0, 0]]) {
  let at = [lat, lon];
  if (!lat) at = JSON.parse(fs.readFileSync("public/autodromos/villicum.json", "utf8")).boxes?.at?.(0) || null;
  const page = await context.newPage(), errores = new Map();
  page.on("pageerror", (e) => errores.set(e.message, (errores.get(e.message) || 0) + 1));
  const foto = (k) => page.screenshot({ path: `${dir}/${n}-${k}.jpg`, type: "jpeg", quality: 88 });
  try {
    if (!lat) at = await import("../src/modos/autodromo-pista.js").then((m) => m.AUTODROMOS.find((a) => /villicum/i.test(a.corto + a.nombre + a.id)).boxes);
    const t0 = Date.now();
    await page.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${at[0]}&lon=${at[1]}&calidad=media&hora=15`, { waitUntil: "commit", timeout: 60000 });
    await page.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 90000 });
    await page.waitForTimeout(6000);
    await foto("boxes");
    // A la pista: el punto del trazado que se ve en el tablero, a 200 m de la meta.
    const ok = await page.evaluate(async () => {
      const m = await import("/src/modos/autodromo-pista.js"), q = m.pistaEn(__world, __car.x, __car.z);
      const c = q?.circuitos?.[0] || q?.tracks?.[0], e = c?.xz || c?.eje || c?.pts;
      if (!e) return Object.keys(q || {}).join() + " | " + Object.keys(c || {}).join();
      const i = Math.floor(e.length * 0.9), [x, z] = e[i], [u, v] = e[(i + 3) % e.length], h = Math.atan2(u - x, -(v - z));
      Object.assign(__car, { x, z, h, vx: Math.sin(h) * 25, vz: -Math.cos(h) * 25, yaw: 0 });
      if (__car.rb) __car.rb = null;
      return "ok";
    });
    console.log(n, "pista:", ok, ((Date.now() - t0) / 1000).toFixed(0) + " s");
    await page.waitForTimeout(2500);
    await foto("pista");
    for (let k = 0; k < 2; k++) await page.click("#camera");
    await page.waitForTimeout(2500);
    await foto("arriba");
    console.log(n, JSON.stringify(await page.evaluate(() => ({ lugar: document.querySelector("#place").textContent, vuelta: document.querySelector("#lap").innerText.replace(/\s+/g, " "), dibujos: globalThis.__renderer?.info?.render?.calls, kmh: document.querySelector("#speed").textContent }))), JSON.stringify([...errores]));
  } catch (e) {
    console.log(n, "FALLÓ", e.message.split("\n")[0], JSON.stringify([...errores]));
  }
  await page.close();
}
await browser.close();
