// Captura de la vitrina de autos (survey/vitrina/): node survey/vitrina.mjs [cam] [lod]
import { chromium } from "playwright";
const [cam = "frente", lod = 0] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const p = await browser.newPage({ viewport: { width: 1400, height: 600 } });
p.on("pageerror", (e) => console.error("ERR", e.message));
await p.goto(`http://localhost:5194/survey/vitrina/?cam=${cam}&lod=${lod}`);
await p.waitForFunction(() => document.title === "listo", undefined, { timeout: 60000 });
await p.screenshot({ path: `survey/cache/autos/vitrina-${cam}-${lod}.png` });
await browser.close();
