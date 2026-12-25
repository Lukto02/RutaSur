// Cuánto cuesta armar la moto de cerca (motos.js, `cerca`) la primera vez que pasa una al lado, y la huella de cada malla.
//    GPU=1 TURNOS_GPU=5 node survey/moto-cerca-ms.mjs
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const { PUERTO = 5197 } = process.env, b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 640, height: 360 } });
p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200)));
try {
  await p.goto(`http://localhost:${PUERTO}/?lat=-36.31&lon=-57.70&calidad=alta&hora=14&policia=0`, { waitUntil: "commit", timeout: 90000 });
  await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car, undefined, { timeout: 280000, polling: 200 });
  await p.waitForTimeout(8000);
  console.log(await p.evaluate(async () => {
    const { loadedMotos } = await import("/src/vehiculos/motos.js"), filas = [];
    for (const [n, m] of loadedMotos) {
      const t = performance.now(), g = m.cerca, d = performance.now() - t;
      let h = 2166136261;
      for (const k of Object.keys(g.attributes).sort()) { const a = g.attributes[k].array, u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); }
      filas.push(`${n}: ${d.toFixed(1)} ms, ${g.attributes.position.count / 3} triángulos, huella ${(h >>> 0).toString(16)}`);
      await new Promise((r) => setTimeout(r, 60));
    }
    return filas.join("\n");
  }));
} catch (e) { console.log("FALLÓ", e.message.slice(0, 300)); }
await b.close();
