// Cuadros por segundo con la GPU de la PC (Chromium headless sobre ANGLE/D3D11), en un lugar y con
// una calidad fija: 8 s quieto con la cámara del capó y 8 s acelerando por la calle.
//   node survey/fps.mjs lat lon [rumbo] [alta|baja] [ancho alto]
// Imprime una línea: GPU, calidad, fps y p95 quieto y andando, draw calls y triángulos.
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";

const [lat, lon, rumbo = 0, calidad = "alta", W = 1600, H = 900] = process.argv.slice(2);
const browser = await chromium.launch({
  args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"],
});
const p = await browser.newPage({ viewport: { width: +W, height: +H } });
p.on("pageerror", (e) => console.error("ERR", e.message));
await p.goto(`http://localhost:5194/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${calidad}`);
await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 200000 });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 200000 }).catch(() => {});
await p.waitForTimeout(8000);
await p.keyboard.press("KeyH");
const measure = (ms) =>
  p.evaluate(
    (ms) =>
      new Promise((done) => {
        const t = [];
        let last = performance.now();
        const start = last;
        const R = globalThis.__renderer;
        let calls = 0,
          tris = 0;
        const tick = (now) => {
          t.push(now - last);
          last = now;
          calls = Math.max(calls, R.info.render.calls);
          tris = Math.max(tris, R.info.render.triangles);
          if (now - start < ms) requestAnimationFrame(tick);
          else {
            t.shift();
            const s = [...t].sort((a, b) => a - b);
            done({
              fps: +((1000 * t.length) / t.reduce((a, b) => a + b, 0)).toFixed(1),
              p50: +s[Math.floor(s.length * 0.5)].toFixed(1),
              p95: +s[Math.floor(s.length * 0.95)].toFixed(1),
              calls,
              tris,
            });
          }
        };
        requestAnimationFrame(tick);
      }),
    ms,
  );
const gpu = await p.evaluate(() => {
  const gl = globalThis.__renderer.getContext();
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "?";
});
// Costo de dibujar un cuadro (con las sombras) sin el tope de 60 de la pantalla: cuadros seguidos,
// leyendo un píxel al final para esperar a la GPU (globalThis.__draw es el dibujo del juego con post-proceso).
const cost = (shadows) =>
  p.evaluate((shadows) => {
    const R = globalThis.__renderer,
      gl = R.getContext(),
      px = new Uint8Array(4);
    const draw = globalThis.__draw || (() => R.render(globalThis.__scene, globalThis.__camera));
    draw();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    // Tres tandas de 15 y la mejor: otras pestañas o agentes usando la GPU sólo pueden sumar.
    let best = Infinity;
    for (let k = 0; k < 3; k++) {
      const t = performance.now();
      for (let i = 0; i < 15; i++) {
        if (shadows) R.shadowMap.needsUpdate = true;
        draw();
      }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      best = Math.min(best, (performance.now() - t) / 15);
    }
    return +best.toFixed(2);
  }, shadows);
const still = await measure(8000);
still.gpu = (await cost(false)) + "/" + (await cost(true));
await p.keyboard.down("KeyW");
const moving = await measure(8000);
moving.gpu = (await cost(false)) + "/" + (await cost(true));
await p.keyboard.up("KeyW");
await browser.close();
console.log(
  `${gpu.replace(/ANGLE \(|\)$/g, "").slice(0, 40)} | ${calidad} ${W}x${H} | quieto ${still.fps} fps (p50 ${still.p50} p95 ${still.p95} ms, dibujo ${still.gpu} ms sin/con sombras) | andando ${moving.fps} fps (p50 ${moving.p50} p95 ${moving.p95} ms, dibujo ${moving.gpu} ms) | draw ${moving.calls} tris ${moving.tris}`,
);
