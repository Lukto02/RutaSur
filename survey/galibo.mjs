// Espacio libre en cada cruce de un puente con otra calle: node survey/galibo.mjs nombre,lat,lon ...   (PUERTO=5245: la copia de antes)
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(process.argv.slice(2).map(async (a) => {
  const [n, lat, lon] = a.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit", timeout: 60000 });
    await p.waitForFunction(() => globalThis.__world && __world.tile(0, 0), undefined, { timeout: 100000 });
    console.log(n, await p.evaluate(async () => {
      const { rise } = await import("/src/calles/rasante.js"), t = __world.tile(0, 0), R = t.roads.filter((r) => !r.tunnel), P = R.filter((r) => r.bridge && !r.level), v = [], mal = [];
      let alto = 0;
      for (const r of P) {
        alto = Math.max(alto, rise(r, 0));
        for (const o of R) {
          if (o === r || (o.bridge || 0) > r.bridge || (o.bridge === r.bridge && R.indexOf(o) < R.indexOf(r))) continue;
          const ux = r[2] - r[0], uz = r[3] - r[1], vx = o[2] - o[0], vz = o[3] - o[1], D = ux * vz - uz * vx;
          if (Math.abs(D) < 1e-6) continue;
          const f = ((o[0] - r[0]) * vz - (o[1] - r[1]) * vx) / D, g = ((o[0] - r[0]) * uz - (o[1] - r[1]) * ux) / D;
          if (f < 0.002 || f > 0.998 || g < 0.002 || g > 0.998) continue;
          const x = r[0] + ux * f, z = r[1] + uz * f, d = rise(r, f * Math.hypot(ux, uz)) - rise(o, g * Math.hypot(vx, vz));
          v.push(Math.abs(d));
          if (Math.abs(d) < 4.6) mal.push(`${Math.abs(d).toFixed(1)} m ${r[5]}${r.ramp ? " rama" : ""} piso ${r.bridge} sobre ${o[5]}${o.ramp ? " rama" : ""} ${o.bridge ? "piso " + o.bridge : ""} en ${__world.ll(x, z).map((q) => q.toFixed(5))}`);
        }
      }
      return `puentes ${P.length} cruces ${v.length} punta más alta ${alto.toFixed(1)} pisos ${[1, 2, 3].map((k) => P.filter((r) => r.bridge === k).length)} bajos ${mal.length}\n   ` + mal.slice(0, 8).join("\n   ");
    }));
  } catch (e) { console.log(n, e.message.slice(0, 160)); }
}));
await b.close(); process.exit();
