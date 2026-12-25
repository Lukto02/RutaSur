// Un viaje seguido por la calle, sin saltos: ¿la memoria se estabiliza o crece con los kilómetros? ¿Dónde están los tirones?
//   GPU=1 PUERTO=5197 [RAIZ=...] [CALIDAD=alta] [VEL=120] [KM=10] node survey/viaje-largo.mjs lat,lon [salida.json]
// El auto va por la calle más cercana, a VEL. Cada kilómetro: memoria después de juntar basura, teselas, geometrías y texturas vivas, y los
// cuadros de ese kilómetro (medio, p95, peor, cuántos de más de 100 ms y cuántos de esos con una tesela llegando). El kilómetro 0 es el arranque.
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const [lugar, salida] = process.argv.slice(2), [lat, lon] = lugar.split(","), { PUERTO = 5197, RAIZ = "/", CALIDAD = "alta", VEL = 120, KM = 10, EXTRA = "" } = process.env;
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-precise-memory-info", "--js-flags=--expose-gc"] }), p = await b.newPage({ viewport: { width: 1100, height: 620 } });
const errores = new Set();
p.on("pageerror", (e) => errores.add(e.message));
p.on("console", (m) => (/CONTEXT_LOST|Shader Error|out of memory/i.test(m.text()) ? errores.add(m.text().slice(0, 200)) : 0));
p.on("crash", () => (console.log("SE CAYÓ LA PESTAÑA"), process.exit(1)));
await p.goto(`http://localhost:${PUERTO}${RAIZ}?lat=${lat}&lon=${lon}&calidad=${CALIDAD}&hora=14&policia=0${EXTRA}`, { waitUntil: "commit", timeout: 90000 });
await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && globalThis.__car && document.querySelector("#coords")?.textContent, undefined, { timeout: 280000, polling: 300 });
await p.waitForTimeout(8000);
await p.evaluate((vel) => {
  const V = (globalThis.__viaje = { km: 0, cuadros: [], tirones: [], espera: 0, media: 0 }), c = __car;
  let antes = 0, { x, z, h } = c, giro = 0;
  const anda = (t) => {
    const W = __world, ms = t - antes;
    if (antes && !V.pausa) {
      V.cuadros.push(ms);
      if (ms > 100) V.tirones.push([+V.km.toFixed(2), Math.round(ms), W.pending.size]);
      const m = (vel / 3.6) * Math.min(ms, 250) / 1000, n = Math.max(1, Math.ceil(m / 0.5));
      for (let k = 0; k < n; k++) {
        const q = W.nearest(x + Math.sin(h) * 15, z - Math.cos(h) * 15, 40);
        if (q?.seg) { const d = Math.atan2(q.x - x, -(q.z - z)) - h; h += Math.atan2(Math.sin(d), Math.cos(d)) * 0.05; }
        const nx = x + (Math.sin(h) * m) / n, nz = z - (Math.cos(h) * m) / n;
        // La tesela que falta se espera, como en el juego; si no está viniendo, la calle se terminó: media vuelta.
        if (!W.tile(nx, nz)) { if (W.loadingAt(nx, nz)) { V.espera += ms; break; } h += Math.PI; V.media++; break; }
        (x = nx), (z = nz), (V.km += m / n / 1000);
      }
      Object.assign(c, { x, z, h, vx: (Math.sin(h) * vel) / 3.6, vz: (-Math.cos(h) * vel) / 3.6, yaw: 0, steer: 0 });
    }
    antes = V.pausa ? 0 : t;
    requestAnimationFrame(anda);
  };
  requestAnimationFrame(anda);
}, +VEL);
const filas = [];
for (let km = 0; km <= +KM; km++) {
  const ok = await p.waitForFunction((k) => __viaje.km >= k, km, { timeout: 300000, polling: 200 }).then(() => 1, () => 0);
  const f = await p.evaluate(async () => {
    const V = __viaje, pct = (a, q) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))] : 0);
    V.pausa = true;
    await new Promise((s) => setTimeout(s, 300));
    globalThis.gc?.(), await new Promise((s) => setTimeout(s, 200)), globalThis.gc?.();
    const s = await import("/src/graficos/soltar.js").catch(() => 0), W = __world, i = __renderer.info, C = V.cuadros;
    const r = { km: +V.km.toFixed(1), js: Math.round(performance.memory.usedJSHeapSize / 1048576), geometrias: i.memory.geometries, texturas: i.memory.textures, programas: i.programs.length, teselas: W.tiles.size, medio: C.length ? Math.round((C.reduce((a, v) => a + v, 0) / C.length) * 10) / 10 : 0, p95: Math.round(pct(C, 0.95)), peor: Math.round(pct(C, 1)), "más de 100": V.tirones.length, "con tesela": V.tirones.filter((t) => t[2]).length, espera: Math.round(V.espera / 100) / 10, "vueltas": V.media };
    r.tirones = V.tirones;
    V.cuadros = [], V.tirones = [], V.espera = 0;
    V.pausa = false;
    return r;
  });
  filas.push(f);
  console.log(Object.entries(f).filter(([k]) => k !== "tirones").map(([k, v]) => `${k} ${v}`).join(" · "));
  if (!ok) { console.log("no avanzó en cinco minutos"); break; }
}
console.log(errores.size ? "errores: " + [...errores].join("\n") : "sin errores");
if (salida) writeFileSync(salida, JSON.stringify(filas));
await b.close();
process.exit();
