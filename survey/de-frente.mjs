// ¿Queda un auto del tránsito trompa contra trompa con el auto propio recién aparecido? (la captura
// de San Antonio de Areco de survey/cache/muestra/areco.jpg: una camioneta blanca pegada a la cámara).
// Deja el auto quieto donde aparece y cada medio segundo lista los del tránsito a menos de 15 m por
// delante: distancia, si mira hacia nosotros, su estado, velocidad, corrimiento y por qué frena.
//   PUERTO=5197 node survey/de-frente.mjs [lat lon rumbo] [segundos]
import { chromium } from "playwright";
import { gameWait, intentos } from "./juego.mjs";

const [lat, lon, rumbo] = process.argv.length > 4 ? process.argv.slice(2, 5) : [-34.246, -59.472, 0];
const secs = +(process.argv[5] || 30);
const port = process.env.PUERTO || 5194;
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 900, height: 560 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await intentos(page, `http://localhost:${port}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=baja`, async () => {
  // Sin dibujar (con la PC ocupada, cada cuadro de SwiftShader tarda segundos): sólo importa el tránsito.
  await page.evaluate(() => (globalThis.__renderer.render = () => {}));
  // Lo sólido a menos de 9 m por delante del auto recién aparecido (estacionados, postes, árboles).
  const solid = await page.evaluate(async () => {
    const { contact } = await import("/src/fisica/collide.js");
    const me = globalThis.__car,
      fx = Math.sin(me.h),
      fz = -Math.cos(me.h);
    return globalThis.__world
      .obstacles(me.x, me.z, 9)
      .map((o) => {
        const mx = (o[0] + o[2]) / 2 - me.x,
          mz = (o[1] + o[3]) / 2 - me.z;
        return { ahead: +(mx * fx + mz * fz).toFixed(1), side: +(mx * -fz + mz * fx).toFixed(1), r: o[4], len: +Math.hypot(o[2] - o[0], o[3] - o[1]).toFixed(1), toca: contact(me, o) ? 1 : 0, kind: o.kind || o[5] || "" };
      })
      .filter((o) => o.ahead > -3 && o.ahead < 9 && Math.abs(o.side) < 3.5);
  });
  console.log("sólido adelante:", JSON.stringify(solid));
  // ¿Arranca? W un segundo y medio de juego.
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" })));
  await gameWait(page, 1.5);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" })));
  console.log("con W 1,5 s:", await page.evaluate(() => [Math.hypot(__car.vx, __car.vz).toFixed(2), __car.rb?.parked, __car.gear, (__car.rpm | 0)].join(" ")));
  let worst = Infinity;
  for (let t = 0; t < secs; t += 0.5) {
    await gameWait(page, 0.5);
    const r = await page.evaluate(() => {
      const me = globalThis.__car,
        fx = Math.sin(me.h),
        fz = -Math.cos(me.h);
      const out = [];
      for (const c of globalThis.__traffic.cars) {
        const dx = c.x - me.x,
          dz = c.z - me.z,
          ahead = dx * fx + dz * fz,
          side = dx * -fz + dz * fx;
        if (ahead < 0 || ahead > 15 || Math.abs(side) > 4) continue;
        const facing = Math.sin(c.h) * fx - Math.cos(c.h) * fz;
        out.push({
          d: +Math.hypot(dx, dz).toFixed(1),
          side: +side.toFixed(2),
          facing: +facing.toFixed(2),
          state: c.state,
          v: +(c.v || 0).toFixed(1),
          shift: +(c.shift || 0).toFixed(2),
          pass: c.pass?.mode || "",
          why: c.why || c.reason || "",
          kind: c.kind,
          stuck: +(c.stuck || 0).toFixed(1),
          lanes: c.route?.[0]?.e?.lanes,
          oneway: c.route?.[0]?.e?.oneway,
          w: c.route?.[0]?.e?.w,
        });
      }
      return { t: +(globalThis.__time || 0).toFixed(1), me: [+me.x.toFixed(1), +me.z.toFixed(1), +me.h.toFixed(2)], out };
    });
    for (const o of r.out) worst = Math.min(worst, o.facing < -0.7 ? o.d : Infinity);
    if (r.out.length) console.log(r.t, JSON.stringify(r.out));
  }
  console.log("de frente más cerca:", worst === Infinity ? "ninguno" : worst + " m");
});
await browser.close();
