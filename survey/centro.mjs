// Edificios del centro sin el juego, por software (no usa la placa ni la fila). Un argumento por imagen: nombre?parámetros de centro-pagina.js
//    PUERTO=5197 node survey/centro.mjs "acad?tipo=1" "corr?modo=calle&x=-300&z=20&rumbo=90"   → survey/cache/centro/<nombre>.jpg
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (const a of process.argv.slice(2)) {
  const [n, s = ""] = a.split("?"),
    p = await b.newPage({ viewport: { width: 1500, height: 800 } }),
    t0 = Date.now();
  p.on("pageerror", (e) => console.log(n, "ERROR", e.stack.split("\n").slice(0, 4).join(" | ")));
  p.on("console", (m) => /error|Shader/i.test(m.type() + m.text()) && console.log(n, m.text().slice(0, 900)));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/survey/centro.html?${s}`, { waitUntil: "commit", timeout: 60000 });
    await p.waitForFunction(() => globalThis.__listo, undefined, { timeout: 60000 });
    await p.screenshot({ path: `survey/cache/centro/${n}.jpg`, type: "jpeg", quality: 90 });
    console.log(n, await p.evaluate(() => __listo), `${Date.now() - t0} ms`);
  } catch (e) {
    console.log(n, "FALLÓ", e.message.split("\n")[0]);
  }
  await Promise.race([p.close(), new Promise((ok) => setTimeout(ok, 4000))]);
}
await Promise.race([b.close(), new Promise((ok) => setTimeout(ok, 3000))]);
process.exit();
