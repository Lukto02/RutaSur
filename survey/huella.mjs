// Huella de lo que se arma en una zona, para comprobar que una optimización no cambia nada: suma y cantidad de vértices de cada malla de world.js.
//    PUERTO=5245 node survey/huella.mjs archivo.json lat,lon ...      después: node survey/huella.mjs comparar a.json b.json
import { readFileSync, writeFileSync } from "node:fs";
if (process.argv[2] === "comparar") {
  const [a, b] = process.argv.slice(3).map((f) => JSON.parse(readFileSync(f, "utf8")));
  for (const q in a) { const A = a[q], B = b[q] || {}; let mal = 0; for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) if (A[k] !== B[k]) (mal++ < 6 && console.log("  ", q, k, A[k], "→", B[k])); console.log(q, Object.keys(A).length, "mallas,", mal, "distintas"); }
  process.exit();
}
const { chromium } = await import("playwright"), b = await chromium.launch(), out = {};
for (const q of process.argv.slice(3)) {
  const [lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; } }); });
  // Sin la ortofoto, que llega cuando quiere y rehace las calles.
  await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&orto=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car, undefined, { timeout: 110000 });
  out[q] = await p.evaluate(() => {
    const t = __world.tile(0, 0), r = {}, n = {};
    t.group.traverse((o) => {
      const P = o.geometry?.attributes.position; if (!P || o.isInstancedMesh || o.type !== "Mesh") return;
      let h = 0; for (let i = 0; i < P.array.length; i++) h = (Math.imul(h, 31) + Math.round(P.array[i] * 1000)) | 0;
      const k = o.material.type + " o" + o.renderOrder + " " + (o.name || ""); n[k] = (n[k] || 0) + 1; r[k + "#" + n[k]] = P.count + ":" + h;
    });
    return r;
  });
  console.log(q, Object.keys(out[q]).length, "mallas"); await p.close();
}
writeFileSync(process.argv[2], JSON.stringify(out)); await b.close();
