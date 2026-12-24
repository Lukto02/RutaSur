// m² de calle a menos de 260 m (luzDeCiudad, noche.js): GPU=1 node survey/luz-ciudad.mjs nombre,lat,lon …
import "./turno-gpu.mjs"; import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [n, lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=23&policia=0&trafico=0`, { waitUntil: "commit", timeout: 30000 });
    await p.waitForFunction(() => globalThis.__traffic?.graph && globalThis.__coche && __traffic.graph.near(__coche.position.x, __coche.position.z, 260).size > 0, undefined, { timeout: 40000 });
    await p.waitForTimeout(4000);
    console.log(n, await p.evaluate(() => { let m2 = 0, t = 0, k = 0; for (const e of __traffic.graph.near(__coche.position.x, __coche.position.z, 260)) { const a = Math.min(e.len, 520) * (e.w || 7); k++; if (e.seg?.dirt) t += a; else m2 += a; } return `tramos ${k} asfalto ${m2 | 0} tierra ${t | 0} cuenta ${(m2 + t / 2) | 0}`; }));
  } catch (e) { console.log(n, "ERR", e.message.slice(0, 120)); }
  await p.close();
}
await b.close(); process.exit();
