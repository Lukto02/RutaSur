// El centro de los pueblos (pueblos.js) antes y después: captura con `?pueblos=0` y sin él desde el mismo punto, y el costo por
// cuadro en la misma página, quieta, con sus mallas a la vista y escondidas de a tandas intercaladas (el ruido pega igual en las dos).
//   GPU=1 PUERTO=5197 node survey/pueblos-ab.mjs carpeta nombre,lat,lon,rumbo[,solo[,hora]] ...   (solo: sin la de antes)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
let [dir, ...puntos] = process.argv.slice(2);
// @archivo: un punto por línea, leído recién al tener el turno de la placa.
if (puntos[0]?.startsWith("@")) puntos = fs.readFileSync(puntos[0].slice(1), "utf8").split(/\s+/).filter(Boolean);
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
for (const l of puntos) {
  const [nombre, lat, lon, rumbo = 0, solo, hora] = l.split(",");
  for (const modo of solo ? ["despues"] : ["antes", "despues"]) {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => console.log(nombre, "ERROR", e.stack.split("\n").slice(0, 3).join(" | ")));
    p.on("console", (m) => /pueblo|CONTEXT_LOST|Shader Error/.test(m.text()) && console.log(nombre, m.text().slice(0, 200)));
    try {
      const t0 = Date.now();
      await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "alta"}${modo === "antes" ? "&pueblos=0" : ""}${hora ? "&hora=" + hora : ""}`, { waitUntil: "commit", timeout: 60000 });
      await p.waitForFunction(() => window.__world?.tile(0, 0) && document.querySelector("#coords")?.textContent && !document.body.classList.contains("flying"), undefined, { timeout: 200000 });
      const carga = Date.now() - t0;
      const orto = await p.waitForFunction(() => __world.tile(0, 0)?.ortho, undefined, { timeout: 40000 }).then(() => true, () => false);
      const listo = modo === "antes" || (await p.waitForFunction(() => { const q = [...__world.tiles.values()].map((t) => t.pueblo).filter(Boolean); return q.length && q.every((x) => !x.turno); }, undefined, { timeout: 60000 }).then(() => true, () => false));
      await p.addStyleTag({ content: "vite-error-overlay{display:none}" });
      await p.waitForTimeout(6000);
      await p.keyboard.press("KeyH");
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${dir}/${nombre}-${modo}.jpg`, type: "jpeg", quality: 88 });
      const r = modo === "antes" ? {} : await p.evaluate(async () => {
        const P = [...__world.tiles.values()].map((t) => t.pueblo).filter(Boolean),
          C = P.flatMap((q) => [...q.celdas.values()]).filter((c) => c.hecha),
          cuadro = () => new Promise((ok) => requestAnimationFrame(ok)),
          gl = document.querySelector("canvas").getContext("webgl2"),
          px = new Uint8Array(4),
          tanda = async (on) => {
            for (const q of P) q.group.visible = on;
            for (let k = 0; k < 4; k++) await cuadro();
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            const t = performance.now();
            for (let k = 0; k < 20; k++) await cuadro();
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            return (performance.now() - t) / 20;
          },
          si = [], no = [], med = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
        for (let k = 0; k < 14; k++) k % 2 ? (no.push(await tanda(false)), si.push(await tanda(true))) : (si.push(await tanda(true)), no.push(await tanda(false)));
        return {
          con: +med(si).toFixed(2), sin: +med(no).toFixed(2), dif: +med(si.map((v, k) => v - no[k])).toFixed(2),
          cerca: C.filter((c) => c.cerca.visible).length, dibujosCerca: C.filter((c) => c.cerca.visible).reduce((s, c) => s + c.cerca.children.length, 0),
          lejos: C.filter((c) => c.lejos?.visible).length, tri: C.reduce((s, c) => s + (c.cerca.visible ? c.triangulos : 0), 0),
          elegirMs: +P.reduce((s, q) => s + q.ms, 0).toFixed(1), elegirPeorTesela: +Math.max(...P.map((q) => q.ms)).toFixed(1),
          armarMs: +C.reduce((s, c) => s + (c.ms || 0), 0).toFixed(1), celdas: C.length, peorPaso: +Math.max(0, ...C.map((c) => c.peor || 0)).toFixed(1),
        };
      });
      console.log(nombre, modo, `carga ${(carga / 1000).toFixed(1)} s`, orto ? "" : "SIN ORTOFOTO", listo ? "" : "SIN TERMINAR", JSON.stringify(r));
    } catch (e) {
      console.log(nombre, modo, "FALLÓ", e.message.split("\n")[0]);
    }
    await p.close();
  }
}
await b.close();
