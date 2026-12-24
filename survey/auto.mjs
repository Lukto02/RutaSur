// Captura del auto propio desde afuera (cámara de persecución, cam = 0, y de costado):
//   node survey/auto.mjs nombre lat lon [rumbo] [garaje]
// garaje: cuántas veces apretar G (cambiar el auto propio por el siguiente modelo) antes de la captura.
import { chromium } from "playwright";
// teclasC: cuántas veces C (3 = persecución cerca, 0 = la de capó con la que arranca).
const [name, lat, lon, rumbo = 0, garaje = 0, teclasC = 3] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
p.on("pageerror", (e) => console.error("ERR", e.message));
await p.goto(`http://localhost:5194/?lat=${lat}&lon=${lon}&rumbo=${rumbo}`, { timeout: 180000 });
// Con la PC cargada (varios agentes con navegadores) #coords llegaba a tener texto con la página a
// medio cargar: se espera al mundo armado y al modelo del auto propio (models.js). Y como otros agentes
// guardan archivos y vite recarga la página, se repite si después de la captura ya no es la misma.
const ready = () => p.waitForFunction(() => globalThis.__world && globalThis.__ownModel && document.querySelector("#coords").textContent, undefined, { timeout: 300000 });
for (let attempt = 0; attempt < 6; attempt++) {
  await ready().catch(() => 0);
  if (!(await p.evaluate(() => (globalThis.__captura = 1)).catch(() => 0))) continue;
  await p.waitForTimeout(6000);
  for (let i = 0; i < Number(garaje); i++) {
    const was = await p.evaluate(() => globalThis.__ownModel).catch(() => "");
    await p.keyboard.press("KeyG");
    await p.waitForFunction((w) => globalThis.__ownModel !== w, was, { timeout: 120000 }).catch(() => 0);
  }
  // La cámara arranca en 1 (capó): tres veces C la deja en 0 (persecución cerca).
  for (let i = 0; i < Number(teclasC); i++) await p.keyboard.press("KeyC");
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `survey/cache/autos/${name}.jpg`, type: "jpeg", quality: 88, timeout: 180000 });
  if (await p.evaluate(() => globalThis.__captura === 1 && !!globalThis.__world).catch(() => false)) break;
  console.log("se recargó la página: otra vez");
}
await browser.close();
