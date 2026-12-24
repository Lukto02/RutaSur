// Andando por una calle de tierra con la cámara de atrás: la estela, la sombra en cuadros seguidos y los errores de los sombreadores.
//    GPU=1 node survey/estela.mjs carpeta lat lon rumbo [segundos]
import "./turno-gpu.mjs";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
const [dir, lat, lon, rumbo, seg = 7] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 900, height: 520 } });
p.on("pageerror", (e) => console.log("ERROR", e.message));
p.on("console", (m) => /shader|WebGL|ERROR/i.test(m.text()) && m.type() === "error" && console.log("consola", m.text().slice(0, 900)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&hora=${process.env.HORA || 16}`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__ownModel, undefined, { timeout: 150000 });
await p.waitForTimeout(9000);
await p.screenshot({ path: `${dir}/capo.jpg`, quality: 90, type: "jpeg" });
for (let i = 0; i < 3; i++) { await p.keyboard.press("KeyC"); await p.waitForTimeout(150); }
// Maneja por el camino con el volante a toques (VOLANTE=0: sin tocarlo) y anota por dónde va.
await p.evaluate((volante) => {
  const log = (globalThis.__log = []), tecla = (code, on) => dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code, bubbles: true }));
  const t0 = performance.now(); let izq = false, der = false, sig = null;
  tecla("KeyW", true);
  globalThis.__fin = setInterval(() => {
    const c = __car, v = Math.hypot(c.vx, c.vz), q = __world.nearest(c.x, c.z, 25, c.lift || 0);
    let err = 0, lado = 0;
    if (q.seg) {
      const [x, z, u, w] = q.seg, L = Math.hypot(u - x, w - z); let dx = (u - x) / L, dz = (w - z) / L;
      if (dx * Math.sin(c.h) - dz * Math.cos(c.h) < 0) { dx = -dx; dz = -dz; }
      const mira = 6 + v * 0.7, n = __world.nearest(q.x + dx * mira, q.z + dz * mira, 25, c.lift || 0);
      const gx = (n.seg ? n.x : q.x + dx * mira) - dz * 1.2, gz = (n.seg ? n.z : q.z + dz * mira) + dx * 1.2;
      const e = Math.atan2(gx - c.x, -(gz - c.z)) - c.h; err = Math.atan2(Math.sin(e), Math.cos(e));
      lado = (c.x - q.x) * -dz + (c.z - q.z) * dx;
    }
    if (volante) { const a = err < -0.035, d = err > 0.035; if (a !== izq) tecla("KeyA", (izq = a)); if (d !== der) tecla("KeyD", (der = d)); }
    log.push([((performance.now() - t0) / 1000).toFixed(1), (v * 3.6).toFixed(0), "lado " + lado.toFixed(1), "err " + (err * 57.3).toFixed(0), "yaw " + (c.yaw ?? 0).toFixed(2), "y " + (c.rb?.P?.[1] ?? 0).toFixed(2), String(c.surface).split(",")[0]].join(" "));
  }, 60);
}, process.env.VOLANTE !== "0");
await p.waitForTimeout(seg * 1000);
// ¿En cuántos cuadros se redibuja la sombra? (render de shadowMap con algo para hacer), y cuánto dura el cuadro.
console.log(await p.evaluate(async () => {
  const sm = __renderer.shadowMap, o = sm.render; let n = 0, f = 0; const ts = [];
  sm.render = function (l, sc, c) { if (sm.autoUpdate || sm.needsUpdate) n++; return o.call(this, l, sc, c); };
  let t = performance.now();
  while (f < 90) { await new Promise((r) => requestAnimationFrame(r)); const u = performance.now(); ts.push(u - t); t = u; f++; }
  sm.render = o; ts.sort((a, b) => a - b);
  return `sombra en ${n} de ${f} cuadros; cuadro mediano ${ts[45].toFixed(0)} ms, p95 ${ts[85].toFixed(0)}`;
}));
for (let i = 0; i < 4; i++) await p.screenshot({ path: `${dir}/anda-${i}.jpg`, quality: 90, type: "jpeg" });
if (process.env.LOG) console.log((await p.evaluate(() => __log)).filter((_, i) => i % 5 === 0).join("\n"));
console.log(await p.evaluate(() => "km/h " + (Math.hypot(__car.vx, __car.vz) * 3.6).toFixed(0) + " piso " + __car.surface + " pozos " + [...__world.tiles.values()].reduce((s, t) => s + (t.pozos?.size || 0), 0) + " lomas " + JSON.stringify([...__world.tiles.values()].flatMap((t) => t.bumps || []).reduce((o, b) => ((o[b.tipo || "loma"] = (o[b.tipo || "loma"] || 0) + 1), o), {}))));
await b.close();
