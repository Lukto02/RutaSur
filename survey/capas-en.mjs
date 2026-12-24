// Todas las mallas que hay en la vertical a cada distancia del eje de la ruta: altura, color y material.  node survey/capas-en.mjs lat,lon d1 d2 ...  (metros a la derecha; PUERTO)
import { chromium } from "playwright";
const [q, ...D] = process.argv.slice(2), [lat, lon] = q.split(",");
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=${process.env.CALIDAD || "alta"}&policia=0&trafico=0&hora=14`, { waitUntil: "commit" });
await p.waitForFunction(() => globalThis.__world && !__world.pending.size && document.querySelector("#coords")?.textContent, undefined, { timeout: 90000 }).catch(() => {});
await p.waitForTimeout(6000);
console.log(await p.evaluate((D) => {
  const X = __car.x, Z = __car.z; let r = null, m = 1e9;
  for (const t of __world.tiles.values()) for (const s of t.roads || []) { const L = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1, u = Math.max(0, Math.min(1, ((X - s[0]) * (s[2] - s[0]) + (Z - s[1]) * (s[3] - s[1])) / L / L)), d = Math.hypot(s[0] + (s[2] - s[0]) * u - X, s[1] + (s[3] - s[1]) * u - Z); if (d < m) (m = d), (r = { s, u, L }); }
  const { s, u, L } = r, ux = (s[2] - s[0]) / L, uz = (s[3] - s[1]) / L, ex = s[0] + (s[2] - s[0]) * u, ez = s[1] + (s[3] - s[1]) * u, out = [`${s[5]} ${s.name || ""} ancho ${s[4].toFixed(1)}`];
  for (const d of D.map(Number)) {
    const x = ex - uz * d, z = ez + ux * d, L2 = [];
    __scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.position || o.name === "sky") return;
      const g = o.geometry, P = g.attributes.position, C = g.attributes.color, U = g.attributes.uv, I = g.index, e = o.matrixWorld.elements, n = I ? I.count : P.count;
      if (n > 3e6 || e[1] || e[4]) return;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const c = g.boundingSphere; if (Math.hypot(c.center.x * e[0] + e[12] - x, c.center.z * e[10] + e[14] - z) > c.radius * Math.max(e[0], 1) + 1) return;
      const lx = (x - e[12]) / e[0], lz = (z - e[14]) / e[10];
      for (let k = 0; k < n; k += 3) {
        const [a, b, c] = I ? [I.array[k], I.array[k + 1], I.array[k + 2]] : [k, k + 1, k + 2], ax = P.getX(a), az = P.getZ(a), bx = P.getX(b), bz = P.getZ(b), cx = P.getX(c), cz = P.getZ(c), det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        if (Math.abs(det) < 1e-9) continue;
        const w0 = ((bz - cz) * (lx - cx) + (cx - bx) * (lz - cz)) / det, w1 = ((cz - az) * (lx - cx) + (ax - cx) * (lz - cz)) / det, w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const y = (w0 * P.getY(a) + w1 * P.getY(b) + w2 * P.getY(c)) * e[5] + e[13], col = C ? [0, 1, 2].map((q) => Math.round(255 * Math.pow(C.getComponent(a, q), 1 / 2.2))).join(",") : "-", uv = U ? `${(w0 * U.getX(a) + w1 * U.getX(b) + w2 * U.getX(c)).toFixed(2)},${(w0 * U.getY(a) + w1 * U.getY(b) + w2 * U.getY(c)).toFixed(2)}` : "-";
        L2.push([y, `${y.toFixed(3)} col ${col} uv ${uv} orden ${o.renderOrder} ${(o.material.customProgramCacheKey?.() || "").replace(/\s+/g, " ").slice(0, 60)}`]);
      }
    });
    out.push(`a ${d} m:`, ...L2.sort((a, b) => b[0] - a[0]).slice(0, 7).map((q) => "    " + q[1]));
  }
  return out.join("\n");
}, D));
await b.close();
