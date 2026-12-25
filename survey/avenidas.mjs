// Qué dato hay de cada avenida y cuántos frentes salieron de local: para calibrar eje.js.   [RAIZ=copia] node survey/avenidas.mjs salida.json nombre,lat,lon ...
// Por calle (nombre y clase) a menos de 420 m del punto: casas a la calle, locales de Overture a 40 m (near), lo que dice eje.js y las vidrieras que salieron.
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const [salida, ...args] = process.argv.slice(2), todo = {}, b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (const q of args) {
  const [n, lat, lon] = q.split(","), p = await b.newPage({ viewport: { width: 240, height: 140 } });
  await p.addInitScript(() => { let r; Object.defineProperty(globalThis, "__renderer", { configurable: true, get: () => r, set(v) { r = v; v.render = () => {}; v.compile = () => new Set(); } }); });
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}${process.env.RAIZ || "/"}?lat=${lat}&lon=${lon}&calidad=baja&hora=14&policia=0&trafico=0`, { waitUntil: "commit" });
  await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world && !__world.pending.size, undefined, { timeout: +process.env.ESPERA || 150000 }).catch(() => console.log(n, "sin terminar de cargar"));
  await p.waitForTimeout(6000);
  todo[n] = await p.evaluate(([la, lo]) => {
    const W = __world, m = Math.cos((la * Math.PI) / 180) * 111320, R = 420, T = [...W.tiles.values()].filter((t) => t.roads), ejes = {};
    let cx = 0, cz = 0; for (let k = 0; k < 6; k++) { const [a, o] = W.ll(cx, cz); cz += (a - la) * 111320; cx += (lo - o) * m; }
    const de = (s) => `${s[5]} ${s.name || s.road?.name || "-"}`, eje = (s) => (ejes[de(s)] ||= { m: 0, w: s[4], uno: !!s.oneway, casas: 0, armadas: 0, vidrieras: 0, near: 0, conNear: 0, pois: 0, retail: 0, cob: 0, pisos3: 0, sem: 0 });
    const casas = T.flatMap((t) => (t.neighborhood?.data || []).map((h) => ({ h, o: t.neighborhood.overlaps, N: t.neighborhood }))).filter(({ h }) => Math.hypot(h.x - cx, h.z - cz) < R);
    for (const { h, o, N } of casas) {
      const v = h.vertices; let s = null;
      for (let k = 0; k < v.length && !s; k++) { const [a, b2] = v[k], [c, d] = v[(k + 1) % v.length], L = Math.hypot(c - a, d - b2); if (L < 2.5) continue; const g = Math.sign((a - h.x) * (d - b2) - (b2 - h.z) * (c - a)); for (const r of [3.5, 7, 11]) { const q = o((a + c) / 2 + (r * g * (d - b2)) / L, (b2 + d) / 2 + (r * g * (a - c)) / L, 1.5); if (q && ["primary", "secondary", "tertiary", "trunk"].includes(q[5])) { s = q; break; } } }
      if (!s) continue;
      const e = eje(s); e.casas++; e.eje = (e.eje || 0) + (N.ejeEn?.(h.x, h.z, s) || 0); e.near += h.poiNear || 0; e.conNear += h.poiNear > 0 ? 1 : 0; e.pois += h.pois || 0; e.retail += h.zone === "retail" || h.zone === "commercial" ? 1 : 0; e.cob += h.coverage || 0; e.pisos3 += h.h > 8.5 ? 1 : 0; if (h.frentes) e.armadas++; if (h.storefront) e.vidrieras++;
    }
    return { densa: T.map((t) => t.neighborhood?.poiDense), ejes };
  }, [+lat, +lon]).catch((e) => ({ error: e.message.slice(0, 300) }));
  const r = todo[n]; console.log("\n" + n, r.error || `tesela densa ${r.densa}`);
  for (const [k, e] of Object.entries(r.ejes || {}).filter(([, e]) => e.casas > 5).sort((a, c) => c[1].casas - a[1].casas).slice(0, 7)) console.log(`  ${k.padEnd(42)} ancho ${e.w.toFixed(0)}${e.uno ? " mano única" : ""} · casas ${e.casas} · near ${(e.near / e.casas).toFixed(1)} · con near ${((100 * e.conNear) / e.casas).toFixed(0)} % · eje ${((e.eje || 0) / e.casas).toFixed(2)} · cob ${(e.cob / e.casas).toFixed(2)} · retail ${e.retail} · 3 pisos ${e.pisos3} · vidrieras ${e.vidrieras}/${e.armadas}`);
  await p.close();
}
writeFileSync(salida, JSON.stringify(todo)); await b.close(); process.exit();
