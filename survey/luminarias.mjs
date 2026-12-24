// Cuántas luminarias hay a menos de 160 m y cuántos metros de calle: node survey/luminarias.mjs nombre,lat,lon ...  (sin placa, sin dibujar)
import { chromium } from "playwright";
const b = await chromium.launch();
await Promise.all(process.argv.slice(2).map(async (q) => {
  const [n, lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; } }); });
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5246}/?lat=${lat}&lon=${lon}&calidad=baja&hora=22&policia=0`, { waitUntil: "commit" });
    await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(__car.x, __car.z)?.cover, undefined, { timeout: 100000 });
    await p.waitForTimeout(4000);
    console.log(n, await p.evaluate(() => { let c = 0, near = 1e9, m = 0; for (const t of __world.tiles.values()) { const l = t.lamps || []; for (let i = 0; i < l.length; i += 3) { const d = Math.hypot(l[i] - __car.x, l[i + 2] - __car.z); if (d < 160) c++; near = Math.min(near, d); }
      for (const r of t.roads) if (Math.hypot((r[0] + r[2]) / 2 - __car.x, (r[1] + r[3]) / 2 - __car.z) < 160 && r[5] !== "service" && r[5] !== "path") m += Math.hypot(r[2] - r[0], r[3] - r[1]); }
      return `${c} luminarias a <160 m, la más cercana a ${near.toFixed(0)} m, ${m.toFixed(0)} m de calle, piso ${__world.height(__car.x, __car.z).toFixed(1)}`; }));
  } catch (e) { console.log(n, "FALLÓ", e.message.slice(0, 160)); }
  await p.close();
}));
await b.close();
