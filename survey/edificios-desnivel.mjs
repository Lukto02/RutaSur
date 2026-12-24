// Edificios en desnivel: por cada frente a la calle, cuánto se aparta el piso de la planta baja del suelo al pie (enterrado o colgado) y del
// de la calle de adelante.   PUERTO=5197 node survey/edificios-desnivel.mjs nombre,lat,lon ...
//   LISTA=survey/variedad.txt en vez de los lugares: los 24 terrenos de prueba. PARTE=0/2: la mitad.
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), [pa, pb] = (process.env.PARTE || "0/1").split("/").map(Number), l = process.env.LISTA ? readFileSync(process.env.LISTA, "utf8").split(/\r?\n/).filter((q) => /^[a-z]/.test(q)).filter((_, i) => i % pb === pa) : process.argv.slice(2);
const uno = async (q) => { const [nombre, lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } }), er = new Set(); p.on("pageerror", (e) => er.add(e.message.slice(0, 160)));
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world && !__world.pending.size, undefined, { timeout: 80000 }).catch(() => {}); await p.waitForTimeout(4000);
  const r = await p.evaluate(() => { const W = __world, peor = []; let n = 0, ent = 0, col = 0, col2 = 0, talud = 0, muros = 0, fuera = 0, zoc = 0;
    for (const t of W.tiles.values()) { const N = Object.values(t).find((v) => v?.cells instanceof Map && [...v.cells.values()][0]?.houses); for (const c of N?.cells.values() || []) muros += c.muros?.length || 0; for (const c of N?.cells.values() || []) for (const h of c.houses) for (const f of h.frentes || []) { if (f.len < 3) continue; const P = f.foot || [h.base], m = P.length;
      for (let j = 0; j < m; j++) { const k = (j + 0.5) / m, x = f.a + (f.c - f.a) * k, z = f.b + (f.d - f.b) * k, g = W.height(x + f.ox * 0.4, z + f.oz * 0.4), s = W.nearest(x + f.ox * 3, z + f.oz * 3, 14), d = P[j] - g; if (!W.tile(x, z)) { fuera++; continue; } n++; const alto = h.h / Math.max(1, Math.round(h.h / 3)); if (d > 0.8 && d < alto - 0.6) zoc++; if (d < -0.6) ent++; if (d > 0.8) col++; if (d > 2) col2++; if (Math.abs(d) > 2) peor.push([d, x, z]);
        if (s?.x !== undefined && Math.abs(W.height(s.x, s.z) - g) > 1) talud++; } } }
    peor.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])); const q = (v) => (100 * v / n).toFixed(1) + " %";
    return `${muros} tramos de muro, ${n} frentes: enterrados >0,6 m ${q(ent)}, colgados >0,8 m ${q(col)}, >2 m ${q(col2)}, con zócalo ${q(zoc)}, sin suelo ${fuera}, a más de 1 m de la calle ${q(talud)}; peores ${peor.slice(0, 3).map(([d, x, z]) => d.toFixed(1) + " en " + W.ll(x, z).map((v) => v.toFixed(5)).join(",")).join(" ; ")}`; }).catch(() => null); if (r) console.log(nombre.padEnd(20), r, [...er].join(" | ")); await p.close(); return !!r; };
// Si el servidor recarga la página en el medio (alguien guardó un archivo), otra vez.
let n = 0; await Promise.all([0, 1].map(async () => { while (n < l.length) { const q = l[n++]; (await uno(q).catch(() => 0)) || (await uno(q).catch(() => 0)) || console.log(q, "FALLÓ"); } }));
await b.close(); process.exit();
