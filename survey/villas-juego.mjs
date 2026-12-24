// En el juego: cuántas casas hay adentro del polígono del barrio, cuántas arma villa.js y cuánto del suelo ocupan.
//   PUERTO=5197 node survey/villas-juego.mjs id,lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (const q of process.argv.slice(2)) {
  const [id, lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=media&hora=14&policia=0`, { waitUntil: "commit" });
  const ok = await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car && globalThis.__world?.tile(__car.x, __car.z)?.barrio, undefined, { timeout: 100000 }).catch(() => 0);
  if (!ok) { console.log(id, "SIN MEDIR"); await p.close(); continue; }
  console.log(id, lat, lon, await p.evaluate((id) => {
    const t = __world.tile(__car.x, __car.z), V = t.barrio.villa, zona = V?.zones?.find((z) => z.id === +id); if (!zona) return "SIN POLÍGONO " + JSON.stringify(V?.zones?.map((z) => z.id));
    const area = (v) => Math.abs(v.reduce((s, [a, c], k) => { const [d, e] = v[(k + 1) % v.length]; return s + a * e - c * d; }, 0)) / 2;
    const hs = (t.neighborhood?.data || []).filter((h) => V.at(h.x, h.z) === zona), vs = hs.filter((h) => h.villa), pisos = {}; for (const h of vs) pisos[h.floors || 1] = (pisos[h.floors || 1] || 0) + 1;
    let en = 0, tot = 0; const xs = zona.ring.map((r) => r[0]), zs = zona.ring.map((r) => r[1]), B = t.roads.reduce((m, r) => [Math.min(m[0], r[0]), Math.max(m[1], r[0]), Math.min(m[2], r[1]), Math.max(m[3], r[1])], [1e9, -1e9, 1e9, -1e9]);
    for (let x = Math.max(B[0], Math.min(...xs)); x < Math.min(B[1], Math.max(...xs)); x += 8) for (let z = Math.max(B[2], Math.min(...zs)); z < Math.min(B[3], Math.max(...zs)); z += 8) if (V.at(x, z) === zona) { tot += 64; if (__world.tile(x, z) === t) en += 64; }
    const sup = hs.reduce((s, h) => s + area(h.vertices), 0);
    return `${hs.length} casas en esta tesela, ${vs.length} de villa · ocupan ${((100 * sup) / (en || 1)).toFixed(0)} % de ${(en / 1e4).toFixed(1)} ha · pisos ${JSON.stringify(pisos)} · calles adentro ${t.roads.filter((r) => V.at((r[0] + r[2]) / 2, (r[1] + r[3]) / 2) === zona).length}`;
  }, id)); await p.close();
}
await b.close();
