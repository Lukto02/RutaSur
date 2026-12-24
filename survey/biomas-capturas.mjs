// Capturas del juego en los lugares de prueba de los biomas (survey/biomas-lugares.mjs).
// Uso (con el servidor en 5194):
//   GPU=1 node survey/biomas-capturas.mjs carpeta [lugar1,lugar2,...] [puerto]
// Escribe <carpeta>/<lugar>.jpg (cámara de seguimiento) y <carpeta>/<lugar>-alto.jpg (más arriba,
// para ver el campo). Si vite recarga la página en el medio, se repite.
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { LUGARES } from "./biomas-lugares.mjs";

const [folder = "survey/cache/biomas/capturas", which, port = 5194] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const names = which && which !== "-" ? which.split(",") : Object.keys(LUGARES);
const browser = await chromium.launch({
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
for (const name of names) {
  const place = LUGARES[name];
  if (!place) {
    console.log(name, "no está en la lista");
    continue;
  }
  const [lat, lon] = place.ll;
  const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
  p.on("pageerror", (e) => console.error(name, e.message));
  p.on("console", (m) => /campo|cobertura|biom/i.test(m.text()) && console.log(name, "consola:", m.text().slice(0, 300)));
  const url = `http://localhost:${port}/?lat=${lat}&lon=${lon}&rumbo=${place.rumbo}${process.env.CALIDAD ? "&calidad=" + process.env.CALIDAD : ""}`;
  let ok = false;
  for (let attempt = 0; attempt < 4 && !ok; attempt++) {
    try {
      await p.goto(url, { timeout: 180000 });
      await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords")?.textContent, undefined, {
        timeout: 240000,
      });
      await p.evaluate(() => (globalThis.__marca = 1));
      // La vegetación del bioma llega después de la tesela (la cobertura se baja aparte).
      await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.biome?.ready, undefined, { timeout: 90000 }).catch(() => {});
      await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 60000 }).catch(() => {});
      await p.waitForTimeout(5000);
      if (!(await p.evaluate(() => globalThis.__marca))) throw new Error("recargó");
      await p.keyboard.press("KeyH");
      await p.waitForTimeout(700);
      await p.screenshot({ path: `${folder}/${name}.jpg`, type: "jpeg", quality: 86 });
      const info = await p.evaluate(() => {
        const t = globalThis.__world?.tile(0, 0);
        return t?.biome?.stats || { sinCampo: true, cover: !!t?.cover, ortho: !!t?.ortho };
      });
      // Más arriba: la vista aérea (F) con la rueda a media altura.
      await p.keyboard.press("KeyF");
      await p.mouse.move(550, 320);
      for (let k = 0; k < 3; k++) await p.mouse.wheel(0, -300);
      await p.waitForTimeout(2500);
      if (!(await p.evaluate(() => globalThis.__marca))) throw new Error("recargó");
      await p.screenshot({ path: `${folder}/${name}-alto.jpg`, type: "jpeg", quality: 86 });
      console.log(name, "ok", JSON.stringify(info));
      ok = true;
    } catch (e) {
      console.log(name, "otra vez:", e.message.split("\n")[0]);
    }
  }
  await p.close();
}
await browser.close();
