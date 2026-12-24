// Captura de la vitrina de camiones (survey/vitrina/camiones.html):
//   node survey/camiones.mjs <frente|atras|lado|arriba> [lod 0|1] [camiones,separados,por,coma] [sufijo] [noche] [extra]
// extra: parámetros de URL sueltos (p. ej. "glb=/a.glb,/b.glb&L=7" o "quebrado=1").
// Deja survey/cache/camiones/<cam>[-lod]<sufijo>.png. Reintenta si vite recarga la página.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [cam = "frente", lod = "0", t = "", tag = "", noche = "", extra = ""] = process.argv.slice(2);
mkdirSync("survey/cache/camiones", { recursive: true });
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await browser.newPage({ viewport: { width: 1500, height: 640 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  p.on("console", (x) => console.log(x.type(), x.text().slice(0, 300)));
  const url = `http://localhost:${process.env.PUERTO || 5194}/survey/vitrina/camiones.html?cam=${cam}&lod=${lod}&t=${t}&noche=${noche}${extra ? "&" + extra : ""}`;
  for (let n = 0; ; n++) {
    try {
      await p.goto(url, { timeout: 180000 });
      await p.waitForFunction(() => document.title === "listo", undefined, { timeout: 180000 });
      break;
    } catch (e) {
      if (n >= 4) throw e;
      console.log("reintento", e.message.slice(0, 120));
    }
  }
  const out = `survey/cache/camiones/${cam}${lod === "1" ? "-lod" : ""}${tag}.png`;
  await p.screenshot({ path: out });
  console.log(out);
} finally {
  await browser.close();
}
