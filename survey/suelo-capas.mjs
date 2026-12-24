// Qué mallas de piso hay a cada lado de la ruta y de qué color (vértices): node survey/suelo-capas.mjs lat,lon,x,z ...  (x,z: metros este y sur)
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(process.argv.slice(2).map(async (a) => {
  const [lat, lon, dx, dz] = a.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=${process.env.CALIDAD || "alta"}&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
    await p.waitForFunction(() => globalThis.__world && !__world.pending.size && __world.tile(0, 0), undefined, { timeout: 50000 }); await p.waitForTimeout(6000);
    console.log(a, await p.evaluate(async ([dx, dz]) => {
      const T = await import("/node_modules/.vite/deps/three.js").catch(() => import("three")), o = new T.Vector3(+dx, 5000, +dz), rc = new T.Raycaster(o, new T.Vector3(0, -1, 0)), out = [];
      __world.group?.updateMatrixWorld?.(true); let raiz = __world.tile(0, 0).group; while (raiz.parent) raiz = raiz.parent; raiz.updateMatrixWorld(true);
      raiz.traverse((m) => { if (!m.isMesh || !m.geometry?.attributes?.position) return;
        let h = []; try { m.raycast(rc, h); } catch { return; }
        for (const q of h.slice(0, 1)) { const c = m.geometry.attributes.color, k = q.face.a; out.push([q.point.y, (typeof m.material.customProgramCacheKey === "function" ? String(m.material.customProgramCacheKey()).slice(0, 26) : "") + " " + (m.name || m.material.name || m.material.type) + (m.parent?.name ? " en " + m.parent.name : "") + (m.visible ? "" : " (oculta)"), c ? [c.getX(k), c.getY(k), c.getZ(k)].map((v) => +v.toFixed(3)) : "sin color"]); } });
      const v = __world.cover?.(+dx, +dz);
      const { closest } = await import("/src/fisica/physics.js"), rs = []; for (const t of __world.tiles.values()) for (const r of t.roads || []) { const q = closest(+dx, +dz, r); if (q.d < 25) rs.push([q.d, `  ${r[5]} d${q.d.toFixed(1)} ancho ${r[4].toFixed(1)} mano ${r.oneway} rampa ${!!r.ramp} cantero ${r.island} a ${r.islandD?.toFixed(0)} lados ${r.sides} verde ${r.verge} vereda ${JSON.stringify(r.walk)} mira ${JSON.stringify(r.facing)} hormigon ${!!r.concrete} campo ${r.campo?.toFixed(2)} nombre ${r.name || r.ref || ""}`]); }
      return rs.sort((x, y) => x[0] - y[0]).slice(0, 4).map((x) => x[1]).join("\n") + "\nWorldCover " + v + "\n" + out.sort((x, y) => y[0] - x[0]).slice(0, 5).map((x) => "   " + x[0].toFixed(2) + " " + x[1] + " " + x[2]).join("\n");
    }, [dx, dz]));
  } catch (e) { console.log(a, e.message.slice(0, 160)); }
}));
await b.close(); process.exit();
