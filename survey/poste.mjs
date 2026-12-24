// Prueba de choque contra un tronco o una columna (con el servidor en 5194): busca un árbol o un
// poste suelto cerca, pone el auto 9 m antes apuntándole y acelera. Imprime la distancia del centro
// del auto al poste y la velocidad cada 0,25 s; si el auto lo atraviesa, la distancia pasa por 0.
//   node survey/poste.mjs nombre lat lon [arbol|columna] [segundos=4]
// Escribe survey/cache/choque/<nombre>.jpg.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const [name, lat, lon, kind = "arbol", secs = 4] = process.argv.slice(2);
const dir = new URL("./cache/choque/", import.meta.url);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await browser.newPage({ viewport: { width: 900, height: 600 } });
  p.on("pageerror", (e) => console.error("ERR", e.message));
  await p.goto(`http://localhost:5194/?lat=${lat}&lon=${lon}&rumbo=0`);
  await p.waitForFunction(() => document.querySelector("#coords").textContent, undefined, { timeout: 150000 });
  await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car, undefined, { timeout: 200000 });
  // Los árboles medidos llegan con la ortofoto.
  await p.waitForFunction(() => globalThis.__world.tile(0, 0).ortho, undefined, { timeout: 200000 }).catch(() => {});
  await p.waitForTimeout(3000);
  const setup = await p.evaluate((kind) => {
    const c = globalThis.__car,
      w = globalThis.__world;
    // Troncos: radio de 0,15 a 0,4; columnas de luz: 0,12; semáforos y carteles: 0,07.
    const want = kind === "arbol" ? (r) => r > 0.13 && r < 0.4 : (r) => r === 0.12 || r === 0.07;
    const posts = w
      .obstacles(c.x, c.z, 60)
      .filter((o) => o[0] === o[2] && o[1] === o[3] && want(o[4]))
      .sort((a, b) => Math.hypot(a[0] - c.x, a[1] - c.z) - Math.hypot(b[0] - c.x, b[1] - c.z));
    for (const o of posts)
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * 2 * Math.PI,
          dx = Math.sin(a),
          dz = -Math.cos(a);
        const x = o[0] - dx * 9,
          z = o[1] - dz * 9;
        // Libre todo el camino hasta 2,5 m del poste.
        let clear = true;
        for (let t = 0; t <= 6.5 && clear; t += 0.5)
          if (w.obstacles(x + dx * t, z + dz * t, 2.2).length) clear = false;
        if (!clear) continue;
        Object.assign(c, { x, z, h: a, vx: dx * 8, vz: dz * 8, yaw: 0, steer: 0 });
        return { post: o, d: [dx, dz] };
      }
    return null;
  }, kind);
  if (!setup) throw new Error("sin " + kind + " libre cerca");
  await p.keyboard.down("KeyW");
  const log = [];
  for (let k = 0; k < secs * 4; k++) {
    await p.waitForTimeout(250);
    log.push(
      await p.evaluate(({ post: o, d }) => {
        const c = globalThis.__car;
        // Distancia firmada a lo largo del rumbo de partida (negativa antes del poste).
        const s = (c.x - o[0]) * d[0] + (c.z - o[1]) * d[1];
        return [s.toFixed(2), Math.hypot(c.vx, c.vz).toFixed(1)].join(" ");
      }, setup),
    );
  }
  await p.keyboard.up("KeyW");
  console.log(name, kind, "r", setup.post[4].toFixed(2), "en", setup.post.slice(0, 2).map((v) => v.toFixed(1)).join(","), "\n  s v:", log.join(" | "));
  writeFileSync(new URL(name + ".jpg", dir), await p.screenshot({ type: "jpeg", quality: 85 }));
} finally {
  await browser.close();
}
