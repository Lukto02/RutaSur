// Qué malla queda arriba en cada punto de la calzada de autopistas, ramales y avenidas (tiene que ser asfalto).   [CALIDAD=ultra] node survey/tapado.mjs lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), { CALIDAD = "ultra", PUERTO = 5197, ESPERA = 5 } = process.env;
await Promise.all(process.argv.slice(2).map(async (a) => { const [lat, lon] = a.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${PUERTO}/?lat=${lat}&lon=${lon}&calidad=${CALIDAD}&policia=0&trafico=0`, { waitUntil: "commit", timeout: 60000 }).catch(() => {});
  await p.waitForFunction(() => globalThis.__world && !__world.pending.size, undefined, { timeout: 45000 }).catch(() => {}); await p.waitForTimeout(ESPERA * 1000);
  console.log(a + "\n" + await p.evaluate(() => { const W = __world, S = W.size, C = 2, pts = [], idx = new Map();
    for (const t of W.tiles.values()) for (const r of t.roads || []) { const k = r[5]; if (r.bridge || r.tunnel || r.bajo || r.foso || !(/motorway|trunk|primary/.test(k) || r.ramp)) continue;
      const dx = r[2] - r[0], dz = r[3] - r[1], L = Math.hypot(dx, dz); if (L < 1) continue;
      for (let s = 1; s < L; s += 2.5) for (const f of [-0.42, -0.2, 0, 0.2, 0.42]) { const x = r[0] + dx * s / L - dz / L * f * r[4], z = r[1] + dz * s / L + dx / L * f * r[4]; if (x < t.X || z < t.Z || x > t.X + S || z > t.Z + S) continue;
        const q = { x, z, h: W.height(x, z), y: -1e9, k, ramp: !!r.ramp, w: r[4] }, c = Math.floor(x / C) + "," + Math.floor(z / C); pts.push(q); (idx.get(c) || idx.set(c, []).get(c)).push(q); } }
    let raiz = [...W.tiles.values()][0].group; while (raiz.parent) raiz = raiz.parent; raiz.updateMatrixWorld(true);
    const nombre = (o, m) => { const u = [o.name, m.name].filter(Boolean).join("/") || "malla"; return `${u}|ro${o.renderOrder}|${m.map ? "foto" : "liso"}|${(m.customProgramCacheKey?.() || "").replace(/\s+/g, " ").slice(0, 26)}`; };
    raiz.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.userData.farRelief || !o.geometry?.attributes?.position || !o.visible) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.visible === false || m.colorWrite === false || m.transparent && m.opacity < .5) return;
      const P = o.geometry.attributes.position, I = o.geometry.index, e = o.matrixWorld.elements, N = Math.min(I ? I.count : P.count, o.geometry.drawRange.start + o.geometry.drawRange.count), n = nombre(o, m);
      for (let t = o.geometry.drawRange.start; t + 2 < N; t += 3) { const v = [0, 1, 2].map((k) => { const i = I ? I.getX(t + k) : t + k; return [P.getX(i) + e[12], P.getY(i) + e[13], P.getZ(i) + e[14]]; }), [p0, p1, p2] = v;
        const x0 = Math.min(p0[0], p1[0], p2[0]), x1 = Math.max(p0[0], p1[0], p2[0]), z0 = Math.min(p0[2], p1[2], p2[2]), z1 = Math.max(p0[2], p1[2], p2[2]); if (x1 - x0 > 400 || z1 - z0 > 400) continue;
        const D = (p1[2] - p2[2]) * (p0[0] - p2[0]) + (p2[0] - p1[0]) * (p0[2] - p2[2]); if (Math.abs(D) < 1e-5) continue;
        for (let i = Math.floor(x0 / C); i <= x1 / C; i++) for (let j = Math.floor(z0 / C); j <= z1 / C; j++) for (const q of idx.get(i + "," + j) || []) { const u = ((p1[2] - p2[2]) * (q.x - p2[0]) + (p2[0] - p1[0]) * (q.z - p2[2])) / D, w = ((p2[2] - p0[2]) * (q.x - p2[0]) + (p0[0] - p2[0]) * (q.z - p2[2])) / D; if (u < 0 || w < 0 || u + w > 1) continue;
          const y = u * p0[1] + w * p1[1] + (1 - u - w) * p2[1]; if (y > q.h + 1.4) { if (o.renderOrder >= 2 && y < q.h + 16) q.arriba = true; continue; } if (y < q.y) continue; q.y = y; q.n = n; } } });
    const por = {}; for (const q of pts) { if (q.arriba) continue; const o = por[q.n] ||= { n: 0, celdas: new Map() }; o.n++; const c = Math.round(q.x / 40) + "," + Math.round(q.z / 40), d = o.celdas.get(c) || { n: 0, m: -9 }; d.n++; if (q.y - q.h > d.m) { d.m = q.y - q.h; d.q = q; } o.celdas.set(c, d); }
    return pts.length + " puntos\n" + Object.entries(por).sort((a, b) => b[1].n - a[1].n).slice(0, 9).map(([n, o]) => `${o.n} ${n}: ` + [...o.celdas.values()].sort((a, b) => b.n - a.n).slice(0, 3).map((d) => `${d.n}× ${W.ll(d.q.x, d.q.z).map((v) => v.toFixed(5))} ${d.q.k}${d.q.ramp ? "/rama" : ""} +${d.m.toFixed(2)}`).join(" · ")).join("\n"); }).catch((e) => e.message.slice(0, 400))); await p.close(); }));
await b.close(); process.exit();
