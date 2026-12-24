// Qué puso campo.js en la tesela del auto y cuánto queda cerca: GPU=1 node survey/arbustos.mjs lat lon
import "./turno-gpu.mjs"; import { chromium } from "playwright";
const [lat, lon] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 160)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
await p.waitForFunction(() => globalThis.__world && [...__world.tiles.values()].some((t) => t.biome?.ready), undefined, { timeout: 90000 }).catch(() => console.log("sin campo"));
await p.waitForTimeout(5000);
if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO });
console.log(await p.evaluate(() => {
  const c = __coche.position, out = [];
  for (const [k, t] of __world.tiles) {
    if (c.x < t.X || c.x > t.X + __world.size && 0) continue;
    const n = {}, m = t.group.matrixWorld;
    t.group.traverse((o) => { if (!o.isInstancedMesh) return; let q = 0; const a = o.instanceMatrix.array; for (let i = 0; i < o.count; i++) if (Math.hypot(a[16 * i + 12] - c.x, a[16 * i + 14] - c.z) < 80) q++; if (q) { const g = o.geometry.type + (o.geometry.index?.count ?? o.geometry.attributes.position.count) + (o.visible ? "" : " (oculta)"); n[g] = (n[g] || 0) + q; } });
    const h = {}; if (t.cover?.classes) for (const v of t.cover.classes) h[v] = (h[v] || 0) + 1;
    // Clases a menos de 60 m del auto.
    const S = 1 << 30, G = t.cover?.classes ? Math.sqrt(t.cover.classes.length) : 0, W = t.size || t.S || __world.S || __world.size, cer = {};
    if (G && W) for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) if (Math.hypot(t.X + ((i + 0.5) / G) * W - c.x, t.Z + ((j + 0.5) / G) * W - c.z) < 60) { const v = t.cover.classes[j * G + i]; cer[v] = (cer[v] || 0) + 1; }
    n.clasesCerca = [cer, G, W, t.X, t.Z, Math.round(c.x), Math.round(c.z)];
    out.push(k + " " + t.biome?.id + " " + JSON.stringify(t.biome?.stats) + "\n   cerca " + JSON.stringify(n) + " clases " + JSON.stringify(h));
  }
  return out.join("\n");
}));
await b.close(); process.exit();
