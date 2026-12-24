// Hoja de seis vistas de un lugar hecho a mano, por software: no usa la placa ni la fila. ~10 s cada uno.
//    PUERTO=5197 node survey/hito.mjs id [id ...]     → survey/cache/hitos/<id>.jpg
import { chromium } from "playwright";
import fs from "node:fs";
fs.mkdirSync("survey/cache/hitos", { recursive: true });
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (const id of process.argv.slice(2)) {
  const p = await b.newPage({ viewport: { width: 1920, height: 800 } });
  p.on("pageerror", (e) => console.log(id, "ERROR", e.stack.split("\n").slice(0, 4).join(" | ")));
  p.on("console", (m) => /error/i.test(m.type()) && console.log(id, m.text().slice(0, 300)));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/survey/hito.html?id=${id}`, { waitUntil: "commit", timeout: 60000 });
    await p.waitForFunction(() => globalThis.__listo, undefined, { timeout: 50000 });
    await p.screenshot({ path: `survey/cache/hitos/${id}.jpg`, type: "jpeg", quality: 88 });
    console.log(await p.evaluate(() => __listo));
  } catch (e) {
    console.log(id, "FALLÓ", e.message.split("\n")[0]);
  }
  await p.close();
}
await b.close();
