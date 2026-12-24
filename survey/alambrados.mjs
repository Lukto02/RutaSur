// Postes de alambrado y carteles de ruta por tesela, con el roadside.js de ahora y con otro (ANTES=archivo).
//   PUERTO=5245 node survey/alambrados.mjs nombre:lat,lon ...
import { chromium } from "playwright"; import { readFileSync } from "node:fs";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const mide = async (q, antes) => {
  const [n, r] = q.split(":"), [lat, lon] = r.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  if (antes) await p.route("**/roadside.js*", async (t) => { const o = await t.fetch(), m = readFileSync(antes, "utf8"); // con los import que ya reescribió Vite
    const imp = [...(await o.text()).matchAll(/from\s*"([^"]+)"/g)].map((x) => x[1]); let k = 0; await t.fulfill({ contentType: "text/javascript", body: m.replace(/from\s*"([^"]+)"/g, (x, y) => (/^(three|\.)/.test(y) ? `from "${imp[k++]}"` : x)) }); });
  p.on("pageerror", (e) => console.log(n, e.message.slice(0, 160)));
  await p.goto(`http://localhost:${process.env.PUERTO || 5245}/?lat=${lat}&lon=${lon}&calidad=alta&hora=14&policia=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(__car.x, __car.z)?.roadside, undefined, { timeout: 130000 }).catch(() => 0);
  const s = await p.evaluate(() => { const s = __world.tile(__car.x, __car.z)?.roadside?.stats; return s && [s.postes, s.carteles, s.tranqueras, s.mojones].join("/"); }); await p.close(); return s;
};
await Promise.all([0, 1, 2].map(async (h) => { for (const [i, q] of process.argv.slice(2).entries()) if (i % 3 === h) console.log(q.padEnd(34), "antes", process.env.ANTES ? await mide(q, process.env.ANTES) : "-", " ahora", await mide(q), " (postes/carteles/tranqueras/mojones)"); }));
await b.close();
