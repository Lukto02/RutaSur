// Clases del satélite y arbustos a menos de 130 m del punto, y cuántos se dibujan.   node survey/clases-de.mjs lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(process.argv.slice(2).map(async (a) => { const [lat, lon] = a.split(",").slice(-2), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:5197/?lat=${lat}&lon=${lon}&calidad=alta&policia=0&trafico=0`, { waitUntil: "commit" }); await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.cover && !__world.pending.size, undefined, { timeout: 45000 }).catch(() => {}); await p.waitForTimeout(6000);
  console.log(a, await p.evaluate(() => { const W = __world, c = {}; for (let x = -130; x <= 130; x += 10) for (let z = -130; z <= 130; z += 10) { const k = W.cover(x, z); c[k] = (c[k] || 0) + 1; }
    const inst = {}; __scene.traverse((o) => { if (!o.isInstancedMesh || !o.count) return; let n = 0; const m = o.instanceMatrix.array; for (let i = 0; i < o.count; i++) if (Math.abs(m[i * 16 + 12] + o.matrixWorld.elements[12]) < 130 && Math.abs(m[i * 16 + 14] + o.matrixWorld.elements[14]) < 130) n++; if (n > 3) inst[(o.name || o.parent?.name || "?") + "#" + (o.geometry.index?.count / 3 | 0)] = (inst[(o.name || o.parent?.name || "?") + "#" + (o.geometry.index?.count / 3 | 0)] || 0) + n; });
    return JSON.stringify({ clases: c, bioma: W.bioma?.id, inst }); }).catch((e) => e.message.slice(0, 200))); }));
await b.close(); process.exit();
