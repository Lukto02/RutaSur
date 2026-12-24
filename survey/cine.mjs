// Alta contra Ultra en el mismo lugar y cuadro, cambiando con el juego andando (los errores de sombreador se imprimen).
//   GPU=1 PUERTO=5245 node survey/cine.mjs carpeta nombre:lat,lon,rumbo,hora[,clima] ...      CAM=0..3 vueltas de cámara (3: de atrás)
import "./turno-gpu.mjs"; import { chromium } from "playwright"; import { mkdirSync } from "node:fs";
const [dir, ...qs] = process.argv.slice(2), E = process.env; mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ headless: false, args: ["--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
for (const q of qs) {
  const [n, r] = q.split(":"), [lat, lon, rumbo, hora, clima = "despejado"] = r.split(","), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 300))); p.on("crash", () => console.log("SE CERRO LA PESTAÑA")); p.on("console", (m) => /Shader Error|ERROR:|CONTEXT_LOST/.test(m.text()) && console.log(m.text().slice(0, 900)));
  await p.goto(`http://localhost:${E.PUERTO || 5245}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&hora=${hora}&clima=${clima}&calidad=alta&policia=0&blur=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(__car.x, __car.z) && !__world.pending.size, undefined, { timeout: 150000 });
  for (let i = 0; i < +(E.CAM ?? 3); i++) { await p.keyboard.press("KeyC"); await p.waitForTimeout(350); }
  await p.keyboard.press("KeyH"); await p.waitForTimeout(6000);
  const fps = () => p.evaluate(() => new Promise((ok) => { let n = 0, t0 = performance.now(); const f = () => (++n, performance.now() - t0 > 3000 ? ok((n / 3).toFixed(1)) : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  await p.screenshot({ path: `${dir}/${n}-alta.jpg`, type: "jpeg", quality: 92 }); const a = await fps(), t = Date.now();
  await p.evaluate(() => __perfil("ultra")); await p.waitForFunction(() => __cine.on && !__cambiando(), undefined, { timeout: 90000 }).catch(() => console.log("no llegó a Ultra")); const c = Date.now() - t; await p.waitForTimeout(3500);
  await p.screenshot({ path: `${dir}/${n}-ultra.jpg`, type: "jpeg", quality: 92 });
  console.log(n, "alta", a, "ultra", await fps(), "fps · cambio", c, "ms"); await p.close();
}
await b.close(); process.exit();
