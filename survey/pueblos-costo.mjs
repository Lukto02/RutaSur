// Costo en Alta de dos servidores (antes y ahora) en los mismos lugares. Cada versión se carga SOLA y en orden A B B A: con las dos páginas abiertas,
// la que cargaba segunda daba siempre menos geometría (README, "Pueblos por zona contra fotos").
//    GPU=1 node survey/pueblos-costo.mjs 5269 5268 nombre,lat,lon,rumbo ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [A, B, ...puntos] = process.argv.slice(2),
  b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const fin = setTimeout(() => process.exit(1), 15 * 60000);
const medir = () => new Promise((ok) => {
  const R = globalThis.__renderer.info, t = [];
  let calls = 0, tri = 0, antes = performance.now();
  const paso = () => {
    const h = performance.now();
    t.push(h - antes), (antes = h), (calls += R.render.calls), (tri += R.render.triangles);
    if (t.length < 150) return requestAnimationFrame(paso);
    let bytes = 0;
    const ya = new Set();
    globalThis.__scene.traverse((o) => {
      const g = o.geometry;
      if (!g || ya.has(g)) return;
      ya.add(g);
      for (const a of Object.values(g.attributes)) bytes += a.array?.byteLength || a.data?.array?.byteLength || 0;
      bytes += g.index?.array.byteLength || 0;
    });
    t.sort((a, b) => a - b);
    ok([calls / 150, tri / 1.5e5, t[75], t[135], bytes / 1e6, R.memory.textures]);
  };
  requestAnimationFrame(paso);
});
for (const punto of puntos) {
  const [n, lat, lon, rumbo = 0] = punto.split(","), med = { [A]: [], [B]: [] };
  for (const s of [A, B, B, A]) {
    const c = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage();
    p.on("pageerror", (e) => console.log(n, s, "ERROR", e.message));
    try {
      await p.goto(`http://localhost:${s}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&hora=14.5`, { timeout: 60000 });
      await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords").textContent, undefined, { timeout: 120000 });
      // Hasta que la cantidad de geometrías se quede quieta 8 s seguidos.
      await p.evaluate(async () => {
        const t0 = performance.now();
        for (let n = -1, quieto = 0; quieto < 4 && performance.now() - t0 < 70000; ) {
          await new Promise((r) => setTimeout(r, 2000));
          const g = globalThis.__renderer.info.memory.geometries;
          quieto = Math.abs(g - n) < 3 ? quieto + 1 : 0;
          n = g;
        }
      });
      const m = await p.evaluate(medir);
      med[s].push(m);
      console.log(n, s, m.map((v) => v.toFixed(1)).join(" "));
    } catch (e) {
      console.log(n, s, "FALLÓ", e.message.split("\n")[0]);
    }
    await Promise.race([c.close(), new Promise((ok) => setTimeout(ok, 4000))]);
  }
  if (!med[A].length || !med[B].length) continue;
  const media = (s, k) => med[s].reduce((q, v) => q + v[k], 0) / med[s].length;
  console.log(n, "→", ["dibujos", "mil tri", "ms", "p90", "MB geo", "texturas"].map((q, k) => `${q} ${media(A, k).toFixed(1)} → ${media(B, k).toFixed(1)} (${(100 * (media(B, k) / media(A, k) - 1)).toFixed(1)} %)`).join(" · "));
}
clearTimeout(fin);
await Promise.race([b.close(), new Promise((ok) => setTimeout(ok, 3000))]);
process.exit();
