// Capturas de lo que se mueve suelto (survey/animaciones.html), sin el juego y sin placa:
//   PUERTO=5194 node survey/animaciones.mjs <carpeta> [paso trote poses moto pajaros tren carga barrera]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [dir = "survey/cache/animaciones", ...vistas] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (const v of vistas.length ? vistas : ["paso", "trote", "poses", "moto", "pajaros", "tren", "carga", "barrera"]) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 460 } });
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && !/GPU stall/.test(m.text()) && console.log("  consola:", m.text().slice(0, 500)));
  page.on("pageerror", (e) => console.log("  error:", e.message));
  try {
    await page.goto(`http://localhost:${process.env.PUERTO || 5194}/survey/animaciones.html?v=${v}`);
    await page.waitForFunction(() => globalThis.__listo, undefined, { timeout: 90000 });
    console.log(v, JSON.stringify(await page.evaluate(() => globalThis.__listo)).slice(0, 900));
    await page.screenshot({ path: `${dir}/${v.replace(/[^\w.]+/g, "_")}.jpg`, type: "jpeg", quality: 90 });
  } catch (e) {
    console.log(v, "FALLÓ", e.message.slice(0, 200));
  }
  await page.close();
}
await browser.close();
