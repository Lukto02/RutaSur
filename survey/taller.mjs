// El taller más cercano a un lugar: de frente, de arriba, adentro y su solapa del menú con una puesta a punto.
//   GPU=1 [CARPETA=] node survey/taller.mjs nombre,lat,lon [nombre,lat,lon...]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const dir = process.env.CARPETA || "survey/cache/taller";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await browser.newPage({ viewport: { width: 1440, height: 810 } });
p.on("pageerror", (e) => console.log("ERROR " + e.stack.split("\n").slice(0, 3).join(" | ")));
p.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 300)));
const base = `http://localhost:${process.env.PUERTO || 5197}/`,
  ready = () => p.waitForFunction(() => document.querySelector("#coords").textContent && !document.body.classList.contains("flying"), undefined, { timeout: 60000 }),
  shot = (n) => p.screenshot({ path: `${dir}/${n}.jpg`, type: "jpeg", quality: 88 });
for (const a of process.argv.slice(2)) {
  const [n, lat, lon] = a.split(",");
  await p.goto(`${base}?lat=${lat}&lon=${lon}&hora=${process.env.HORA || 15}&calidad=alta`);
  await ready();
  const s = await p.evaluate(() => {
    const all = [...__world.tiles.values()].flatMap((t) => t.stations.filter((s) => s.taller)).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
    return all[0] && { ll: __world.ll(all[0].x, all[0].z), d: Math.hypot(all[0].x, all[0].z), n: all.length, tiles: __world.tiles.size };
  });
  console.log(n, JSON.stringify(s));
  if (!s) continue;
  await p.goto(`${base}?lat=${s.ll[0]}&lon=${s.ll[1]}&hora=${process.env.HORA || 15}&calidad=alta`);
  await ready();
  await p.waitForTimeout(5000);
  await shot(n + "-frente");
  await p.keyboard.press("KeyE");
  await p.waitForTimeout(1200);
  await p.evaluate(() => [...document.querySelectorAll("#presets button")].find((b) => b.textContent === "Pista").click());
  await p.waitForTimeout(1500);
  await shot(n + "-menu");
  console.log(await p.evaluate(() => [document.querySelector("#shop").disabled, document.querySelector("#shopSpecs").innerText.replace(/\n/g, " ")]));
  await p.keyboard.press("Escape");
  await p.keyboard.down("KeyW");
  await p.waitForTimeout(1300);
  await p.keyboard.up("KeyW");
  await p.keyboard.down("Space");
  await p.waitForTimeout(1200);
  await p.keyboard.up("Space");
  await shot(n + "-adentro");
  await p.keyboard.press("KeyF");
  await p.waitForTimeout(1500);
  await shot(n + "-arriba");
}
await browser.close();
