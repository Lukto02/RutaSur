// Foto real contra juego desde el mismo lugar. Busca la panorámica 360 de Panoramax más cercana a
// (lat, lon), recorta la vista con el mismo campo visual que la cámara del capó y la pone arriba de
// una captura del juego en ese punto y con ese rumbo.
// Uso (con el servidor en 5194): node survey/comparar.mjs nombre lat lon [rumbo] [carpeta]
// Sin rumbo se mira hacia donde iba quien sacó la foto. Escribe <carpeta>/<nombre>.jpg.
import "./turno-gpu.mjs"; // con GPU=1, a lo sumo dos Chromium en la placa a la vez
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [name, lat, lon, rumbo, folder = "survey/cache/comparar"] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const d = 0.0007;
const res = await fetch(
  `https://api.panoramax.xyz/api/search?bbox=${+lon - d},${+lat - d},${+lon + d},${+lat + d}&limit=40`,
);
const list = (await res.json()).features.filter(
  (f) => f.properties["pers:interior_orientation"]?.field_of_view === 360,
);
if (!list.length) {
  console.log(name, "sin panorámicas 360 a menos de ~70 m");
  process.exit(1);
}
const dist = (f) => Math.hypot(f.geometry.coordinates[0] - lon, f.geometry.coordinates[1] - lat);
list.sort((a, b) => dist(a) - dist(b));
const pick = list[0],
  [plon, plat] = pick.geometry.coordinates,
  azimuth = pick.properties["view:azimuth"] ?? 0,
  heading = rumbo != null && rumbo !== "-" ? +rumbo : azimuth;
const pano = `${folder}/${name}-pano.jpg`;
writeFileSync(pano, Buffer.from(await (await fetch(pick.assets.sd.href)).arrayBuffer()));

const W = 1100,
  H = 640;
const browser = await chromium.launch({
  // GPU=1: la GPU de la PC (ANGLE sobre D3D11) en vez de swiftshader; CALIDAD=alta|baja fija la calidad.
  args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: W, height: H } });
p.on("pageerror", (e) => console.error(name, e.message));
const url = `http://localhost:${process.env.PUERTO || 5194}/?lat=${plat}&lon=${plon}&rumbo=${heading}${process.env.CALIDAD ? "&calidad=" + process.env.CALIDAD : ""}`;
const game = `${folder}/${name}-juego.jpg`;
// Con varios agentes guardando archivos vite recarga la página: la carga se reintenta (la PC
// cargada pasaba los 30 s del goto) y, como en survey/auto.mjs, la página se marca antes de la
// captura y se repite si después ya no es la misma.
let where = "",
  onRoad = "";
for (let attempt = 0; ; attempt++) {
  try {
    if (!attempt || !(await p.evaluate(() => !!globalThis.__world).catch(() => false)))
      await p.goto(url, { timeout: 180000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords").textContent, undefined, {
      timeout: 200000,
    });
    await p.waitForFunction(() => (globalThis.orthoStats || []).length >= 1, undefined, { timeout: 150000 }).catch(() => {});
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0)?.ortho, undefined, { timeout: 200000 }).catch(() => {});
    // El juego pone el auto en la calle más cercana al punto, que cerca de una esquina suele ser la
    // transversal: la cámara quedaba en la vereda o mirando de costado (bb2c, ro2b). La foto está en
    // (0, 0) del mundo: se elige la calzada a menos de 25 m que mejor sigue el rumbo de la foto, se
    // proyecta el punto sobre el carril de su mano y el auto mira con el rumbo de la foto.
    onRoad = await p.evaluate((deg) => {
      const w = globalThis.__world,
        car = globalThis.__car,
        h = (deg * Math.PI) / 180,
        fx = Math.sin(h),
        fz = -Math.cos(h);
      let best = null;
      for (const t of w.tiles.values())
        for (const r of t.roads || []) {
          if (r.bridge || r.ramp) continue;
          const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
          if (L < 1) continue;
          const ux = (r[2] - r[0]) / L,
            uz = (r[3] - r[1]) / L,
            s = Math.max(0, Math.min(L, -r[0] * ux - r[1] * uz)),
            x = r[0] + ux * s,
            z = r[1] + uz * s,
            d = Math.hypot(x, z);
          if (d > 25) continue;
          const align = Math.abs(fx * ux + fz * uz),
            score = Math.max(0, d - r[4] / 2) + 30 * (1 - align);
          if (!best || score < best.score) best = { r, ux, uz, s, L, score, d, align };
        }
      if (!best) return "sin calzada a 25 m: queda donde la puso el juego";
      const { r, ux, uz, s, L } = best,
        dir = fx * ux + fz * uz < 0 ? -1 : 1,
        lane = r.oneway ? Math.max(0, r[4] / 2 - 1.8) : r[4] / 4,
        t = Math.max(2, Math.min(L - 2, s));
      car.x = r[0] + ux * t - uz * dir * lane;
      car.z = r[1] + uz * t + ux * dir * lane;
      car.h = h;
      for (const k of ["vx", "vz", "v", "speed"]) if (typeof car[k] === "number") car[k] = 0;
      return `${r[5]}${r.name ? " " + r.name : ""} a ${best.d.toFixed(1)} m, ${((Math.acos(Math.min(1, best.align)) * 180) / Math.PI).toFixed(0)}° del rumbo`;
    }, heading);
    await p.waitForTimeout(2500);
    await p.evaluate(() => (globalThis.__captura = 1));
    await p.waitForTimeout(6000);
    await p.keyboard.press("KeyH");
    await p.waitForTimeout(600);
    await p.screenshot({ path: game, timeout: 120000 });
    where = await p.innerText("#place").catch(() => "");
    if (await p.evaluate(() => globalThis.__captura === 1 && !!globalThis.__world).catch(() => false)) break;
    throw new Error("se recargó la página");
  } catch (e) {
    if (attempt >= 4) throw e;
    console.error(name, "otra vez:", e.message.split("\n")[0]);
  }
}
await browser.close();
const script = fileURLToPath(new URL("./comparar.py", import.meta.url));
execFileSync("python", ["-I", script, pano, azimuth, heading, 67, W, H, `${folder}/${name}.jpg`, game]);
console.log(
  name,
  "ok",
  where,
  "foto",
  pick.properties.datetime?.slice(0, 10),
  "a",
  Math.round(dist(pick) * 111000),
  "m",
  `${plat.toFixed(6)},${plon.toFixed(6)} rumbo ${Math.round(heading)}`,
  "· calzada:",
  onRoad,
);
