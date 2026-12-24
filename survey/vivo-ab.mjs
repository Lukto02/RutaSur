// Costo por cuadro de la vereda viva (conurbano.js): la misma página, quieta, con lo suyo prendido y apagado de a
// tandas intercaladas (así el calor de la placa y los otros procesos pegan igual en las dos).
//   GPU=1 node survey/vivo-ab.mjs nombre,lat,lon,rumbo ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
for (const l of process.argv.slice(2)) {
  const [nombre, lat, lon, rumbo = 0] = l.split(",");
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("pageerror", (e) => console.log("ERROR", e.message));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta`, { waitUntil: "commit" });
    await p.waitForFunction(() => window.__world && document.querySelector("#coords")?.textContent && !document.body.classList.contains("flying"), undefined, { timeout: 200000 });
    const listo = await p.waitForFunction(() => { const v = [...__world.tiles.values()].map((t) => t.vivo).filter(Boolean); return v.some((x) => [...x.celdas.values()].some((c) => c.mallas?.length)) && v.every((x) => !x.pendientes); }, undefined, { timeout: 90000 }).then(() => true, () => false);
    await p.waitForTimeout(8000);
    const r = await p.evaluate(async () => {
      const mias = () => [...__world.tiles.values()].flatMap((t) => [...(t.vivo?.celdas.values() || [])]).flatMap((c) => c.mallas || []);
      const cuadro = () => new Promise((ok) => requestAnimationFrame(ok));
      const gl = document.querySelector("canvas").getContext("webgl2");
      const px = new Uint8Array(4);
      // Tres estados: con lo suyo (A), sin lo suyo (B) y otra vez sin (C, el control: lo que B y C difieren es el error de
      // la medición). Tandas de 6 cuadros en orden rotado. La placa se comparte con otros procesos: se compara el cuartil
      // más rápido, que es el de los ratos sin nadie más; la media y la mediana miden a los vecinos.
      const tanda = async (on) => {
        for (const m of mias()) m.userData.far = on ? 125 : -1e9;
        for (let k = 0; k < 2; k++) await cuadro();
        gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // vacía la cola antes de tomar el tiempo
        const t = performance.now();
        for (let k = 0; k < 6; k++) await cuadro();
        gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return (performance.now() - t) / 6;
      };
      const T = { A: [], B: [], C: [] };
      for (let k = 0; k < 60; k++) for (const q of ["ABC", "BCA", "CAB", "CBA", "ACB", "BAC"][k % 6]) T[q].push(await tanda(q === "A"));
      const cuartil = (l) => [...l].sort((a, b) => a - b)[l.length >> 2];
      const [A, B, C] = [T.A, T.B, T.C].map(cuartil), sin = (B + C) / 2;
      await tanda(true);
      const vis = mias().filter((m) => m.visible);
      return { gl: !!gl, con: +A.toFixed(2), sin: +sin.toFixed(2), porciento: +((A / sin - 1) * 100).toFixed(1), errorControl: +((B / C - 1) * 100).toFixed(1), mallas: vis.length, celdas: new Set(vis.map((m) => m.geometry.boundingSphere.center.toArray().map((v) => Math.floor(v / 128)).join())).size, tri: vis.reduce((s, m) => s + m.geometry.index.count / 3, 0) };
    });
    console.log(nombre, listo ? "" : "SIN TERMINAR DE ARMAR", JSON.stringify(r));
  } catch (e) {
    console.log(nombre, "FALLÓ", e.message.split("\n")[0]);
  }
  await p.close();
}
await b.close();
