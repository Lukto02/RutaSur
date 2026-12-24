// ¿Se choca con el tránsito arriba de un puente? Espera un auto del tránsito sobre un tablero, pone el propio con 2 m libres atrás
// y 16 m/s más rápido, y mira si lo golpea o lo atraviesa.
//   GPU=1 PUERTO=5197 node survey/choque-puente.mjs lat,lon
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { gameWait, intentos } from "./juego.mjs";

const [lat, lon] = process.argv[2].split(",");
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const p = await browser.newPage({ viewport: { width: 640, height: 400 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  await intentos(p, `http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&rumbo=0`, async () => {
    for (let k = 0; k < 40; k++) {
      await gameWait(p, 1);
      const ok = await p.evaluate(() => {
        const me = globalThis.__car;
        // Todo el trecho (desde el propio hasta 25 m adelante) a la altura del tablero.
        const c = globalThis.__traffic.cars.find((c) => {
          if (c.tr || c.state !== "drive" || (c.slot && !c.slot.g) || c.v < 3) return false;
          const fx = Math.sin(c.h), fz = -Math.cos(c.h);
          return [-c.half - 4.3, 0, 12, 25].every((d) => (globalThis.__world.nearest(c.x + fx * d, c.z + fz * d, 12, c.lift || 0).lift || 0) > 1.5);
        });
        if (!c) return null;
        const fx = Math.sin(c.h), fz = -Math.cos(c.h), v = c.v + 16, D = c.half + 4.3;
        Object.assign(me, { x: c.x - fx * D, z: c.z - fz * D, h: c.h, vx: fx * v, vz: fz * v, yaw: 0, lift: c.lift, rb: null });
        globalThis.__hitLog = [];
        globalThis.__prueba = { c, min: 99, estado: new Set(), v, traza: [] };
        const tick = () => {
          const q = globalThis.__prueba;
          q.min = Math.min(q.min, Math.hypot(q.c.x - me.x, q.c.z - me.z));
          q.estado.add(q.c.state);
          const dx = me.x - q.c.x, dz = me.z - q.c.z, sx = Math.sin(q.c.h), sz = -Math.cos(q.c.h);
          if (q.traza.length < 40) q.traza.push([dx * sx + dz * sz, -dx * sz + dz * sx, me.lift || 0, q.c.lift || 0, Math.hypot(me.vx, me.vz), q.c.v, (me.h - q.c.h) * 57.3].map((n) => +n.toFixed(2)).join(" "));
          requestAnimationFrame(tick);
        };
        tick();
        return { lift: c.lift, v: c.v };
      });
      if (!ok) continue;
      await gameWait(p, 1.5);
      console.log(JSON.stringify(ok), await p.evaluate(() => {
        const q = globalThis.__prueba, me = globalThis.__car;
        return `golpes ${JSON.stringify(globalThis.__hitLog.slice(0, 3))}; el otro mide ${(2 * q.c.half).toFixed(1)} m; distancia mínima entre centros ${q.min.toFixed(2)} m, estados del otro: ${[...q.estado]}, mi velocidad ${q.v.toFixed(1)} -> ${Math.hypot(me.vx, me.vz).toFixed(1)} m/s, mi altura ${(me.lift || 0).toFixed(1)}\nadelante costado mi_altura su_altura mi_v su_v giro\n${q.traza.join("\n")}`;
      }));
      return;
    }
    console.log("ningún auto pasó por un puente en 40 s");
  });
} finally {
  await browser.close();
}
