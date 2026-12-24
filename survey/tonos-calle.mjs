// Dónde se pisan dos asfaltos de distinto tono a la misma altura (se pelean y salen triángulos): GPU=1 node survey/tonos-calle.mjs nombre,lat,lon …
import "./turno-gpu.mjs"; import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [n, lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  p.on("pageerror", (e) => console.log(n, "ERR", e.message.slice(0, 200))); p.on("console", (m) => m.type() === "error" && console.log(n, "consola:", m.text().slice(0, 240)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&trafico=0`, { waitUntil: "commit", timeout: 90000 });
  await p.waitForFunction(() => globalThis.__world && globalThis.__coche && [...__world.tiles.values()].some((t) => t.stations && t.group), undefined, { timeout: 60000 }).catch(() => console.log(n, "sin calles"));
  await p.waitForTimeout(8000);
  console.log(n, await p.evaluate(() => {
    const c = __coche.position, C = 4, R = 250, rej = new Map(), tonos = {};
    for (const t of __world.tiles.values()) t.group.traverse((o) => {
      const g = o.geometry, m = [o.material].flat()[0]; if (!o.isMesh || o.isInstancedMesh || !m?.polygonOffset || !g.attributes.color || g.index) return;
      const P = g.attributes.position.array, K = g.attributes.color.array;
      for (let i = 0; i < P.length; i += 9) {
        const r = K[i], gr = K[i + 1], az = K[i + 2]; if (!(r < 0.09 && r > 0.045 && az > r)) continue; // la regla del asfalto de roadMat
        const x0 = Math.min(P[i], P[i + 3], P[i + 6]), x1 = Math.max(P[i], P[i + 3], P[i + 6]), z0 = Math.min(P[i + 2], P[i + 5], P[i + 8]), z1 = Math.max(P[i + 2], P[i + 5], P[i + 8]);
        if (x1 < c.x - R || x0 > c.x + R || z1 < c.z - R || z0 > c.z + R) continue;
        const d = (P[i + 5] - P[i + 8]) * (P[i] - P[i + 6]) + (P[i + 6] - P[i + 3]) * (P[i + 2] - P[i + 8]); if (Math.abs(d) < 1e-6) continue;
        for (let gx = Math.ceil(x0 / C); gx <= x1 / C; gx++) for (let gz = Math.ceil(z0 / C); gz <= z1 / C; gz++) {
          const x = gx * C, z = gz * C, u = ((P[i + 5] - P[i + 8]) * (x - P[i + 6]) + (P[i + 6] - P[i + 3]) * (z - P[i + 8])) / d, v = ((P[i + 8] - P[i + 2]) * (x - P[i + 6]) + (P[i] - P[i + 6]) * (z - P[i + 8])) / d;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const k = gx + "," + gz, y = u * P[i + 1] + v * P[i + 4] + (1 - u - v) * P[i + 7]; if (!rej.has(k)) rej.set(k, []); rej.get(k).push([y, Math.round(az * 1000)]); tonos[Math.round(az * 1000)] = (tonos[Math.round(az * 1000)] || 0) + 1;
        }
      }
    });
    let mal = 0, ej = [];
    for (const [k, L] of rej) { const top = Math.max(...L.map((q) => q[0])), cerca = L.filter((q) => q[0] > top - 0.02); if (Math.max(...cerca.map((q) => q[1])) - Math.min(...cerca.map((q) => q[1])) > 6) { mal++; const [a, e] = k.split(",").map((v) => v * C); if (ej.length < 200) ej.push([a, e, [...new Set(cerca.map((q) => q[1]))].sort().join('/') + '@' + cerca.map((q) => q[0].toFixed(3)).join('/')]); } }
    return `puntos de asfalto ${rej.size}, con dos tonos encimados ${mal}; tonos ${JSON.stringify(tonos)}; ej ${ej.filter((_, i) => i % Math.ceil(ej.length / 6) === 0).map(([x, z, t]) => __world.ll(x, z).map((q) => q.toFixed(5)).join(" ") + " " + t).join(" · ")}`;
  }));
  await p.close();
}
await b.close(); process.exit();
