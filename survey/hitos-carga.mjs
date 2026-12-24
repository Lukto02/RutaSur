// ¿Se arman en el juego los lugares hechos a mano? Abre cada uno, por software y en chico, y dice cuánto tardó.
//   [PUERTO=5197] node survey/hitos-carga.mjs id id ...
import { chromium } from "playwright";
import { HITOS } from "../src/hitos/hitos.js";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(process.argv.slice(2).map(async (id) => {
  const h = HITOS.find((q) => q.id === id), [lat, lon] = h.lat != null ? [h.lat, h.lon] : h.en || h.ll, p = await b.newPage({ viewport: { width: 240, height: 136 } }), t0 = Date.now(), avisos = [];
  p.on("console", (m) => m.text().startsWith("lugar") && avisos.push(m.text().slice(0, 300)));
  p.on("pageerror", (e) => avisos.push("ERROR " + e.message.slice(0, 200)));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=15`, { waitUntil: "commit", timeout: 60000 });
    await p.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 300000 });
    const t1 = Date.now();
    const lista = await p.waitForFunction((id) => [...__hitos.vivos].some(([h, v]) => h.ficha.id === id && v.root), id, { timeout: 90000 }).then(() => true, () => false);
    console.log(id, lista ? "armado" : "NO ARMADO", `mundo ${((t1 - t0) / 1000).toFixed(0)} s, lugar ${((Date.now() - t1) / 1000).toFixed(1)} s`, JSON.stringify(await p.evaluate(() => ({ armando: !!__hitos.armando, auto: [__car.x | 0, __car.z | 0], hitos: (__world.hitos || []).map((h) => { const v = __hitos.vivos.get(h); return [h.ficha.id, Math.hypot(h.x - __car.x, h.z - __car.z) | 0, v?.root ? "listo" : v ? "cargando" : "sin empezar", v?.root?.visible, v?.root && +(v.root.position.y - __world.height(__car.x, __car.z)).toFixed(1), !!__world.tile(h.x, h.z)]; }) }))), avisos.join(" | "));
  } catch (e) { console.log(id, "falló", e.message.split("\n")[0], avisos.join(" | ")); }
  await p.close();
}));
await b.close();
