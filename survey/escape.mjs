// Las llamaradas del escape en pantalla: pone una puesta a punto, acelera, suelta y saca fotos en cada estampido.
//   GPU=1 [HORA=21] node survey/escape.mjs [Picadas]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const dir = "survey/cache/escape", preset = process.argv[2] || "Picadas";
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1100, height: 620 } });
p.on("pageerror", (e) => console.log("ERROR " + e.stack.split("\n").slice(0, 3).join(" | ")));
p.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 300)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=-34.57992&lon=-61.090955&hora=${process.env.HORA || 21}&calidad=alta`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords").textContent && !document.body.classList.contains("flying"), undefined, { timeout: 60000 });
await p.waitForTimeout(3000);
await p.evaluate(async (n) => {
  const { PRESETS, setTune } = await import("/src/taller/tune.js");
  setTune("gol", PRESETS[n]);
  // Cada llamarada congela una copia del lienzo en el mismo cuadro.
  window.__flames = [];
  const f = __effects.flame.bind(__effects);
  __effects.flame = (...a) => {
    f(...a);
    __flames.push(a[0]);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (__flames.fotos?.length >= 4) return;
      __draw?.();
      (__flames.fotos ||= []).push(__renderer.domElement.toDataURL("image/jpeg", 0.85));
    }));
  };
}, preset);
for (let i = 0; i < 2; i++) await p.click("#camera");
for (let i = 0; i < 3; i++) {
  await p.keyboard.down("KeyW");
  await p.waitForTimeout(3500);
  await p.keyboard.up("KeyW");
  await p.waitForTimeout(1500);
}
const r = await p.evaluate(() => ({ n: __flames.length, f: __flames.map((x) => +x.toFixed(2)), fotos: __flames.fotos || [], spec: [__car.spec.escape, __car.spec.turbo] }));
r.fotos.forEach((d, i) => fs.writeFileSync(`${dir}/${i}.jpg`, Buffer.from(d.split(",")[1], "base64")));
console.log(r.n + " llamaradas", JSON.stringify(r.f), JSON.stringify(r.spec));
await b.close();
