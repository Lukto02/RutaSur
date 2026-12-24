// El marcador queda donde se hizo clic en el mapa (en el arranque, sin cargar el mundo).  node survey/clic-mapa.mjs
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on("pageerror", (e) => console.log("ERROR", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?calidad=baja`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => globalThis.__world && document.querySelector("#coords")?.textContent, undefined, { timeout: 150000 });
await p.keyboard.press("KeyM");
await p.waitForFunction(() => globalThis.__map, undefined, { timeout: 20000 });
await p.waitForTimeout(1500);
const caja = await p.locator("#map").boundingBox();
for (const [u, v] of [[0.5, 0.5], [0.65, 0.3], [0.6, 0.75], [0.8, 0.5]]) {
  const x = caja.x + caja.width * u, y = caja.y + caja.height * v;
  await p.mouse.click(x, y);
  await p.waitForTimeout(500);
  // La punta del marcador: la esquina de abajo del rombo.
  const t = await p.evaluate(() => { const r = document.querySelector(".pin").getBoundingClientRect(); return [r.left + r.width / 2, r.bottom]; });
  console.log("clic", Math.round(x), Math.round(y), "marcador", t.map(Math.round).join(" "), document_ok(t, x, y));
}
function document_ok([a, b], x, y) { return Math.hypot(a - x, b - y) < 6 ? "bien" : "MAL"; }
await p.screenshot({ path: "survey/cache/santafe/mapa.jpg", quality: 85, type: "jpeg" });
await b.close();
