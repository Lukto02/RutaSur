// Prueba de subir a la vereda (con el servidor en 5194): pone el auto en la calle más cercana con
// vereda medida o estimada, a 4 m del cordón, apuntando a la vereda con el ángulo pedido, y anota
// cada 0,2 s la altura de las cuatro ruedas sobre la calle (__stance en main.js).
//   node survey/vereda.mjs nombre lat lon [angulo_grados=35]
// Escribe survey/cache/vereda/<nombre>.jpg.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { gameWait, intentos } from "./juego.mjs";

const [name, lat, lon, angle = 35] = process.argv.slice(2);
const dir = new URL("./cache/vereda/", import.meta.url);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await browser.newPage({ viewport: { width: 900, height: 600 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  // Otros agentes guardan archivos y vite recarga la página: se repite desde acá (juego.mjs).
  await intentos(p, `http://localhost:5194/?lat=${lat}&lon=${lon}&rumbo=0`, async () => {
  const setup = await p.evaluate((deg) => {
    const c = globalThis.__car,
      w = globalThis.__world;
    const q = w.nearest(c.x, c.z, 60);
    const seg = q.seg;
    const L = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]),
      ux = (seg[2] - seg[0]) / L,
      uz = (seg[3] - seg[1]) / L;
    // Lado con vereda: el primero donde haya algo para pisar a 1,5 m del cordón.
    for (const s of [1, -1]) {
      const nx = -uz * s,
        nz = ux * s;
      const t = L / 2;
      const cx = seg[0] + ux * t + nx * (seg[4] / 2 + 1.5),
        cz = seg[1] + uz * t + nz * (seg[4] / 2 + 1.5);
      const base = w.height(cx, cz);
      if (w.curb(cx, cz, base) - base < 0.1) continue;
      const a = (deg * Math.PI) / 180;
      const dx = nx * Math.sin(a) + ux * Math.cos(a),
        dz = nz * Math.sin(a) + uz * Math.cos(a);
      // Arranca sobre la calle, a 4 m del cordón medido sobre la normal.
      const x = cx - nx * 5.5 - ux * 5.5 / Math.tan(a) * Math.sin(a),
        z = cz - nz * 5.5 - uz * 5.5 / Math.tan(a) * Math.sin(a);
      const k = Math.max(0.5, 5.5 / Math.sin(a));
      Object.assign(c, { x: cx - dx * k, z: cz - dz * k, h: Math.atan2(dx, -dz), vx: dx * 4, vz: dz * 4, yaw: 0, steer: 0 });
      return { kind: seg[5], w: seg[4], side: s, curb: +(w.curb(cx, cz, base) - base).toFixed(3) };
    }
    return null;
  }, +angle);
  if (!setup) throw new Error("sin vereda cerca");
  await p.keyboard.down("KeyW");
  await p.keyboard.down("KeyW");
  const log = [];
  for (let k = 0; k < 15; k++) {
    await gameWait(p, 0.2);
    log.push(
      await p.evaluate(() => {
        const c = globalThis.__car,
          b = c.body || { y: 0 };
        return globalThis.__stance.map((v) => v.toFixed(2)).join(",") + ` y${b.y.toFixed(2)} ${(Math.hypot(c.vx, c.vz) * 3.6).toFixed(0)}km/h`;
      }),
    );
  }
  await p.keyboard.up("KeyW");
  console.log(name, JSON.stringify(setup), "\n  ruedas (di,dd,ti,td):", log.join(" | "));
  writeFileSync(new URL(name + ".jpg", dir), await p.screenshot({ type: "jpeg", quality: 85 }));
  });
} finally {
  await browser.close();
}
