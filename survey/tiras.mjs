// Tiras de cuadros de lo que se mueve (peatones, motos, limpiaparabrisas, cámaras...), para juzgar una animación sin mirar un video.
//    GPU=1 PUERTO=5197 node survey/tiras.mjs carpeta escena [escena ...]      LUGAR=lat,lon,rumbo HORA=15 CLIMA=lluvia CALIDAD=alta
// Cada escena saca un cuadro cada tantos ms adentro de la página (con page.screenshot llegan a destiempo) y los pega en una hoja .jpg.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
import { ESCENAS } from "./tiras-escenas.mjs";
const [dir, ...cuales] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const [lat, lon, rumbo = 0] = (process.env.LUGAR || "-34.5795,-58.4245,0").split(",");
const b = await chromium.launch({ headless: !process.env.GPU, args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding"] : ["--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1200, height: 675 } }), errores = new Set();
p.on("pageerror", (e) => errores.add(e.message.slice(0, 300)));
p.on("console", (m) => /Shader Error|CONTEXT_LOST|ERROR:/.test(m.text()) && errores.add(m.text().slice(0, 500)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "alta"}&hora=${process.env.HORA || 15}&gente=1&policia=${process.env.POLICIA || 0}&vuelo=0${process.env.CLIMA ? "&clima=" + process.env.CLIMA : ""}${process.env.EXTRA || ""}`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(0, 0), undefined, { timeout: 120000 }).catch(async (e) => { console.log("no cargó", [...errores]); await b.close(); throw e; });
await p.waitForTimeout(+process.env.ESPERA || 7000);
await p.evaluate(() => {
  const C = __camera, V = C.position.constructor, orig = C.updateProjectionMatrix.bind(C);
  const quieta = (globalThis.__toma = { f: null });
  // Es lo último que main.js le hace a la cámara antes de dibujar.
  C.updateProjectionMatrix = () => {
    if (quieta.f) {
      const q = quieta.f();
      if (q) { C.position.set(...q.de); C.up.set(0, 1, 0); C.lookAt(...q.a); C.fov = q.fov || 40; }
    }
    orig();
  };
  globalThis.__cuadro = () => new Promise(requestAnimationFrame);
  // El paso con barrera más cercano, y un tren en camino hacia él (EXTRA=&tren=1).
  globalThis.__paso = async () => {
    const L = () => __tren.pasos.filter((q) => q.barrera).sort((a, b) => Math.hypot(a.x - __car.x, a.z - __car.z) - Math.hypot(b.x - __car.x, b.z - __car.z));
    for (let i = 0; i < 1500 && !L().length; i++) await __cuadro();
    return L()[0];
  };
  // El de la bici más cercano que va andando (EXTRA=&bicis=1); si está lejos, el auto se le acerca.
  globalThis.__unaBici = async () => {
    const L = () => __bicis.lista.filter((b) => b.v > 2.5 && !b.lost).sort((a, b) => Math.hypot(a.x - __car.x, a.z - __car.z) - Math.hypot(b.x - __car.x, b.z - __car.z))[0];
    for (let i = 0; i < 2500 && !L(); i++) (__bicis.miraEn = Math.min(__bicis.miraEn, __bicis.reloj)), await __cuadro();
    return L();
  };
  // Sin tránsito (los que haya se van y no vienen más).
  globalThis.__despeja = async () => {
    const C = __police.city;
    C.spawn = () => null; Object.defineProperty(C, "max", { get: () => 0, set() {}, configurable: true });
    for (let k = 0; k < 60; k++) { for (const c of C.cars) c.gone = true; if (k === 30) C.cars.slice().forEach((c) => c.remove = true); await __cuadro(); }
  };
  globalThis.__viene = async (q) => {
    __tren.tren = null;
    for (let i = 0; i < 200; i++) await __cuadro();
    for (let i = 0; i < 400 && !(__tren.tren && q.enVia != null); i++) (__tren.proximo = Math.min(0, __tren.proximo)), await __cuadro();
    return __tren.tren;
  };
  // n cuadros cada ms; caja: { x, y, w, h } de 0 a 1 de la pantalla, o nada. Devuelve la tira en jpeg.
  globalThis.__tira = async (n, ms, { ancho = 300, caja = { x: 0, y: 0, w: 1, h: 1 }, columnas = n, antes, cada } = {}) => {
    const lienzo = document.querySelector("#view canvas") || document.querySelector("canvas#view") || __renderer.domElement,
      sx = caja.x * lienzo.width, sy = caja.y * lienzo.height, sw = caja.w * lienzo.width, sh = caja.h * lienzo.height,
      alto = Math.round((ancho * sh) / sw), T = Object.assign(document.createElement("canvas"), { width: columnas * (ancho + 4), height: Math.ceil(n / columnas) * (alto + 4) }), g = T.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, T.width, T.height); g.font = "13px sans-serif";
    await antes?.();
    const t0 = performance.now(); let k = 0;
    while (k < n) {
      await __cuadro();
      const t = performance.now() - t0;
      if (t < k * ms) continue;
      const x = (k % columnas) * (ancho + 4), y = Math.floor(k / columnas) * (alto + 4);
      __draw(); // el lienzo ya está vacío si el navegador presentó: se dibuja de nuevo en la misma tarea
      g.drawImage(lienzo, sx, sy, sw, sh, x, y, ancho, alto);
      g.fillStyle = "#000a"; g.fillRect(x, y, 100, 17); g.fillStyle = "#fff"; g.fillText(`${t.toFixed(0)} ms ${cada?.(k) ?? ""}`, x + 3, y + 13);
      k++;
    }
    return T.toDataURL("image/jpeg", 0.9);
  };
});
for (const e of cuales) {
  try {
    const r = await ESCENAS[e](p);
    if (r.tira) fs.writeFileSync(`${dir}/${e}.jpg`, Buffer.from(r.tira.split(",")[1], "base64"));
    delete r.tira;
    console.log(e, JSON.stringify(r));
  } catch (x) { console.log(e, "FALLÓ", x.message.split("\n").slice(0, 3).join(" | ")); }
}
console.log([...errores]);
await b.close();
