// Captura de survey/vitrina/modelos.html: node survey/modelos.mjs nombre "gol,r12" [cam] [dir]
import { chromium } from "playwright";
const [name, m, cam = "frente", dir = ""] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const p = await browser.newPage({ viewport: { width: 1500, height: 560 } });
p.on("pageerror", (e) => console.error("ERR", e.message));
p.on("console", (x) => x.type() === "error" && console.error(x.text().slice(0, 200)));
await p.goto(`http://localhost:5194/survey/vitrina/modelos.html?m=${m}&cam=${cam}${dir ? "&dir=" + dir : ""}`);
await p.waitForFunction(() => document.title === "listo", undefined, { timeout: 120000 });
await p.screenshot({ path: `survey/cache/autos/${name}.png` });
await browser.close();
