// Llevarse puestos carteles de verdad (knock.js): busca postes finos cerca de un lugar, les tira el auto encima a
// 55 km/h y dice si cayeron y con cuánta velocidad siguió.   GPU=1 node survey/derribar.mjs [lat] [lon] [cuántos]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
const [lat = -31.4095, lon = -64.186, n = 4] = process.argv.slice(2).map(Number),
  dir = "survey/cache/derribar";
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1100, height: 620 } });
p.on("pageerror", (e) => console.log("ERROR " + e.stack.split("\n").slice(0, 3).join(" | ")));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&hora=15&calidad=alta`);
await p.waitForFunction(() => document.querySelector("#coords").textContent && !document.body.classList.contains("flying"), undefined, { timeout: 60000 });
await p.waitForTimeout(4000);
const posts = await p.evaluate(async (n) => {
  const { pieces } = await import("/src/choques/knock.js");
  const out = [];
  for (const t of __world.tiles.values())
    for (const cell of t.posts?.values() || [])
      for (const e of cell) if (e[2] === 0.07 && Math.hypot(e[0], e[1]) < 250) {
        const { out: parts, tall } = pieces(t.group, e[0], e[1]);
        if (parts.length && tall < 3.3) out.push([e[0], e[1]]);
      }
  return out.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)).filter((_, i) => i % 3 === 0).slice(0, n);
}, n);
console.log(posts.length + " postes");
for (const [i, [x, z]] of posts.entries()) {
  await p.evaluate(([x, z]) => {
    // Por la vereda, a lo largo de la calle.
    const { seg } = __world.nearest(x, z, 30), a = Math.atan2(seg[2] - seg[0], -(seg[3] - seg[1]));
    Object.assign(__car, { x: x - Math.sin(a) * 5, z: z + Math.cos(a) * 5, h: a, vx: Math.sin(a) * 15, vz: -Math.cos(a) * 15, yaw: 0, damage: null });
  }, [x, z]);
  await p.waitForTimeout(330);
  await p.screenshot({ path: `${dir}/${i}a.jpg`, type: "jpeg", quality: 85 });
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${dir}/${i}b.jpg`, type: "jpeg", quality: 85 });
  console.log(i, JSON.stringify(await p.evaluate(([x, z]) => {
    for (const t of __world.tiles.values()) for (const cell of t.posts?.values() || []) for (const e of cell) if (e[0] === x && e[1] === z) return { cayo: !!e.down, solido: !!e.solid, v: +(3.6 * Math.hypot(__car.vx, __car.vz)).toFixed(0) };
  }, [x, z])));
}
await b.close();
