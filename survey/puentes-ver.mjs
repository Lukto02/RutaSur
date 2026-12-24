// Varios lugares seguidos: otro "lat,lon" abre el siguiente.
// Fotos de un puente desde donde se quiera (la orilla, el agua, el tablero), con la cámara puesta a mano.
//   GPU=1 PUERTO=5197 node survey/puentes-ver.mjs carpeta "lat,lon[,hora]" nombre,desde,dist,alto,mira[,fov] ...
// desde: rumbo (grados) desde el punto hacia la cámara, o l90 = contado desde el eje del puente más cercano; dist: a cuántos m; alto y mira: altura (m) de la cámara y de lo que mira,
// sobre el agua (o el suelo) del punto; con "t" adelante (t2), sobre la calzada más cercana a cada uno.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [dir, ...resto] = process.argv.slice(2), lugares = [];
for (const a of resto) /^-\d/.test(a) ? lugares.push([a.split(","), []]) : lugares.at(-1)[1].push(a);
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1100, height: 640 } }), vistos = new Set();
p.on("pageerror", (e) => vistos.has(e.message) || (vistos.add(e.message), console.log("ERROR", e.stack.slice(0, 400))));
for (const [[lat, lon, hora = 14], tomas] of lugares) {
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=${process.env.CALIDAD || "alta"}&hora=${hora}&policia=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world && !__world.pending.size, undefined, { timeout: 100000 }).catch(() => console.log("sin terminar de cargar"));
await p.keyboard.press("KeyH");
await p.waitForTimeout(6000);
await p.waitForFunction(() => { const v = globalThis.__hitos; return !v || (!v.armando && ![...v.vivos.values()].some((q) => q.cargando)); }, undefined, { timeout: 30000 }).catch(() => {});
for (const t of tomas) {
  const [n, ...q] = t.split(","), k = await p.evaluate(([lat, lon, desde, dist, alto, mira, fov = 55]) => {
    const eje = (x, z) => { let m = 1e9, h = 0; for (const T of __world.tiles.values()) for (const r of T.roads) if (r.base) { const d = Math.hypot((r[0] + r[2]) / 2 - x, (r[1] + r[3]) / 2 - z) - Math.hypot(r[2] - r[0], r[3] - r[1]) / 2; if (d < m) (m = d), (h = Math.atan2(r[2] - r[0], r[1] - r[3])); } return h; };
    const l0 = __world.ll(0, 0), K = 111319.5, W = __world, x = (lon - l0[1]) * K * Math.cos((lat * Math.PI) / 180), z = -(lat - l0[0]) * K, a = desde[0] === "l" ? eje(x, z) + (desde.slice(1) * Math.PI) / 180 : (desde * Math.PI) / 180,
      cx = x + Math.sin(a) * dist, cz = z - Math.cos(a) * dist, base = W.aguaEn(x, z)?.nivel ?? W.height(x, z), c = __camera,
      Y = (s, px, pz) => { if (s[0] !== "t") return base + +s; let y = -1e9; for (const T of W.tiles.values()) for (const r of T.roads) { const L = Math.hypot(r[2] - r[0], r[3] - r[1]), f = Math.max(0, Math.min(1, ((px - r[0]) * (r[2] - r[0]) + (pz - r[1]) * (r[3] - r[1])) / L / L)), d = Math.hypot(r[0] + f * (r[2] - r[0]) - px, r[1] + f * (r[3] - r[1]) - pz); if (d < r[4] / 2 + 1 && r.base) y = Math.max(y, r.base[0] + f * (r.base[1] - r.base[0]) + r.start + f * (r.end - r.start)); } return (y < -1e8 ? base : y) + +s.slice(1); };
    globalThis.__toma = () => { c.position.set(cx, Y(alto, cx, cz), cz); c.up.set(0, 1, 0); c.fov = +fov; c.near = 0.3; c.lookAt(x, Y(mira, x, z), z); c.updateProjectionMatrix(); c.updateMatrixWorld(true); W.cull(cx, cz, 1500); __hitos.t = 0; __hitos.update(1, W, c); __draw(); };
    __toma(); return new Promise((ok) => setTimeout(() => { __toma(); ok(document.querySelector("canvas#game, canvas").toDataURL("image/jpeg", 0.9)); }, 600));
  }, [+lat, +lon, ...q]);
  fs.writeFileSync(`${dir}/${n}.jpg`, Buffer.from(k.split(",")[1], "base64")); console.log(n, "ok");
}
}
await b.close();
