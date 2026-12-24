// Hoja de tomas del auto propio sin cargar el juego (survey/vitrina/propio.html):
//   [GPU=1] [PUERTO=5194] [ANTES=1] [W=480] [H=300] [COL=4] node survey/propio.mjs salida.jpg 'tomas en JSON'
// Una toma: {"auto":"gol","vista":"rueda","altura":-70,"tope":1,"giro":1,"noche":1,"freno":1,"golpe":11,"ultra":1}. "auto":"*" son los ocho.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [salida, crudo] = process.argv.slice(2),
  E = process.env,
  OCHO = ["gol", "p208", "r12", "uno", "corolla", "hilux", "p504", "furgon"];
const tomas = JSON.parse(crudo.startsWith("[") ? crudo : fs.readFileSync(crudo, "utf8")).flatMap((t) => (t.auto === "*" ? OCHO.map((auto) => ({ ...t, auto })) : [t]));
const b = await chromium.launch(E.GPU ? { headless: false, args: ["--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist"] } : { args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 500)));
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && !/GPU stall|ReadPixels/.test(m.text()) && console.log(m.text().slice(0, 900)));
  await p.goto(`http://localhost:${E.PUERTO || 5194}/survey/vitrina/propio.html?${E.ANTES ? "antes=1&" : ""}${E.MODELOS ? "modelos=" + E.MODELOS : ""}`);
  await p.waitForFunction(() => document.title === "listo", undefined, { timeout: 120000 });
  const { url, info } = await p.evaluate(([t, w, h, c]) => __hoja(t, w, h, c), [tomas, +(E.W || 480), +(E.H || 300), +(E.COL || 4)]);
  fs.writeFileSync(salida, Buffer.from(url.split(",")[1], "base64"));
  console.log(salida, info.map((i) => `${i.modelo}:${i.dibujos}/${i.tris}`).join(" "));
} finally {
  await b.close();
}
process.exit();
