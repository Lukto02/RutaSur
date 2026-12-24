// ms de placa de cada efecto del clima (clima-vista.js), prendido y apagado de a pares en la misma página parada; y los del procesador de
// Clima.cuadro.   GPU=1 PUERTO=5197 node survey/clima-costo.mjs [calidad ...]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const cal = process.argv.slice(2).length ? process.argv.slice(2) : ["alta", "baja"],
  b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }),
  c = await b.newContext({ viewport: { width: 1280, height: 720 } });
for (const q of cal) {
  const p = await c.newPage();
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=-36.73473&lon=-56.70293&rumbo=180&hora=15&mes=1&policia=0&trafico=0&clima=despejado&calidad=${q}`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 90000 });
  await p.waitForTimeout(8000);
  const r = await p.evaluate(async () => {
    globalThis.requestAnimationFrame = () => 0;
    await new Promise((r) => setTimeout(r, 300));
    const { climaUniforms: u } = await import("/src/cielo/clima-vista.js"),
      C = globalThis.__clima, R = __renderer, g = R.getContext(), px = new Uint8Array(4), L = __camera, P = globalThis.__car;
    R.shadowMap.autoUpdate = false;
    R.setRenderTarget(null);
    const nada = () => { u.tormenta.value.set(0.34, 0.94, 0, 14); u.pisoClima.value.set(0, 0); C.volado.mesh.visible = C.nevada.mesh.visible = false; },
      luz = { night: 0, day: 1 },
      efectos = {
        "tormenta en el horizonte": () => (u.tormenta.value.z = 1),
        "polvo y pajitas": () => C.volado.update(0.016, L, { soplo: [14, 9], viento: 0.72, polvo: 1, suelo: (x, z) => __world.height(x, z), color: C.color }),
        "nevada": () => C.nevada.update(0.016, L, 1, [2, 1], { x: 0, y: 0, z: 0 }, luz, 720),
        "nieve en el piso": () => (u.pisoClima.value.y = 1),
        "espejismo": () => (u.pisoClima.value.x = 1),
      },
      mide = () => { const a = performance.now(); for (let k = 0; k < 6; k++) R.render(__scene, L); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return (performance.now() - a) / 6; },
      med = (l) => l.sort((x, y) => x - y)[l.length >> 1], out = {};
    nada(); for (let k = 0; k < 6; k++) mide();
    for (const f of Object.values(efectos)) { f(); mide(); nada(); }
    let base = [];
    for (const [n, f] of Object.entries(efectos)) {
      const d = [];
      for (let k = 0; k < 17; k++) { nada(); const a = mide(); f(); const e = mide(); nada(); const z = mide(); base.push(a); d.push(e - (a + z) / 2); }
      out[n] = +med(d).toFixed(2);
    }
    // Procesador: 2000 cuadros con todo prendido.
    C.weather.state = { ...C.weather.state, polvo: 1, viento: 0.7, nieve: 1, cloud: 1 };
    const t = performance.now(), v = { x: 20, y: 0, z: 0 };
    for (let k = 0; k < 2000; k++) C.cuadro(0.016, { world: __world, p: P, camera: L, light: { ...luz, fog: __scene.fog.color, sky: { horizon: [0.5, 0.5, 0.5] }, dir: { y: 0.8 } }, hora: 15, vel: v });
    return { base: +med(base).toFixed(2), ...out, "procesador por cuadro": +((performance.now() - t) / 2000).toFixed(3), perfil: globalThis.__graficos?.nivel };
  });
  console.log(q, JSON.stringify(r));
  await p.close();
}
await b.close();
process.exit();
