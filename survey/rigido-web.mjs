// El auto rígido (rigid.js) en el juego: arranca, acelera, dobla y frena por una calle de verdad e
// imprime cada medio segundo velocidad, alto sobre el piso, rolido, cabeceo, ruedas apoyadas y errores
// de la consola. Uso: node survey/rigido-web.mjs [lat lon rumbo] [captura.jpg]
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
import { gameWait, intentos } from "./juego.mjs";

const [lat, lon, rumbo] = process.argv.length > 4 ? process.argv.slice(2, 5) : [-34.6037, -58.3816, 0];
const shot = process.argv[5];
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await intentos(p, `http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}`, async () => {
  const state = () =>
    p.evaluate(() => {
      const c = globalThis.__car,
        w = globalThis.__world;
      if (!c.rb) return "sin rb";
      const R = c.rb,
        [x, y, z, q] = R.Q;
      const up = 1 - 2 * (x * x + z * z),
        roll = Math.asin(2 * (x * y + z * q)),
        pitch = Math.asin(-2 * (y * z - x * q));
      const g = w.height(c.x, c.z) + (c.lift || 0);
      return [
        (Math.hypot(c.vx, c.vz) * 3.6).toFixed(0) + "km/h",
        "alto " + (R.P[1] - g).toFixed(2),
        "rol " + ((roll * 180) / Math.PI).toFixed(1),
        "cab " + ((pitch * 180) / Math.PI).toFixed(1),
        "up " + up.toFixed(2),
        "ruedas " + R.wheels.map((h) => (h.on ? "o" : "-")).join(""),
        "marcha " + c.gear,
      ].join(" ");
    });
  const plan = [
    ["parado", [], 1.5],
    ["acelera", ["KeyW"], 4],
    ["dobla", ["KeyW", "KeyD"], 2],
    ["derecho", ["KeyW"], 1],
    ["frena", ["KeyS"], 2.5],
  ];
  for (const [what, keys, secs] of plan) {
    for (const k of keys) await p.keyboard.down(k);
    for (let t = 0; t < secs; t += 0.5) {
      await gameWait(p, 0.5);
      console.log(what.padEnd(8), await state());
    }
    for (const k of keys) await p.keyboard.up(k);
  }
  if (shot) writeFileSync(shot, await p.screenshot({ type: "jpeg", quality: 80 }));
});
console.log(errors.length ? "errores: " + errors.slice(0, 5).join(" / ") : "sin errores");
await browser.close();
