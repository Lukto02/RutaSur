// ¿La imagen es la misma con una pieza del dibujo prendida y apagada? En la misma página y el mismo instante, dibuja con el suelo en bloques
// (graficos/suelo-partes.js) y con la malla entera, desde varios rumbos, y cuenta los puntos distintos. Imprime también los triángulos de cada una.
//   GPU=1 PUERTO=5197 [CALIDAD=alta] node survey/imagen-igual.mjs lat,lon ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const { PUERTO = 5197, CALIDAD = "alta", CAPTURAS } = process.env;
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), errores = new Set();
  p.on("pageerror", (e) => errores.add(e.message));
  p.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errores.add(m.text().slice(0, 300)));
  try {
    await p.goto(`http://localhost:${PUERTO}/?lat=${lat}&lon=${lon}&calidad=${CALIDAD}&hora=14&policia=0&trafico=0`, { waitUntil: "commit", timeout: 90000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car && document.querySelector("#coords")?.textContent && !__world.pending.size, undefined, { timeout: 280000, polling: 300 });
    await p.waitForTimeout(8000);
    const r = await p.evaluate(async () => {
      const W = __world, c = __car, R = __renderer, gl = R.getContext(), h0 = c.h, { x, z } = c, out = [];
      const suelos = [...W.tiles.values()].flatMap((t) => t.group.children).filter((m) => m.isMesh && m.children.length > 8 && m.geometry.drawRange.count === 0);
      const lee = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); const a = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4); gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
      const dibuja = () => { R.shadowMap.needsUpdate = true; const n = R.info.render.triangles, d = R.info.render.calls; __draw(); return { a: lee(), tri: R.info.render.triangles - n, dib: R.info.render.calls - d }; };
      const pone = (bloques) => suelos.forEach((m) => { m.geometry.setDrawRange(0, bloques ? 0 : Infinity); m.children.forEach((q) => (q.visible = bloques)); });
      const dif = (A, B) => { let n = 0, max = 0; for (let i = 0; i < A.length; i++) if ((i & 3) < 3) { const e = Math.abs(A[i] - B[i]); if (e) n++; if (e > max) max = e; } return [n, max]; };
      for (let k = 0; k < 6; k++) {
        const h = h0 + (k * Math.PI) / 3;
        for (let i = 0; i < 90; i++) { Object.assign(c, { x, z, h, vx: 0, vz: 0, yaw: 0, steer: 0 }); await new Promise(requestAnimationFrame); }
        dibuja();
        const A = dibuja(), A2 = dibuja();
        pone(false);
        const B = dibuja();
        pone(true);
        out.push({ rumbo: Math.round((h * 180) / Math.PI) % 360, bloques: [A.tri, A.dib], entera: [B.tri, B.dib], distintos: dif(A.a, B.a), ruido: dif(A.a, A2.a) });
      }
      return { suelos: suelos.length, teselas: W.tiles.size, out };
    });
    console.log(`== ${l} ${CALIDAD}: ${r.suelos} suelos en bloques de ${r.teselas} teselas`);
    for (const o of r.out) console.log(`rumbo ${String(o.rumbo).padStart(4)}: entera ${(o.entera[0] / 1e6).toFixed(2)} M, ${o.entera[1]} dibujos → bloques ${(o.bloques[0] / 1e6).toFixed(2)} M, ${o.bloques[1]} · valores distintos ${o.distintos.join(", máx ")} (dibujando dos veces lo mismo: ${o.ruido.join(", máx ")})`);
  } catch (e) { console.log(l, "ERROR", e.message.slice(0, 200)); }
  console.log(errores.size ? "errores: " + [...errores].join("\n") : "sin errores");
  await p.close();
}
await b.close();
process.exit();
