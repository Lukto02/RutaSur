// Las mallas visibles con más triángulos, de qué son y a qué distancia están .  GPU=1 node survey/mallas-grandes.mjs lat lon rumbo [calidad]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon, rumbo, cal = "alta"] = process.argv.slice(2), b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 320, height: 180 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${cal}&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
await p.waitForFunction(() => globalThis.__world && document.querySelector("#coords")?.textContent && !__world.pending.size, undefined, { timeout: 60000 }).catch(() => {});
await p.waitForTimeout(8000);
for (const l of await p.evaluate(() => { const l = [], c = __camera.position; __scene.traverseVisible((o) => { if (!o.isMesh) return; const g = o.geometry, n = ((g.index?.count ?? g.attributes.position?.count ?? 0) / 3) * (o.isInstancedMesh ? o.count : 1); if (!g.boundingSphere) g.computeBoundingSphere(); const s = (o.boundingSphere || g.boundingSphere).clone().applyMatrix4(o.matrixWorld), m = [].concat(o.material)[0]; let a = o, r = []; while (a && a !== __scene) { r.unshift(a.name || a.userData?.que || a.type[0]); a = a.parent; }
  l.push([n, `${(n / 1e3).toFixed(0).padStart(5)}k  radio ${s.radius.toFixed(0).padStart(5)}  a ${Math.max(0, s.center.distanceTo(c) - s.radius).toFixed(0).padStart(5)} m  ${m.type}${m.map ? "+foto" : ""}${m.alphaTest ? "+recorte" : ""} clave=${(m.customProgramCacheKey?.() || "").slice(0, 40).replace(/\s+/g, " ")} ${r.join("/")} ${o.isInstancedMesh ? "x" + o.count : ""} attr=${Object.keys(g.attributes).join(",").slice(0, 70)}`]); });
  return l.sort((a, b) => b[0] - a[0]).slice(0, 26).map((x) => x[1]); })) console.log(l);
await b.close(); process.exit();
