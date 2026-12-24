// Cuadras de muestra por región, por software (no usa la placa): PUERTO=5268 node survey/region.mjs salida.jpg [quebrada,andino,...]
import { chromium } from "playwright";
const [out, r = ""] = process.argv.slice(2), b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 1920, height: 1100 } });
p.on("pageerror", (e) => console.log("ERROR", e.stack.split("\n").slice(0, 5).join(" | ")));
p.on("console", (m) => /error/i.test(m.type()) && console.log(m.text().slice(0, 500)));
try {
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/survey/region.html?r=${r}`, { waitUntil: "commit", timeout: 60000 });
  await p.waitForFunction(() => globalThis.__listo, undefined, { timeout: 200000 });
  await p.locator("canvas").screenshot({ path: out, type: "jpeg", quality: 88, timeout: 60000 });
  console.log(await p.evaluate(() => __listo));
} catch (e) { console.log("FALLÓ", e.message.split("\n")[0]); }
await b.close();
