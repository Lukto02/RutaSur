// El piso que siente cada rueda alrededor de un punto (calzada elevada).  PUERTO=5245 node survey/piso-puente.mjs lat,lon,rumbo lift largo
import { chromium } from "playwright"; import "./turno-gpu.mjs";
const [q, lift = 6, largo = 20] = process.argv.slice(2), [lat, lon, rumbo] = q.split(",").map(Number);
const b = await chromium.launch({ args: process.env.GPU ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : [] });
const p = await b.newPage({ viewport: { width: 500, height: 300 } });
await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&calidad=alta&hora=14`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(0, 0), undefined, { timeout: 100000 });
await p.waitForTimeout(6000);
console.log(await p.evaluate(({ lat, lon, rumbo, lift, largo }) => {
  const w = __world, R = Math.PI / 180, h = rumbo * R; let x = 0, z = 0;
  for (let i = 0; i < 6; i++) { const [a, o] = w.ll(x, z); x += (lon - o) * R * 6371000 * Math.cos(lat * R); z -= (lat - a) * R * 6371000; }
  const s = Math.sin(h), c = Math.cos(h), out = ["adelante | " + [-3, -1.5, 0, 1.5, 3].map((l) => ("lado " + l).padStart(26)).join("")]; let L = lift;
  for (let a = -largo; a <= largo; a += 1) out.push(String(a).padStart(4) + " | " + [-3, -1.5, 0, 1.5, 3].map((l) => { const X = x + s * a + c * l, Z = z - c * a + s * l, n = w.nearest(X, Z, 12, lift), H = w.height(X, Z); return `${H.toFixed(2)}+${(n.lift || 0).toFixed(2)}=${(H + (n.lift || 0)).toFixed(2)} ${n.edge?.id ?? ""}`.padStart(26); }).join(""));
  const near = w.obstacles(x, z, 8, lift).map((o) => o.map((v) => typeof v === "number" ? +v.toFixed(1) : String(v).slice(0, 30)).join(","));
  return `punto ${x.toFixed(1)},${z.toFixed(1)}\n` + out.join("\n") + "\nobstáculos:\n" + near.slice(0, 24).join("\n");
}, { lat, lon, rumbo, lift: +lift, largo: +largo }));
await b.close();
