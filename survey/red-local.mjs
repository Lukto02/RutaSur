// Vuelca las calles ya graduadas a menos de R metros de un punto (JSON), para probar rasante.js en Node: GPU=1 node survey/red-local.mjs salida.json lat,lon R [otra.json lat,lon R ...]
import "./turno-gpu.mjs"; import { chromium } from "playwright"; import { writeFileSync } from "node:fs";
const A = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } });
for (let i = 0; i < A.length; i += 3) try {
const [out, l, R = 250] = A.slice(i), [lat, lon] = l.split(",").map(Number);
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit" });
await p.waitForFunction(() => globalThis.__world && globalThis.__coche && !__world.pending.size && [...__world.tiles.values()].some((t) => t.stations && t.group), undefined, { timeout: 240000 });
const d = await p.evaluate(([lat, lon, R]) => {
  const W = __world, c = __coche.position, [a0, o0] = W.ll(c.x, c.z), [a1] = W.ll(c.x, c.z + 100), [, o1] = W.ll(c.x + 100, c.z), x = c.x + ((lon - o0) / (o1 - o0)) * 100, z = c.z + ((lat - a0) / (a1 - a0)) * 100, v = new Map();
  for (const t of W.tiles.values()) for (const r of t.roads || []) if (Math.hypot((r[0] + r[2]) / 2 - x, (r[1] + r[3]) / 2 - z) < R) v.set(r.slice(0, 4).join(), { p: r.slice(0, 6), k: Object.fromEntries(["name", "oneway", "bridge", "ramp", "start", "end", "corr", "kA", "kB", "dA", "dB", "gA", "gB", "lengthM", "ancho", "lisa", "ring"].map((k) => [k, r[k]]).filter(([, q]) => q !== undefined)) });
  return { x, z, r: [...v.values()] };
}, [lat, lon, +R]);
writeFileSync(out, JSON.stringify(d)); console.log(out, d.r.length, "tramos");
} catch (e) { console.log(A[i], "FALLÓ", e.message.split("\n")[0]); }
await b.close(); process.exit();
