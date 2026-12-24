// Cuánto cuesta la vereda viva (conurbano.js) en un lugar: mallas, triángulos y ms de armado por celda. Sin GPU.
//   node survey/vivo-costo.mjs lat,lon ...
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
for (const l of process.argv.slice(2)) {
  const [lat, lon] = l.split(",");
  const p = await b.newPage({ viewport: { width: 320, height: 180 } });
  p.on("pageerror", (e) => console.log("ERROR", e.stack.split("\n").slice(0, 4).join(" | ")));
  await p.goto(`http://localhost:${process.env.PUERTO || 5197}/?lat=${lat}&lon=${lon}&calidad=baja`, { waitUntil: "commit" });
  await p.waitForFunction(() => window.__car && window.__world && document.querySelector("#coords")?.textContent && !document.body.classList.contains("flying"), undefined, { timeout: 200000 });
  await p.waitForTimeout(15000);
  console.log(l, JSON.stringify(await p.evaluate((R) => {
    const W = window.__world, c = window.__car, out = { teselas: 0, villas: 0, celdas: 0, mallas: 0, tri: 0, triMax: 0, choques: 0, pendientes: 0 };
    const ts = [...(W.tiles.values?.() || W.tiles)].map((t) => t.tile || t);
    const ms = [];
    if (R > 175) {
      // RADIO=700: qué hay alrededor y dónde, para elegir capturas (sin medir).
      const hay = {};
      for (const t of ts) for (const k of t.vivo?.celdas.values() || []) {
        if (Math.hypot(k.x - c.x, k.z - c.z) > R) continue;
        t.barrio?.update(k.x, k.z);
        t.neighborhood?.update(k.x, k.z, 200);
        t.vivo.propias?.update(k.x, k.z, 200);
        for (const _ of t.vivo.armar(k));
        for (const [q, x, z] of k.hay) {
          let r = null, d = 1e9;
          for (const e of t.vivo.roads) { const L = Math.hypot(e[2] - e[0], e[3] - e[1]) || 1, m = Math.max(0, Math.min(1, ((x - e[0]) * (e[2] - e[0]) + (z - e[1]) * (e[3] - e[1])) / L / L)), D = Math.hypot(x - e[0] - m * (e[2] - e[0]), z - e[1] - m * (e[3] - e[1])); if (D < d) (d = D), (r = [e[0] + m * (e[2] - e[0]), e[1] + m * (e[3] - e[1]), (e[2] - e[0]) / L, (e[3] - e[1]) / L]); }
          if (d > 25) continue;
          // Parado 14 m antes, sobre la calle, mirando a la cosa.
          const p = [r[0] - r[2] * 14, r[1] - r[3] * 14], g = W.ll(...p);
          (hay[q] ||= []).push(g.map((n) => n.toFixed(6)).join() + "," + Math.round((Math.atan2(x - p[0], -(z - p[1])) * 180) / Math.PI + 360) % 360);
        }
      }
      return Object.fromEntries(Object.entries(hay).map(([q, l]) => [q, [l.length, ...l.slice(0, 6)]]));
    }
    out.solas = ts.reduce((s, t) => s + [...(t.vivo?.celdas.values() || [])].filter((k) => k.mallas).length, 0);
    // Por software casi no hay cuadros: se termina de armar todo acá, sin tope de tiempo.
    for (let r = 0; r < 3; r++) for (const t of ts) {
      t.barrio?.update(c.x, c.z);
      t.neighborhood?.update(c.x, c.z);
      if (t.vivo) (t.vivo.ux = NaN), t.vivo.update(c.x, c.z);
    }
    out.esperan = ts.flatMap((t) => [...(t.vivo?.celdas.values() || [])].filter((k) => Math.hypot(k.x - c.x, k.z - c.z) < 175 && !t.vivo.lista(k)).map((k) => [k.k, !!t.barrio?.cells.get(k.k)?.mesh, t.vivo.casas?.cells.get(k.k)?.built])).slice(0, 5);
    for (const t of ts) {
      const v = t.vivo;
      if (!v) continue;
      out.teselas++;
      out.villas += v.propias ? 1 : 0;
      out.pendientes += v.pendientes ? 1 : 0;
      for (const k of v.celdas.values()) {
        if (!k.mallas) continue;
        const n = k.mallas.reduce((s, m) => s + m.geometry.index.count / 3, 0);
        out.celdas++, (out.mallas += k.mallas.length), (out.tri += n), (out.triMax = Math.max(out.triMax, n)), (out.choques += k.choques.length);
        // Se arma de nuevo sin agregarla, sólo para medir (la segunda vez, con el código ya caliente).
        for (let r = 0; r < 2; r++) {
          const [d, e] = [k.choques, 0];
          const t0 = performance.now();
          const g = v.armar(k);
          let q, pasos = 0, peor = 0, a = t0;
          while (!(q = g.next()).done) { const n = performance.now(); if (r && n - a > 3) (out.lentos ||= []).push([k.k, pasos, +(n - a).toFixed(1)]); pasos++; peor = Math.max(peor, n - a); a = n; }
          if (r) (out.ultimo ||= []).push([pasos, +(performance.now() - a).toFixed(1)]);
          peor = Math.max(peor, performance.now() - a);
          if (r) ms.push([performance.now() - t0, peor]);
          q.value.forEach((m) => m.geometry.dispose());
          k.choques = d;
        }
      }
    }
    out.msCelda = +(ms.reduce((s, m) => s + m[0], 0) / ms.length).toFixed(1);
    out.pasoPeor = +Math.max(0, ...ms.map((m) => m[1])).toFixed(1);
    return out;
  }, +(process.env.RADIO || 0))));
  await p.close();
}
await b.close();
