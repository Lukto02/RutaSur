// Capturas de las vitrinas de motos (survey/vitrina/motos-crudos.html y motos.html):
//   node survey/motos.mjs crudas <nombre> "titan160,rx115" [lado|frente|tres]
//   node survey/motos.mjs preparadas <nombre> [lado|frente|tres|atras] [noche] [lod]
// Deja survey/cache/autos/motos-<nombre>.png. Si vite recarga la página en el medio (otro agente guardó
// un archivo), se repite la captura.
import { chromium } from "playwright";
const [kind, name, ...rest] = process.argv.slice(2);
let url;
if (kind === "crudas") url = `http://localhost:${process.env.PUERTO || 5194}/survey/vitrina/motos-crudos.html?m=${rest[0]}&cam=${rest[1] || "lado"}${rest[2] ? "&dir=" + rest[2] : ""}`;
else url = `http://localhost:${process.env.PUERTO || 5194}/survey/vitrina/motos.html?cam=${rest[0] || "tres"}&noche=${rest[1] === "noche" ? 1 : ""}&lod=${rest[2] ?? 1}`;
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (let i = 0; i < 5; i++) {
  const p = await browser.newPage({ viewport: { width: 1600, height: 640 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  p.on("console", (x) => console.log(x.type(), x.text().slice(0, 300)));
  let reloads = 0;
  p.on("load", () => reloads++);
  try {
    await p.goto(url);
    await p.waitForFunction(() => document.title === "listo", undefined, { timeout: 180000 });
    if (reloads > 1) throw new Error("recarga");
    await p.screenshot({ path: `survey/cache/autos/motos-${name}.png` });
    console.log(`survey/cache/autos/motos-${name}.png`);
    await p.close();
    break;
  } catch (e) {
    console.log("reintento:", e.message);
    await p.close();
  }
}
await browser.close();
