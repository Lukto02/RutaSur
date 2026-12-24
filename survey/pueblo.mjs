// Hojas de los modelos de los centros de los pueblos, por software: no usa la placa ni la fila.
//    PUERTO=5197 node survey/pueblo.mjs iglesias publicos plazas [iglesias+noche] [publicos+lejos]     → survey/cache/pueblos/hoja-*.jpg
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (const a of process.argv.slice(2)) {
  const [hoja, ...mas] = a.split("+"),
    p = await b.newPage({ viewport: { width: 1920, height: 1200 } });
  p.on("pageerror", (e) => console.log(a, "ERROR", e.stack.split("\n").slice(0, 4).join(" | ")));
  p.on("console", (m) => /error/i.test(m.type()) && console.log(a, m.text().slice(0, 400)));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/survey/pueblo.html?hoja=${hoja}${mas.map((m) => "&" + m + "=1").join("")}`, { waitUntil: "commit", timeout: 60000 });
    await p.waitForFunction(() => globalThis.__listo, undefined, { timeout: 55000 });
    await p.locator("canvas").screenshot({ path: `survey/cache/pueblos/hoja-${a}.jpg`, type: "jpeg", quality: 88 });
    console.log(await p.evaluate(() => __listo));
  } catch (e) {
    console.log(a, "FALLÓ", e.message.split("\n")[0]);
  }
  await p.close();
}
await b.close();
