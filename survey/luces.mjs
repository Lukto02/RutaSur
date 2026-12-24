// Las luminarias cerca del auto de noche: cuántas hay en la tesela y cuáles toma el piso.   GPU=1 node survey/luces.mjs lat lon foto
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon, foto] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1100, height: 640 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&hora=22`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__ownModel, undefined, { timeout: 120000 });
await p.waitForTimeout(8000);
console.log(JSON.stringify(await p.evaluate(async () => {
  const { nightUniforms: n } = await import("/src/cielo/daylight.js"), c = __car, ds = [];
  for (const t of __world.tiles.values()) for (let i = 0; i < (t.lamps?.length || 0); i += 3) { const d = Math.hypot(t.lamps[i] - c.x, t.lamps[i + 2] - c.z); if (d < 90) ds.push([+(t.lamps[i] - c.x).toFixed(0), +t.lamps[i + 1].toFixed(1), +(t.lamps[i + 2] - c.z).toFixed(0)]); }
  return { cerca: ds.length, ds: ds.slice(0, 12), piso: n.lampPos.value.slice(0, 8).map((v) => [v.x - c.x, v.y, v.z - c.z, v.w].map((q) => +q.toFixed(1))), noche: n.night.value, suelo: __world.height(c.x, c.z) };
})));
if (foto) await p.screenshot({ path: foto, quality: 90, type: "jpeg" });
await b.close();
