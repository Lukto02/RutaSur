// Por qué una calle es (o no) de quinta (quinta.js): densidad, suelo edificado y casas de cada lado en un punto.
//   GPU=1 PUERTO=5197 node survey/quintas.mjs nombre,lat,lon ...
import "./turno-gpu.mjs";
import { chromium } from "playwright";
import { gameWait, intentos } from "./juego.mjs";

const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const p = await browser.newPage({ viewport: { width: 320, height: 200 } });
  for (const arg of process.argv.slice(2)) {
    const [name, lat, lon] = arg.split(",");
    await intentos(p, `http://localhost:${process.env.PUERTO || 5194}/?lat=${lat}&lon=${lon}&rumbo=0`, async () => {
      await gameWait(p, 1);
      console.log(name, await p.evaluate(async () => {
        const { houseGrid, houseDensity, QUINTA } = await import("/src/barrios/quinta.js");
        const me = globalThis.__car, w = globalThis.__world, t = w.tile(me.x, me.z), out = [];
        const casas = t.neighborhood?.data || [], grid = houseGrid(casas);
        const cerca = t.roads.map((s) => {
          const L = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1, dx = (s[2] - s[0]) / L, dz = (s[3] - s[1]) / L;
          const k = Math.max(0, Math.min(L, (me.x - s[0]) * dx + (me.z - s[1]) * dz));
          return { s, L, dx, dz, d: Math.hypot(me.x - s[0] - k * dx, me.z - s[1] - k * dz) };
        }).filter((c) => c.d < 60).sort((a, b) => a.d - b.d).slice(0, 6);
        for (const { s, L, dx, dz, d } of cerca) {
          const o = s[4] / 2 + QUINTA.back;
          const lados = [-1, 1].map((k) => {
            const X = (s[0] + s[2]) / 2 - k * o * dz, Z = (s[1] + s[3]) / 2 + k * o * dx, q = houseDensity(grid, X, Z);
            const m = casas.filter((h) => Math.hypot(h.x - X, h.z - Z) < QUINTA.R);
            return `${q.density.toFixed(1)}/ha edificado ${q.built?.toFixed(2)} grande ${q.big} casas ${m.map((h) => `${Math.round(h.area)}m²x${h.h.toFixed(0)}`).join(" ")}`;
          });
          out.push(`${s[5]} a ${d.toFixed(0)} m, largo ${L.toFixed(0)}, quinta ${JSON.stringify(s.quinta)} densidad ${JSON.stringify(s.density)}\n    izq ${lados[0]}\n    der ${lados[1]}`);
        }
        return `${casas.length} casas en la tesela\n  ` + out.join("\n  ");
      }));
    });
  }
} finally {
  await browser.close();
}
