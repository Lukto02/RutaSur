// Captura de survey/vitrina/preparados.html: node survey/preparados.mjs [cam]
import { chromium } from "playwright";
const [cam = "frente", lod = "0", m = "", tag = "", noche = ""] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const p = await browser.newPage({ viewport: { width: 1500, height: 620 } });
p.on("pageerror", (e) => console.error("ERR", e.message));
p.on("console", (x) => console.log(x.type(), x.text().slice(0, 300)));
await p.goto(`http://localhost:5194/survey/vitrina/preparados.html?cam=${cam}&lod=${lod}&m=${m}&noche=${noche}`);
await p.waitForFunction(() => document.title === "listo", undefined, { timeout: 120000 });
await p.screenshot({ path: `survey/cache/autos/preparados-${cam}${lod === "1" ? "-lod" : ""}${tag}.png` });
await browser.close();
