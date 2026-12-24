// Captura sólo del juego en un punto y rumbo (sin foto de comparación), para revisar algo puntual:
// un techo, una esquina. Uso (con el servidor en 5194):
//   node survey/captura.mjs salida.jpg lat lon rumbo
// La cámara queda a la altura de la moto, como en comparar.mjs. PUERTO=5197: otro servidor.
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";

const [out, lat, lon, rumbo = 0] = process.argv.slice(2);
const browser = await chromium.launch({
  // GPU=1: la GPU de la PC (ANGLE sobre D3D11) en vez de swiftshader; CALIDAD=alta|baja fija la calidad; HORA=17.5 la hora del día.
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1100, height: 640 } });
p.on("pageerror", (e) => console.error(e.message));
// CERCA=20: los autos estacionados pasan a caja desde 20 m (models.js, parkedLod), para mirarla.
if (process.env.CERCA) await p.addInitScript((n) => (globalThis.__parkedNear = n), +process.env.CERCA);
await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}${process.env.CALIDAD ? "&calidad=" + process.env.CALIDAD : ""}${process.env.HORA ? "&hora=" + process.env.HORA : ""}`, { timeout: 120000 });
await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 150000 });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 1000 * (process.env.ORTO || 60) }).catch(() => console.error("SIN ORTOFOTO"));
await p.waitForTimeout(6000);
// OJO=lat,lon[,alto]: la cámara se para en ese punto (alto sobre el suelo, 1,6 m si no se da) y mira a
// (lat, lon) de la línea de comandos, a 1 m del suelo. Sirve para algo que queda de costado a la calle
// (la heladera de un kiosco, una garita): main.js alinea el auto con el tramo y la cámara va detrás de él.
// No toca main.js: se pisa la cámara justo antes de cada dibujo. MIRA_ALTO=6: el punto mirado, a 6 m.
if (process.env.OJO) {
  const [ola, olo, oh = 1.6] = process.env.OJO.split(",").map(Number);
  await p.evaluate(([ola, olo, oh, tla, tlo, th]) => {
    const w = globalThis.__world,
      N = 16384,
      xz = (la, lo) => {
        const fx = ((lo + 180) / 360) * N,
          fy = ((1 - Math.asinh(Math.tan((la * Math.PI) / 180)) / Math.PI) / 2) * N;
        return [(fx - w.x) * w.size, (fy - w.z) * w.size];
      };
    const [ex, ez] = xz(ola, olo),
      [tx, tz] = xz(tla, tlo),
      eye = [ex, w.height(ex, ez) + oh, ez],
      at = [tx, w.height(tx, tz) + th, tz];
    const R = globalThis.__renderer,
      cam = globalThis.__camera,
      draw = R.render.bind(R);
    R.render = (s, c) => {
      if (c === cam) {
        c.position.set(...eye);
        c.up.set(0, 1, 0);
        c.lookAt(...at);
        c.updateMatrixWorld();
        globalThis.__sky?.position.copy(c.position);
      }
      draw(s, c);
    };
  }, [ola, olo, oh, +lat, +lon, +(process.env.MIRA_ALTO || 1)]);
  await p.waitForTimeout(2500);
}
await p.keyboard.press("KeyH");
await p.waitForTimeout(800);
await p.screenshot({ path: out, type: "jpeg", quality: 88 });
await browser.close();
console.log(out, "ok");
