// Qué planta (Neighborhood) o qué poste hay en un punto que paredes.mjs dio como METIDO:
//   PUERTO=5197 GPU=1 node survey/plantas-calle.mjs lat,lon x,z [x,z ...]     (metros relativos al auto)
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [ll, ...pts] = process.argv.slice(2),
  [lat, lon] = ll.split(",");
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: { width: 480, height: 300 } });
  await p.goto(`http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}`, { timeout: 60000 });
  await p.waitForFunction(() => globalThis.__world?.tiles?.size && document.querySelector("#coords")?.textContent, undefined, { timeout: 90000 });
  await p.waitForFunction(() => globalThis.__world.tile(0, 0)?.ortho, undefined, { timeout: 25000 }).catch(() => {});
  await p.waitForTimeout(3000);
  for (const pt of pts)
    console.log(pt, JSON.stringify(await p.evaluate((pt) => {
      const [dx, dz] = pt.split(",").map(Number), w = globalThis.__world, x = globalThis.__car.x + dx, z = globalThis.__car.z + dz,
        f = (v) => (typeof v === "number" ? +v.toFixed(1) : v), t = w.tile(x, z), out = { casas: [], postes: {}, calles: [] };
      const near = (v) => Math.min(...v.map((a, k) => { const c = v[(k + 1) % v.length], u = c[0] - a[0], q = c[1] - a[1], s = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * q) / (u * u + q * q || 1))); return Math.hypot(a[0] + u * s - x, a[1] + q * s - z); }));
      for (const [k, tt] of w.tiles) for (const c of tt.neighborhood?.cells.values() || []) for (const h of c.houses)
        if (Math.hypot(h.x - x, h.z - z) < 80 && near(h.vertices) < 2) { const { vertices, ...r } = h; out.casas.push({ tesela: k, ...Object.fromEntries(Object.entries(r).filter(([, v]) => typeof v !== "object").map(([k, v]) => [k, typeof v === "number" ? f(v) : v])), cx: f(h.x - x), cz: f(h.z - z), v: vertices.map((q) => [f(q[0] - x), f(q[1] - z)]) }); }
      for (const n of ["posts", "treePosts"]) { const l = []; for (const g of t[n]?.values?.() || []) for (const q of g) if (Math.hypot(q[0] - x, q[1] - z) < 2) l.push(q.map(f)); out.postes[n] = l; }
      for (const r of t.roads) { const L = r.lengthM || 1, u = (r[2] - r[0]) / L, q = (r[3] - r[1]) / L, s = Math.max(0, Math.min(L, (x - r[0]) * u + (z - r[1]) * q)), d = Math.hypot(r[0] + u * s - x, r[1] + q * s - z);
        if (d < r[4] / 2 + 6) out.calles.push({ d: f(d), w: f(r[4]), kind: r[5], name: r.name, largo: f(L), dirt: r.dirt, bridge: r.bridge, ramp: r.ramp, layer: r.layer, oneway: r.oneway, ring: !!r.ring, eje: [f(r[0]-x), f(r[1]-z), f(r[2]-x), f(r[3]-z)] }); }
      return out;
    }, pt)));
} finally { await b.close(); }
