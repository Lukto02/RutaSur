// Qué puso pueblos.js en un lugar, sin la placa: cuentas por tesela, triángulos y ms de cada celda, y cuántas cosas pisan una calle.
//    PUERTO=5197 node survey/pueblos-lugar.mjs nombre,lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (const a of process.argv.slice(2)) {
  const [n, lat, lon] = a.split(","),
    p = await b.newPage({ viewport: { width: 320, height: 180 } }),
    e = new Map();
  p.on("pageerror", (x) => e.set(x.stack.split("\n").slice(0, 4).join(" | "), 1));
  p.on("console", (m) => /pueblo/.test(m.text()) && e.set(m.text().slice(0, 300), 1));
  try {
    await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja`, { waitUntil: "commit", timeout: 60000 });
    await p.waitForFunction(() => document.querySelector("#coords")?.textContent && globalThis.__world?.tile(0, 0), undefined, { timeout: 200000 });
    await p.waitForTimeout(+process.env.ESPERA || 6000);
    console.log(n, JSON.stringify(await p.evaluate(() => {
      const total = {}, t0 = __world.tile(0, 0).pueblo;
      let pisan = 0, tri = 0, peor = 0;
      const d = (x, z, [a, b, c, e]) => { const u = c - a, v = e - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1))); return Math.hypot(x - a - u * t, z - b - v * t); };
      const lista = [];
      for (const t of __world.tiles.values()) {
        const q = t.pueblo;
        if (!q) continue;
        for (const [k, v] of Object.entries(q.cuenta)) total[k] = (total[k] || 0) + v;
        for (const o of q.enteros) {
          if (!o.propio || o.clase === "cementerio") continue;
          const c = Math.cos(o.h), s = Math.sin(o.h);
          let m = 0;
          for (const [u, v] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]) for (const r of t.roads) if (!r.bridge) m = Math.max(m, r[4] / 2 - d(o.x + (u * o.w * c - v * o.d * s) / 2, o.z + (u * o.w * s + v * o.d * c) / 2, r));
          if (m > 0) pisan++, (peor = Math.max(peor, m));
          if (Math.hypot(o.x, o.z) < 1200) lista.push(`${o.clase}${o.inferido ? "?" : ""}${o.incrustado ? "*" : ""} ${o.w.toFixed(0)}x${o.d.toFixed(0)} h${((o.h * 57.3 + 360) % 360).toFixed(0)} @${__world.ll(o.x, o.z).map((v) => v.toFixed(5))}`);
        }
        for (const c of q.celdas.values()) if (c.hecha) tri += c.triangulos;
      }
      // Un punto en una calle desde donde se ve cada cosa, para las capturas: nombre@lat,lon,rumbo.
      const ver = [];
      const adentro = (v, x, z) => { let d = false; for (let i = 0, j = v.length - 1; i < v.length; j = i++) if (v[i][1] > z !== v[j][1] > z && x < ((v[j][0] - v[i][0]) * (z - v[i][1])) / (v[j][1] - v[i][1]) + v[i][0]) d = !d; return d; },
        casas = [...__world.tiles.values()].flatMap((t) => t.neighborhood?.data || []),
        tapado = (x, z, o, R) => { const L = Math.hypot(o.x - x, o.z - z), n = Math.ceil((L - R) / 2); for (let i = 1; i < n; i++) { const u = x + ((o.x - x) * i * 2) / L, v = z + ((o.z - z) * i * 2) / L; if (casas.some((h) => Math.abs(h.x - u) < 60 && Math.abs(h.z - v) < 60 && adentro(h.vertices, u, v))) return true; } return false; };
      for (const t of __world.tiles.values()) for (const o of [...(t.pueblo?.enteros || []), ...(t.pueblo?.plazas.filter((p) => p.principal) || [])]) {
        if (!o.propio || Math.hypot(o.x, o.z) > 1500 || o.clase === "galpon") continue;
        let m = null;
        const R = (o.w ? Math.max(o.w, o.d) : Math.sqrt(o.area)) / 2;
        for (const r of t.roads) for (const [a, b, c, e] of [[r[0], r[1], r[2], r[3]], [r[2], r[3], r[0], r[1]]]) {
          if (r[5] === "service" || r.bridge || r[4] < 5) continue;
          const L = Math.hypot(c - a, e - b);
          for (let q = 4; q < L; q += 8) {
            const x = a + ((c - a) * q) / L, z = b + ((e - b) * q) / L, D = Math.hypot(o.x - x, o.z - z) - R;
            if (D < 18 || D > 95) continue;
            const g = Math.abs(Math.atan2(Math.sin(Math.atan2(o.x - x, -(o.z - z)) - Math.atan2(c - a, -(e - b))), Math.cos(Math.atan2(o.x - x, -(o.z - z)) - Math.atan2(c - a, -(e - b))))),
              f = o.h === undefined ? 0 : 1 - (Math.sin(o.h) * (x - o.x) - Math.cos(o.h) * (z - o.z)) / (D + R),
              s = g * 60 + Math.abs(D - 38) * 0.4 + f * 25 + (g > 0.6 ? 60 : 0);
            if ((!m || s < m.s) && !tapado(x, z, o, R)) m = { s, x, z, h: Math.atan2(o.x - x, -(o.z - z)) };
          }
        }
        if (m) ver.push(`${o.clase || "plaza"}:${__world.ll(m.x, m.z).map((v) => v.toFixed(5))},${((m.h * 57.3 + 360) % 360).toFixed(0)}`);
      }
      return { ver, no: [...__world.tiles.values()].flatMap((t) => t.pueblo?.descartes || []).slice(0, 30), total, pisan, peor: +peor.toFixed(1), tri, celdas: t0 && [...t0.celdas.values()].map((c) => [c.cosas.length, c.triangulos]), lista };
    })), [...e.keys()].join(" // "));
  } catch (x) {
    console.log(n, "FALLÓ", x.message.split("\n")[0], [...e.keys()].join(" // "));
  }
  await p.close();
}
await b.close();
