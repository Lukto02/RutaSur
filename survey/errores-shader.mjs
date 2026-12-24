// Errores de los sombreadores en un lugar, con las líneas de alrededor.   GPU=1 CALIDAD=ultra node survey/errores-shader.mjs lat,lon[,rumbo[,hora[,clima]]]
import "./turno-gpu.mjs";
import { chromium } from "playwright";
const [lat, lon, rumbo = 0, hora = 14, clima = ""] = process.argv[2].split(",");
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 640, height: 360 } });
const vistos = new Set();
p.on("console", (m) => { const t = m.text(); if (!/ERROR|Shader|INVALID|Mismatch|THREE/.test(t)) return; const k = t.slice(0, 160); if (vistos.has(k)) return; vistos.add(k); console.log("-----", t.length > 2600 ? t.slice(0, 2600) : t); });
p.on("pageerror", (e) => console.log("PAGINA", e.message.slice(0, 300)));
await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&rumbo=${rumbo}&hora=${hora}${clima ? "&clima=" + clima : ""}&calidad=${process.env.CALIDAD || "ultra"}&policia=0`, { waitUntil: "commit", timeout: 60000 });
await p.waitForFunction(() => globalThis.__world && !__world.pending.size, undefined, { timeout: 50000 }).catch(() => {});
await p.waitForTimeout(12000); console.log("errores distintos:", vistos.size); await b.close(); process.exit();
