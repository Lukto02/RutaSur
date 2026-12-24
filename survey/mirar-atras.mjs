// La X en la vista del capó, andando: GPU=1 node survey/mirar-atras.mjs salida.jpg [auto=gol]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 960, height: 540 } });
p.on("pageerror", (e) => console.log("ERROR", e.message));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=-34.3487&lon=-58.7953&calidad=media&policia=0&hora=15&auto=${process.argv[3] || "gol"}`, { waitUntil: "commit" });
await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car, undefined, { timeout: 90000 }); await p.waitForTimeout(6000);
await p.keyboard.down("KeyW"); await p.waitForTimeout(2500); await p.screenshot({ path: process.argv[2].replace(".jpg", "-0.jpg"), type: "jpeg" });
await p.keyboard.down("KeyX"); await p.waitForTimeout(500); await p.screenshot({ path: process.argv[2], type: "jpeg" });
await p.keyboard.press("KeyC"); await p.waitForTimeout(700); await p.screenshot({ path: process.argv[2].replace(".jpg", "-2.jpg"), type: "jpeg" });
await b.close(); process.exit();
