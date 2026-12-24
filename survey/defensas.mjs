// Defensas que chocan (defensas.js), en el juego:
//   1. cada una tiene algo dibujado en su lugar (rayos de 40 cm a 1 m de alto, de los dos lados);
//   2. ninguna pisa el centro de un carril (un auto de 1,8 m por el medio del carril no la toca);
//   3. el auto propio, tirado contra ella a 100 km/h y 20°, no la cruza (hasta `n` por clase y lugar).
//   GPU=1 PUERTO=5197 node survey/defensas.mjs [n=3] nombre,lat,lon ...     (SOLO=1: sin la parte 3)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { gameWait, intentos } from "./juego.mjs";

const args = process.argv.slice(2),
  n = +args.find((a) => !a.includes(",")) || 3;
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
try {
  for (const lugar of args.filter((a) => a.includes(","))) {
    const [name, lat, lon] = lugar.split(","),
      p = await browser.newPage({ viewport: { width: 480, height: 300 } });
    p.on("pageerror", (e) => console.error("ERR", e.message));
    try {
      await intentos(p, `http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=0&calidad=baja`, async () => {
        await p.waitForFunction(() => globalThis.__world.tile(0, 0)?.ortho, undefined, { timeout: 25000 }).catch(() => console.log("(sin ortofoto)"));
        await gameWait(p, 2);
        const est = await p.evaluate(() => {
          const w = globalThis.__world,
            clase = (r) => ({ 0.08: "metálica", 0.22: "New Jersey", 0.24: "metálica doble", 0.125: "muro", 0.15: "puente" })[r] || "empalme",
            all = new Set(),
            c = globalThis.__car;
          for (const t of w.tiles.values()) for (const d of t.defensas || []) for (const l of d.cells.values()) for (const o of l) if (Math.hypot(o[0] - c.x, o[1] - c.z) < 700) all.add(o);
          const V = globalThis.__camera.position.constructor,
            ray = new globalThis.__Raycaster(),
            meshes = [];
          for (const t of w.tiles.values()) t.group.traverse((o) => o.isMesh && !o.isInstancedMesh && (o.geometry.boundingSphere || o.geometry.computeBoundingSphere(), meshes.push(o)));
          const out = {};
          for (const o of all) {
            const k = (out[clase(o[4])] ||= { total: 0, sinDibujo: 0, ej: [] });
            k.total++;
            if (k.total % 5) continue; // una de cada cinco alcanza
            const L = Math.hypot(o[2] - o[0], o[3] - o[1]) || 1,
              nx = -(o[3] - o[1]) / L,
              nz = (o[2] - o[0]) / L,
              X = o[0] * 0.55 + o[2] * 0.45,
              Z = o[1] * 0.55 + o[3] * 0.45;
            k.miradas = (k.miradas || 0) + 1;
            // La viga mide 30 cm y sigue al suelo dibujado: se mira a varias alturas.
            const ok = [0.7, 0.55, 0.85, 0.4, 1].some((y) => [1, -1].some((s) => {
              ray.set(new V(X - nx * s, o.y + y, Z - nz * s), new V(nx * s, 0, nz * s));
              ray.near = 0;
              ray.far = 2;
              return ray.intersectObjects(meshes.filter((m) => m.geometry.boundingSphere.center.distanceTo(new V(X, o.y, Z)) < m.geometry.boundingSphere.radius + 2), false).some((h) => Math.abs(h.distance - 1) < 0.45);
            }));
            if (!ok && ++k.sinDibujo && k.ej.length < 3) k.ej.push([X.toFixed(0), Z.toFixed(0)].join());
          }
          // Carriles: cada 3 m, el centro de cada uno.
          const carril = new Map();
          let puntos = 0;
          for (const t of w.tiles.values())
            for (const r of t.roads) {
              if (r[5] === "track" || r[5] === "path") continue;
              const L = Math.hypot(r[2] - r[0], r[3] - r[1]),
                ux = (r[2] - r[0]) / L,
                uz = (r[3] - r[1]) / L,
                m = Math.max(1, r.laneCount || Math.round(r[4] / 3.6));
              for (let q = 1.5; q < L; q += 3)
                for (let i = 0; i < m; i++) {
                  const f = -r[4] / 2 + (r[4] * (i + 0.5)) / m,
                    x = r[0] + ux * q - uz * f,
                    z = r[1] + uz * q + ux * f;
                  if (Math.hypot(x - c.x, z - c.z) > 700) continue;
                  const g = w.nearest(x, z, 12, undefined);
                  if (g.seg !== r) continue;
                  puntos++;
                  const near = w.obstacles(x, z, 1, g.lift || 0).filter((o) => o.y !== undefined);
                  for (const o of near) {
                    const a = o[2] - o[0],
                      b = o[3] - o[1],
                      k = Math.max(0, Math.min(1, ((x - o[0]) * a + (z - o[1]) * b) / (a * a + b * b || 1))),
                      d = Math.hypot(o[0] + a * k - x, o[1] + b * k - z) - o[4];
                    if (d < 0.9) carril.set(o, `${clase(o[4])} (${x.toFixed(0)}, ${z.toFixed(0)}) ${r[5]}${r.ramp ? " rama" : ""} a ${d.toFixed(2)} m, ancho ${r[4].toFixed(1)}`);
                  }
                }
            }
          globalThis.__defensas = [...all];
          return { clases: out, puntos, carril: [...carril.values()] };
        });
        console.log(`\n== ${name}`);
        for (const [k, v] of Object.entries(est.clases)) console.log(`  ${k.padEnd(15)} ${v.total}, miradas ${v.miradas || 0}, sin dibujo ${v.sinDibujo} ${v.ej.join(" ")}`);
        console.log(`  ${est.puntos} puntos de carril, ${est.carril.length} defensas en el paso`);
        for (const c of est.carril.slice(0, +process.env.DETALLE || 6)) console.log("    " + c);
        if (process.env.SOLO) return;
        const res = {};
        for (const r of [0.08, 0.22, 0.24, 0.125, 0.15])
          for (let k = 0; k < n; k++) {
            const ok = await p.evaluate(([r, k, n]) => {
              const w = globalThis.__world,
                me = globalThis.__car,
                // Que siga derecho por los dos lados: con las vecinas, 12 m.
                list = globalThis.__defensas.filter((o) => o[4] === r && Math.hypot(o[2] - o[0], o[3] - o[1]) > 5 && w.tile(o[0], o[1]));
              for (let j = Math.floor((list.length * k) / n); j < Math.floor((list.length * (k + 1)) / n); j++) {
                const o = list[j],
                  L = Math.hypot(o[2] - o[0], o[3] - o[1]),
                  tx = (o[2] - o[0]) / L,
                  tz = (o[3] - o[1]) / L;
                for (const s of [1, -1]) {
                  const nx = -tz * s,
                    nz = tx * s,
                    X = o[0] * 0.8 + o[2] * 0.2 + nx * 2.6 - tx * 4,
                    Z = o[1] * 0.8 + o[3] * 0.2 + nz * 2.6 - tz * 4,
                    g = w.nearest(X, Z, 12, Math.max(0, o.y - w.height(X, Z)));
                  if (!g.seg || g.d > g.w / 2 - 1 || Math.abs(w.height(X, Z) + (g.lift || 0) - o.y) > 0.6) continue;
                  const h = Math.atan2(tx, -tz) , a = 20 / 57.3,
                    vx = tx * Math.cos(a) - nx * Math.sin(a),
                    vz = tz * Math.cos(a) - nz * Math.sin(a);
                  Object.assign(me, { x: X, z: Z, h: Math.atan2(vx, -vz), vx: vx * 27.8, vz: vz * 27.8, yaw: 0, lift: g.lift || 0, rb: null });
                  globalThis.__hitLog = [];
                  globalThis.__d = { min: 9, lift: g.lift || 0, at: [X, Z].map(Math.round).join() };
                  const t0 = globalThis.__time;
                  const tick = () => {
                    const q = (me.x - o[0]) * tx + (me.z - o[1]) * tz;
                    const k = w.nearest(me.x, me.z, 12, me.lift || 0);
                    (globalThis.__d.traza ||= []).push([me.x, me.z, me.lift || 0, w.height(me.x, me.z), Math.hypot(me.vx, me.vz), k.d, (k.w || 0) / 2].map((v) => +v.toFixed(2)).join(" ") + " " + (k.kind || "nada"));
                    if (q > -1 && q < L + 1) globalThis.__d.min = Math.min(globalThis.__d.min, (me.x - o[0]) * nx + (me.z - o[1]) * nz);
                    if (globalThis.__time < t0 + 0.9) requestAnimationFrame(tick);
                  };
                  tick();
                  return true;
                }
              }
              return false;
            }, [r, k, n]);
            if (!ok) continue;
            await gameWait(p, 1);
            const d = await p.evaluate(() => ({ ...globalThis.__d, golpe: Math.max(0, ...globalThis.__hitLog.map((g) => g.v)), golpes: globalThis.__hitLog.filter((g) => g.v > 3), v: Math.hypot(globalThis.__car.vx, globalThis.__car.vz) }));
            (res[r] ||= []).push(d);
            console.log(`  choque r ${r} en ${d.at} alto ${d.lift.toFixed(1)}: ${d.min < 0 ? "LA CRUZÓ" : "no la cruza"} (más cerca ${d.min.toFixed(2)} m), golpe ${d.golpe.toFixed(1)} m/s, sale a ${d.v.toFixed(1)}`);
            // Se clavó: contra qué.
            if (d.v < 15) for (const g of d.golpes.slice(0, 5)) console.log("      " + JSON.stringify(g));
            // x z altura suelo velocidad, y a cuánto del eje de qué calzada.
            if (d.v < 15 && process.env.TRAZA) console.log("      " + d.traza.join("\n      "));
          }
      });
    } catch (e) {
      console.log(name, "FALLÓ", e.message.split("\n")[0]);
    }
    await p.close();
  }
} finally {
  await browser.close();
}
