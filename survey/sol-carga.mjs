// ¿Carga el juego y a qué altura queda el sol? GPU=1 node survey/sol-carga.mjs nombre,lat,lon,hora,mes …
import "./turno-gpu.mjs"; import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [n, lat, lon, hora, mes] = l.split(","), p = await b.newPage({ viewport: { width: 640, height: 360 } }), err = [];
  p.on("pageerror", (e) => err.push(e.message.slice(0, 200)));
  p.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && err.push(m.text().slice(0, 200)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=${hora}&mes=${mes}&policia=0`, { waitUntil: "commit", timeout: 90000 });
  await p.waitForFunction(() => globalThis.__world && globalThis.__coche, undefined, { timeout: 90000 }).catch(() => err.push("no cargó"));
  await p.waitForTimeout(+process.env.ESPERA || 6000);
  const antes = await p.evaluate(() => globalThis.__hora);
  await p.keyboard.press("KeyN"); await p.waitForTimeout(1500);
  console.log(n, "hora", antes, "N lleva a", await p.evaluate(() => globalThis.__hora), "errores", err.length, err.slice(0, 3).join(" | "));
  await p.close();
}
await b.close(); process.exit();
