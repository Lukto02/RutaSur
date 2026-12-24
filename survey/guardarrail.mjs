// El auto propio contra los guardarraíles de las rutas (rutas-detalle.js), por software: de costado (20° y 45°) y contra la punta abatida.
// Dice si lo cruza, cuánto salta y se inclina, y a cuánto sale. La lista de choques tiene que dar igual en todas las calidades.
//   PUERTO=5197 V=60 CALIDAD=baja node survey/guardarrail.mjs nombre,lat,lon ...
import { chromium } from "playwright";
import { gameWait, intentos } from "./juego.mjs";
const V = +(process.env.V || 60) / 3.6,
  N = +(process.env.N || 3),
  b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (const l of process.argv.slice(2)) {
  const [n, lat, lon] = l.split(","),
    p = await b.newPage({ viewport: { width: 320, height: 180 } });
  p.on("pageerror", (e) => console.log("ERROR", e.message));
  await intentos(p, `http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=0&calidad=${process.env.CALIDAD || "muybaja"}`, async () => {
    console.log(n, JSON.stringify(await p.evaluate(() => {
      const w = __world, all = new Set(), c = __car;
      for (const t of w.tiles.values()) for (const d of t.defensas || []) for (const o of d.all) if (o[4] === 0.08) all.add(o);
      // Las puntas: extremos que no comparte ningún otro tramo.
      const G = (globalThis.__G = [...all]), cuenta = new Map(), k = (x, z) => Math.round(x * 5) + "," + Math.round(z * 5);
      for (const o of G) for (const e of [k(o[0], o[1]), k(o[2], o[3])]) cuenta.set(e, (cuenta.get(e) || 0) + 1);
      globalThis.__puntas = G.flatMap((o) => [[o, 0], [o, 2]]).filter(([o, i]) => cuenta.get(k(o[i], o[i + 1])) === 1).map(([o, i]) => ({ x: o[i], z: o[i + 1], hx: o[2 - i], hz: o[3 - i], y: o.y, o }));
      let suma = 0;
      for (const o of G) suma = (suma + Math.round((o[0] + o[1] * 3 + o[2] * 5 + o[3] * 7 + o.y * 11) * 10)) | 0;
      return { tramos: G.length, puntas: __puntas.length, firma: suma };
    })));
    await p.evaluate((t) => (globalThis.__TRAZA = t), !!process.env.TRAZA);
    for (const caso of (process.env.CASOS || "costado20,costado45,punta").split(","))
      for (let j = 0; j < N; j++) {
        const ok = await p.evaluate(([caso, j, V, N]) => {
          const w = __world, c = __car, lista = caso === "punta" ? __puntas : __G.filter((o) => Math.hypot(o[2] - o[0], o[3] - o[1]) > 2.5), de = Math.floor((lista.length * (j + 0.3)) / N);
          for (let q = 0; q < lista.length; q++) {
            const e = lista[(de + q) % lista.length], o = e.o || e, L = Math.hypot(o[2] - o[0], o[3] - o[1]), tx = (o[2] - o[0]) / L, tz = (o[3] - o[1]) / L;
            let X, Z, dx, dz, s = 1;
            const g0 = w.nearest((o[0] + o[2]) / 2, (o[1] + o[3]) / 2, 14, 0);
            if (!g0.seg || !w.tile(o[0], o[1])) continue;
            const r = g0.seg, rl = Math.hypot(r[2] - r[0], r[3] - r[1]);
            // De qué lado está la ruta.
            const t = Math.max(0, Math.min(1, ((o[0] - r[0]) * (r[2] - r[0]) + (o[1] - r[1]) * (r[3] - r[1])) / rl / rl)), cx = r[0] + (r[2] - r[0]) * t, cz = r[1] + (r[3] - r[1]) * t;
            s = (cx - o[0]) * -tz + (cz - o[1]) * tx > 0 ? 1 : -1;
            const nx = -tz * s, nz = tx * s;
            if (caso === "punta") {
              const l = Math.hypot(e.hx - e.x, e.hz - e.z);
              dx = (e.hx - e.x) / l; dz = (e.hz - e.z) / l;
              // Desde la calzada, 9 m antes y 1,3 m hacia adentro, apuntando a la punta: derecho por la banquina, el talud lo corre antes de llegar.
              X = e.x - dx * 9 + nx * 1.3; Z = e.z - dz * 9 + nz * 1.3;
              dx = e.x - X; dz = e.z - Z;
              const M = Math.hypot(dx, dz); dx /= M; dz /= M;
            } else {
              const a = (+caso.slice(7) * Math.PI) / 180;
              dx = tx * Math.cos(a) - nx * Math.sin(a); dz = tz * Math.cos(a) - nz * Math.sin(a);
              X = (o[0] + o[2]) / 2 + nx * 3.6 - tx * 3.6 / Math.tan(a); Z = (o[1] + o[3]) / 2 + nz * 3.6 - tz * 3.6 / Math.tan(a);
            }
            const g = w.nearest(X, Z, 12, 0);
            if (!g.seg || g.d > g.w / 2 + (caso === "punta" ? 3 : -0.5) || Math.abs(w.height(X, Z) + (g.lift || 0) - o.y) > 1 || w.obstacles(X, Z, 2.4, g.lift || 0).length) continue;
            Object.assign(c, { x: X, z: Z, h: Math.atan2(dx, -dz), vx: dx * V, vz: dz * V, yaw: 0, steer: 0, lift: g.lift || 0, rb: null });
            globalThis.__hitLog = [];
            const D = (globalThis.__D = { en: [X, Z].map(Math.round).join(), min: 99, alto: 0, inclina: 0, vmin: 99, y: o.y, punta: e.o && [e.x, e.z] }), t0 = __time, ult = { x: X, z: Z }, lados = new Map();
            const tick = () => {
              // De qué lado de cada tramo va.
              for (const f of __G) {
                const u = f[2] - f[0], v = f[3] - f[1], m = ((c.x - f[0]) * u + (c.z - f[1]) * v) / (u * u + v * v || 1);
                if (m < 0 || m > 1) { lados.delete(f); continue; }
                const l = Math.hypot(u, v), side = ((c.x - f[0]) * -v + (c.z - f[1]) * u) / l;
                if (Math.abs(side) < 5) D.min = Math.min(D.min, Math.abs(side));
                // El centro del auto pasó de un lado al otro del mismo tramo.
                if (Math.abs(side) < 3 && lados.get(f) * side < 0) D.cruza = [c.x, c.z].map(Math.round).join();
                lados.set(f, side);
              }
              const k = w.nearest(c.x, c.z, 12, c.lift || 0), R = c.rb, Q = R?.Q;
              // El primer cuadro todavía tiene la altura del lugar anterior.
              if (R && __time > t0 + 0.1) {
                D.alto = Math.max(D.alto, R.P[1] - w.height(c.x, c.z) - (k.lift || 0));
                if (Q) D.inclina = Math.max(D.inclina, Math.acos(Math.max(-1, Math.min(1, 1 - 2 * (Q[0] * Q[0] + Q[2] * Q[2])))) * 57.3);
              }
              const cerca = Math.min(...__G.map((f) => { const u = f[2] - f[0], v = f[3] - f[1], m = Math.max(0, Math.min(1, ((c.x - f[0]) * u + (c.z - f[1]) * v) / (u * u + v * v || 1))); return Math.hypot(f[0] + u * m - c.x, f[1] + v * m - c.z); }));
              if (globalThis.__TRAZA) (D.traza ||= []).push([c.x, c.z, c.lift || 0, w.height(c.x, c.z), R?.P[1] ?? 0, cerca, k.lift || 0, w.obstacles(c.x, c.z, 3, c.lift || 0).filter((f) => f[4] === 0.08).length].map((v) => v.toFixed(2)).join(" "));
              D.vmin = Math.min(D.vmin, Math.hypot(c.vx, c.vz));
              if (__time < t0 + 2.5) requestAnimationFrame(tick);
              else (D.fin = Math.hypot(c.vx, c.vz)), (D.lejos = Math.hypot(c.x - ult.x, c.z - ult.z));
            };
            tick();
            return true;
          }
          return false;
        }, [caso, j, V, N]);
        if (!ok) { console.log("  ", caso, "sin lugar"); continue; }
        await gameWait(p, 2.7);
        const d = await p.evaluate(() => ({ ...__D, golpe: Math.max(0, ...__hitLog.map((g) => g.v || 0)), contra: __hitLog.filter((g) => g.v > 13).slice(0, 2).map((g) => { const c = __D.en.split(',').map(Number); return { ...g, cerca: __world.obstacles(__car.x, __car.z, 3.5, __car.lift || 0).map((o) => o.slice(0, 5).map((v) => +v.toFixed(1)).join(' ') + ' y' + (o.y ?? '-')) }; }) }));
        console.log("  ", caso, d.en, d.cruza ? "LO CRUZA" : "no lo cruza", JSON.stringify({ ...d, traza: undefined }, (k, v) => (typeof v === "number" ? +v.toFixed(2) : v)));
        // x z lift suelo alto-del-auto distancia-al-riel lift-de-la-ruta choques-a-mano
        if (d.traza) console.log("      " + d.traza.join("\n      "));
      }
  });
  await p.close();
}
await b.close();
