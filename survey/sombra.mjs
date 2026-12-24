// Diagnóstico de sombras del sol: captura con y sin sombras y datos de la cascada.
// node survey/sombra.mjs lat lon rumbo salida-prefijo
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";
const [lat, lon, rumbo = 0, out = "survey/cache/graficos/sombra"] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
p.on("pageerror", (e) => console.error("ERR", e.message));
p.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 600)));
await p.goto(`http://localhost:5194/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta`);
await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 150000 });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 200000 }).catch(() => {});
await p.waitForTimeout(6000);
await p.keyboard.press("KeyH");
await p.waitForTimeout(800);
const info = await p.evaluate(() => {
  const s = globalThis.__sun.shadow;
  return {
    map: !!s.map,
    size: s.mapSize.toArray(),
    split: s.split,
    far: s.camera.far,
    cascades: s._cascadeData?.map((v) => v.toArray()),
    cams: s._cameras?.map((c) => [c.left, c.right, c.near, c.far, c.position.toArray().map((x) => +x.toFixed(1))]),
    lights: globalThis.__renderer.info.programs?.length,
    needs: globalThis.__renderer.shadowMap.needsUpdate,
    enabled: globalThis.__renderer.shadowMap.enabled,
    calls: globalThis.__renderer.info.render.calls,
    time: globalThis.__time,
    pos: globalThis.__sun.position.toArray(),
  };
});
console.log(JSON.stringify(info));
await p.screenshot({ path: out + "-con.png" });
await p.evaluate(() => {
  globalThis.__sun.castShadow = false;
});
await p.waitForTimeout(1500);
await p.screenshot({ path: out + "-sin.png" });
await browser.close();
