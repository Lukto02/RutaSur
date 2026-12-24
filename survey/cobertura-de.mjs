// Clase del satélite, pasto dibujado e invernaderos alrededor de una calle por su nombre.  node survey/cobertura-de.mjs lat,lon "nombre de calle"
import { chromium } from "playwright";
const [a, nombre] = process.argv.slice(2), [lat, lon] = a.split(",");
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 240, height: 140 } });
await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&policia=0&trafico=0`, { waitUntil: "commit", timeout: 60000 }).catch(() => {});
await p.waitForFunction(() => globalThis.__world && !__world.pending.size, undefined, { timeout: 40000 }).catch(() => {}); await p.waitForTimeout(4000);
console.log(await p.evaluate((nombre) => { const W = __world, o = { calles: {}, clases: {} }; let q = [];
  for (const t of W.tiles.values()) for (const r of t.roads || []) { const n = r.name || r.nombre; if (n && n.toLowerCase().includes(nombre.toLowerCase())) q.push(W.ll(r[0], r[1]).map((v) => +v.toFixed(5))); }
  o.calles = q.filter((_, i) => i % Math.ceil(q.length / 8) === 0);
  for (let x = -300; x <= 300; x += 20) for (let z = -300; z <= 300; z += 20) { const c = W.coverAt?.(__car.x + x, __car.z + z) ?? "?"; o.clases[c] = (o.clases[c] || 0) + 1; }
  o.metodos = Object.getOwnPropertyNames(Object.getPrototypeOf(W)).filter((k) => /cob|cover|veg/i.test(k)); return JSON.stringify(o); }, nombre || "Lagos").catch((e) => e.message.slice(0, 300)));
await b.close(); process.exit();
