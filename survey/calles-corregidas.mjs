// Calles con el perfil corregido (rasante.js `corr`) o en un paso bajo nivel (`foso`): node survey/calles-corregidas.mjs lat,lon ...   (PUERTO)
import { chromium } from "playwright";
const b = await chromium.launch();
await Promise.all(process.argv.slice(2).map(async (q) => {
  const [lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 320, height: 180 } });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=muybaja&policia=0&trafico=0&gente=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && !!globalThis.__world?.tile(__car.x, __car.z), undefined, { timeout: 100000 });
  console.log(q, await p.evaluate(() => {
    const L = []; let n = 0, mal = 0, rampa = 0, m = 0;
    for (const t of __world.tiles.values()) for (const r of t.roads || []) if (["minor", "tertiary", "secondary", "primary"].includes(r[5]) && !r.bridge) {
      const h = Math.max(Math.abs(r.start || 0), Math.abs(r.end || 0)); n++;
      if (h > 0 && h < 0.05) L.push(`${r.name} ${r.foso ? 'foso ' + r.foso.peor.toFixed(2) : ''} corr ${r.corr ? Math.min(...r.corr).toFixed(2) + '..' + Math.max(...r.corr).toFixed(2) : '-'}`), mal++, (m += Math.hypot(r[2] - r[0], r[3] - r[1])); else if (h) rampa++;
    }
    return `${n} tramos, ${mal} con residuo (${m.toFixed(0)} m), ${rampa} rampas de verdad\n   ${L.join('\n   ')}`;
  }));
  await p.close();
}));
await b.close();
