// De qué son los triángulos del cuadro: los suma por nombre de malla, contando cada vez que se dibuja (color, sombras, reflejos).
//   GPU=1 TURNOS_GPU=4 node survey/tri-por-nombre.mjs lat,lon [/ruta/de/la/copia/ …]    (sin copia: lo de ahora)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [donde, ...copias] = process.argv.slice(2), [lat, lon] = donde.split(",");
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const T = [];
for (const c of copias.length ? copias : ["/"]) {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  // El mismo azar, para que el tránsito se parezca.
  await p.addInitScript(() => { let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}${c}?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0${process.env.EXTRA || ""}`, { waitUntil: "commit", timeout: 90000 });
  await p.waitForFunction(() => globalThis.__world && globalThis.__car && !__world.pending.size, undefined, { timeout: 200000 });
  await p.waitForTimeout(12000);
  const r = await p.evaluate(async () => {
    const o = {}, f = __renderer.renderBufferDirect.bind(__renderer);
    let n = 0;
    __renderer.renderBufferDirect = (cam, sc, g, m, ob, gr) => {
      const total = g.index?.count ?? g.attributes.position?.count ?? 0,
        k = Math.max(0, Math.min(total - (gr?.start || g.drawRange.start), Math.min(gr?.count ?? 1e12, g.drawRange.count))) / 3 * (ob.isInstancedMesh ? ob.count : g.isInstancedBufferGeometry ? g.instanceCount : 1);
      const q = ob.name || ob.parent?.name || m.name || ob.type, e = (o[q] ||= [0, 0]);
      e[0] += k, e[1]++;
      return f(cam, sc, g, m, ob, gr);
    };
    for (; n < 60; n++) await new Promise((ok) => requestAnimationFrame(ok));
    for (const e of Object.values(o)) (e[0] /= n), (e[1] /= n);
    return o;
  });
  T.push(r);
  await p.close();
}
const total = T.map((r) => Object.values(r).reduce((s, e) => s + e[0], 0));
console.log("total por cuadro", total.map((v) => (v / 1e6).toFixed(2) + " M").join(" · "));
const N = [...new Set(T.flatMap(Object.keys))].map((k) => [k, ...T.map((r) => r[k]?.[0] || 0)]).sort((x, y) => Math.abs(y.at(-1) - (T.length > 1 ? y[1] : 0)) - Math.abs(x.at(-1) - (T.length > 1 ? x[1] : 0)));
for (const [k, ...v] of N.slice(0, 25)) console.log(k.slice(0, 44).padEnd(46), v.map((x) => (x / 1000).toFixed(1).padStart(9)).join(" "), " mil");
await b.close();
process.exit();
