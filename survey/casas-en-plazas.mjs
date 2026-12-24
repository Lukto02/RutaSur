// Casas de las teselas adentro de plazas y parques del mapa.   node survey/casas-en-plazas.mjs nombre,lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(process.argv.slice(2).map(async (q) => { const [nombre, lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit", timeout: 60000 }).catch(() => {});
  await p.waitForFunction(() => globalThis.__world && !__world.pending.size && document.querySelector("#coords")?.textContent, undefined, { timeout: 70000 }).catch(() => {}); await p.waitForTimeout(3000);
  console.log(nombre, await p.evaluate(() => { const W = __world, en = (v, x, z) => { let c = false; for (let i = 0, j = v.length - 1; i < v.length; j = i++) if (v[i][1] > z !== v[j][1] > z && x < ((v[j][0] - v[i][0]) * (z - v[i][1])) / (v[j][1] - v[i][1]) + v[i][0]) c = !c; return c; }; let plazas = 0, casas = 0; const out = [];
    for (const t of W.tiles.values()) for (const r of t.plazas || []) { plazas++; for (const u of W.tiles.values()) for (const c of u.neighborhood?.cells.values() || []) for (const h of c.houses) if (en(r, h.x, h.z)) { casas++; out.push(`${h.h.toFixed?.(0)} m ${(h.area || 0).toFixed(0)} m² ${h.osm ? "osm" : ""} ${W.ll(h.x, h.z).map((v) => v.toFixed(5)).join(",")}`); } }
    return `${plazas} plazas, ${casas} casas adentro\n   ` + out.slice(0, 5).join("\n   "); }).catch((e) => e.message.slice(0, 150))); await p.close(); }));
await b.close(); process.exit();
