// ms de placa del terreno solo (lo demás, escondido), con y sin un parámetro de la dirección, una página por vez (dos juntas agotan la memoria), ida y vuelta.
//   GPU=1 PUERTO=5197 PARAM=ruido=0 node survey/costo-terreno.mjs lat lon rumbo [calidad] [foto]     (foto: guarda <foto>-0.jpg y <foto>-1.jpg)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon, rumbo = 0, cal = "alta", foto] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), c = await b.newContext({ viewport: { width: 1280, height: 720 } });
const T = [[], []];
for (const k of [0, 1, 1, 0]) {
  const p = await c.newPage();
  p.on("console", (m) => /THREE.*(Shader|ERROR)/.test(m.text()) && !/X3595/.test(m.text()) && console.log(m.text().slice(0, 400)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${cal}&hora=14&policia=0&trafico=0${k ? "" : "&" + process.env.PARAM}`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world && !__world.pending.size, undefined, { timeout: 25000 }).catch(() => {});
  await p.waitForTimeout(5000);
  if (foto) await p.screenshot({ path: `${foto}-${k}.jpg`, quality: 88, type: "jpeg" });
  T[k].push(await p.evaluate(() => {
    globalThis.requestAnimationFrame = () => 0;
    const R = __renderer, g = R.getContext(), px = new Uint8Array(4), t = [];
    R.shadowMap.autoUpdate = false;
    __scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine) o.layers.mask = R.properties.get(o.material).uniforms?.vegeta ? 1 : 0; });
    R.setRenderTarget(null);
    for (let n = 0; n < 16; n++) { const a = performance.now(); for (let q = 0; q < 10; q++) R.render(__scene, __camera); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); if (n > 1) t.push((performance.now() - a) / 10); }
    return { ms: t.sort((x, y) => x - y)[7], tri: R.info.render.triangles, cam: __camera.position.toArray().map((x) => x.toFixed(1)).join() };
  }));
  await p.close();
}
T.forEach((t, k) => console.log(k ? "ahora   " : process.env.PARAM.padEnd(8), t.map((r) => `${r.ms.toFixed(2)} ms, ${r.tri} tri, cámara ${r.cam}`).join(" | ")));
await b.close();
process.exit();
