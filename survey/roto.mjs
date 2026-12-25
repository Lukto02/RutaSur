// ¿Se recupera el juego de un dato roto? Rompe a propósito un dato del auto, del tránsito o de la cámara y mira si dos segundos después se sigue viendo y andando.
//   GPU=1 [CALIDAD=alta] [CAPTURAS=carpeta] [RAIZ=...] node survey/roto.mjs lat,lon
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const { PUERTO = 5197, RAIZ = "/", CALIDAD = "alta", CAPTURAS } = process.env, [lat, lon] = process.argv[2].split(",");
if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
let avisos = [];
p.on("pageerror", (e) => avisos.push("EXCEPCIÓN " + e.message.slice(0, 160)));
p.on("console", (m) => m.type() === "error" && !/Failed to load/.test(m.text()) && avisos.push(m.text().slice(0, 220)));
await p.goto(`http://localhost:${PUERTO}${RAIZ}?lat=${lat}&lon=${lon}&calidad=${CALIDAD}&hora=14&policia=0`, { waitUntil: "commit", timeout: 90000 });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car && document.querySelector("#coords")?.textContent, undefined, { timeout: 280000, polling: 500 });
await p.waitForTimeout(5000);
console.log("al llegar:", avisos.join(" | ") || "sin errores");
const casos = {
  nada: () => {},
  "auto vx": () => (__car.vx = NaN),
  "auto x": () => (__car.x = NaN),
  "auto rígido": () => __car.rb && (__car.rb.W[0] = NaN),
  // Al lado, para que se toquen: es lo que pasó en el Obelisco.
  "tránsito al lado": () => { const c = __traffic.cars[0]; if (!c) throw new Error("no hay tránsito"); Object.assign(c, { x: __car.x + 1.7, z: __car.z, vx: NaN }); },
  "cámara": () => (__camera.position.x = NaN),
};
for (const [n, f] of Object.entries(casos)) {
  avisos = [];
  await p.evaluate(`(${f})()`).catch((e) => avisos.push("no se pudo romper: " + e.message.slice(0, 80)));
  await p.waitForTimeout(2500);
  const r = await p.evaluate(() => {
    __draw();
    const gl = __renderer.getContext(), a = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, a);
    let s = 0;
    for (let i = 0; i < a.length; i += 4) s += a[i] + a[i + 1] + a[i + 2];
    return { luz: (s / a.length) * (4 / 3), auto: Number.isFinite(__car.x + __car.z + __car.vx + __car.vz + __car.h), camara: Number.isFinite(__camera.position.x + __camera.position.y + __camera.position.z), rotos: __traffic.cars.filter((c) => !Number.isFinite(c.x + c.vx)).length };
  });
  console.log(`${n}: brillo medio ${r.luz.toFixed(1)}${r.luz < 3 ? " PANTALLA NEGRA" : ""} · auto ${r.auto ? "sano" : "ROTO"} · cámara ${r.camara ? "sana" : "ROTA"} · tránsito roto ${r.rotos} · ${avisos.join(" | ") || "sin avisos"}`);
  if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/roto-${n.replace(/ /g, "-")}.jpg`, type: "jpeg", quality: 85 });
}
await b.close();
process.exit();
