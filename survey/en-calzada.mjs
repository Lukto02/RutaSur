// ¿Hay árboles, semáforos, carteles o columnas plantados en la calzada? Compara cada tronco y cada poste con la calle más
// cercana del juego. Por software, a lo sumo dos zonas por vez.
//    [GPU=1 CALIDAD=alta] PUERTO=5197 node survey/en-calzada.mjs nombre,lat,lon ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
for (const a of process.argv.slice(2)) {
  const [n, lat, lon] = a.split(","), p = await b.newPage({ viewport: { width: 320, height: 180 } });
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}${process.env.RAIZ || "/"}?lat=${lat}&lon=${lon}&calidad=${process.env.CALIDAD || "baja"}&hora=14`, { waitUntil: "commit", timeout: 60000 });
    await p.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 100000 });
    await p.waitForFunction(() => __world.tile(0, 0)?.ortho, undefined, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(3000);
    const r = await p.evaluate(() => {
      const W = __world, out = [], cuenta = {}, visto = new Set();
      const mira = (que, x, z, y) => {
        if (Math.hypot(x, z) > 900) return;
        const k = que + Math.round(x * 2) + "," + Math.round(z * 2);
        if (visto.has(k)) return;
        visto.add(k);
        const c = (cuenta[que] ??= [0, 0]);
        c[0]++;
        const q = W.nearest(x, z, 12, 0);
        if (!q.w || (q.lift || 0) > 2 || q.seg?.bridge || q.d > q.w / 2 - 0.1) return;
        c[1]++;
        out.push({ que, x: Math.round(x), z: Math.round(z), adentro: +(q.w / 2 - q.d).toFixed(1), via: q.kind + " " + q.w.toFixed(1), rampa: q.seg?.ramp ? 1 : undefined, ll: W.ll(x, z).map((v) => v.toFixed(6)).join(",") });
      };
      for (const t of W.tiles.values()) for (const l of t.treePosts?.values() || []) for (const q of l) if (!q[3]?.hidden) mira("árbol", q[0], q[1]);
      __scene.traverse((o) => {
        const g = o.geometry?.parameters;
        if (!o.isInstancedMesh || !g || g.radiusBottom == null || g.radiusBottom > 0.2 || g.height < 0.9) return;
        const M = o.matrixWorld.elements, m = o.instanceMatrix.array;
        for (let i = 0; i < o.count; i++) {
          const x = m[i * 16 + 12], y = m[i * 16 + 13], z = m[i * 16 + 14];
          if (Math.abs(m[i * 16 + 5]) < 0.5) continue;
          mira("poste r" + g.radiusBottom, M[0] * x + M[4] * y + M[8] * z + M[12], M[2] * x + M[6] * y + M[10] * z + M[14]);
        }
      });
      return { cuenta, out, foto: [...W.tiles.values()].filter((t) => t.ortho).length };
    });
    console.log(n, JSON.stringify(r.cuenta), "teselas con foto", r.foto);
    for (const q of r.out.sort((a, b) => b.adentro - a.adentro).slice(0, 14)) console.log("   ", JSON.stringify(q));
  } catch (e) { console.log(n, "FALLÓ", e.message.split("\n")[0]); }
  await p.close();
}
await b.close();
