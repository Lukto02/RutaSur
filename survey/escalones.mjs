// Escalones en la calzada: recorre todas las calles al ras de la zona cargada (eje y dos huellas, cada 0,5 m) y busca saltos de altura.
//   PUERTO=5197 node survey/escalones.mjs nombre,lat,lon ...    Da metros de huella con más de 25 % y 50 % de pendiente en 1 m y los 6 peores.
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const uno = async (q) => {
  const [nombre, lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&trafico=0${process.env.EXTRA || ""}`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__car && globalThis.__world && !__world.pending.size, undefined, { timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(2500);
  const r = await p.evaluate(([lat, lon]) => {
    const W = __world, X = __car.x, Z = __car.z, seen = new Set(), malos = []; let m = 0, m25 = 0, m50 = 0;
    for (const t of W.tiles.values()) for (const s of t.roads || []) {
      if (s.bridge || s.level || s.start > 0.05 || s.end > 0.05 || s.bajo || s.tunnel) continue;
      const L = Math.hypot(s[2] - s[0], s[3] - s[1]), k = [s[0], s[1], s[2], s[3]].map((v) => v.toFixed(1)).join();
      if (L < 1 || seen.has(k) || Math.hypot((s[0] + s[2]) / 2 - X, (s[1] + s[3]) / 2 - Z) > 650) continue; seen.add(k);
      const ux = (s[2] - s[0]) / L, uz = (s[3] - s[1]) / L;
      for (const o of [-0.3, 0, 0.3]) { let h0 = null, h1 = null;
        for (let a = 0; a <= L; a += 0.5) { const x = s[0] + ux * a - uz * o * s[4], z = s[1] + uz * a + ux * o * s[4], h = W.height(x, z); m += 0.5;
          if (h1 !== null) { const d = Math.abs(h - h1); if (d > 0.25) m25 += 0.5; if (d > 0.5) m50 += 0.5; if (d > 0.25) malos.push([d, x, z, s.name || s[5]]); }
          h1 = h0; h0 = h; } }
    }
    malos.sort((a, b) => b[0] - a[0]); const top = [];
    for (const q of malos) if (!top.some((e) => Math.hypot(e[1] - q[1], e[2] - q[2]) < 25) && top.push(q) > 5) break;
    const R = Math.PI / 180 * 6371000;
    return { m, m25, m50, top: top.map(([d, x, z, n]) => `${d.toFixed(2)} m ${String(n).slice(0, 24)} (${(+lat - (z - Z) / R).toFixed(6)},${(+lon + (x - X) / R / Math.cos(lat * Math.PI / 180)).toFixed(6)})`) };
  }, [+lat, +lon]);
  console.log(`== ${nombre}: ${(r.m / 1000).toFixed(1)} km de huella, más de 25 %: ${r.m25} m, más de 50 %: ${r.m50} m\n   ${r.top.join("\n   ")}`); await p.close();
};
const l = process.argv.slice(2); let i = 0;
await Promise.all([0, 1, 2].map(async () => { while (i < l.length) { const q = l[i++]; await uno(q).catch((e) => console.log(q, "FALLÓ", e.message.slice(0, 160))); } }));
await b.close(); process.exit();
