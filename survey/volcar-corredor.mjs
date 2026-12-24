// Vuelca un corredor largo de la red real (la ruta o autopista de un punto, `km` para adelante, con lo que tiene al costado) para
// survey/cache/transito-real/<nombre>.json: lo mismo que volcar-transito.mjs, pero sigue la calzada y junta las teselas que van cargando.
//   GPU=1 PUERTO=5197 node survey/volcar-corredor.mjs nombre,lat,lon,rumbo,km,clases ...   (clases: motorway|trunk|primary|minor: arranca en la más cercana de ésas)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const dir = new URL("./cache/transito-real/", import.meta.url);
const browser = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
for (const punto of process.argv.slice(2)) {
  const [name, lat, lon, rumbo = 0, km = 8, clases = ""] = punto.split(","), t0 = Date.now(), p = await browser.newPage({ viewport: { width: 420, height: 260 } });
  p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200)));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=baja`, { timeout: 60000 });
    await p.waitForFunction(() => globalThis.__world?.tile(0, 0) && document.querySelector("#coords").textContent, undefined, { timeout: 90000 });
    await p.waitForTimeout(6000);
    await p.evaluate(async () => {
      const w = globalThis.__world, { deckAt } = await import("/src/calles/rasante.js"), vistas = (globalThis.__v = new Map()), solidos = (globalThis.__s = new Map()), hechas = new Set();
      globalThis.__junta = () => {
        for (const [key, t] of w.tiles) if (!vistas.has(key) && t.roads?.length) {
          const ids = new Map(t.roads.map((r, i) => [r, i])), simple = (r) => { const o = { p: r.slice(0, 10) }; for (const k in r) if (!/^\d+$/.test(k) && r[k] != null && (typeof r[k] !== "object" || k === "sinPaso" || k === "mixta") && typeof r[k] !== "function") o[k] = r[k]; return o; };
          vistas.set(key, { key, mx: t.mx, mz: t.mz, X: t.X, Z: t.Z, roads: t.roads.map(simple), busStops: (t.busStops || []).map((b) => b.slice(0, 2)),
            signals: (t.signals || []).map((s) => ({ x: s.x, z: s.z, offset: s.offset, approaches: s.approaches.map((a) => ({ road: ids.get(a.road), ex: a.ex, ez: a.ez, group: a.group, back: a.back })) })) });
        }
        const c = globalThis.__car;
        for (const t of w.tiles.values()) for (const r of t.roads || []) {
          const L = Math.hypot(r[2] - r[0], r[3] - r[1]);
          for (let d = 0; d < L; d += 10) {
            const x = r[0] + ((r[2] - r[0]) * d) / L, z = r[1] + ((r[3] - r[1]) * d) / L, k = Math.round(x / 8) + "," + Math.round(z / 8);
            if (Math.hypot(x - c.x, z - c.z) > 900 || hechas.has(k)) continue;
            hechas.add(k);
            const l = r.start || r.end || r.bridge ? deckAt(r, x, z) || 0 : 0;
            for (const o of w.obstacles(x, z, 14, l)) solidos.set([o[0], o[1], o[2], o[3]].map((v) => v.toFixed(1)).join(), [...o].slice(0, 5).map((v) => +(+v).toFixed(2)).concat(l > 3 ? [+l.toFixed(1)] : []));
          }
        }
      };
      // El punto a d metros por la misma calzada.
      globalThis.__sigue = async (d) => {
        const { nearestEdge } = await import("/src/policia/patrulla.js"), c = globalThis.__car, g = globalThis.__traffic.graph, q = nearestEdge(g, c.x, c.z, 60, c.lift || 0);
        if (!q) return null;
        const va = Math.sin(c.h) * q.e.ux - Math.cos(c.h) * q.e.uz < 0 ? -1 : 1, yo = { e: q.e, dir: q.e.oneway || va, t: (q.e.oneway || va) > 0 ? q.t * q.e.len : (1 - q.t) * q.e.len };
        let e = yo.e, dir = yo.dir, t = yo.t, falta = d;
        while (e.len - t < falta) {
          falta -= e.len - t; t = 0;
          const n = dir > 0 ? e.b : e.a; let mejor = null, cos = 0.6;
          for (const o of n.edges) { if (o === e) continue; const od = o.a === n ? 1 : -1, k = (o.ux * e.ux + o.uz * e.uz) * od * dir + (o.seg.name && o.seg.name === e.seg.name ? 0.1 : 0) - (o.ramp && !e.ramp ? 0.3 : 0); if (k > cos && (!o.oneway || o.oneway === od)) (cos = k), (mejor = [o, od]); }
          if (!mejor) break;
          [e, dir] = mejor;
        }
        const s = Math.min(t + falta, e.len - 1);
        Object.assign(c, { x: dir > 0 ? e.ax + e.ux * s : e.bx - e.ux * s, z: dir > 0 ? e.az + e.uz * s : e.bz - e.uz * s, h: Math.atan2(e.ux * dir, -e.uz * dir), vx: 0, vz: 0, yaw: 0, rb: null });
        return [c.x, c.z, c.h, e.kind, e.seg.name || "", (d - falta) | 0];
      };
    });
    if (clases) await p.evaluate((l) => {
      const c = __car, s = Math.sin(c.h), k = -Math.cos(c.h);
      let q = null;
      for (const e of __traffic.graph.edges.values()) {
        if (!l.includes(e.kind) || e.ramp || e.len < 10) continue;
        const d = Math.hypot((e.ax + e.bx) / 2 - c.x, (e.az + e.bz) / 2 - c.z), cos = e.ux * s + e.uz * k;
        if (e.oneway && cos * e.oneway < 0.3) continue;
        if (!q || d < q.d) q = { d, e, dir: e.oneway || (cos < 0 ? -1 : 1) };
      }
      if (q) Object.assign(c, { x: (q.e.ax + q.e.bx) / 2, z: (q.e.az + q.e.bz) / 2, h: Math.atan2(q.e.ux * q.dir, -q.e.uz * q.dir), vx: 0, vz: 0, rb: null });
    }, clases.split("|"));
    const eje = [await p.evaluate(() => (__junta(), [__car.x, __car.z, __car.h]))];
    for (let m = 0; m < km * 1000; m += 700) {
      const q = await p.evaluate(() => __sigue(700));
      if (!q) break;
      eje.push(q);
      await p.waitForTimeout(3500);
      await p.evaluate(() => __junta());
    }
    const data = await p.evaluate(() => ({ ll: __world.ll(0, 0), size: __world.size, tiles: [...__v.values()], solids: [...__s.values()] }));
    data.eje = eje;
    writeFileSync(new URL(name + ".json", dir), JSON.stringify(data));
    console.log(name, data.tiles.length, "teselas", data.tiles.reduce((s, t) => s + t.roads.length, 0), "tramos,", data.solids.length, "sólidos,", Math.round((Date.now() - t0) / 1000) + " s", JSON.stringify(eje[0]), JSON.stringify(eje.at(-1)));
  } catch (e) { console.log(name, "FALLÓ", e.message.split("\n")[0]); }
  await p.close();
}
await browser.close();
