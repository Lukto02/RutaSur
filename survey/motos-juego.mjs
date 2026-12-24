// Motos en el juego: carga el lugar, espera tiempo de juego y pone el auto propio detrás (y al costado)
// de la moto del tránsito más cercana para sacarle una foto.
//   node survey/motos-juego.mjs nombre lat lon [segundos=20] [hora]
// Escribe survey/cache/autos/motos-juego-<nombre>.jpg. Si vite recarga, se repite (juego.mjs).
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
import { gameWait, intentos } from "./juego.mjs";

const [name, lat, lon, secs = 20, hora = ""] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await browser.newPage({ viewport: { width: 1100, height: 650 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  await intentos(p, `http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&rumbo=0${hora ? "&hora=" + hora : ""}`, async () => {
    let found = null;
    for (let k = 0; k < secs / 2 && !found; k++) {
      await gameWait(p, 2);
      // Nombre que empieza con "estac": la moto estacionada más cercana (barrio.js), vista desde 5 m.
      // Terminado en "-atras": desde atrás (las de la villa tienen la trompa contra la casa).
      if (name.startsWith("estac"))
        found = await p.evaluate((s) => {
          const me = globalThis.__car,
            m4 = new globalThis.__scene.matrixWorld.constructor(),
            list = [];
          globalThis.__scene.traverse((o) => {
            if (!o.isInstancedMesh || !o.name.startsWith("motos ")) return;
            for (let i = 0; i < o.count; i++) {
              o.getMatrixAt(i, m4);
              const e = m4.elements;
              list.push({ x: e[12], z: e[14], fx: e[8], fz: e[10] });
            }
          });
          const c = list.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
          if (!c) return null;
          // Desde la calle, 5 m adelante de la trompa y 2 m al costado, mirando a la moto.
          const x = c.x + c.fx * 5 * s + c.fz * 2,
            z = c.z + c.fz * 5 * s - c.fx * 2;
          Object.assign(me, { x, z, h: Math.atan2(c.x - x, -(c.z - z)), vx: 0, vz: 0, yaw: 0 });
          return `${list.length} motos estacionadas; la más cerca en ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`;
        }, name.endsWith("-atras") ? -1 : 1);
      else
      found = await p.evaluate(() => {
        const city = globalThis.__traffic,
          me = globalThis.__car;
        const motos = city.cars.filter((c) => c.kind === "moto" && c.state === "drive");
        const c = motos.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
        if (!c) return null;
        const fx = Math.sin(c.h),
          fz = -Math.cos(c.h);
        // 6 m detrás y 1,5 m a la izquierda de donde va a estar en 1,2 s, mirando para el mismo lado.
        const ahead = c.v * 1.2 - 6;
        Object.assign(me, { x: c.x + fx * ahead + fz * 1.5, z: c.z + fz * ahead - fx * 1.5, h: c.h, vx: 0, vz: 0, yaw: 0 });
        return `${motos.length} motos de ${city.cars.length}; la más cerca a ${c.v.toFixed(1)} m/s`;
      });
    }
    console.log(found || "sin motos");
    await gameWait(p, 1.2);
    writeFileSync(`survey/cache/autos/motos-juego-${name}.jpg`, await p.screenshot({ type: "jpeg", quality: 88, timeout: 180000 }));
    console.log(`survey/cache/autos/motos-juego-${name}.jpg`);
  });
} finally {
  await browser.close();
}
