// Una persecución en pantalla, de principio a fin, en una hoja de capturas: maneja solo (conductor.mjs), lo empiezan a seguir, corre, y al
// final afloja y se deja agarrar.
//   GPU=1 PUERTO=5197 node survey/persecucion-pantalla.mjs lat,lon,rumbo [km/h=125] [segundos=100]
//   CARPETA= dónde deja las capturas; CADA=6 s entre capturas; NIVEL=1 al empezar; AUTO=gol
//   MOVILES=1: en vez de correr, para al costado y pone los tres móviles adelante (moviles.js), con las luces prendidas
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
import sharp from "sharp";
import { conductor } from "./conductor.mjs";
const [lat, lon, rumbo] = (process.argv[2] || "-37.58348,-58.72459,95").split(","),
  kmh = +process.argv[3] || 125,
  secs = +process.argv[4] || 100,
  cada = +(process.env.CADA || 6),
  dir = process.env.CARPETA || "survey/cache/persecucion";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }),
  p = await browser.newPage({ viewport: { width: 960, height: 540 } });
p.on("pageerror", (e) => console.log("ERROR", e.stack.split("\n").slice(0, 4).join(" | ")));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=${process.env.CALIDAD || "media"}&clima=despejado&policia=1&vida=1&hora=${process.env.HORA || 14}`);
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__police?.city?.graph?.edges, undefined, { timeout: 120000 });
await p.waitForTimeout(9000);
const fotos = [],
  foto = async (n) => {
    const f = `${dir}/${String(fotos.length).padStart(2, "0")}-${n}.jpg`;
    await p.screenshot({ path: f, type: "jpeg", quality: 88 });
    fotos.push(f);
  };
if (process.env.MOVILES) {
  console.log(await p.evaluate(async () => {
    const { MOVILES, FUERZAS } = await import("/src/policia/moviles.js"), c = __car, s = Math.sin(c.h), k = -Math.cos(c.h), q = __police.city, r = [...q.graph.near(c.x, c.z, 60)][0], out = [];
    for (const [i, m] of Object.keys(MOVILES).entries()) {
      const v = q.spawn({ e: r, dir: 1, lane: 0, t0: 0, t1: r.len }, 5, { x: c.x, z: c.z, fx: s, fz: k }, MOVILES[m].kind, { movil: m, quien: Object.keys(FUERZAS)[i] });
      const f = 11, l = (i - 1) * 3.4;
      Object.assign(v, { x: c.x + s * f - k * l, z: c.z + k * f + s * l, h: c.h + (i - 1) * 0.5 + 0.5, v: 0, vx: 0, vz: 0, state: "chase", hunt: true, blocking: true, post: true });
      out.push([m, v.slot?.L, v.slot?.W, v.m]);
    }
    return JSON.stringify(out);
  }));
  for (let i = 0; i < 3; i++) (await p.waitForTimeout(700)), await foto("moviles");
} else {
  const c = conductor(p);
  // La cámara de atrás: en la del capó, la X no mira para atrás.
  for (let i = 0; i < 3; i++) await p.keyboard.press("KeyC");
  await c.manejar(kmh * 0.8, 9000);
  await p.evaluate((n) => {
    globalThis.__registro = [];
    const say = __police.say.bind(__police);
    __police.say = (t, d) => (__registro.push([+__police.time.toFixed(1), t, d?.texto || d?.why || ""]), say(t, d));
    // Uno que venía atrás, a 60 m, y te vio pasar.
    const c = __car, s = Math.sin(c.h), k = -Math.cos(c.h), g = __police.city.graph, e = [...g.near(c.x - s * 60, c.z - k * 60, 12)].sort((a, b) => Math.abs(b.ux * s + b.uz * k) - Math.abs(a.ux * s + a.uz * k))[0],
      dir = e.oneway || (e.ux * s + e.uz * k > 0 ? 1 : -1), t = (c.x - s * 60 - e.ax) * e.ux + (c.z - k * 60 - e.az) * e.uz, q = __police.city.spawnCop({ e, dir, lane: 0, t0: 0, t1: e.len }, Math.max(2, Math.min(e.len - 2, dir > 0 ? t : e.len - t)));
    __police.offence("velocidad", n);
    if (q) Object.assign(q, { v: Math.hypot(c.vx, c.vz), vx: c.vx, vz: c.vz }), __police.engage(q);
  }, +(process.env.NIVEL || 1));
  const t0 = Date.now();
  let ultima = -99, tiempos = [];
  await p.evaluate(() => { let a = performance.now(); globalThis.__cuadros = []; const f = (t) => (__cuadros.push(t - a), (a = t), requestAnimationFrame(f)); requestAnimationFrame(f); });
  await c.manejar(() => (Date.now() - t0 > secs * 750 ? 0.01 : kmh), secs * 1000, () => __police.held > 0 || (__police.time > 20 && !__police.level), async (v) => {
    const t = (Date.now() - t0) / 1000;
    if (t - ultima < cada) return;
    ultima = t;
    const e = await p.evaluate(() => ({ nivel: __police.level, ve: __police.seen, fase: __police.fase, moviles: __police.active.map((q) => `${q.movil}${q.blocking ? " corte" : ""}${q.maniobra ? " " + q.maniobra.tipo : ""} ${Math.round(Math.hypot(q.x - __car.x, q.z - __car.z))} m ${Math.round(q.v * 3.6)}`), corte: !!__police.corte }));
    tiempos.push(t);
    console.log(t.toFixed(0) + " s", v.toFixed(0) + " km/h", JSON.stringify(e));
    // Si el más cercano viene atrás, mira para atrás (X); una de cada tres, y con un corte puesto, adelante.
    const atras = !e.corte && tiempos.length % 3 && (await p.evaluate(() => { const c = __car, q = __police.active.filter((q) => !q.blocking).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0]; return !!q && (q.x - c.x) * Math.sin(c.h) - (q.z - c.z) * Math.cos(c.h) < 0; }));
    if (atras) await p.keyboard.down("KeyX"), await p.waitForTimeout(350);
    await foto(`${t.toFixed(0)}s`);
    if (atras) await p.keyboard.up("KeyX");
  });
  await p.waitForTimeout(400);
  await foto("fin");
  console.log(await p.evaluate(() => { const q = __cuadros.slice(30).sort((a, b) => a - b); return "cuadro ms: mediana " + q[q.length >> 1].toFixed(1) + ", p95 " + q[Math.floor(q.length * 0.95)].toFixed(1) + ", p99 " + q[Math.floor(q.length * 0.99)].toFixed(1); }));
  for (const r of await p.evaluate(() => __registro)) console.log(r.join(" · "));
}
await browser.close();
// La hoja.
const W = 640, H = 360, col = Math.min(4, fotos.length), filas = Math.ceil(fotos.length / col);
await sharp({ create: { width: W * col, height: H * filas, channels: 3, background: "#111" } })
  .composite(await Promise.all(fotos.map(async (f, i) => ({ input: await sharp(f).resize(W, H).toBuffer(), left: (i % col) * W, top: Math.floor(i / col) * H }))))
  .jpeg({ quality: 86 })
  .toFile(`${dir}/hoja.jpg`);
console.log(`${dir}/hoja.jpg`);
process.exit();
