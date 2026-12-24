// Guarda las calles que world.js le manda al distrito, para medir y dibujar los edificios sin el juego (survey/centro-pagina.js).
//    PUERTO=5197 node survey/centro-calles.mjs   → survey/cache/centro/calles.json
import { chromium } from "playwright";
import fs from "node:fs";
fs.mkdirSync("survey/cache/centro", { recursive: true });
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }),
  F = "survey/cache/centro/calles.json",
  calles = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F)) : [];
function guardar() {
  const vistas = new Set();
  fs.writeFileSync("survey/cache/centro/calles.json", JSON.stringify(calles.filter((l) => !vistas.has(l.slice(0, 5).map(Math.round) + "") && vistas.add(l.slice(0, 5).map(Math.round) + "")).map((l) => l.map((v) => +v.toFixed(2)))));
}
for (const [lat, lon] of [[-34.6038, -58.3816], [-34.6085, -58.373], [-34.6095, -58.391], [-34.596, -58.376]]) {
  const p = await b.newPage({ viewport: { width: 200, height: 120 } });
  await p.addInitScript(() => {
    globalThis.__calles = [];
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (m, ...r) {
      if (m?.roads instanceof Float32Array && Object.keys(m).length === 1 && m.roads.length % 5 === 0) __calles.push([...m.roads]);
      return post.call(this, m, ...r);
    };
  });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja`, { waitUntil: "commit", timeout: 60000 }).catch((e) => console.log(e.message.split("\n")[0]));
  await p.waitForFunction(() => __calles.length >= 6, undefined, { timeout: 170000 }).catch(() => {});
  const l = await Promise.race([p.evaluate(() => __calles), new Promise((ok) => setTimeout(ok, 20000, []))]);
  console.log(lat, lon, l.length, "teselas");
  calles.push(...l);
  guardar();
  await Promise.race([p.close(), new Promise((ok) => setTimeout(ok, 4000))]);
}
await Promise.race([b.close(), new Promise((ok) => setTimeout(ok, 3000))]);
process.exit();
