// Corte de una calle: a -8…8 m del eje cada 1 m, terreno (height), asfalto dibujado y qué calles hay cerca con su alto.
//   GPU=1 node survey/seccion.mjs lat,lon …
import "./turno-gpu.mjs"; import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [lat, lon] = l.split(",").map(Number), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => globalThis.__world && globalThis.__coche && !__world.pending.size && [...__world.tiles.values()].some((t) => t.stations && t.group), undefined, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(5000);
  console.log(l + "\n" + await p.evaluate(async ([lat, lon]) => {
    const { deckAt } = await import("/src/calles/bridges.js"), { closest } = await import("/src/fisica/physics.js"), T = await import("/node_modules/three/build/three.module.js").catch(() => null), W = __world, c = __coche.position, [a0, o0] = W.ll(c.x, c.z), x = c.x + (lon - o0) * 111320 * Math.cos(lat * Math.PI / 180), z = c.z - (lat - a0) * 111320, t = W.tile(x, z);
    const S = t.roads.map((r) => [closest(x, z, r).d, r]).filter(([d]) => d < 30).sort((a, b) => a[0] - b[0]), r = S[0][1], q = closest(x, z, r), L = Math.hypot(r[2] - r[0], r[3] - r[1]), dx = (r[2] - r[0]) / L, dz = (r[3] - r[1]) / L;
    const M = []; __scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.visible && !o.isSkinnedMesh) { o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); M.push(o); } });
    const corta = (px, pz) => { const out = []; for (const o of M) { const s = o.geometry.boundingSphere, m = o.matrixWorld.elements; if (Math.hypot(s.center.x + m[12] - px, s.center.z + m[14] - pz) > s.radius || o.renderOrder > 40) continue; const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count; if (n > 900000) continue; for (let k = 0; k < n; k += 3) { const i = [0, 1, 2].map((e) => I ? I.getX(k + e) : k + e), X = i.map((j) => P.getX(j) + m[12]); if (Math.min(...X) > px || Math.max(...X) < px) continue; const Z = i.map((j) => P.getZ(j) + m[14]); if (Math.min(...Z) > pz || Math.max(...Z) < pz) continue; const E = (Z[1] - Z[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Z[0] - Z[2]); if (Math.abs(E) < 1e-9) continue; const f = ((Z[1] - Z[2]) * (px - X[2]) + (X[2] - X[1]) * (pz - Z[2])) / E, g = ((Z[2] - Z[0]) * (px - X[2]) + (X[0] - X[2]) * (pz - Z[2])) / E; if (f < 0 || g < 0 || f + g > 1) continue; out.push([+(f * P.getY(i[0]) + g * P.getY(i[1]) + (1 - f - g) * P.getY(i[2]) + m[13]).toFixed(2), o.renderOrder + ":" + (o.material?.name || o.name || o.material?.type || "").slice(0, 12)]); } } return out.sort((a, b) => b[0] - a[0]); };
    const y0 = W.height(q.x, q.z), F = [];
    for (let o = -10; o <= 10; o += 1) { const px = q.x - dz * o, pz = q.z + dx * o, e = corta(px, pz).filter(([y]) => y < y0 + 1.2 && y > y0 - 2).slice(0, 5); F.push(`${String(o).padStart(4)} suelo ${(W.height(px, pz) - y0).toFixed(2).padStart(6)}  ${e.map(([y, n]) => (y - y0).toFixed(2) + " " + n).join(" | ")}`); }
    return S.slice(0, 8).map(([d, r]) => `  a ${d.toFixed(1)} ${r[5]}${r.ramp ? "+rama" : ""} ${r.name || ""} ancho ${r[4].toFixed(1)} alto ${(W.height(closest(x, z, r).x, closest(x, z, r).z) - y0).toFixed(2)}+${deckAt(r, x, z).toFixed(2)} ${r.concrete ? "hormigon" : r.sett ? "adoquin" : r.dirt ? "tierra" : "asfalto"}`).join("\n") + "\n" + F.join("\n");
  }, [lat, lon])); await p.close();
}
await b.close(); process.exit();
