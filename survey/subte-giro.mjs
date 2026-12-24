// Boca de subte de cerca y un auto del tránsito con las balizas puestas.   GPU=1 node survey/subte-giro.mjs carpeta
import "./turno-gpu.mjs"; import fs from "node:fs"; import { chromium } from "playwright";
const dir = process.argv[2]; fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1000, height: 600 } });
p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200))); p.on("console", (m) => m.type() === "error" && console.log("consola", m.text().slice(0, 300)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=-34.60430&lon=-58.38105&rumbo=20&calidad=alta&hora=15&policia=0`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => globalThis.__world && !__world.pending.size && document.querySelector("#coords")?.textContent, undefined, { timeout: 90000 }).catch(() => {}); await p.waitForTimeout(12000);
console.log(await p.evaluate(() => { const c = globalThis.__city, W = __world, bocas = []; for (const t of W.tiles.values()) for (const q of t.vivo?.celdas?.values?.() || []) for (const h of q.hay || []) if (h[0] === "subte") bocas.push(W.ll(h[1], h[2]).map((v) => v.toFixed(5)).join(","));
  return JSON.stringify({ claves: Object.keys(globalThis).filter((k) => k.startsWith("__")).slice(0, 60), autos: c?.cars?.length, bocas: bocas.slice(0, 12) }); }));
// De cerca: la cámara a 7 m de la boca más próxima y después detrás de un auto con las balizas.
await p.evaluate(() => { const W = __world, F = __traffic.view, set = F.set; F.set = function (s, x, y, z, h, a, r, b, blink, tr) { return set.call(this, s, x, y, z, h, a, r, false, 2, tr); };
  const R = __renderer, ren = R.render; globalThis.__mira = null; R.render = function (sc, cam) { const m = globalThis.__mira; if (m && cam === __camera) { cam.position.set(...m[0]); cam.lookAt(...m[1]); cam.updateMatrixWorld(true); } return ren.call(this, sc, cam); }; });
const foto = async (n, js) => { console.log(n, await p.evaluate(js)); await p.waitForTimeout(2500); await p.screenshot({ path: dir + "/" + n + ".jpg", type: "jpeg", quality: 90 }); };
const boca = (lado) => `(() => { const W = __world, L = []; for (const t of W.tiles.values()) for (const q of t.vivo?.celdas?.values?.() || []) for (const h of q.hay || []) if (h[0] === "subte") L.push(h); L.sort((a, b) => Math.hypot(a[1], a[2]) - Math.hypot(b[1], b[2])); const c = __car; L.sort((a, b) => Math.hypot(a[1] - c.x, a[2] - c.z) - Math.hypot(b[1] - c.x, b[2] - c.z)); const h = L[0]; if (!h) return "sin boca"; const y = W.height(h[1], h[2]); __mira = [[h[1] + ${lado[0]}, y + 2.6, h[2] + ${lado[1]}], [h[1], y + 1.1, h[2]]]; return W.ll(h[1], h[2]).join(","); })()`;
await foto("boca1", boca([1.5, 7.5])); await foto("boca2", boca([-6, -5])); await foto("boca3", boca([5, -6]));
const auto = (k, s) => `(() => { const L = __traffic.cars.filter((c) => c.kind !== "moto" && c.slot?.g).sort((a, b) => Math.hypot(a.x - __car.x, a.z - __car.z) - Math.hypot(b.x - __car.x, b.z - __car.z)); const c = L[${k}]; if (!c) return "sin auto"; const f = [Math.sin(c.h), -Math.cos(c.h)], y = c.y ?? __world.height(c.x, c.z); __mira = [[c.x + f[0] * ${s} * 5.5 + f[1] * 2, y + 1.7, c.z + f[1] * ${s} * 5.5 - f[0] * 2], [c.x, y + 0.7, c.z]]; return c.kind + " " + c.slot.g.mesh.name; })()`;
await foto("auto1", auto(0, -1)); await foto("auto2", auto(1, 1)); await foto("auto3", auto(3, -1));
await b.close(); process.exit();
