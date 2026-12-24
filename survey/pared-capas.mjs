// Qué paredes hay mirando desde un punto hacia un rumbo, sin usar la placa: node survey/pared-capas.mjs lat,lon,rumbo[,alto] ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(process.argv.slice(2).map(async (a) => {
  const [lat, lon, dx, dz = 5] = a.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit" });
    await p.waitForFunction(() => globalThis.__world && !__world.pending.size && __world.tile(0, 0), undefined, { timeout: 50000 });
    console.log(a, await p.evaluate(async ([dx, dz]) => {
      const T = await import("/node_modules/.vite/deps/three.js").catch(() => import("three")), R = +dx * Math.PI / 180, o = new T.Vector3(0, __world.height(0, 0) + +dz, 0), rc = new T.Raycaster(o, new T.Vector3(Math.sin(R), 0, -Math.cos(R)), 0, 120), out = [];
      __world.group?.updateMatrixWorld?.(true); let raiz = __world.tile(0, 0).group; while (raiz.parent) raiz = raiz.parent; raiz.updateMatrixWorld(true);
      raiz.traverse((m) => { if (!m.isMesh || m.isInstancedMesh || m.isBatchedMesh || !m.geometry?.attributes?.position || m.material?.isShaderMaterial) return;
        let h = []; try { m.raycast(rc, h); } catch { return; }
        for (const q of h.slice(0, 1)) { const c = m.geometry.attributes.color, k = q.face.a; out.push([-q.distance, (typeof m.material.customProgramCacheKey === "function" ? String(m.material.customProgramCacheKey()).slice(0, 26) : "") + " " + (m.name || m.material.name || m.material.type), c ? [c.getX(k), c.getY(k), c.getZ(k)].map((v) => +v.toFixed(3)) : "sin color"]); } });
      return out.sort((x, y) => y[0] - x[0]).slice(0, 5).map((x) => "   " + x[0].toFixed(2) + " " + x[1] + " " + x[2]).join("\n");
    }, [dx, dz]));
  } catch (e) { console.log(a, e.message.slice(0, 160)); }
}));
await b.close(); process.exit();
