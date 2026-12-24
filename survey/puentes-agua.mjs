// Cruces de calle con agua (río, lago, arroyo) en la zona cargada: largo sobre el agua, si es puente, a cuánto del agua pasa (gálibo), pendiente
// y escalón más grandes de la calzada, y dónde no hay puente.   PUERTO=5197 node survey/puentes-agua.mjs nombre,lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] }), l = process.argv.slice(2);
const uno = async (q) => {
  const [nombre, lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  try {
    await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
    await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world && !__world.pending.size, undefined, { timeout: 75000 }).catch(() => {});
    await p.waitForTimeout(1500);
    const r = await p.evaluate(async () => {
      const { deckAt } = await import("/src/calles/bridges.js"), W = __world, grupos = new Map(), seen = new Set();
      for (const t of W.tiles.values()) for (const s of t.roads || []) {
        const L = Math.hypot(s[2] - s[0], s[3] - s[1]), k = s.slice(0, 4).map((v) => v.toFixed(1)).join(); if (L < 1 || seen.has(k)) continue; seen.add(k);
        const n = Math.max(1, Math.ceil(L / 3)); let prev = null, moja = false; const tr = [];
        for (let i = 0; i <= n; i++) { const x = s[0] + (s[2] - s[0]) * i / n, z = s[1] + (s[3] - s[1]) * i / n; if (W.tile(x, z) !== t) { prev = null; continue; }
          const y = W.height(x, z) + deckAt(s, x, z), a = W.aguaEn(x, z), pend = prev === null ? 0 : (y - prev) / (L / n); prev = y;
          const agua = a && a.hondo > 0.3; if (agua) moja = true; tr.push({ x, z, y, g: agua ? y - a.nivel : null, pend, d: L / n }); }
        if (!moja) continue;
        const key = (s.name || s[5]) + (s.oneway ? "→" : ""), G = grupos.get(key) || { largo: 0, puente: 0, sin: 0, gmin: 1e9, gmax: -1e9, pend: 0, hundida: 0, at: null, malo: null, cls: s[5] };
        for (const q of tr) { G.pend = Math.max(G.pend, Math.abs(q.pend)); if (q.g === null) continue; G.largo += q.d; if (s.bridge) G.puente += q.d; else G.sin += q.d; if (q.g < G.gmin) (G.gmin = q.g), (G.malo = W.ll(q.x, q.z)); G.gmax = Math.max(G.gmax, q.g); if (q.g < 0.2) G.hundida += q.d; G.at ||= W.ll(q.x, q.z); }
        G.nivel = !!s.level; G.bajo = !!s.bajo; grupos.set(key, G);
      }
      return [...grupos].sort((a, b) => b[1].largo - a[1].largo).slice(0, 7);
    });
    console.log(`== ${nombre}` + (r.length ? "" : ": ningún cruce con agua"));
    for (const [k, g] of r) console.log(`   ${k.slice(0, 34).padEnd(34)} ${g.cls.padEnd(9)} sobre agua ${g.largo.toFixed(0).padStart(5)} m (sin puente ${g.sin.toFixed(0)}), gálibo ${g.gmin.toFixed(1)} a ${g.gmax.toFixed(1)}, hundida ${g.hundida.toFixed(0)} m, pendiente ${(g.pend * 100).toFixed(0)} %${g.bajo ? " bajo" : g.nivel ? " a nivel" : ""} (${g.malo.map((v) => v.toFixed(5)).join(",")})`);
  } catch (e) { console.log("==", nombre, "FALLÓ", e.message.slice(0, 120)); }
  await p.close();
};
let i = 0; await Promise.all([0, 1, 2].map(async () => { while (i < l.length) await uno(l[i++]); })); await b.close(); process.exit();
