// ¿Hay algo sólido metido en un carril? Recorre todos los carriles de la red del tránsito alrededor de cada punto, cada 2 m, y
// lista lo que quede a menos de 0,85 m del centro (medio auto), sin contar autos y motos estacionados (radios 0,88, 0,62 y 0,35). Por software: no usa la placa ni la fila.
//    PUERTO=5197 node survey/carriles.mjs nombre,lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
await Promise.all(process.argv.slice(2).map(async (a) => {
  const [n, lat, lon] = a.split(","),
    p = await b.newPage({ viewport: { width: 320, height: 180 } });
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}${process.env.RAIZ || "/"}?lat=${lat}&lon=${lon}&calidad=baja&hora=14`, { waitUntil: "commit", timeout: 60000 });
    await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__police?.city?.graph?.edges, undefined, { timeout: 100000 });
    await p.waitForTimeout(3000);
    const r = await p.evaluate(() => {
      const W = __world, G = __police.city.graph, out = new Map(), E = [...(G.edges.values?.() ?? G.edges)];
      let m = 0;
      const dist = (x, z, [ax, az, bx, bz]) => { const u = bx - ax, v = bz - az, L = u * u + v * v, t = L ? Math.max(0, Math.min(1, ((x - ax) * u + (z - az) * v) / L)) : 0; return Math.hypot(ax + u * t - x, az + v * t - z); };
      for (const e of E) {
        if (Math.hypot((e.ax + e.bx) / 2, (e.az + e.bz) / 2) > 700) continue;
        for (const dir of e.oneway ? [1] : [1, -1])
          for (let k = 0; k < e.lanes; k++) {
            const lw = e.w / (e.oneway ? 1 : 2) / e.lanes, off = e.w / 2 - (k + 0.5) * lw, ux = e.ux * dir, uz = e.uz * dir, x0 = dir > 0 ? e.ax : e.bx, z0 = dir > 0 ? e.az : e.bz;
            for (let t = 1; t < e.len; t += 2) {
              const x = x0 + ux * t - uz * off, z = z0 + uz * t + ux * off;
              m += 2;
              for (const o of W.obstacles(x, z, 2, e.seg?.bridge ? 1 : 0)) if (!o.peaje && ![0.88, 0.35, 0.62].includes(+(o[4] || 0).toFixed(2)) && dist(x, z, o) - (o[4] || 0) < 0.85) {
                const c = Math.round(x / 12) + "," + Math.round(z / 12), q = out.get(c) || { ll: W.ll(x, z).map((v) => +v.toFixed(6)), x: Math.round(x), z: Math.round(z), via: e.kind, puente: !!e.seg?.bridge, carril: k, n: 0, r: +(o[4] || 0).toFixed(2), largo: +Math.hypot(o[2] - o[0], o[3] - o[1]).toFixed(1) };
                q.n++;
                out.set(c, q);
                break;
              }
            }
          }
      }
      // En los peajes cada auto va por el camino de su vía (peaje.js), entrando y saliendo por el carril que le toca.
      for (const T of W.tolls()) for (const l of T.lanes) for (let g = 0; g < T.carriles; g++) if (T.grupo(l.back, g).includes(l))
        for (let a = -T.A; a <= T.A; a += 2) {
          const [x, z] = T.punto(a * l.back, T.camino(l, a, T.carril(g)) * l.back);
          m += 2;
          for (const o of W.obstacles(x, z, 2)) if (![0.88, 0.35, 0.62].includes(+(o[4] || 0).toFixed(2)) && dist(x, z, o) - (o[4] || 0) < 1.05) {
            out.set("peaje" + Math.round(x / 6) + "," + Math.round(z / 6), { ll: W.ll(x, z).map((v) => +v.toFixed(6)), via: "peaje " + T.name, a, off: +l.off.toFixed(1), r: +(o[4] || 0).toFixed(2), peaje: !!o.peaje });
            break;
          }
        }
      return { km: +(m / 1000).toFixed(1), malos: [...out.values()] };
    });
    console.log(n, r.km + " km de carril,", r.malos.length, "lugares con algo encima");
    for (const q of r.malos.slice(0, 14)) console.log("   ", JSON.stringify(q));
  } catch (e) {
    console.log(n, "FALLÓ", e.message.split("\n")[0]);
  }
  await p.close();
}));
await b.close();
