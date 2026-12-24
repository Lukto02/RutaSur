// ¿Hacen sombra los autos? Captura con las sombras del sol y lista qué mallas de autos y motos la hacen.
// CALIDAD=alta|baja.
//   GPU=1 PUERTO=5197 node survey/sombras-autos.mjs carpeta lat lon [hora=14.5]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir, lat, lon, hora = 14.5] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const p = await b.newPage({ viewport: { width: 1000, height: 600 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&calidad=${process.env.CALIDAD || "alta"}&hora=${hora}`, { timeout: 60000 });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent, undefined, { timeout: 90000 });
  await p.waitForTimeout(6000);
  await p.keyboard.press("KeyH");
  console.log(JSON.stringify(await p.evaluate(() => {
    const out = { casters: {}, sun: null };
    __scene.traverse((o) => {
      if (o.isLight && o.shadow && o.castShadow) out[o.type] = { bias: o.shadow.bias, normalBias: o.shadow.normalBias, map: o.shadow.mapSize?.toArray(), pos: o.position.toArray().map((v) => +v.toFixed(1)), cam: [o.shadow.camera.left, o.shadow.camera.right, o.shadow.camera.near, o.shadow.camera.far], split: o.shadow.split };
      if (o.isInstancedMesh && (o.userData.parked || /transito/.test(o.name))) { const k = (o.name || "estacionado").slice(0, 22) + (o.castShadow ? " sombra" : " SIN") + (o.visible ? "" : " oculta"); out.casters[k] = (out.casters[k] || 0) + o.count; }
    });
    return out;
  })));
  for (const on of [1]) {
    await p.evaluate((on) => {
      const c = __car, cam = __camera;
      if (!globalThis.__suelta) { const d = __draw; globalThis.__suelta = 1; }
      __scene.traverse((o) => { if (o.isLight && o.intensity > 1 && o.shadow) o.castShadow = !!on; });
    }, on);
    await p.waitForTimeout(1500);
    await p.screenshot({ path: `${dir}/sombra-${process.env.CALIDAD || "alta"}-${on ? "si" : "no"}.jpg`, type: "jpeg", quality: 88 });
  }
} finally { await b.close(); }
