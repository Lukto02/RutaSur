// Qué hay parado (instancias, mallas chicas, casas, edificios del centro) a menos de R m de un punto.   node survey/en-cantero.mjs lat,lon,R
import { chromium } from "playwright";
const [lat, lon, R = 60] = process.argv[2].split(",").map(Number), b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } });
await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&policia=0&trafico=0`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => globalThis.__world && !__world.pending.size && document.querySelector("#coords")?.textContent, undefined, { timeout: 80000 }).catch(() => {}); await p.waitForTimeout(6000);
console.log(await p.evaluate(([lat, lon, R]) => { const W = __world, D = W.district, out = [], ll = (x, z) => W.ll(x, z).map((v) => v.toFixed(5)).join(",");
  let X = 0, Z = 0; for (let i = 0; i < 30; i++) { const [a, o] = W.ll(X, Z); X += (lon - o) * 91500; Z -= (lat - a) * 111200; }
  const cerca = (x, z) => Math.hypot(x - X, z - Z) < R;
  out.push("centro " + ll(X, Z)); const cuenta = new Map();
  W.scene.traverse((o) => { if (!o.isMesh) return; const pos = o.geometry?.attributes?.position; if (!pos) return; const n = `${o.name || o.parent?.name || "?"} [${o.material?.name || o.material?.type}]`;
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { const m = o.instanceMatrix.array, x = m[i * 16 + 12] + o.matrixWorld.elements[12], z = m[i * 16 + 14] + o.matrixWorld.elements[14]; if (cerca(x, z)) cuenta.set("inst " + n, (cuenta.get("inst " + n) || 0) + 1); } return; }
    let c = 0, hi = -1e9, e = null; const w = o.matrixWorld.elements; for (let i = 0; i < pos.count; i += 2) { const x = pos.getX(i) + w[12], z = pos.getZ(i) + w[14]; if (cerca(x, z)) { const y = pos.getY(i) + w[13]; const h = y - W.height(x, z); if (h > 1) { c++; if (h > hi) (hi = h), (e = ll(x, z)); } } }
    if (c) cuenta.set(`malla ${n} alto ${hi.toFixed(1)} en ${e}`, c); });
  for (const [k, v] of [...cuenta].sort((a, b) => b[1] - a[1])) out.push(v + "× " + k);
  for (const t of W.tiles.values()) { for (const c of t.neighborhood?.cells.values() || []) for (const h of c.houses) if (cerca(h.x, h.z)) out.push(`CASA h ${h.h} área ${h.area?.toFixed?.(0)} shop ${h.shop} ${ll(h.x, h.z)}`);
    for (const c of t.vivo?.cells?.values?.() || []) for (const q of c.hay || []) if (cerca(q[1], q[2])) out.push("VIVO " + q[0] + " " + ll(q[1], q[2])); }
  return out.slice(0, 70).join("\n"); }, [lat, lon, R]).catch((e) => e.message.slice(0, 300)));
await b.close(); process.exit();
