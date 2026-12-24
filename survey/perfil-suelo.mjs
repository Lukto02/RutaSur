// Corte del piso dibujado en un punto: qué superficies hay y a qué altura, cada 0,5 m, a lo ancho (x) y a lo largo (z).
//   PUERTO=5197 node survey/perfil-suelo.mjs lat,lon [lat,lon ...]   (todos cerca del primero)
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } }), P = process.argv.slice(2).map((q) => q.split(",").map(Number));
await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${P[0][0]}&lon=${P[0][1]}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world && globalThis.__car, undefined, { timeout: 75000 });
await p.waitForTimeout(8000);
console.log(await p.evaluate((P) => {
  let raiz = [...__world.tiles.values()][0].group; while (raiz.parent) raiz = raiz.parent;
  raiz.updateMatrixWorld(true);
  const o0 = __world.ll(0, 0), o1 = __world.ll(1000, 1000), out = [];
  for (const [la, lo] of P) {
    const cx = ((lo - o0[1]) / (o1[1] - o0[1])) * 1000, cz = ((la - o0[0]) / (o1[0] - o0[0])) * 1000, T = [];
    raiz.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.farRelief || !o.visible || !o.geometry?.attributes?.position) return;
      const g = o.geometry, A = g.attributes.position, I = g.index, C = g.attributes.color, e = o.matrixWorld.elements, n = I ? I.count : A.count;
      if (!g.boundingBox) g.computeBoundingBox();
      const B = g.boundingBox.clone().applyMatrix4(o.matrixWorld);
      if (B.min.x > cx + 6 || B.max.x < cx - 6 || B.min.z > cz + 6 || B.max.z < cz - 6) return;
      for (let t = 0; t + 2 < n; t += 3) {
        const v = [0, 1, 2].map((k) => { const q = I ? I.getX(t + k) : t + k, x = A.getX(q), y = A.getY(q), z = A.getZ(q); return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; });
        if (Math.min(v[0][0], v[1][0], v[2][0]) > cx + 5 || Math.max(v[0][0], v[1][0], v[2][0]) < cx - 5 || Math.min(v[0][2], v[1][2], v[2][2]) > cz + 5 || Math.max(v[0][2], v[1][2], v[2][2]) < cz - 5) continue;
        const q = I ? I.getX(t) : t;
        T.push([v, (o.material.map ? "TERRENO" : "ro" + o.renderOrder) + (C && !o.material.map ? "#" + [C.getX(q), C.getY(q), C.getZ(q)].map((c) => Math.round(255 * Math.min(1, 1.055 * Math.max(0.0031, c) ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0")).join("") : "")]);
      }
    });
    const base = __world.height(cx, cz), y = (x, z) => { const r = {}; for (const [[a, b, d], n] of T) { const D = (b[2] - d[2]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[2] - d[2]); if (Math.abs(D) < 1e-7) continue; const l = ((b[2] - d[2]) * (x - d[0]) + (d[0] - b[0]) * (z - d[2])) / D, k = ((d[2] - a[2]) * (x - d[0]) + (a[0] - d[0]) * (z - d[2])) / D; if (l < 0 || k < 0 || l + k > 1) continue; const h = l * a[1] + k * b[1] + (1 - l - k) * d[1] - base; if (Math.abs(h) < 1.5) r[n] = Math.max(r[n] ?? -9, h); } return r; };
    const calle = [...__world.tile(cx, cz).roads].map((r) => { const a = r[2] - r[0], b = r[3] - r[1], k = Math.max(0, Math.min(1, ((cx - r[0]) * a + (cz - r[1]) * b) / (a * a + b * b || 1))); return [Math.hypot(cx - r[0] - a * k, cz - r[1] - b * k), r]; }).sort((a, b) => a[0] - b[0]).slice(0, 2);
    out.push(`== ${la},${lo} · ${calle.map(([d, r]) => `${r.name || r[5]} (${r[5]}) ancho ${r[4].toFixed(1)} a ${d.toFixed(1)} m`).join(" · ")}`);
    for (const [eje, dx, dz] of [["x", 1, 0], ["z", 0, 1]]) for (let s = -4; s <= 4; s += 1) out.push(`  ${eje}${s >= 0 ? "+" : ""}${s}: calc ${(100 * (__world.height(cx + s * dx, cz + s * dz) - base)).toFixed(0)} | ` + Object.entries(y(cx + s * dx, cz + s * dz)).sort((a, b) => b[1] - a[1]).map(([n, h]) => `${n} ${(100 * h).toFixed(1)}`).join(" · "));
  }
  return out.join("\n");
}, P));
await b.close();
