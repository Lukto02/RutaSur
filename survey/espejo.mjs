// Primer plano del costado del auto propio (espejo y puerta), para mirar la oclusión de cerca.  GPU=1 AUTO=furgon:16777215 node survey/espejo.mjs salida.jpg [lat,lon]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [out, q = "-34.3487,-58.7953"] = process.argv.slice(2), [lat, lon] = q.split(",");
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 1000, height: 600 } });
await p.addInitScript((a) => localStorage.setItem("auto", a), process.env.AUTO || "furgon:16777215");
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=alta&hora=15&policia=0&trafico=0`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car && globalThis.__world, undefined, { timeout: 80000 });
await p.waitForTimeout(9000);
await p.evaluate(() => { const r = __post.render.bind(__post), h = __car.h, P = __car; __post.render = (s, c) => { const y = __world.height(P.x, P.z), f = 2.4, l = -2.6; c.position.set(P.x + Math.sin(h) * f + Math.cos(h) * l, y + 1.75, P.z - Math.cos(h) * f + Math.sin(h) * l); c.lookAt(P.x + Math.sin(h) * 0.4, y + 1.05, P.z - Math.cos(h) * 0.4); c.updateMatrixWorld(); r(s, c); }; });
await p.waitForTimeout(1500); await p.screenshot({ path: out, type: "jpeg", quality: 88 }); await b.close(); process.exit();
