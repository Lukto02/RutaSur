// Prueba de choques en el juego (con el servidor en 5194): pone el auto frente a la pared de una
// casa cercana, acelera contra ella y mide cuánto se metió y con qué velocidad quedó.
//   node survey/choque.mjs nombre lat lon [angulo_grados=90] [segundos=4]
// angulo = entre el rumbo y la pared (90: de frente; 15: rozando); arranca a 12 m/s. Escribe
// survey/cache/choque/<nombre>.jpg y una línea por cuadro de 0,25 s con la distancia a la pared.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { gameWait, intentos } from "./juego.mjs";

const [name, lat, lon, angle = 90, secs = 4] = process.argv.slice(2);
const dir = new URL("./cache/choque/", import.meta.url);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await browser.newPage({ viewport: { width: 900, height: 600 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  // Otros agentes guardan archivos y vite recarga la página: se repite desde acá (juego.mjs).
  await intentos(p, `http://localhost:5194/?lat=${lat}&lon=${lon}&rumbo=0`, async () => {
  // Pared de casa (r = 0,1) de 9 m o más a menos de 40 m, con 12 m libres delante.
  const setup = await p.evaluate((deg) => {
    const c = globalThis.__car,
      w = globalThis.__world;
    const all = w.obstacles(c.x, c.z, 40);
    const walls = all
      .filter((o) => o[4] === 0.1 && Math.hypot(o[2] - o[0], o[3] - o[1]) > 9)
      .sort((a, b) => Math.hypot((a[0] + a[2]) / 2 - c.x, (a[1] + a[3]) / 2 - c.z) - Math.hypot((b[0] + b[2]) / 2 - c.x, (b[1] + b[3]) / 2 - c.z));
    for (const o of walls) {
      const L = Math.hypot(o[2] - o[0], o[3] - o[1]),
        ux = (o[2] - o[0]) / L,
        uz = (o[3] - o[1]) / L;
      for (const s of [1, -1]) {
        const nx = -uz * s,
          nz = ux * s;
        // Apunta a 1,5 m del comienzo de la pared: le queda largo para rozar a lo largo.
        if (L < 9) continue;
        const mx = o[0] + ux * 1.5,
          mz = o[1] + uz * 1.5;
        // Rumbo hacia la pared con el ángulo pedido.
        const a = (deg * Math.PI) / 180;
        const dx = -nx * Math.sin(a) + ux * Math.cos(a),
          dz = -nz * Math.sin(a) + uz * Math.cos(a);
        const x = mx - dx * 9,
          z = mz - dz * 9;
        const probe = { x, z, h: Math.atan2(dx, -dz) };
        // Libre en el arranque: ningún obstáculo a menos de 2,5 m del punto de partida.
        const near = w.obstacles(x, z, 3).filter((q) => q !== o);
        if (near.length) continue;
        Object.assign(c, { x, z, h: probe.h, vx: dx * 12, vz: dz * 12, yaw: 0, steer: 0 });
        return { wall: o, n: [nx, nz] };
      }
    }
    return null;
  }, +angle);
  if (!setup) throw new Error("sin pared libre cerca");
  await p.keyboard.down("KeyW");
  const log = [];
  for (let k = 0; k < secs * 4; k++) {
    await gameWait(p, 0.25);
    log.push(
      await p.evaluate(({ wall: o, n }) => {
        const c = globalThis.__car;
        // Distancia firmada del centro del auto a la línea de la pared (del lado de partida).
        const d = (c.x - o[0]) * n[0] + (c.z - o[1]) * n[1];
        // Ángulo entre el rumbo y la pared (0: paralelo).
        const ang = (Math.asin(-(Math.sin(c.h) * n[0] - Math.cos(c.h) * n[1])) * 180) / Math.PI;
        return [d.toFixed(2), Math.hypot(c.vx, c.vz).toFixed(1), ang.toFixed(0) + "°"].join(" ");
      }, setup),
    );
  }
  await p.keyboard.up("KeyW");
  // Con qué quedó tocando: radio del obstáculo (0,1 pared o cerco, 0,12 poste, 0,88 auto
  // estacionado, 0,15 pared de edificio, 0,05 caja) y profundidad.
  const touching = await p.evaluate(async () => {
    const { contact } = await import("/src/fisica/collide.js");
    const c = globalThis.__car;
    return globalThis.__world
      .obstacles(c.x, c.z, 5)
      // El choque deja el auto 1 mm afuera: se mira con el auto 5 cm más grande.
      .map((o) => [o, contact(c, [...o.slice(0, 4), o[4] + 0.05])])
      .filter(([, k]) => k)
      .map(([o, k]) => `r${o[4]} prof ${k.depth.toFixed(2)} n(${k.nx.toFixed(2)},${k.nz.toFixed(2)})`);
  });
  console.log("  tocando:", touching.join(" ; ") || "nada");
  console.log(
    "  estado:",
    await p.evaluate(() => {
      const c = globalThis.__car,
        w = globalThis.__world;
      const fx = Math.sin(c.h),
        fz = -Math.cos(c.h);
      const hs = [-3, -2, -1, 0, 1, 2, 3].map((k) => w.height(c.x + fx * k, c.z + fz * k).toFixed(2));
      const q = w.nearest(c.x, c.z, 12, c.lift || 0);
      return JSON.stringify({ lift: c.lift, h: hs, road: q.d?.toFixed(1), w: q.w, kind: q.kind, tile: !!w.tile(c.x, c.z) });
    }),
  );
  console.log(name, "pared", setup.wall.map((v) => +v.toFixed(1)).join(","), "\n  d v:", log.join(" | "));
  writeFileSync(new URL(name + ".jpg", dir), await p.screenshot({ type: "jpeg", quality: 85 }));
  });
} finally {
  await browser.close();
}
