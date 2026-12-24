// La solapa Viajes en pantalla grande y chica, y un arranque de verdad desde una parada: GPU=1 PUERTO=5197 node survey/viajes-vistas.mjs carpeta [viaje] [parada]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir, id = "siete-lagos", n = "1"] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] }),
  p = await browser.newPage({ viewport: { width: 1366, height: 768 } }),
  foto = (q) => p.screenshot({ path: `${dir}/${q}.jpg`, type: "jpeg", quality: 88 });
p.on("pageerror", (e) => console.log("ERROR", e.stack.split("\n").slice(0, 3).join(" | ")));
await p.addInitScript(() => localStorage.setItem("libre", JSON.stringify({ vuelo: false, horaFija: true })));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=-40.7621&lon=-71.6472&rumbo=0&calidad=${process.env.CALIDAD || "media"}&hora=11&mes=${process.env.MES || 1}`, { timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 90000 });
await p.keyboard.press("Escape");
await p.evaluate(() => __menu.open("viajes"));
await p.waitForTimeout(6000);
await foto("lista");
await p.click(`#viajes .lista button:nth-child(${1 + (await p.evaluate(async (q) => (await import("/src/viajes/viajes.js")).VIAJES.findIndex((v) => v.id === q), id))})`);
await p.waitForTimeout(5000);
await foto("ficha");
for (const [w, h, q] of [[1920, 1080, "ficha-grande"], [844, 390, "ficha-apaisado"], [390, 780, "ficha-chica"]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.evaluate(() => __menu.open("mapa"));
  await p.evaluate(() => __menu.open("viajes"));
  await p.waitForTimeout(700);
  if (w < 500) await foto("lista-chica");
  await p.click(`#viajes .lista button:nth-child(${1 + (await p.evaluate(async (q) => (await import("/src/viajes/viajes.js")).VIAJES.findIndex((v) => v.id === q), id))})`);
  await p.waitForTimeout(3500);
  await foto(q);
}
await p.setViewportSize({ width: 1366, height: 768 });
await p.click(`#viajes ol li:nth-child(${+n + 1}) button`);
await p.waitForTimeout(2500);
await foto("parada-en-mapa");
await p.click("#viajeGo");
await p.waitForFunction(() => !document.querySelector("#menu").open && !document.body.classList.contains("flying") && globalThis.__gps.info, undefined, { timeout: 180000 });
await p.waitForTimeout(5000);
await foto("arranque");
const estado = () => p.evaluate(() => ({ gps: globalThis.__gps.goal?.name, falta: Math.round(globalThis.__gps.info?.left), dobla: globalThis.__gps.info?.turn?.texto, contra: globalThis.__gps.info?.contramano, k: Math.round(globalThis.__viajes.k), n: globalThis.__viajes.llegadas, activo: globalThis.__viajes.activo, cartel: document.querySelector("#parada").hidden ? "" : document.querySelector("#parada").innerText }));
console.log("arranque", JSON.stringify(await estado()));
// A 60 m de la parada siguiente, andando para allá.
await p.keyboard.press("Escape");
await p.evaluate(() => __menu.open("viajes"));
await p.waitForTimeout(1500);
await foto("en-curso");
await p.evaluate(() => { const b = [...document.querySelectorAll("#viajes .curso button")]; b[0].click(); });
await p.waitForTimeout(300);
await p.evaluate(() => { const V = globalThis.__viajes; V.k = V.T.paradas[V.llegadas] - 60; [...document.querySelectorAll("#viajes .curso button")][0].click(); });
await p.waitForFunction(() => !document.querySelector("#menu").open && !document.body.classList.contains("flying") && globalThis.__viajes.activo && globalThis.__gps.info, undefined, { timeout: 90000 });
await p.waitForTimeout(4000);
console.log("retomado", JSON.stringify(await estado()));
await p.evaluate(() => { const c = globalThis.__car, q = 14; c.vx = Math.sin(c.h) * q; c.vz = -Math.cos(c.h) * q; });
await p.keyboard.down("KeyW");
await p.waitForFunction(() => !document.querySelector("#parada").hidden, undefined, { timeout: 60000 }).catch(() => console.log("no salió el cartel"));
await p.waitForTimeout(2500);
await foto("llegada");
console.log("llegada", JSON.stringify(await estado()));
await browser.close();
