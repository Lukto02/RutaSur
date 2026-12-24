// Cómo salen las casas de un lugar (techos, plantas) contra el censo, y triángulos y dibujos del cuadro.
//   GPU=1 PUERTO=5197 node survey/regiones-casas.mjs salida.json nombre,lat,lon[,rumbo] ...
// Sólo cuenta las celdas armadas; con FOTO=carpeta guarda además la captura (después de medir).
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [out, ...points] = process.argv.slice(2);
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width: 1100, height: 640 } });
const res = {};
for (const q of points) {
  const [name, lat, lon, rumbo = 0] = q.split(",");
  const p = await context.newPage();
  const errs = new Set();
  p.on("pageerror", (e) => errs.size < 4 && errs.add(e.stack.split("\n").slice(0, 3).join(" | ")));
  p.on("console", (m) => /CONTEXT_LOST|Shader Error/.test(m.text()) && errs.add(m.text().slice(0, 200)));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "alta"}`, { timeout: 60000 });
    await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 120000 });
    const orto = await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 1000 * (process.env.ORTO || 60) }).then(() => 1, () => 0);
    await p.waitForTimeout(9000);
    const r = await p.evaluate(async () => {
      const t = globalThis.__world.tile(0, 0),
        s = { casas: 0, techo: 0, medidas: 0, n: {}, dosAguas: 0, metal: 0, plano: 0, irregular: 0, clases: {}, sp: {} };
      for (const c of t.neighborhood?.cells.values() || [])
        for (const h of c.houses) {
          if (h.h > 7.5 || h.box || h.villa) continue;
          s.casas++;
          const n = h.vertices.length;
          s.n[n > 8 ? "9+" : n] = (s.n[n > 8 ? "9+" : n] || 0) + 1;
          if (!h.techo) continue;
          s.techo++;
          const [pitch, metal, med, irr] = h.techo;
          s.medidas += med;
          if (h.roof) s.clases[h.roof[3] + "/" + h.roof[4]] = (s.clases[h.roof[3] + "/" + h.roof[4]] || 0) + 1;
          s.metal += metal || h.chapa ? 1 : 0;
          if (irr) s.irregular++;
          else if (pitch) s.dosAguas++;
          else s.plano++;
        }
      // Un cuadro entero (con la sombra): el máximo de unos cuantos.
      const R = globalThis.__renderer;
      let tri = [], calls = [];
      for (let k = 0; k < 40; k++) {
        await new Promise((f) => requestAnimationFrame(f));
        tri.push(R.info.render.triangles);
        calls.push(R.info.render.calls);
      }
      tri.sort((a, b) => a - b);
      calls.sort((a, b) => a - b);
      s.tri = [tri[20], tri[39]];
      s.calls = [calls[20], calls[39]];
      s.geo = R.info.memory.geometries;
      return s;
    });
    res[name] = { ...r, orto };
    console.log(name, JSON.stringify(res[name]), [...errs].join(" ;; "));
    if (process.env.FOTO) {
      fs.mkdirSync(process.env.FOTO, { recursive: true });
      await p.addStyleTag({ content: "vite-error-overlay{display:none}" });
      await p.keyboard.press("KeyH");
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${process.env.FOTO}/${name}.jpg`, type: "jpeg", quality: 88 });
    }
  } catch (e) {
    console.log(name, "FALLÓ", e.message.split("\n")[0], [...errs].join(" ;; "));
  }
  await p.close();
  fs.writeFileSync(out, JSON.stringify(res));
}
await browser.close();
