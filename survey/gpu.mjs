// Qué GPU usa el Chromium de playwright con cada juego de banderas (para medir cuadros por segundo
// de verdad en vez de swiftshader). node survey/gpu.mjs
import { chromium } from "playwright";
const sets = {
  swiftshader: ["--enable-unsafe-swiftshader"],
  d3d11: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"],
  gl: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"],
};
for (const [name, args] of Object.entries(sets)) {
  for (const headless of [true, false]) {
    const browser = await chromium.launch({ args, headless });
    const p = await browser.newPage();
    const r = await p.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      if (!gl) return "sin webgl2";
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    });
    console.log(name, headless ? "headless" : "ventana", "→", r);
    await browser.close();
  }
}
