// Mallas con posiciones NaN y de dónde salen: GPU=1 node survey/nan.mjs nombre,lat,lon …
import "./turno-gpu.mjs"; import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const l of process.argv.slice(2)) {
  const [n, lat, lon] = l.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } }), vistos = new Set();
  p.on("console", async (m) => { if (!/radius is NaN/.test(m.text())) return; vistos.add(m.location().url.split("/").at(-1)); });
  p.on("pageerror", (e) => console.log(n, "ERR", e.message.slice(0, 200)));
  // La pila de quien arma la malla mala.
  await p.addInitScript(() => { globalThis.__pilas = {}; const e = console.error; console.error = (...a) => { if (/radius is NaN/.test(String(a[0]))) { const s = new Error().stack.split("\n").slice(2, 9).map((q) => q.replace(/.*\/([\w-]+\.js)[^:]*:(\d+).*/, "$1:$2").trim()).join(" < "); __pilas[s] = (__pilas[s] || 0) + 1; } e(...a); }; });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=${process.env.CAL || "alta"}&hora=14${process.env.EXTRA || ""}`, { waitUntil: "commit", timeout: 30000 });
  await p.waitForFunction(() => globalThis.__world && globalThis.__coche, undefined, { timeout: 40000 }).catch(() => console.log(n, "no arrancó"));
  await p.waitForTimeout(25000);
  console.log(n, JSON.stringify(await p.evaluate(() => { const o = { pilas: __pilas, mallas: [] }; let r = globalThis.__coche; while (r?.parent) r = r.parent; r?.traverse((m) => { const a = m.isMesh && m.geometry?.attributes?.position?.array; if (a) for (let i = 0; i < a.length; i += 3) if (a[i] !== a[i] || a[i + 1] !== a[i + 1]) { o.mallas.push(`${m.name || "?"} mat ${[m.material].flat()[0]?.name || [m.material].flat()[0]?.type} v${a.length / 3} i${i / 3} padre ${m.parent?.name}`); break; } }); return o; })).slice(0, 1500));
  await p.close();
}
await b.close(); process.exit();
