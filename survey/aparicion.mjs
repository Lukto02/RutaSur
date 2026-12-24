// Aparecer en puntos difíciles (centro de manzana, plaza, campo): ¿en qué calle queda y cuántos metros libres tiene adelante?
//    PUERTO=5245 node survey/aparicion.mjs [nombre,lat,lon ...]
import { chromium } from "playwright";
const zonas = process.argv.slice(2).length ? process.argv.slice(2) : ["cordoba,-31.4200,-64.1880", "lomas,-34.7600,-58.4000", "campo,-35.4500,-60.8850"];
const b = await chromium.launch();
for (const z of zonas) {
  const [n, lat, lon] = z.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; } }); });
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0`, { waitUntil: "commit" });
    await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(__car.x, __car.z)?.cover, undefined, { timeout: 100000 });
    console.log(n, await p.evaluate(async () => {
      const { contact } = await import("/src/fisica/collide.js"), W = __world, c = __car, q = W.nearest(c.x, c.z, 12);
      let libre = 0;
      for (; libre < 40; libre += 1) { const x = c.x + Math.sin(c.h) * libre, y = c.z - Math.cos(c.h) * libre; if (W.obstacles(x, y, 4).some((o) => contact({ x, z: y, h: c.h }, o))) break; }
      return `a ${Math.hypot(c.x, c.z).toFixed(0)} m del punto, en ${q.kind} de ${q.w?.toFixed(1)} m, ${libre} m libres adelante`;
    }));
  } catch (e) { console.log(n, "FALLÓ", e.message.slice(0, 200)); }
  await p.close();
}
await b.close();
